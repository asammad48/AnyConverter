/**
 * "Topic Video" window in the Creative Studio: open the folder a topic run
 * produced (stories.json and its pictures), change lines, voices and pictures,
 * preview, and export the video again. Everything stays in the browser.
 */
(function (root) {
  'use strict';

  const header = document.querySelector('.cs-header-right');
  const Film = root.StudioToonPictureFilm;
  const t = root.StudioToonText;
  if (!header || !Film || !t) return;

  const element = (tag, properties = {}, style = '') => {
    const node = Object.assign(document.createElement(tag), properties);
    node.style.cssText = style;
    return node;
  };
  const button = (id, label, className = 'cs-btn') => element('button', { type: 'button', id, className, textContent: label });
  const field = 'background:var(--cs-bg,#0b1220);color:inherit;border:1px solid var(--cs-border);border-radius:6px;font:inherit;font-size:12px;padding:4px';

  function select(id, options, value, onChange, label) {
    const node = element('select', { id }, field);
    for (const [key, text] of options) node.append(element('option', { value: key, textContent: text }));
    node.value = value;
    node.setAttribute('aria-label', label);
    node.addEventListener('change', () => onChange(node.value));
    return node;
  }

  const open = button('cs-btn-topic', `🎬 ${t('Topic Video')}`);
  header.prepend(open);

  const dialog = element('dialog', { id: 'cs-topic-dialog' },
    'margin:auto;width:min(980px,96vw);max-height:94vh;padding:16px;border:1px solid var(--cs-border);border-radius:12px;background:var(--cs-bg-panel,#111827);color:var(--cs-text,#f3f4f6);overflow:auto');
  dialog.setAttribute('aria-labelledby', 'cs-topic-title');
  const title = element('h2', { id: 'cs-topic-title', textContent: t('Topic Video') }, 'font-size:16px;margin:0');
  const close = button('cs-topic-close', t('Close'));
  const top = element('div', {}, 'display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px');
  top.append(title, close);

  const editor = element('fieldset', {}, 'flex:1 1 430px;min-width:0;border:0;margin:0;padding:0');
  const note = element('p', {
    textContent: t('Or select every file of an earlier run: stories.json and all its pictures. Files you pick are not uploaded.')
  }, 'font-size:12px;margin:0 0 8px;opacity:0.8');
  const files = element('input', { type: 'file', id: 'cs-topic-files', multiple: true, accept: '.json,.jpg,.jpeg,.png' }, 'font-size:12px');
  files.setAttribute('aria-label', t('Files of a topic run'));
  const settings = element('div', {}, 'display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;font-size:12px');
  const list = element('ol', { id: 'cs-topic-lines' }, 'list-style:none;margin:10px 0 0;padding:0');
  editor.append(note, files, settings, list);

  const viewer = element('div', {}, 'flex:0 1 300px;margin:0 auto;position:sticky;top:0;align-self:flex-start');
  const stage = element('canvas', { id: 'cs-topic-canvas', width: 1080, height: 1920 },
    'display:block;margin:0 auto;height:min(58vh,640px);aspect-ratio:9/16;background:#000;border-radius:8px');
  stage.setAttribute('role', 'img');
  stage.setAttribute('aria-label', t('Topic video preview'));
  const scrubber = element('input', { type: 'range', id: 'cs-topic-scrubber', min: 0, max: 1, value: 0 }, 'width:100%;margin:10px 0');
  scrubber.setAttribute('aria-label', t('Preview position'));
  const row = element('div', {}, 'display:flex;gap:8px;flex-wrap:wrap');
  const build = button('cs-topic-build', t('Generate voice and preview'), 'cs-btn cs-btn-primary');
  const play = button('cs-topic-play', `▶️ ${t('Play')}`);
  const render = button('cs-topic-export', t('Export video'));
  const cancel = button('cs-topic-cancel', t('Cancel'));
  const format = element('select', { id: 'cs-topic-format' }, field);
  format.setAttribute('aria-label', t('Video format'));
  format.append(element('option', { value: 'webm', textContent: 'WebM' }));
  // MP4 is offered only where this browser can really encode it.
  root.NativeCanvasRenderAdapter?.supportsMp4?.(1080, 1920, 30).then(supported => {
    if (!supported) return;
    format.prepend(element('option', { value: 'mp4', textContent: 'MP4 (H.264)' }));
    format.value = 'mp4';
  });
  row.append(build, play, format, render, cancel);
  const status = element('p', { id: 'cs-topic-status' }, 'font-size:12px;margin:10px 0 0;min-height:1.4em');
  status.setAttribute('role', 'status');
  const links = element('div', {}, 'display:flex;gap:12px;flex-wrap:wrap;margin-top:6px;font-size:12px');
  viewer.append(stage, scrubber, row, status, links);

  const columns = element('div', {}, 'display:flex;gap:16px;flex-wrap:wrap');
  columns.append(editor, viewer);
  const rules = element('style', {
    textContent: '#cs-topic-lines textarea{height:3.6em;min-height:0;margin:0}#cs-topic-dialog select{width:auto;height:auto;min-height:0;margin:0}'
      + '#cs-topic-dialog a,#cs-topic-dialog label{color:inherit}#cs-topic-dialog label{margin:0}#cs-topic-dialog button:disabled{opacity:.45;cursor:default}'
  });
  dialog.append(rules, top, columns);
  document.body.append(dialog);

  const screen = stage.getContext('2d');
  const voices = new Map();
  let pictures = new Map(), stories = [], story = null, film = null, playing = null, controller = null, working = false;
  let urls = [];

  function link(label, name, content, type) {
    const url = typeof content === 'string' && content.startsWith('blob:')
      ? content : URL.createObjectURL(new Blob([content], { type }));
    urls.push(url);
    links.append(element('a', { href: url, download: name, textContent: label }));
  }

  function clearLinks() {
    for (const url of urls) URL.revokeObjectURL(url);
    urls = [];
    links.replaceChildren();
  }

  function busy(on) {
    working = on;
    editor.disabled = on;
    build.disabled = on || !story;
    play.disabled = render.disabled = scrubber.disabled = on || !film;
    format.disabled = on;
    cancel.style.display = on ? '' : 'none';
    close.disabled = on;
  }

  /** Any change means the film has to be built again; spoken lines are kept. */
  function changed() {
    stop();
    film = null;
    clearLinks();
    if (story) link(t('Download edited stories.json'), 'stories.json', JSON.stringify(stories, null, 1), 'application/json');
    busy(false);
    status.textContent = story ? t('Generate the voice to preview.') : '';
  }

  function lineCard(beat, i) {
    const card = element('li', {}, 'border:1px solid var(--cs-border);border-radius:8px;padding:8px;margin-top:8px');
    const words = element('textarea', { id: `cs-topic-line-${i}`, rows: 2, value: beat.line, maxLength: 220 },
      `${field};width:100%;box-sizing:border-box;resize:vertical`);
    words.setAttribute('aria-label', t('Line {0}', i + 1));
    words.addEventListener('change', () => {
      beat.line = words.value.replace(/\s+/g, ' ').trim() || beat.line;
      words.value = beat.line;
      changed();
    });
    const row = element('div', {}, 'display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;align-items:center');
    const names = (story.cast || []).map(member => [member.name, member.name]);
    if (names.length > 1) {
      row.append(select(`cs-topic-speaker-${i}`, names, beat.speaker, value => { beat.speaker = value; changed(); }, t('Speaker of line {0}', i + 1)));
    }
    const kinds = [['talk', t('Characters')], ['insert', t('Close-up insert')]];
    if (beat.diagram) kinds.push(['diagram', t('Diagram')]);
    row.append(select(`cs-topic-kind-${i}`, kinds, beat.kind || 'talk', value => { beat.kind = value; changed(); }, t('Shot of line {0}', i + 1)));
    const swap = element('input', { type: 'file', id: `cs-topic-picture-${i}`, accept: '.jpg,.jpeg,.png' }, 'font-size:11px;max-width:190px');
    swap.setAttribute('aria-label', t('Replace the picture of line {0}', i + 1));
    swap.addEventListener('change', () => {
      const file = swap.files[0];
      if (!file) return;
      const name = `edited-${i}-${file.name}`;
      URL.revokeObjectURL(pictures.get(name));
      pictures.set(name, URL.createObjectURL(file));
      beat.image = name;
      changed();
    });
    const remove = button(`cs-topic-remove-${i}`, t('Remove'));
    remove.addEventListener('click', () => {
      if (story.beats.length < 2) return;
      story.beats.splice(i, 1);
      showStory();
      changed();
    });
    row.append(swap, remove);
    card.append(words, row);
    return card;
  }

  function showStory() {
    settings.replaceChildren();
    list.replaceChildren();
    if (!story) return;
    if (stories.length > 1) {
      settings.append(select('cs-topic-story', stories.map((s, i) => [String(i), s.title || s.topic]), String(stories.indexOf(story)),
        value => { story = stories[Number(value)]; showStory(); changed(); }, t('Video to edit')));
    }
    for (const [i, member] of (story.cast || []).entries()) {
      const wrap = element('label', { textContent: `${member.name}: ` });
      wrap.append(select(`cs-topic-voice-${i}`, [['female', t('Female voice')], ['male', t('Male voice')]],
        member.voice || (i === 1 ? 'male' : 'female'), value => { member.voice = value; changed(); }, t('Voice of {0}', member.name)));
      settings.append(wrap);
    }
    const sounds = {
      meadow: t('meadow'), water: t('water'), wind: t('wind'), city: t('city'), indoor: t('indoor'), night: t('night'), space: t('space')
    };
    const places = [['', t('No place sound')], ...root.StudioToonSound.AMBIENCES.map(a => [a, t('Sound: {0}', sounds[a] || a)])];
    settings.append(select('cs-topic-ambience', places, story.ambience || '', value => { story.ambience = value; changed(); }, t('Sound of the place')));
    story.beats.forEach((beat, i) => list.append(lineCard(beat, i)));
  }

  /** Turns a topic-bundle.json from Kaggle back into stories.json and its pictures. */
  function unpack(bundle) {
    const pictures = Object.entries(bundle.files || {}).map(([name, data]) =>
      new File([Uint8Array.from(atob(data), c => c.charCodeAt(0))], name, { type: 'image/jpeg' }));
    return [new File([JSON.stringify(bundle.stories)], 'stories.json', { type: 'application/json' }), ...pictures];
  }

  /** Loads a finished run: stories.json with its pictures, or the one bundle file. False while the window is busy. */
  async function load(chosen) {
    if (working) return false;
    try {
      const packed = chosen.find(file => /^topic-bundle.*\.json$/i.test(file.name));
      if (packed) chosen = unpack(JSON.parse(await packed.text()));
      const manifest = chosen.find(file => file.name === 'stories.json') || chosen.find(file => file.name.endsWith('.json'));
      if (!manifest) throw new Error(t('Select stories.json together with its pictures.'));
      const read = JSON.parse(await manifest.text());
      const usable = (Array.isArray(read) ? read : []).filter(s => !s.error && s.beats?.length
        && s.beats.every(beat => typeof beat.line === 'string' && typeof beat.image === 'string'));
      if (!usable.length) throw new Error(t('This file has no finished video script.'));
      for (const url of pictures.values()) URL.revokeObjectURL(url);
      pictures = new Map(chosen.filter(file => file !== manifest).map(file => [file.name, URL.createObjectURL(file)]));
      stories = usable;
      story = stories[0];
      // Speech of an earlier video is not needed any more, and it is large.
      voices.clear();
      const missing = story.beats.filter(beat => !pictures.has(beat.image)).length;
      showStory();
      changed();
      if (missing) status.textContent = t('{0} picture(s) are missing. Select all the .jpg files too.', missing);
      else {
        const warnings = story.warnings || [];
        if (warnings.length) status.textContent = t('Please check: {0}', warnings.join('; '));
      }
    } catch (error) {
      story = null;
      showStory();
      changed();
      status.textContent = error.message;
      return false;
    }
    return true;
  }

  files.addEventListener('change', () => load([...files.files]));

  function show(frame) {
    screen.drawImage(film.renderFrame(frame), 0, 0);
    scrubber.value = frame;
  }

  function stop() {
    if (!playing) return;
    cancelAnimationFrame(playing.request);
    playing.source.stop();
    playing.context.close();
    playing = null;
    play.textContent = `▶️ ${t('Play')}`;
  }

  /** Playback follows the audio clock and drops preview frames if drawing is slow. */
  function start() {
    const context = new AudioContext({ sampleRate: 48000 });
    const buffer = context.createBuffer(2, film.audio.length, 48000);
    const left = new Float32Array(film.audio.length), right = new Float32Array(film.audio.length);
    film.getAudioSamples(left, right, 0, film.audio.length);
    buffer.copyToChannel(left, 0);
    buffer.copyToChannel(right, 1);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    let from = Number(scrubber.value);
    if (from >= film.frames - 1) from = 0;
    source.start(0, from / film.fps);
    const began = context.currentTime;
    playing = { context, source, request: 0 };
    play.textContent = `⏸ ${t('Pause')}`;
    const tick = () => {
      const frame = from + Math.floor((context.currentTime - began) * film.fps);
      if (frame >= film.frames) { show(film.frames - 1); stop(); return; }
      show(frame);
      playing.request = requestAnimationFrame(tick);
    };
    tick();
  }

  /** Voices every line and builds the film. report(share) counts the lines spoken. */
  async function buildFilm(report) {
    controller = new AbortController();
    busy(true);
    try {
      status.textContent = t('Loading the pictures and the voice model…');
      const loaded = await Film.load(story, name => pictures.get(name) || '');
      // A graphics card speaks several times faster. Phones are spared the larger download.
      const device = navigator.gpu && !navigator.userAgentData?.mobile ? 'webgpu' : undefined;
      if (device) status.textContent = t('Loading the voice model. The first time is about 330 MB…');
      await root.StudioKokoroTTS.load({ signal: controller.signal, device });
      const spoken = [];
      for (const [i, beat] of story.beats.entries()) {
        const voice = Film.voiceFor(story, beat);
        const key = `${voice}|${beat.line}`;
        if (!voices.has(key)) {
          status.textContent = t('Speaking line {0} of {1}…', i + 1, story.beats.length);
          report?.(i / story.beats.length);
          voices.set(key, await root.StudioKokoroTTS.speak(beat.line, { voice, signal: controller.signal }));
        }
        spoken.push(voices.get(key));
      }
      status.textContent = t('Building the scene…');
      // Long films may run past the short-video limit.
      film = Film.createPictureFilm({ ...story, long: story.long || story.beats.length > 12 }, spoken, loaded.images, loaded.extras);
      scrubber.max = film.frames - 1;
      show(0);
      link(t('Download captions (SRT)'), 'captions.srt', Film.srt(film.beats), 'text/plain');
      status.textContent = t('Ready: {0} s video.', film.seconds.toLocaleString(document.documentElement.lang || 'en', { maximumFractionDigits: 1 }));
    } catch (error) {
      status.textContent = controller.signal.aborted ? t('Cancelled.') : t(error.message);
      film = null;
    }
    busy(false);
    return Boolean(film);
  }
  build.addEventListener('click', () => buildFilm());

  /** Returns { url, name } of the exported video, or null. */
  async function exportVideo(report) {
    stop();
    busy(true);
    const adapter = new root.NativeCanvasRenderAdapter();
    controller = new AbortController();
    controller.signal.addEventListener('abort', () => adapter.cancel());
    try {
      status.textContent = t('Exporting the video. This takes several minutes for a long one.');
      const container = format.value;
      const video = await adapter.render({ canvas: { width: film.width, height: film.height }, shots: [], audioClips: [] }, {
        container,
        width: film.width, height: film.height, fps: film.fps, durationSeconds: film.seconds,
        ...(film.seconds > 90 && { videoBitsPerSecond: 6000000 }),
        getAudioSamples: film.getAudioSamples,
        onProgress: progress => report?.(progress.percent / 100),
        onRenderFrame: (g, frame) => g.drawImage(film.renderFrame(frame), 0, 0)
      });
      if (!video.success) throw new Error(video.aborted ? t('Cancelled.') : t('This browser could not export the video.'));
      const slug = (story.title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'topic-video';
      const name = `${slug}.${container}`;
      link(t('Download video'), name, video.videoUrl);
      status.textContent = t('Exported.');
      busy(false);
      return { url: video.videoUrl, name };
    } catch (error) {
      status.textContent = controller.signal.aborted ? t('Cancelled.') : t(error.message);
    }
    busy(false);
    return null;
  }
  render.addEventListener('click', () => exportVideo());

  /** Voice, film, export and download in one go. report(share) runs from 0 to 1. */
  async function make(report) {
    if (working || !story) return false;
    if (!await buildFilm(share => report?.(share * 0.65))) return false;
    report?.(0.65);
    const video = await exportVideo(share => report?.(0.65 + share * 0.35));
    if (!video) return false;
    const download = element('a', { href: video.url, download: video.name });
    document.body.append(download);
    download.click();
    download.remove();
    report?.(1);
    return true;
  }

  play.addEventListener('click', () => (playing ? stop() : start()));
  scrubber.addEventListener('input', () => { stop(); if (film) show(Number(scrubber.value)); });
  cancel.addEventListener('click', () => controller?.abort());
  open.addEventListener('click', () => { dialog.showModal(); busy(working); });
  close.addEventListener('click', () => { stop(); dialog.close(); });
  dialog.addEventListener('cancel', event => { if (working) event.preventDefault(); else stop(); });
  busy(false);

  root.StudioToonTopicPanel = { dialog, columns, open, load, unpack, make, busy: () => working, cancel: () => controller?.abort() };
})(globalThis);
