/**
 * "Create from a topic" in the Topic Video window. The visitor's own Kaggle
 * account writes the script and paints the pictures; the relay Worker passes the
 * requests on. The job runs on Kaggle whether or not this page stays open, so a
 * reload or a crash reconnects to it, downloads the result and makes the video.
 * The key is kept for the tab only, unless the visitor asks for it to be kept.
 */
(function (root) {
  'use strict';

  const panel = root.StudioToonTopicPanel;
  const t = root.StudioToonText;
  if (!panel || !t) return;

  /** The deployed relay. Visitors can type another. */
  const RELAY = 'https://anyconverter-kaggle-proxy.asammad48.workers.dev';
  const SAVED = 'anyconverter-topic-job';
  const KERNEL = 'anyconverter-shorts';
  const KEY = 'anyconverter-topic-key';
  const WAIT = 20000;

  const element = (tag, properties = {}, style = '') => {
    const node = Object.assign(document.createElement(tag), properties);
    node.style.cssText = style;
    return node;
  };
  const field = 'background:var(--cs-bg,#0b1220);color:inherit;border:1px solid var(--cs-border);border-radius:6px;font:inherit;font-size:12px;padding:4px;margin:0;min-width:0';

  const read = () => {
    try { return JSON.parse(localStorage.getItem(SAVED)) || {}; } catch { return {}; }
  };
  const remember = value => {
    try { localStorage.setItem(SAVED, JSON.stringify(value)); } catch { /* private window */ }
  };
  const note = changes => remember({ ...read(), ...changes });
  const keptKey = () => {
    try { return sessionStorage.getItem(KEY) || localStorage.getItem(KEY) || ''; } catch { return ''; }
  };
  function keepKey(value, always) {
    try {
      sessionStorage.setItem(KEY, value);
      if (always) localStorage.setItem(KEY, value);
      else localStorage.removeItem(KEY);
    } catch { /* private window */ }
  }

  const box = element('details', { id: 'cs-topic-create' }, 'border:1px solid var(--cs-border);border-radius:8px;padding:8px;margin-bottom:12px;font-size:12px');
  box.append(element('summary', { textContent: t('Create from a topic (uses your free Kaggle account)') }, 'cursor:pointer;font-weight:600'));
  const help = element('p', {
    textContent: [
      t('You need a Kaggle account with a verified phone number and an API key from its Settings page.'),
      t('Your key goes to the relay below and on to Kaggle. It is kept only until this tab is closed, unless you tick the box.'),
      t('A 3-minute video usually takes 35 to 50 minutes on Kaggle, plus any wait for a free GPU, then about 10 minutes here.'),
      t('You can close this page meanwhile: it reconnects to your job when you return. English only. The script is written by AI: check its facts before you publish.')
    ].join(' ')
  }, 'margin:8px 0;opacity:0.8');
  const grid = element('div', {}, 'display:grid;grid-template-columns:auto minmax(0,1fr);gap:6px 8px;align-items:center');

  function row(label, node) {
    const name = element('label', { textContent: label, htmlFor: node.id });
    grid.append(name, node);
    return node;
  }
  const input = (id, properties) => element('input', { id, autocomplete: 'off', spellcheck: false, ...properties }, field);

  const saved = read();
  const topic = row(t('Topic'), input('cs-topic-subject', { type: 'text', maxLength: 200, value: saved.topic || '', placeholder: t('how honey bees make honey') }));
  const length = row(t('Length'), element('select', { id: 'cs-topic-length' }, field));
  for (const [value, text] of [['0', t('Short (about 40 seconds)')], ['2', t('{0} minutes', 2)], ['3', t('{0} minutes', 3)], ['4', t('{0} minutes', 4)]]) {
    length.append(element('option', { value, textContent: text }));
  }
  if (saved.minutes) length.value = String(saved.minutes);
  const user = row(t('Kaggle user name'), input('cs-topic-user', { type: 'text', maxLength: 60, value: saved.user || '' }));
  const key = row(t('Kaggle API key'), input('cs-topic-key', { type: 'password', maxLength: 200 }));
  const relay = row(t('Relay address'), input('cs-topic-relay', { type: 'url', maxLength: 300, value: saved.relay || RELAY, placeholder: 'https://your-relay.workers.dev' }));

  const direct = element('details', { id: 'cs-topic-direct' }, 'margin-top:8px');
  direct.append(element('summary', { textContent: t('Characters and places (optional)') }, 'cursor:pointer'));
  direct.append(element('p', {
    textContent: t('Leave empty to let the AI choose. Fill in all three characters, or none. Needs 2 minutes or more.')
  }, 'margin:6px 0;opacity:0.8'));

  const people = [1, 2, 3].map(number => {
    const line = element('div', {}, 'display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;align-items:center');
    const part = (suffix, label, properties, style) => {
      const node = input(`cs-topic-${suffix}-${number}`, properties);
      node.setAttribute('aria-label', t('{0} of character {1}', label, number));
      node.style.cssText += style;
      return node;
    };
    const name = part('name', t('Name'), { type: 'text', maxLength: 20, placeholder: [t('Dad'), t('Teacher'), 'Adam'][number - 1] }, 'width:90px');
    const role = part('role', t('Role'), {
      type: 'text', maxLength: 80, placeholder: [t('a father who saves'), t('a maths teacher'), t('a curious student')][number - 1]
    }, 'flex:1 1 160px');
    const voice = element('select', { id: `cs-topic-voice-of-${number}` }, field);
    voice.setAttribute('aria-label', t('Voice of character {0}', number));
    for (const [value, text] of [['male', t('Male voice')], ['female', t('Female voice')]]) voice.append(element('option', { value, textContent: text }));
    voice.value = number === 2 ? 'female' : 'male';
    line.append(name, role, voice);
    const looks = {};
    for (const [key, text] of [['child', t('Child')], ['glasses', t('Glasses')], ['moustache', t('Moustache')]]) {
      const wrap = element('label', {}, 'display:flex;gap:3px;align-items:center;margin:0');
      looks[key] = element('input', { type: 'checkbox', id: `cs-topic-${key}-${number}` }, 'margin:0;width:auto');
      wrap.append(looks[key], text);
      line.append(wrap);
    }
    direct.append(line);
    return { name, role, voice, looks };
  });

  const places = [1, 2, 3].map(number => {
    const node = input(`cs-topic-place-${number}`, {
      type: 'text', maxLength: 160,
      placeholder: [t('an empty classroom with a blackboard'), t('the school yard by the gate'), t('a family living room at home')][number - 1]
    });
    node.setAttribute('aria-label', t('Place {0}', number));
    node.style.cssText += 'display:block;width:100%;box-sizing:border-box;margin-top:6px';
    direct.append(node);
    return node;
  });

  /** The filled-in characters and places, or what is wrong with them. */
  function direction() {
    const out = {};
    if (people.some(person => person.name.value.trim() || person.role.value.trim())) {
      if (!people.every(person => person.name.value.trim() && person.role.value.trim())) {
        throw new Error(t('Give all three characters a name and a role, or leave all of them empty.'));
      }
      out.cast = people.map(person => ({
        name: person.name.value.trim(), role: person.role.value.trim(), voice: person.voice.value,
        child: person.looks.child.checked, glasses: person.looks.glasses.checked, moustache: person.looks.moustache.checked
      }));
    }
    const filled = places.map(node => node.value.trim()).filter(Boolean);
    if (filled.length) out.places = filled;
    if (figures.value.trim()) out.facts = figures.value.trim();
    const mine = ownText.value.trim();
    if (mine) {
      const letters = mine.match(/\p{L}/gu) || [];
      if (mine.length < 200) throw new Error(t('Your own text needs at least 200 characters.'));
      if ((mine.match(/[A-Za-z]/g) || []).length < letters.length * 0.8) throw new Error(t('The voice speaks English only. Paste English text.'));
      out.text = mine;
    }
    if ((out.cast || out.places) && Number(length.value) < 2) throw new Error(t('Characters and places need a length of 2 minutes or more.'));
    return out;
  }

  function option(id, text, checked) {
    const wrap = element('label', {}, 'display:flex;gap:6px;align-items:center;margin:8px 0 0');
    const tick = element('input', { type: 'checkbox', id, checked }, 'margin:0;width:auto');
    wrap.append(tick, text);
    return { wrap, tick };
  }
  const auto = option('cs-topic-auto', t('Make and download the video automatically when Kaggle finishes'), saved.auto !== false);
  const keep = option('cs-topic-keep', t('Keep my key on this device, so it reconnects by itself even after the browser closes'), false);
  try { keep.tick.checked = Boolean(localStorage.getItem(KEY)); } catch { /* private window */ }
  key.value = keptKey();
  // Browser storage is not a vault: anyone using this browser profile can read a kept key.
  const forget = element('button', {
    type: 'button', id: 'cs-topic-forget-key', className: 'cs-btn', textContent: t('Remove my saved key')
  }, 'margin-top:6px');
  const dropKept = () => {
    try { localStorage.removeItem(KEY); } catch { /* private window */ }
  };
  keep.tick.addEventListener('change', () => { if (!keep.tick.checked) dropKept(); });
  forget.addEventListener('click', () => {
    dropKept();
    try { sessionStorage.removeItem(KEY); } catch { /* private window */ }
    keep.tick.checked = false;
    key.value = '';
    status.textContent = t('Your key was removed from this browser. To end its use, also expire it on your Kaggle Settings page.');
  });

  const own = element('details', { id: 'cs-topic-own' }, 'margin-top:8px');
  own.append(element('summary', { textContent: t('Use my own text (optional)') }, 'cursor:pointer'));
  own.append(element('p', {
    textContent: [
      t('Paste an article, notes or a story you wrote (200 to 6,000 characters, English). The AI uses only your text:'),
      t('it works out what it says, checks the logic, then tells it as a talk between the three characters. Nothing is looked up.')
    ].join(' ')
  }, 'margin:6px 0;opacity:0.8'));
  const ownText = element('textarea', {
    id: 'cs-topic-text', rows: 7, maxLength: 6000, placeholder: t('Paste your text here…')
  }, `${field};display:block;width:100%;box-sizing:border-box;resize:vertical`);
  ownText.setAttribute('aria-label', t('Your own text'));
  const ownCount = element('p', { id: 'cs-topic-text-count', textContent: t('{0} / 6000 characters', 0) }, 'margin:4px 0 0;opacity:0.7;font-size:11px');
  ownText.addEventListener('input', () => { ownCount.textContent = t('{0} / 6000 characters', ownText.value.length); });
  own.append(ownText, ownCount);

  const figures = element('textarea', {
    id: 'cs-topic-facts', rows: 3, maxLength: 800,
    placeholder: t('Figures and facts you know are right, one per line, e.g. 1,000 at 10% a year is 2,594 after 10 years')
  }, `${field};display:block;width:100%;box-sizing:border-box;margin-top:8px;resize:vertical;height:5em;min-height:0`);
  figures.setAttribute('aria-label', t('Figures and facts to use'));
  const figuresNote = element('p', {
    textContent: t('Optional. The AI is told to use exactly these numbers, and to drop any other large number it makes up.')
  }, 'margin:8px 0 0;opacity:0.8');
  const buttons = element('div', {}, 'display:flex;gap:8px;flex-wrap:wrap;margin-top:8px');
  const create = element('button', { type: 'button', id: 'cs-topic-create-start', className: 'cs-btn cs-btn-primary', textContent: t('Create') });
  const check = element('button', { type: 'button', id: 'cs-topic-create-check', className: 'cs-btn', textContent: t('Check my job') });
  const again = element('button', { type: 'button', id: 'cs-topic-create-again', className: 'cs-btn', textContent: t('Start again with the same settings') });
  const stop = element('button', { type: 'button', id: 'cs-topic-create-stop', className: 'cs-btn', textContent: t('Stop waiting') });
  buttons.append(create, check, again, stop);
  const status = element('p', { id: 'cs-topic-create-status' }, 'margin:8px 0 0;min-height:1.4em');
  status.setAttribute('role', 'status');
  const bar = element('progress', { id: 'cs-topic-progress', max: 1, value: 0 }, 'width:100%;margin-top:8px;display:none');
  bar.setAttribute('aria-label', t('Estimated progress'));
  const remaining = element('p', { id: 'cs-topic-remaining' }, 'margin:4px 0 0;opacity:0.8');

  // The steps of a video, in order. "guess" steps happen on Kaggle, which reports no step while a job runs.
  const STAGES = [
    ['start', t('Starting the job on Kaggle')],
    ['queue', t('Waiting for a free GPU on Kaggle')],
    ['load', t('Loading the AI writer on Kaggle'), true],
    ['write', t('Working out the facts and logic, then writing and checking the script on Kaggle'), true],
    ['paint', t('Painting the pictures on Kaggle'), true],
    ['download', t('Downloading the result')],
    ['voice', t('Making the voices on this computer')],
    ['export', t('Exporting the video on this computer')],
    ['done', t('Done')]
  ];
  const list = element('ol', { id: 'cs-topic-stages' }, 'list-style:none;margin:10px 0 0;padding:0;font-size:12px;display:grid;gap:2px');
  const rows = new Map(STAGES.map(([id, text, guess]) => {
    const item = element('li', {}, 'display:flex;gap:6px');
    const mark = element('span', {}, 'width:1.2em;text-align:center');
    const label = element('span', { textContent: text });
    item.dataset.stage = id;
    item.append(mark, label);
    list.append(item);
    return [id, { item, mark, label, text, guess }];
  }));
  const stageNote = element('p', {
    textContent: t('Kaggle does not say which step a running job is on, so steps marked "estimated" follow the time passed. The others are exact.')
  }, 'margin:4px 0 0;opacity:0.7;font-size:11px');
  box.append(help, grid, own, direct, figuresNote, figures, auto.wrap, keep.wrap, forget, buttons, bar, remaining, status, list, stageNote);
  panel.dialog.insertBefore(box, panel.columns);

  const order = STAGES.map(entry => entry[0]);

  /** Marks the step in progress, the ones before it as done, and remembers it for a reload. */
  function showStage(id, detail = '') {
    const current = id === 'done' ? order.length : order.indexOf(id);
    const skipRender = read().auto === false;
    order.forEach((name, i) => {
      const row = rows.get(name);
      const state = i < current ? 'done' : i === current ? 'now' : 'next';
      row.item.dataset.state = state;
      row.item.style.display = skipRender && (name === 'voice' || name === 'export') ? 'none' : '';
      row.item.style.opacity = state === 'next' ? '0.55' : '1';
      row.item.style.fontWeight = state === 'now' ? '600' : '400';
      row.mark.textContent = state === 'done' ? '✓' : state === 'now' ? '▶' : '○';
      row.label.textContent = row.text + (state === 'now' ? `${row.guess ? ` (${t('estimated')})` : ''}${detail ? `: ${detail}` : ''}` : '');
      if (state === 'now') row.item.setAttribute('aria-current', 'step');
      else row.item.removeAttribute('aria-current');
    });
    note({ stage: id });
  }

  let waiting = null;

  function busy(on) {
    create.disabled = check.disabled = again.disabled = on;
    stop.style.display = on ? '' : 'none';
  }

  /**
   * Minutes each part usually takes: Kaggle's T4 GPU, and a PC with a graphics card for the rest.
   * Measured on 3-minute videos (34 to 43 minutes on Kaggle). The real time varies, and a queue adds to it.
   */
  function estimate(job) {
    const length = job.minutes || 0.7;
    const write = length >= 2 ? 9 * length + 4 : 6;
    const paint = length >= 2 ? 4 : 3;
    const device = job.auto === false ? 0 : Math.max(2, length * (navigator.gpu ? 3.5 : 8));
    return { load: 5, write, kaggle: 5 + write + paint, device };
  }

  /** share: how far through the whole work, 0 to 1. */
  function progress(share, left) {
    bar.style.display = '';
    bar.value = Math.max(0, Math.min(1, share));
    remaining.textContent = left;
  }

  const about = minutes => t('About {0} min left (estimate).', Math.max(1, Math.round(minutes)));

  /** Reads the form, or explains what is missing. */
  function account() {
    let address;
    try { address = new URL(relay.value.trim()); } catch { throw new Error(t('Enter the relay address.')); }
    const local = ['localhost', '127.0.0.1'].includes(address.hostname);
    if (address.protocol !== 'https:' && !(local && address.protocol === 'http:')) throw new Error(t('The relay address must start with https://'));
    if (!user.value.trim() || !key.value.trim()) throw new Error(t('Enter your Kaggle user name and API key.'));
    return {
      base: address.href.replace(/\/+$/, ''),
      headers: { 'X-Kaggle-Username': user.value.trim(), 'X-Kaggle-Key': key.value.trim() }
    };
  }

  async function call(who, path, signal, body) {
    const response = await fetch(who.base + path, {
      method: body ? 'POST' : 'GET', signal, credentials: 'omit', redirect: 'error',
      headers: body ? { ...who.headers, 'Content-Type': 'application/json' } : who.headers,
      body: body && JSON.stringify(body)
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) {
      throw Object.assign(new Error(data?.error ? t(data.error) : t('The relay answered {0}.', response.status)), { status: response.status });
    }
    return data;
  }

  const jobStatus = (who, signal) => call(who, `/kaggle/status?slug=${KERNEL}`, signal);

  /** An error after which starting the job again is the way forward. */
  const restartable = message => Object.assign(new Error(message), { restartable: true });

  /** Waits, but wakes at once when the tab comes back or the connection returns. */
  const sleep = (ms, signal) => new Promise((resolve, reject) => {
    const finish = () => {
      clearTimeout(timer);
      root.removeEventListener('online', wake);
      document.removeEventListener('visibilitychange', onShow);
      signal.removeEventListener('abort', stopped);
    };
    const wake = () => { finish(); resolve(); };
    const onShow = () => { if (document.visibilityState === 'visible') wake(); };
    const stopped = () => { finish(); reject(new DOMException('Stopped', 'AbortError')); };
    const timer = setTimeout(wake, ms);
    root.addEventListener('online', wake);
    document.addEventListener('visibilitychange', onShow);
    signal.addEventListener('abort', stopped, { once: true });
  });

  /**
   * One tab follows a job at a time: two would both make the video and both
   * download it. The browser frees the lock when its tab closes or crashes.
   */
  const LOCK = 'anyconverter-topic-lock';

  /** Turns the bundle back into the files the editor reads. */
  function unpack(bundle) {
    const files = Object.entries(bundle.files || {}).map(([name, data]) =>
      new File([Uint8Array.from(atob(data), c => c.charCodeAt(0))], name, { type: 'image/jpeg' }));
    return [new File([JSON.stringify(bundle.stories)], 'stories.json', { type: 'application/json' }), ...files];
  }

  /** Tries again after a lost connection. A refused key or a missing job is reported at once. */
  async function patient(task, signal, what) {
    for (let failures = 1; ; failures++) {
      try { return await task(); }
      catch (error) {
        if (signal.aborted || [400, 401, 403, 404].includes(error.status)) throw error;
        if (failures >= 40) {
          throw new Error(t('Lost contact ({0}). The job keeps running on Kaggle. Press "Check my job" when the connection is back.', error.message));
        }
        status.textContent = t('{0} did not work ({1}). The job is not affected. Trying again…', what, error.message);
        await sleep(Math.min(60000, 5000 * failures), signal);
      }
    }
  }

  async function fetchResult(who, signal) {
    showStage('download');
    status.textContent = t('Kaggle has finished. Downloading the script and pictures…');
    let bundle;
    try {
      bundle = await patient(() => call(who, '/kaggle/topic/result', signal), signal, t('The download'));
    } catch (error) {
      if (error.status === 404) throw restartable(t('Kaggle finished but left no result. Start the job again.'));
      throw error;
    }
    const failed = bundle.stories?.find(story => story.error);
    if (failed) throw restartable(t('The job could not finish this topic: {0}. Start it again, or try different wording.', failed.error));
    if (!bundle.stories?.length) throw restartable(t('Kaggle finished but left no result. Start the job again.'));
    // The editor cannot be replaced while it is speaking or exporting.
    let files;
    try { files = unpack(bundle); } catch {
      throw restartable(t('The result from Kaggle is damaged and cannot be opened. Start the job again.'));
    }
    while (!await panel.load(files)) {
      if (!panel.busy()) throw restartable(t('The result from Kaggle is damaged and cannot be opened. Start the job again.'));
      status.textContent = t('The result is ready. It will load when the current task ends.');
      await sleep(3000, signal);
    }
    const job = read();
    const times = estimate(job);
    const total = times.kaggle + times.device;
    if (job.auto === false) {
      // No video exists yet, so no full bar is shown.
      bar.style.display = 'none';
      remaining.textContent = '';
      showStage('done');
      note({ done: true });
      status.textContent = t('Loaded below. Read the script, then generate the voice.');
      return;
    }
    status.textContent = t('Loaded. Making the voices and the video on this computer. Keep this tab open.');
    const stopRender = () => panel.cancel();
    signal.addEventListener('abort', stopRender, { once: true });
    const made = await panel.make(share => {
      const voices = share < 0.65;
      showStage(voices ? 'voice' : 'export', `${Math.round((voices ? share / 0.65 : (share - 0.65) / 0.35) * 100)}%`);
      progress((times.kaggle + times.device * share) / total, `${voices ? t('Making the voices') : t('Exporting the video')}. ${about(times.device * (1 - share))}`);
    });
    signal.removeEventListener('abort', stopRender);
    if (!made) throw new Error(t('The video could not be made here. See the message below, then press "Check my job" to try again.'));
    note({ done: true });
    showStage('done');
    progress(1, '');
    status.textContent = t('Done. The video has been downloaded. Check its facts before publishing.');
  }

  /** The step a running job is probably in. */
  const runningStage = (minutes, times) => minutes < times.load ? 'load' : minutes < times.load + times.write ? 'write' : 'paint';

  /** Waits for the job to end. It carries on at Kaggle whatever happens to this page. */
  async function follow(who, signal) {
    for (;;) {
      let report;
      try {
        report = await patient(() => jobStatus(who, signal), signal, t('Asking Kaggle'));
      } catch (error) {
        if (error.status === 404) throw restartable(t('Kaggle has no job from this tool on your account. Start it again.'));
        throw error;
      }
      const state = report.status;
      if (state === 'complete') return fetchResult(who, signal);
      if (/error|cancel/.test(state)) {
        throw restartable(t('Kaggle stopped the job ({0}). Its log is on your Kaggle account. Start it again.', `${state}${report.failureMessage ? `: ${report.failureMessage}` : ''}`));
      }
      const job = read();
      const times = estimate(job);
      const total = times.kaggle + times.device;
      if (/queued/.test(state)) {
        showStage('queue');
        progress(0, `${t('Waiting for a free GPU.')} ${about(total)}`);
        status.textContent = t('Kaggle: queued. You can close this page; it reconnects when you come back.');
      } else {
        // The moment it was first seen running is remembered, so a reload does not start the count again.
        if (!job.running) note({ running: Date.now() });
        const started = job.running || job.startedAt || Date.now();
        const minutes = (Date.now() - started) / 60000;
        const longer = minutes >= times.kaggle;
        showStage(runningStage(minutes, times), longer ? t('longer than usual, still running') : t('{0} min in', Math.round(minutes)));
        progress(Math.min(minutes, times.kaggle * 0.97) / total, longer ? t('Longer than the estimate. Still running.') : about(total - minutes));
        status.textContent = t('Kaggle: {0}. You can close this page; it reconnects when you come back.', state);
      }
      await sleep(WAIT, signal);
    }
  }

  /** The screen is kept on, where the browser allows it, so the computer does not sleep. */
  let awake = null;
  async function stayAwake() {
    try { awake = await navigator.wakeLock?.request('screen'); } catch { /* not allowed */ }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && create.disabled) stayAwake();
  });

  async function perform(task) {
    again.style.display = 'none';
    busy(true);
    try {
      const who = account();
      keepKey(key.value.trim(), keep.tick.checked);
      note({ relay: relay.value.trim(), user: user.value.trim(), auto: auto.tick.checked });
      stayAwake();
      await task(who, waiting.signal);
    } catch (error) {
      status.textContent = waiting.signal.aborted
        ? t('Stopped waiting. A job already started keeps running on Kaggle.') : error.message;
      // A job that cannot finish can be started again from the settings kept here.
      if (error.restartable && read().request) again.style.display = '';
    }
    awake?.release().catch(() => {});
    busy(false);
  }

  /** resume: an unfinished job picked up by itself, which waits its turn behind another tab. */
  async function run(task, resume = false) {
    waiting = new AbortController();
    if (!navigator.locks) return perform(task);
    const got = await navigator.locks.request(LOCK, { ifAvailable: true }, async lock => {
      if (lock) await perform(task);
      return Boolean(lock);
    });
    if (got) return;
    status.textContent = t('Another tab is already following this job. This tab takes over if that one closes.');
    if (!resume) return;
    busy(true);
    try {
      await navigator.locks.request(LOCK, { signal: waiting.signal }, async () => {
        // The other tab may have finished; making the video again would download it twice.
        if (read().done) {
          status.textContent = t('The other tab made the video.');
          busy(false);
        } else await perform(task);
      });
    } catch {
      status.textContent = t('Stopped waiting. A job already started keeps running on Kaggle.');
      busy(false);
    }
  }

  /** Starts a job on the account, then follows it. */
  async function start(who, signal, request) {
    showStage('start');
    status.textContent = t('Starting the job…');
    // A new job would replace one that is still going. An account with none yet answers
    // with a refusal; no answer at all says nothing, so nothing is started then.
    const current = await jobStatus(who, signal).then(report => report.status || '', error => {
      if (error.status >= 400 && error.status < 500 && error.status !== 429) return '';
      throw new Error(t('Could not check your account for a running job ({0}). Nothing was started. Try again.', error.message));
    });
    if (/running|queued/.test(current)) throw new Error(t('A job is already going on your account. Press "Check my job".'));
    // Recorded before the request, so a crash while it is on its way still reconnects.
    const before = read();
    note({
      topic: request.topic, minutes: request.minutes, places: Boolean(request.places), request,
      startedAt: Date.now(), running: 0, done: false
    });
    try {
      await call(who, '/kaggle/topic', signal, request);
    } catch (error) {
      // A plain refusal started nothing: the earlier job stays the one on record.
      if (error.status >= 400 && error.status < 500) remember({ ...before, relay: read().relay, user: read().user, request });
      throw error;
    }
    showStage('queue');
    await sleep(WAIT, signal);
    await follow(who, signal);
  }

  create.addEventListener('click', () => run(async (who, signal) => {
    const subject = topic.value.trim();
    const chosen = direction();
    // With their own text, a title is enough; without one, the first words stand in for it.
    const title = subject.length >= 3 ? subject : (chosen.text || '').replace(/\s+/g, ' ').slice(0, 80).trim();
    if (title.length < 3) throw new Error(t('Enter a topic.'));
    await start(who, signal, { topic: title, minutes: Number(length.value), ...chosen });
  }));
  again.addEventListener('click', () => run((who, signal) => start(who, signal, read().request)));
  check.addEventListener('click', () => run(follow));
  stop.addEventListener('click', () => waiting?.abort());

  busy(false);
  again.style.display = 'none';
  // An unfinished job is picked up again by itself when the key is still here.
  if (saved.topic && !saved.done) {
    box.open = true;
    if (saved.stage) showStage(saved.stage);
    if (key.value && saved.relay && saved.user) {
      panel.open.click();
      status.textContent = t('Reconnecting to your job…');
      run(follow, true);
    } else {
      panel.open.textContent = `🎬 ${t('Topic Video (job waiting)')}`;
      status.textContent = t('A video about "{0}" is unfinished. Enter your Kaggle key and press "Check my job": it carries on from where it was.', saved.topic);
    }
  } else if (saved.topic) {
    status.textContent = t('Last topic: "{0}". Press "Check my job" to fetch it again.', saved.topic);
  }
})(globalThis);
