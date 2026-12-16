'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const playwright = require('playwright-core');

async function run() {
  const productionScript = await fs.readFile(path.resolve(__dirname,
    '../../assets/js/creative-studio/visual/assets/asset-registry.js'));
  const server = http.createServer((request, response) => {
    if (request.url === '/registry.js') {
      response.writeHead(200, {'Content-Type':'text/javascript'}).end(productionScript);
    } else {
      response.writeHead(200, {'Content-Type':'text/html'}).end('<script src="/registry.js"></script>');
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  let browser;
  try {
    const engine = process.env.PHASE07_STORAGE_BROWSER || 'chromium';
    const options = {
      chromium:{executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium',args:['--no-sandbox']},
      firefox:{},
      webkit:{executablePath:process.env.PHASE08_WEBKIT_PATH}
    };
    if (engine === 'firefox' && process.env.PHASE08_FIREFOX_DISABLE_CONTENT_SANDBOX === '1') {
      options.firefox.env = {...process.env,MOZ_DISABLE_CONTENT_SANDBOX:'1'};
      options.firefox.firefoxUserPrefs = {'security.sandbox.content.level':0};
    }
    assert.ok(options[engine], 'Choose chromium, firefox or webkit');
    browser = await playwright[engine].launch(options[engine]);
    const context = await browser.newContext();
    const indexed = await context.newPage();
    await indexed.addInitScript(() => {
      Object.defineProperty(navigator.storage, 'getDirectory', { value:undefined });
    });
    await indexed.goto(origin);
    await indexed.evaluate(() => StudioAssetRegistry.remember({id:'legacy',sizeBytes:2},new Uint8Array([3,4])));
    assert.equal(await indexed.evaluate(async () => (await StudioAssetRegistry.usage()).backend), 'IndexedDB');
    await indexed.close();

    const page = await context.newPage();
    await page.goto(origin);
    const readRecords = target => target.evaluate(async () => (await StudioAssetRegistry.records())
      .map(entry => [entry.id, [...entry.bytes], entry.rights?.attribution || '']));
    const write = (target,id,values) => target.evaluate(
      ({id,values}) => StudioAssetRegistry.remember({id,sizeBytes:values.length},new Uint8Array(values)),
      {id,values});
    const payloadNames = target => target.evaluate(async () => {
      const root = await navigator.storage.getDirectory();
      const directory = await root.getDirectoryHandle('anyconverter-studio-selected');
      const names = [];
      for await (const name of directory.keys()) names.push(name);
      return names;
    });

    const backend = await page.evaluate(async () => (await StudioAssetRegistry.usage()).backend);
    const supportsOPFS = await page.evaluate(() => Boolean(navigator.locks?.request && navigator.storage?.getDirectory &&
      crypto.randomUUID && FileSystemFileHandle.prototype.createWritable));
    assert.equal(backend, supportsOPFS ? 'OPFS / IndexedDB' : 'IndexedDB');
    assert.deepEqual(await readRecords(page), [['legacy',[3,4],'']]);
    const memory = await context.newPage();
    await memory.addInitScript(() => Object.defineProperty(window,'indexedDB',{value:undefined}));
    await memory.goto(origin);
    await write(memory,'session',[12]);
    assert.equal(await memory.evaluate(async () => (await StudioAssetRegistry.usage()).backend),null);
    assert.deepEqual(await readRecords(memory),[['session',[12],'']]);
    await memory.close();
    if (!supportsOPFS) {
      await write(page,'fallback',[11]);
      await page.reload();
      assert.deepEqual(await readRecords(page), [['fallback',[11],''], ['legacy',[3,4],'']]);
      console.log(`${engine} ${browser.version()}: IndexedDB persistence and session fallback passed. Writable OPFS is unavailable.`);
      return;
    }
    const other = await context.newPage();
    await other.goto(origin);
    await Promise.all([write(page,'kept',[1,2]),write(other,'removed',[5,6,7])]);
    assert.equal((await payloadNames(page)).length,2);
    const metadata = await page.evaluate(async () => {
      const db = await new Promise(resolve=>{
        const request = indexedDB.open('anyconverter-studio-media',1);
        request.onsuccess = () => resolve(request.result);
      });
      return new Promise(resolve=>{
        const request = db.transaction('selected').objectStore('selected').get('kept');
        request.onsuccess = () => {
          const entry = request.result;
          db.close();
          resolve({payload:entry.payload, hasInlineBytes:Boolean(entry.bytes)});
        };
      });
    });
    assert.match(metadata.payload,/\.media$/);
    assert.equal(metadata.hasInlineBytes,false);
    await write(other,'kept',[8,9]);
    assert.equal((await payloadNames(page)).length,2);
    assert.ok(!(await payloadNames(page)).includes(metadata.payload));
    await page.evaluate(() => StudioAssetRegistry.updateRights('kept',{attribution:'Test attribution'}));
    await page.reload();
    assert.deepEqual(await readRecords(page), [
      ['kept',[8,9],'Test attribution'], ['legacy',[3,4],''], ['removed',[5,6,7],'']
    ]);
    await page.evaluate(() => StudioAssetRegistry.clear(new Set(['kept'])));
    assert.deepEqual(await readRecords(other), [['kept',[8,9],'Test attribution']]);
    assert.equal((await payloadNames(other)).length,1);
    assert.equal(await page.evaluate(async () => (await StudioAssetRegistry.usage()).cached),2);
    await assert.rejects(page.evaluate(() =>
      StudioAssetRegistry.remember({id:'huge'},new Uint8Array(64 * 1024 * 1024 + 1))),
    /Asset exceeds local storage budget/);

    const degraded = await context.newPage();
    await degraded.addInitScript(() => {
      Object.defineProperty(FileSystemFileHandle.prototype,'createWritable',{
        value:async () => {throw new Error('OPFS write unavailable');}
      });
    });
    await degraded.goto(origin);
    await write(degraded,'fallback',[11]);
    assert.deepEqual(await readRecords(page), [
      ['fallback',[11],''], ['kept',[8,9],'Test attribution']
    ]);
    assert.equal((await payloadNames(page)).length,1);
    console.log(`${engine} ${browser.version()}: legacy IndexedDB, session fallback, OPFS persistence, two-page writes, replacement cleanup, rights, protected clear, budget and write fallback passed.`);
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
