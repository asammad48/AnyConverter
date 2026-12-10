/**
 * "Animated Short" window in the Creative Studio: generate the voice, preview
 * the film and export it as 1080 x 1920, 30 fps video.
 */
(function (root) {
  'use strict';

  const header = document.querySelector('.cs-header-right');
  const story = root.StudioToonProofStory;
  if (!header || !story) return;

  const element = (tag, properties = {}, style = '') => {
    const node = Object.assign(document.createElement(tag), properties);
    node.style.cssText = style;
    return node;
  };
  const button = (id, label, className = 'cs-btn') => element('button', { type: 'button', id, className, textContent: label });

  const open = button('cs-btn-toon', '🎭 Animated Short');
  header.prepend(open);

  const dialog = element('dialog', { id: 'cs-toon-dialog' },
    'margin:auto;width:min(440px,94vw);max-height:94vh;padding:16px;border:1px solid var(--cs-border);border-radius:12px;background:var(--cs-bg-panel,#111827);color:var(--cs-text,#f3f4f6);overflow:auto');
  dialog.setAttribute('aria-labelledby', 'cs-toon-title');
  const title = element('h2', { id: 'cs-toon-title', textContent: `Animated Short: ${story.title}` }, 'font-size:16px;margin:0 0 4px');
  const note = element('p', {
    textContent: 'A 30-second proof clip with English voice-over. The first run downloads the voice model (about 90 MB); everything else is made on this device.'
  }, 'font-size:12px;margin:0 0 10px;opacity:0.8');
  const stage = element('canvas', { id: 'cs-toon-canvas', width: 1080, height: 1920 },
    'display:block;margin:0 auto;height:min(52vh,640px);aspect-ratio:9/16;background:#000;border-radius:8px');
  stage.setAttribute('role', 'img');
  stage.setAttribute('aria-label', 'Animated short preview');
  const scrubber = element('input', { type: 'range', id: 'cs-toon-scrubber', min: 0, max: story.seconds * 30 - 1, value: 0, disabled: true }, 'width:100%;margin:10px 0');
  scrubber.setAttribute('aria-label', 'Preview position');
  const row = element('div', {}, 'display:flex;gap:8px;flex-wrap:wrap');
  const build = button('cs-toon-build', 'Generate voice', 'cs-btn cs-btn-primary');
  const play = button('cs-toon-play', '▶️ Play');
  const render = button('cs-toon-export', 'Export 1080×1920 video');
  const cancel = button('cs-toon-cancel', 'Cancel');
  const close = button('cs-toon-close', 'Close');
  play.disabled = render.disabled = true;
  // The studio's button style overrides [hidden], so visibility is set directly.
  cancel.style.display = 'none';
  row.append(build, play, render, cancel, close);
  const status = element('p', { id: 'cs-toon-status' }, 'font-size:12px;margin:10px 0 0;min-height:1.4em');
  status.setAttribute('role', 'status');
  const download = element('a', { id: 'cs-toon-download', textContent: 'Download video', hidden: true }, 'display:inline-block;margin-top:6px');
  dialog.append(title, note, stage, scrubber, row, status, download);
  document.body.append(dialog);

  const screen = stage.getContext('2d');
  let film = null, controller = null, adapter = null, playing = null, videoUrl = null;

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
    build.disabled = on || Boolean(film);
    play.disabled = render.disabled = scrubber.disabled = on || !film;
    cancel.style.display = on ? '' : 'none';
    close.disabled = on;
  }

  async function prepare() {
    controller = new AbortController();
    busy(true);
    try {
      status.textContent = 'Loading the voice model…';
      await root.StudioKokoroTTS.load({ signal: controller.signal });
      const voices = [];
      for (const [i, beat] of story.beats.entries()) {
        status.textContent = `Speaking line ${i + 1} of ${story.beats.length}…`;
        voices.push(await root.StudioKokoroTTS.speak(beat.line, { voice: story.voice, signal: controller.signal }));
      }
      status.textContent = 'Building the railway…';
      await new Promise(resolve => setTimeout(resolve, 30));
      film = root.StudioToonDirector.createFilm(story, voices);
      show(0);
      status.textContent = `Ready: ${film.seconds} s, narration ${film.spoken.toFixed(1)} s.`;
    } catch (error) {
      status.textContent = error.name === 'AbortError' ? 'Cancelled.' : `Could not build the short: ${error.message}`;
    } finally {
      busy(false);
    }
  }

  async function exportVideo() {
    stop();
    busy(true);
    download.hidden = true;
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
      download.download = 'somebody-has-to-look-1080x1920.webm';
      download.hidden = false;
      status.textContent = `Exported ${result.totalFrames} frames in ${seconds.toFixed(0)} s.`;
    } catch (error) {
      status.textContent = `Export failed: ${error.message}`;
    } finally {
      adapter = null;
      busy(false);
    }
  }

  open.addEventListener('click', () => dialog.showModal());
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
  dialog.addEventListener('cancel', event => { if (close.disabled) event.preventDefault(); });
  // The studio's keyboard shortcuts must not act while this window has focus.
  dialog.addEventListener('keydown', event => event.stopPropagation());

  root.StudioToonPanel = { get film() { return film; } };
})(globalThis);
