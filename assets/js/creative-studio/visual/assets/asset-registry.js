(function (root) {
  'use strict';
  const budget = 64 * 1024 * 1024;
  const memory = new Map();
  const rightsEdits = new Map();
  const cacheDirectory = 'anyconverter-studio-selected';
  const payloadName = /^[0-9a-f-]{36}\.media$/;
  let database;
  let fileDirectory;

  async function open() {
    if (!database) database = new Promise(resolve => {
      if (!root.indexedDB) return resolve(null);
      let request;
      try { request = indexedDB.open('anyconverter-studio-media', 1); }
      catch { resolve(null); return; }
      let blocked = false;
      request.onupgradeneeded = () => request.result.createObjectStore('selected', {keyPath:'id'});
      request.onsuccess = () => {
        if (blocked) request.result.close();
        else resolve(request.result);
      };
      request.onerror = request.onblocked = () => { blocked = true; resolve(null); };
    });
    return database;
  }

  function readRecords(db) {
    return new Promise((resolve,reject) => {
      const req = db.transaction('selected').objectStore('selected').getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function openFileDirectory() {
    const locks = root.navigator?.locks;
    const storage = root.navigator?.storage;
    if (!locks?.request || !storage?.getDirectory || !root.crypto?.randomUUID ||
        !root.FileSystemFileHandle?.prototype?.createWritable) return null;
    fileDirectory ||= (async () => {
      const directory = await storage.getDirectory();
      return directory.getDirectoryHandle(cacheDirectory, {create:true});
    })().catch(() => null);
    return fileDirectory;
  }

  async function prunePayloads(directory, entries) {
    const retained = new Set(entries.map(entry => entry.payload));
    for await (const name of directory.keys()) {
      if (payloadName.test(name) && !retained.has(name)) await directory.removeEntry(name);
    }
  }

  async function writePayload(directory, bytes) {
    const name = root.crypto.randomUUID() + '.media';
    let stream;
    try {
      const handle = await directory.getFileHandle(name, {create:true});
      stream = await handle.createWritable();
      await stream.write(bytes);
      await stream.close();
      return name;
    } catch {
      await stream?.abort().catch(() => {});
      await directory.removeEntry(name).catch(() => {});
      return undefined;
    }
  }

  async function records() {
    const db = await open();
    if (!db) return [...memory.values()];
    const directory = await openFileDirectory();
    const read = async () => {
      const entries = await readRecords(db);
      return Promise.all(entries.map(async ({payload, ...entry}) => {
        if (!directory || !payloadName.test(payload)) return entry;
        try {
          const handle = await directory.getFileHandle(payload);
          const file = await handle.getFile();
          if (file.size === entry.sizeBytes) entry.bytes = new Uint8Array(await file.arrayBuffer());
        } catch {
          // Embedded project media remains independent of a browser cache eviction.
        }
        return entry;
      }));
    };
    return directory ? root.navigator.locks.request(cacheDirectory, {mode:'shared'}, read) : read();
  }

  async function remember(record, bytes, bitmap) {
    let thumbnail;
    if (bitmap) {
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 96 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
      thumbnail = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    }
    const size = bytes.byteLength + (thumbnail?.size || 0);
    const db = await open();
    if (size > budget) throw new Error('Asset exceeds local storage budget');
    if (!db) {
      const used = [...memory.values()].reduce((n,r)=>n+(r.id===record.id?0:(r.cacheBytes || r.sizeBytes)),0);
      if (used + size > budget) throw new Error('Local storage budget exceeded');
      memory.set(record.id, { ...record, rights: rightsEdits.get(record.id) ?? record.rights, bytes, thumbnail, cacheBytes:size, lastUsed: Date.now() });
      return;
    }
    const entry = { ...record, thumbnail, cacheBytes:size, lastUsed: Date.now() };
    const directory = await openFileDirectory();
    if (!directory) return rememberEntry(db, {...entry,bytes});
    return root.navigator.locks.request(cacheDirectory, async () => {
      const previous = await readRecords(db);
      const used = previous.reduce((total,item) =>
        total + (item.id === record.id ? 0 : item.cacheBytes || item.sizeBytes), size);
      if (used > budget) throw new Error('Local storage budget exceeded');
      await prunePayloads(directory, previous).catch(() => {});
      const payload = await writePayload(directory, bytes);
      try {
        await rememberEntry(db, payload ? {...entry,payload} : {...entry,bytes});
      } catch (error) {
        if (payload) await directory.removeEntry(payload).catch(() => {});
        throw error;
      }
      const replaced = previous.find(item => item.id === record.id)?.payload;
      if (payloadName.test(replaced)) await directory.removeEntry(replaced).catch(() => {});
    });
  }

  function rememberEntry(db, entry) {
    return new Promise((resolve,reject) => {
      const tx = db.transaction('selected','readwrite');
      const store = tx.objectStore('selected');
      let used = entry.cacheBytes;
      let full = false;
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          if (cursor.key !== entry.id) used += cursor.value.cacheBytes || cursor.value.sizeBytes;
          cursor.continue();
        } else if (used <= budget) {
          store.put({ ...entry, rights: rightsEdits.get(entry.id) ?? entry.rights });
        } else {
          full = true;
          tx.abort();
        }
      };
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error || new Error(full ? 'Local storage budget exceeded' : 'Cache write cancelled'));
    });
  }

  async function clear(protectedIds) {
    const db = await open();
    if (!db) {
      for (const id of memory.keys()) if (!protectedIds.has(id)) memory.delete(id);
      return;
    }
    const directory = await openFileDirectory();
    const remove = async () => {
      await clearEntries(db, protectedIds);
      if (directory) await prunePayloads(directory, await readRecords(db));
    };
    return directory ? root.navigator.locks.request(cacheDirectory, remove) : remove();
  }

  function clearEntries(db, protectedIds) {
    return new Promise((resolve,reject) => {
      const tx = db.transaction('selected','readwrite');
      const request = tx.objectStore('selected').openCursor();
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        if (!protectedIds.has(cursor.key)) cursor.delete();
        cursor.continue();
      };
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error);
    });
  }

  const tablerNotice = "MIT License\n\nCopyright (c) 2020-2026 Paweł Kuna\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\nof this software and associated documentation files (the \"Software\"), to deal\nin the Software without restriction, including without limitation the rights\nto use, copy, modify, merge, publish, distribute, sublicense, and/or sell\ncopies of the Software, and to permit persons to whom the Software is\nfurnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all\ncopies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\nAUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER\nLIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,\nOUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE\nSOFTWARE.";
  const license = Object.freeze({
    licenseId:'MIT', license:'MIT', licenseUrl:'https://github.com/tabler/tabler-icons/blob/main/LICENSE',
    creator:'Paweł Kuna and Tabler contributors', attribution:'Tabler Icons, copyright Paweł Kuna',
    attributionRequired:true, commercialUse:true, redistribution:true, shareAlike:false, modifications:'Iconify color set to pale teal during retrieval'
  });

  const text = value => typeof value === 'string' ? value.trim() : '';
  const recognized = new Set(['MIT','ISC','BSD-2-CLAUSE','BSD-3-CLAUSE','APACHE-2.0','CC0-1.0',
    'PDM-1.0','CC-BY-4.0','CC-BY-SA-4.0','LICENSEREF-ANYCONVERTER-PROJECT']);
  function rightsStatus(rights = {}) {
    const id = text(rights?.licenseId || rights?.license).toUpperCase();
    if (/-NC(?:-|$)|-ND(?:-|$)/.test(id) || rights?.commercialUse === false || rights?.redistribution === false) return 'restricted';
    if (rights?.userOwned === true) return rights.confirmed === true ? 'recorded' : 'confirmation';
    if (!recognized.has(id)) return 'unresolved';
    if ((rights.attributionRequired || /^(CC-BY|MIT|ISC|BSD|APACHE)/.test(id)) && !text(rights.attribution)) return 'unresolved';
    return rights.confirmed === true ? 'recorded' : 'confirmation';
  }

  async function updateRights(id, rights) {
    const next = { ...rights };
    rightsEdits.set(id,next);
    try {
      const db = await open();
      if (!db) {
        if (memory.has(id)) memory.set(id,{ ...memory.get(id), rights:next });
        return;
      }
      await new Promise((resolve,reject) => {
        const tx = db.transaction('selected','readwrite');
        const store = tx.objectStore('selected');
        const request = store.get(id);
        request.onsuccess = () => {
          if (request.result) store.put({ ...request.result, rights:next });
        };
        tx.oncomplete = resolve;
        tx.onabort = () => reject(tx.error);
      });
    } finally {
      if (rightsEdits.get(id) === next) rightsEdits.delete(id);
    }
  }

  function credits(records) {
    const list = records.map(record => {
      const rights = record.rights || {};
      return [record.originalFileName, rights.attribution || rights.creator, rights.licenseId || rights.license || 'UNKNOWN',
        rights.licenseUrl, rights.sourceUrl, rights.modifications, rightsStatus(rights)].filter(Boolean).join(' — ');
    }).join('\n');
    return records.some(record=>record.extractionMethod==='iconify-selected' && record.rights?.licenseId==='MIT')
      ? list+'\n\nTabler Icons license\n\n'+tablerNotice : list;
  }

  async function response(path, signal) {
    const response = await fetch(new URL(path, 'https://api.iconify.design'), {
      signal, credentials:'omit', redirect:'error', referrerPolicy:'no-referrer'
    });
    if (!response.ok) throw new Error(response.status === 429 ? 'rate' : 'provider');
    return response;
  }

  async function search(query, signal, start = 0) {
    const params = new URLSearchParams({ query: query.slice(0,64), prefix:'tabler', limit:'32', start:String(start) });
    const result = await response('/search?' + params, signal);
    if (!result.headers.get('content-type')?.startsWith('application/json')) throw new Error('metadata');
    const data = JSON.parse(new TextDecoder().decode(await boundedBody(result, 65536)));
    if (!Array.isArray(data.icons) || data.icons.length > 32 || !Number.isInteger(data.total) || data.total < 0 ||
      data.icons.some(id => typeof id !== 'string' || !/^tabler:[a-z0-9-]{1,90}$/.test(id))) throw new Error('metadata');
    const items = [...new Set(data.icons)].slice(0,16).map(id => ({
      id, name:id.slice(7), kind:'image', style:'line', colour:'teal', orientation:'square', transparency:'transparent',
      source:'Iconify / Tabler Icons', rights:{ ...license, sourceUrl:'https://tabler.io/icons/icon/' + id.slice(7) + '/' }
    }));
    return { items, total:data.total };
  }

  async function selected(item, signal) {
    if (!/^tabler:[a-z0-9-]{1,90}$/.test(item.id)) throw new Error('metadata');
    const result = await response('/tabler/' + item.id.slice(7) + '.svg?color=%2393ebd3', signal);
    if (!result.headers.get('content-type')?.startsWith('image/svg+xml')) throw new Error('metadata');
    return new File([await boundedBody(result, 65536)], item.name + '.svg', { type:'image/svg+xml' });
  }

  async function boundedBody(result, limit) {
    if (!result.body) throw new Error('metadata');
    const reader = result.body.getReader();
    const chunks = [];
    let length = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > limit) {
        await reader.cancel();
        throw new Error('metadata');
      }
      chunks.push(value);
    }
    return new Uint8Array(await new Blob(chunks).arrayBuffer());
  }

  root.StudioAssetRegistry = { records, remember, clear, rightsStatus, updateRights, credits, search, selected,
    async usage() {
      const db = await open();
      const entries = db ? await readRecords(db) : [...memory.values()];
      const cached = entries.reduce((sum, record) => sum + (record.cacheBytes || record.sizeBytes),0);
      const storage = root.navigator?.storage;
      const [estimate, persistent] = await Promise.all([
        storage?.estimate?.().catch(() => null),
        storage?.persisted?.().catch(() => false)
      ]);
      const backend = db ? (await openFileDirectory() ? 'OPFS / IndexedDB' : 'IndexedDB') : null;
      return { cached, budget, backend, persistent: Boolean(db && persistent), quota:estimate?.quota };
    }
  };
})(window);
