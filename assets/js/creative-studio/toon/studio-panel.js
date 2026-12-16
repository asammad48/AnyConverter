/**
 * "Animated Short" window in the Creative Studio: paste a script, check the
 * staging chosen for each line, generate the voice, preview and export as
 * 1080 x 1920, 30 fps video.
 */
(function (root) {
  'use strict';

  const header = document.querySelector('.cs-header-right');
  const example = root.StudioToonProofStory;
  const Planner = root.StudioToonPlanner;
  if (!header || !example || !Planner) return;
  const { PLACES, FRAMINGS, TRAINS, problem } = root.StudioToonShots;

  const element = (tag, properties = {}, style = '') => {
    const node = Object.assign(document.createElement(tag), properties);
    node.style.cssText = style;
    return node;
  };
  const button = (id, label, className = 'cs-btn') => element('button', { type: 'button', id, className, textContent: label });
  const field = 'background:var(--cs-bg,#0b1220);color:inherit;border:1px solid var(--cs-border);border-radius:6px;font:inherit';

  const open = button('cs-btn-toon', { es: '🎭 Corto animado (en inglés)', da: '🎭 Animeret kortfilm (på engelsk)' }[document.documentElement.lang.slice(0, 2)] || '🎭 Animated Short');
  header.prepend(open);

  const dialog = element('dialog', { id: 'cs-toon-dialog' },
    'margin:auto;width:min(980px,96vw);max-height:94vh;padding:16px;border:1px solid var(--cs-border);border-radius:12px;background:var(--cs-bg-panel,#111827);color:var(--cs-text,#f3f4f6);overflow:auto');
  dialog.setAttribute('aria-labelledby', 'cs-toon-title');
  const title = element('h2', { id: 'cs-toon-title', textContent: 'Animated Short' }, 'font-size:16px;margin:0');
  const close = button('cs-toon-close', 'Close');
  const top = element('div', {}, 'display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px');
  top.append(title, close);

  /* Left side: the script and the choices made from it. */
  const editor = element('fieldset', {}, 'flex:1 1 430px;min-width:0;border:0;margin:0;padding:0');
  const note = element('p', {
    textContent: 'English voice-over, up to 60 seconds. One character (Mabel) and one world (a railway) are available so far.'
  }, 'font-size:12px;margin:0 0 8px;opacity:0.8');
  const label = element('label', { htmlFor: 'cs-toon-script', textContent: 'Your script' }, 'display:block;font-size:12px;font-weight:600;margin-bottom:4px');
  const input = element('textarea', { id: 'cs-toon-script', rows: 8, maxLength: 2000, placeholder: 'Paste your script here. One idea per sentence works best.' },
    `${field};width:100%;box-sizing:border-box;padding:8px;font-size:13px;resize:vertical`);
  const length = element('p', { id: 'cs-toon-length' }, 'font-size:12px;margin:4px 0 8px;min-height:1.3em;opacity:0.85');
  const actions = element('div', {}, 'display:flex;gap:8px;flex-wrap:wrap');
  const planButton = button('cs-toon-plan', 'Plan shots', 'cs-btn cs-btn-primary');
  const exampleButton = button('cs-toon-example', 'Load example');
  actions.append(planButton, exampleButton);
  const missingBox = element('div', { id: 'cs-toon-missing' });
  const list = element('ol', { id: 'cs-toon-beats' }, 'list-style:none;margin:10px 0 0;padding:0');
  editor.append(note, label, input, length, actions, missingBox, list);

  /* Right side: preview and export. */
  const viewer = element('div', {}, 'flex:0 1 300px;margin:0 auto;position:sticky;top:0;align-self:flex-start');
  const stage = element('canvas', { id: 'cs-toon-canvas', width: 1080, height: 1920 },
    'display:block;margin:0 auto;height:min(58vh,640px);aspect-ratio:9/16;background:#000;border-radius:8px');
  stage.setAttribute('role', 'img');
  stage.setAttribute('aria-label', 'Animated short preview');
  const scrubber = element('input', { type: 'range', id: 'cs-toon-scrubber', min: 0, max: 1, value: 0, disabled: true }, 'width:100%;margin:10px 0');
  scrubber.setAttribute('aria-label', 'Preview position');
  const row = element('div', {}, 'display:flex;gap:8px;flex-wrap:wrap');
  const build = button('cs-toon-build', 'Generate voice and preview', 'cs-btn cs-btn-primary');
  const play = button('cs-toon-play', '▶️ Play');
  const render = button('cs-toon-export', 'Export 1080×1920 video');
  const cancel = button('cs-toon-cancel', 'Cancel');
  // The studio's button style overrides [hidden], so visibility is set directly.
  cancel.style.display = 'none';
  row.append(build, play, render, cancel);
  const status = element('p', { id: 'cs-toon-status' }, 'font-size:12px;margin:10px 0 0;min-height:1.4em');
  status.setAttribute('role', 'status');
  const download = element('a', { id: 'cs-toon-download', textContent: 'Download video' }, 'display:none;margin-top:6px');
  viewer.append(stage, scrubber, row, status, download);

  const columns = element('div', {}, 'display:flex;gap:16px;flex-wrap:wrap');
  columns.append(editor, viewer);
  const rules = element('style', {
    textContent: '#cs-toon-dialog label,#cs-toon-dialog select{color:inherit}#cs-toon-dialog button:disabled{opacity:.45;cursor:default}'
  });
  dialog.append(rules, top, columns);
  document.body.append(dialog);

  const screen = stage.getContext('2d');
  const voices = new Map();
  let plan = null, film = null, current = false, working = false;
  let controller = null, adapter = null, playing = null, videoUrl = null;

  /* ------------------------------------------------------------- choices */

  const pending = () => (plan ? plan.missing.filter(item => !plan.answers[item.key]) : []);

  /** The planner's choices, then answers about missing things, then the user's own edits. */
  function effective() {
    const beats = Planner.apply(plan.beats, plan.missing, plan.answers);
    return beats.map(beat => {
      const edit = plan.edits.get(beat.line) || {};
      const out = { ...beat };
      for (const key of ['place', 'framing', 'camera', 'train', 'mood']) if (edit[key]) out[key] = edit[key];
      if (edit.show === 'none') out.actors = [];
      else {
        let cast = out.actors[0];
        if (!cast && edit.show === 'mabel') cast = { id: 'mabel', action: 'idle', expression: 'calm', prop: 'none' };
        out.actors = cast ? [{ ...cast, ...Object.fromEntries(['action', 'expression', 'prop'].filter(k => edit[k]).map(k => [k, edit[k]])) }] : [];
      }
      if (edit.effects) out.effects = edit.effects.split('+').filter(effect => effect !== 'none');
      out.notes = [];
      // Keep the shot possible, and say what had to change.
      if (!PLACES[out.place].trains.includes(out.train)) {
        out.notes.push(`${problem(out)} The train is left out of this line.`);
        out.train = 'none';
      }
      if (FRAMINGS[out.framing].train && out.train === 'none') {
        out.notes.push(`${problem(out)} A medium shot is used.`);
        out.framing = 'medium';
      }
      return out;
    });
  }

  const story = beats => ({ title: beats[0].line, voice: example.voice, beats });

  const OPTIONS = [
    ['place', 'Place', () => Object.entries(PLACES).map(([id, p]) => [id, p.label]), b => b.place],
    ['framing', 'Framing', b => Object.entries(FRAMINGS).filter(([, f]) => !f.train || b.train !== 'none').map(([id, f]) => [id, f.label]), b => b.framing],
    ['camera', 'Camera', () => [['push-in', 'Push in'], ['track', 'Move sideways']], b => b.camera],
    ['show', 'Character', () => [['mabel', 'Mabel'], ['none', 'No one']], b => (b.actors.length ? 'mabel' : 'none')],
    ['action', 'Action', () => [['idle', 'Stand'], ['run', 'Run'], ['point', 'Point'], ['swing', 'Wave / swing'], ['wave', 'Say hello'], ['think', 'Think'], ['cheer', 'Cheer'], ['shrug', 'Shrug']], b => b.actors[0]?.action],
    ['expression', 'Expression', () => [['calm', 'Calm'], ['shocked', 'Shocked'], ['determined', 'Determined'], ['happy', 'Happy'], ['curious', 'Curious']], b => b.actors[0]?.expression],
    ['prop', 'Holding', () => [['lantern', 'Lantern'], ['none', 'Nothing']], b => b.actors[0]?.prop],
    ['train', 'Train', b => PLACES[b.place].trains.map(id => [id, TRAINS[id]]), b => b.train],
    ['mood', 'Light', () => [['golden', 'Daytime'], ['dusk', 'Dusk']], b => b.mood],
    ['effects', 'Effects', () => [['none', 'None'], ['shake', 'Camera shake'], ['sparks', 'Sparks'], ['sparks+shake', 'Sparks and shake']],
      b => ['sparks', 'shake'].filter(e => b.effects.includes(e)).join('+') || 'none']
  ];

  function select(id, options, value, onChange, name) {
    const node = element('select', { id }, `${field};width:100%;font-size:12px;padding:3px`);
    node.setAttribute('aria-label', name);
    node.append(...options.map(([key, text]) => element('option', { value: key, textContent: text })));
    node.value = value;
    node.addEventListener('change', () => onChange(node.value));
    return node;
  }

  function showMissing() {
    missingBox.replaceChildren();
    if (!plan?.missing.length) return;
    const box = element('div', {}, 'border:1px solid #d9a441;border-radius:8px;padding:10px;margin-top:10px');
    box.append(element('p', { textContent: 'Your script mentions things that cannot be drawn yet. Choose what to show for each:' }, 'font-size:12px;margin:0 0 6px;font-weight:600'));
    plan.missing.forEach((item, i) => {
      const lines = item.beats.map(beat => beat + 1).join(', ');
      const wrap = element('label', {}, 'display:grid;grid-template-columns:1fr 1fr;gap:8px;align-items:center;font-size:12px;margin-top:6px');
      wrap.append(
        element('span', { textContent: `No ${item.label} "${item.words.join('", "')}" (line ${lines})` }),
        select(`cs-toon-missing-${i}`, [['', 'Choose…'], ...item.choices.map(c => [c.id, c.closest ? `${c.label} (closest)` : c.label])],
          plan.answers[item.key] || '', value => {
            plan.answers[item.key] = value;
            const patch = item.choices.find(c => c.id === value)?.patch || {};
            // A new answer replaces earlier hand edits of the same settings.
            for (const index of item.beats) {
              const edit = plan.edits.get(plan.beats[index].line);
              if (edit) for (const key of Object.keys(patch)) delete edit[key === 'actor' ? 'show' : key];
            }
            changed();
          }, `Replacement for ${item.words[0]}`));
      box.append(wrap);
    });
    if (pending().length) {
      const all = button('cs-toon-closest', 'Use every closest match');
      all.style.marginTop = '8px';
      all.addEventListener('click', () => {
        for (const item of pending()) plan.answers[item.key] = item.choices.find(c => c.closest).id;
        changed();
      });
      box.append(all);
    }
    missingBox.append(box);
  }

  function showBeats() {
    const focused = document.activeElement?.id;
    list.replaceChildren();
    if (!plan) return;
    effective().forEach((beat, i) => {
      const card = element('li', {}, 'border:1px solid var(--cs-border);border-radius:8px;padding:8px;margin-top:8px');
      const head = element('div', {}, 'display:flex;gap:8px;align-items:flex-start;justify-content:space-between');
      const look = button(`cs-toon-view-${i}`, 'View');
      look.disabled = !current;
      look.setAttribute('aria-label', `View line ${i + 1} in the preview`);
      look.addEventListener('click', () => {
        stop();
        const cut = film.beats[i];
        show(Math.round(cut.from + (cut.to - cut.from) * 0.55));
      });
      head.append(element('strong', { textContent: `${i + 1}. ${beat.line}` }, 'font-size:12px'), look);
      const grid = element('div', {}, 'display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:6px;margin-top:6px');
      for (const [key, name, options, value] of OPTIONS) {
        if (['action', 'expression', 'prop'].includes(key) && !beat.actors.length) continue;
        const wrap = element('label', {}, 'font-size:11px;opacity:0.95');
        wrap.append(element('span', { textContent: name }, 'display:block;opacity:0.7'),
          select(`cs-toon-${key}-${i}`, options(beat), value(beat), picked => {
            plan.edits.set(beat.line, { ...plan.edits.get(beat.line), [key]: picked });
            changed();
          }, `${name} for line ${i + 1}`));
        grid.append(wrap);
      }
      card.append(head, grid);
      for (const text of beat.notes) card.append(element('p', { textContent: text }, 'font-size:11px;margin:6px 0 0;color:#e8b75a'));
      list.append(card);
    });
    if (focused) document.getElementById(focused)?.focus();
  }

  /** Re-cuts the film after a change, without speaking the lines again. */
  function changed() {
    stop();
    download.style.display = 'none';
    current = false;
    if (!pending().length) {
      const beats = effective();
      if (film && beats.every(beat => voices.has(beat.line))) {
        try {
          const frame = Number(scrubber.value);
          film.update(story(beats), beats.map(beat => voices.get(beat.line)));
          current = true;
          ready(frame);
        } catch (error) {
          status.textContent = error.message;
        }
      }
    }
    if (!current) status.textContent = pending().length ? `Answer the ${pending().length} question(s) about missing things first.` : 'Generate the voice to preview.';
    showMissing();
    showBeats();
    busy(false);
  }

  function ready(frame) {
    scrubber.max = film.frames - 1;
    show(Math.min(frame, film.frames - 1));
    status.textContent = `Ready: ${film.seconds.toFixed(1)} s video.`;
  }

  function makePlan() {
    const script = input.value;
    try {
      const next = Planner.plan(script);
      // Hand edits stay with lines that did not change.
      plan = { ...next, script, answers: plan?.answers || {}, edits: plan?.edits || new Map() };
      changed();
      status.textContent = pending().length
        ? `Answer the ${pending().length} question(s) about missing things first.`
        : current ? status.textContent : `Planned ${plan.beats.length} shots. Check them, then generate the voice.`;
    } catch (error) {
      plan = null;
      current = false;
      showMissing();
      showBeats();
      busy(false);
      status.textContent = error.message;
    }
    measure();
  }

  function measure() {
    const script = input.value.trim();
    if (!script) { length.textContent = ''; return; }
    const error = Planner.check(script);
    const stale = plan && plan.script !== input.value ? ' The script changed: press "Plan shots" again.' : '';
    length.textContent = error || `About ${Math.round(Planner.estimateSeconds(script))} s of ${Planner.MAX_SECONDS} s.${stale}`;
  }

  /* ------------------------------------------------------------- preview */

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
    play.textContent = '▶️ Play';
  }

  /** Playback follows the audio clock and drops preview frames if drawing is slow. */
  function start() {
    const context = new AudioContext({ sampleRate: 48000 });
    const buffer = context.createBuffer(1, film.audio.length, 48000);
    buffer.copyToChannel(film.audio, 0);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    let from = Number(scrubber.value);
    if (from >= film.frames - 1) from = 0;
    source.start(0, from / film.fps);
    const began = context.currentTime;
    playing = { context, source, request: 0 };
    play.textContent = '⏸ Pause';
    const tick = () => {
      const frame = from + Math.floor((context.currentTime - began) * film.fps);
      if (frame >= film.frames) { show(film.frames - 1); stop(); return; }
      show(frame);
      playing.request = requestAnimationFrame(tick);
    };
    tick();
  }

  function busy(on) {
    working = on;
    editor.disabled = on;
    build.disabled = on || !plan || plan.script !== input.value || current || pending().length > 0;
    play.disabled = render.disabled = scrubber.disabled = on || !current;
    cancel.style.display = on ? '' : 'none';
    close.disabled = on;
  }

  async function prepare() {
    controller = new AbortController();
    busy(true);
    try {
      const beats = effective();
      status.textContent = 'Loading the voice model…';
      await root.StudioKokoroTTS.load({ signal: controller.signal });
      for (const [i, beat] of beats.entries()) {
        if (voices.has(beat.line)) continue;
        status.textContent = `Speaking line ${i + 1} of ${beats.length}…`;
        voices.set(beat.line, await root.StudioKokoroTTS.speak(beat.line, { voice: example.voice, signal: controller.signal }));
      }
      status.textContent = 'Building the scene…';
      await new Promise(resolve => setTimeout(resolve, 30));
      const spoken = beats.map(beat => voices.get(beat.line));
      if (film) film.update(story(beats), spoken);
      else film = root.StudioToonDirector.createFilm(story(beats), spoken);
      current = true;
      ready(0);
    } catch (error) {
      status.textContent = error.name === 'AbortError' ? 'Cancelled.' : `Could not build the short: ${error.message}`;
    } finally {
      busy(false);
      showBeats();
    }
  }

  async function exportVideo() {
    stop();
    busy(true);
    download.style.display = 'none';
    const started = performance.now();
    try {
      adapter = new root.NativeCanvasRenderAdapter();
      const result = await adapter.render({ canvas: { width: film.width, height: film.height }, shots: [], audioClips: [] }, {
        width: film.width, height: film.height, fps: film.fps, durationSeconds: film.seconds,
        getAudioSamples: film.getAudioSamples,
        onRenderFrame: (context, frame) => {
          const picture = film.renderFrame(frame);
          context.drawImage(picture, 0, 0);
          if (frame % 15 === 0) screen.drawImage(picture, 0, 0);
        }
      }, progress => { status.textContent = `Rendering ${progress.percent}%`; });
      if (!result.success) {
        status.textContent = 'Export cancelled.';
        return;
      }
      if (!result.frameAccurate) throw new Error('This browser cannot export frame-accurate video. Use a current Chrome or Edge.');
      const seconds = (performance.now() - started) / 1000;
      if (videoUrl) URL.revokeObjectURL(videoUrl);
      videoUrl = result.videoUrl;
      download.href = videoUrl;
      const slug = plan.beats[0].line.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').split('-').slice(0, 6).join('-');
      download.download = `${slug || 'animated-short'}-1080x1920.webm`;
      download.style.display = 'inline-block';
      status.textContent = `Exported ${result.totalFrames} frames in ${seconds.toFixed(0)} s.`;
    } catch (error) {
      status.textContent = `Export failed: ${error.message}`;
    } finally {
      adapter = null;
      busy(false);
    }
  }

  open.addEventListener('click', () => dialog.showModal());
  input.addEventListener('input', () => { measure(); busy(false); });
  planButton.addEventListener('click', makePlan);
  exampleButton.addEventListener('click', () => {
    input.value = example.script;
    makePlan();
  });
  build.addEventListener('click', prepare);
  render.addEventListener('click', exportVideo);
  play.addEventListener('click', () => (playing ? stop() : start()));
  scrubber.addEventListener('input', () => { stop(); show(Number(scrubber.value)); });
  cancel.addEventListener('click', () => {
    controller?.abort();
    if (adapter) adapter.aborted = true;
  });
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', stop);
  dialog.addEventListener('cancel', event => { if (working) event.preventDefault(); });
  // The studio's keyboard shortcuts must not act while this window has focus.
  dialog.addEventListener('keydown', event => event.stopPropagation());
  busy(false);

  root.StudioToonPanel = { get film() { return film; } };
})(globalThis);
