(function (root) {
  'use strict';

  const words = {
    heading: ['Scene transitions', 'Transiciones de escena', 'Sceneovergange'],
    join: ['Join', 'Unión', 'Klip'],
    type: ['Transition', 'Transición', 'Overgang'],
    cut: ['Hard cut', 'Corte directo', 'Hårdt klip'],
    fade: ['Fade', 'Fundido', 'Overtoning'],
    wipe: ['Directional wipe', 'Barrido direccional', 'Retningsbestemt overgang'],
    shape: ['Shape reveal', 'Revelado con forma', 'Formafsløring'],
    match: ['Match cut', 'Corte por continuidad', 'Matchklip'],
    occlusion: ['Occlusion wipe', 'Barrido por oclusión', 'Okklusionsovergang'],
    smear: ['Whip smear', 'Barrido con estela', 'Pisk med slør'],
    silhouette: ['Silhouette cut', 'Corte a silueta', 'Silhuetklip'],
    shared: ['Shared transform', 'Transformación compartida', 'Delt transformation'],
    overlap: ['Overlap (frames)', 'Solapamiento (fotogramas)', 'Overlap (billeder)'],
    duration: ['Ease duration (frames)', 'Duración de curva (fotogramas)', 'Kurvevarighed (billeder)'],
    pre: ['Pre-roll (frames)', 'Prerrodaje (fotogramas)', 'Forløb før (billeder)'],
    post: ['Post-roll (frames)', 'Posrodaje (fotogramas)', 'Forløb efter (billeder)'],
    ease: ['Easing', 'Curva', 'Bevægelseskurve'],
    direction: ['Direction', 'Dirección', 'Retning'],
    mask: ['Mask', 'Máscara', 'Maske'],
    image: ['PNG or SVG matte', 'Mate PNG o SVG', 'PNG- eller SVG-maske'],
    beat: ['Storyboard beat', 'Momento narrativo', 'Dramaturgisk slag'],
    clearText: ['Hide titles during the reveal', 'Ocultar títulos durante el revelado', 'Skjul titler under afsløringen'],
    scrub: ['Scrub join', 'Explorar unión', 'Gennemse overgang'],
    from: ['Outgoing', 'Salida', 'Udgående'],
    to: ['Incoming', 'Entrada', 'Indgående'],
    owner: ['Prop ownership', 'Propiedad del objeto', 'Rekvisittens ejer'],
    sharedId: ['Shared ID', 'ID compartido', 'Delt ID'],
    x: ['Horizontal position', 'Posición horizontal', 'Vandret position'],
    y: ['Camera line / height', 'Línea de cámara / altura', 'Kameralinje / højde'],
    scale: ['Subject scale', 'Escala del sujeto', 'Motivets størrelse'],
    angle: ['Rotation', 'Rotación', 'Rotation'],
    brightness: ['Brightness', 'Brillo', 'Lysstyrke'],
    gaze: ['Gaze direction', 'Dirección de mirada', 'Blikretning'],
    sync: ['Audio beds stay in place. Linked cues follow their scene.', 'Las pistas conservan su posición. Los efectos vinculados siguen su escena.', 'Lydspor bliver liggende. Knyttede lyde følger scenen.'],
    linear: ['Linear', 'Lineal', 'Lineær'],
    bezier: ['Smooth', 'Suave', 'Blød'],
    easeOutExpo: ['Ease out', 'Desacelerar', 'Brems'],
    right: ['Right', 'Derecha', 'Højre'], left: ['Left', 'Izquierda', 'Venstre'],
    up: ['Up', 'Arriba', 'Op'], down: ['Down', 'Abajo', 'Ned'],
    rounded: ['Rounded', 'Redondeada', 'Afrundet'],
    gradient: ['Gradient', 'Degradado', 'Gradient'],
    auto: ['At midpoint', 'En el punto medio', 'Ved midten'],
    outgoing: ['Outgoing', 'Salida', 'Udgående'], incoming: ['Incoming', 'Entrada', 'Indgående'],
    preset: ['Story preset', 'Ajuste narrativo', 'Fortælleindstilling'],
    custom: ['Custom', 'Personalizado', 'Brugerdefineret'],
    punchline: ['Comedy reaction', 'Reacción cómica', 'Komisk reaktion'],
    heldReveal: ['Suspense reveal', 'Revelación de suspenso', 'Spændingsafsløring'],
    whipAway: ['Sudden retreat', 'Retirada repentina', 'Pludselig retræte'],
    matteError: ['Could not read the matte.', 'No se pudo leer el mate.', 'Masken kunne ikke læses.']
  };

  const presets = {
    punchline: { type: 'shared', overlap: 20, duration: 20, pre: 0, post: 0, ease: 'bezier' },
    heldReveal: { type: 'silhouette', overlap: 11, duration: 11, pre: 0, post: 0, ease: 'linear' },
    whipAway: { type: 'smear', overlap: 8, duration: 8, pre: 0, post: 0, ease: 'linear', direction: 'left' }
  };

  function decodeMatte(join, bytes) {
    if (root.StudioMaskEngine.hasImage(join)) return Promise.resolve();
    if (!bytes || !['image/png', 'image/svg+xml'].includes(join.matteType)) return Promise.resolve();
    const url = URL.createObjectURL(new Blob([bytes], { type: join.matteType }));
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => {
        URL.revokeObjectURL(url);
        root.StudioMaskEngine.setImage(join, image);
        resolve();
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Invalid image matte'));
      };
      image.src = url;
    });
  }

  class TransitionEditor {
    constructor(app) {
      this.app = app;
      this.host = document.getElementById('cs-transition-editor');
      if (!this.host) return;
      this.language = Math.max(0, ['en', 'es', 'da'].indexOf(document.documentElement.lang.slice(0, 2)));
      this.index = 1;
      this.summary = document.createElement('summary');
      this.summary.textContent = this.label('heading');
      this.controls = document.createElement('div');
      this.controls.className = 'cs-transition-controls';
      this.host.append(this.summary, this.controls);
    }

    label(key) {
      return words[key]?.[this.language] || key;
    }

    async restore() {
      for (const join of this.app.project.transitions || []) {
        await decodeMatte(join, this.app.assetBlobs.get(join.matteId));
      }
    }

    sync() {
      if (!this.host) return;
      const shots = this.app.project.shots || [];
      this.host.hidden = this.app.currentMode !== 'video' || shots.length < 2;
      if (this.host.hidden) return;
      const index = Math.max(1, Math.min(this.index, shots.length - 1));
      const from = shots[index - 1];
      const to = shots[index];
      const project = this.app.project;
      const engine = root.StudioTransitionEngine;
      const existing = engine.between(project, from, to);
      const join = existing || { from: from.id, to: to.id, type: 'cut', overlap: 18, duration: 18, pre: 0, post: 0 };
      const body = this.controls;
      body.replaceChildren();
      const field = (key, value, change, settings = {}, parent = body) => {
        const label = document.createElement('label');
        label.append(this.label(key));
        const el = document.createElement(settings.choices ? 'select' : 'input');
        el.id = 'cs-transition-' + settings.prefix + key;
        if (settings.choices) {
          for (const [id, text] of settings.choices) el.add(new Option(text, id));
        } else {
          for (const [name, attribute] of Object.entries(settings)) if (name !== 'prefix') el[name] = attribute;
        }
        if (el.type === 'checkbox') el.checked = Boolean(value);
        else if (el.type !== 'file') el.value = value ?? '';
        el.addEventListener(el.type === 'range' ? 'input' : 'change', () => change(el));
        label.append(el);
        parent.append(label);
        return el;
      };
      const save = () => {
        if (!Array.isArray(project.transitions)) project.transitions = [];
        if (!project.transitions.includes(join)) project.transitions.push(join);
        this.app.retimeTransitions();
        this.app.updateTimelineTracks(false);
        updateTiming();
        this.app.render();
      };
      field('join', index, el => { this.index = Number(el.value); this.sync(); }, {
        prefix: '', choices: shots.slice(1).map((shot, i) => [i + 1, shots[i].title + ' → ' + shot.title])
      });
      const choices = (key, options, fallback) => field(key, join[key] || fallback, el => {
        join[key] = el.value;
        save();
      }, { prefix: '', choices: options.map(name => [name, this.label(name)]) });
      field('preset', join.preset || 'custom', el => {
        Object.assign(join, presets[el.value], { preset: el.value });
        save();
        this.sync();
      }, { prefix: '', choices: ['custom', ...Object.keys(presets)].map(name => [name, this.label(name)]) });
      choices('type', engine.types, 'cut');
      choices('direction', ['right', 'left', 'down', 'up'], 'right');
      choices('mask', ['rounded', 'gradient', 'image'], 'rounded');
      choices('ease', ['linear', 'bezier', 'easeOutExpo'], 'linear');
      choices('owner', ['auto', 'outgoing', 'incoming'], 'auto');
      field('clearText', join.clearText, el => { join.clearText = el.checked; save(); }, { prefix: '', type: 'checkbox' });
      for (const key of ['overlap', 'duration', 'pre', 'post']) {
        field(key, join[key] || 0, el => {
          join[key] = Math.max(0, Math.min(900, el.valueAsNumber || 0));
          save();
        }, { prefix: '', type: 'number', min: 0, max: 900, step: 1 });
      }
      field('beat', join.beat, el => { join.beat = el.value.slice(0, 160); save(); }, { prefix: '', maxLength: 160 });
      const status = document.createElement('output');
      const effectiveOverlap = () => Math.max(0, from.startFrame + from.durationFrames - to.startFrame);
      const overlap = effectiveOverlap();
      status.setAttribute('aria-live', 'polite');
      field('image', '', async el => {
        const file = el.files[0];
        if (!file || file.size > 8 * 1024 * 1024 || !['image/png', 'image/svg+xml'].includes(file.type)) return;
        const bytes = new Uint8Array(await file.arrayBuffer());
        const candidate = { matteType: file.type };
        try {
          if (file.type === 'image/svg+xml') this.app.archive._auditHostilePayload(file.name, new TextDecoder().decode(bytes));
          const digest = await crypto.subtle.digest('SHA-256', bytes);
          const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
          const matteId = 'sha256:' + hash;
          await decodeMatte(candidate, bytes);
          if (this.app.project !== project || el.files[0] !== file) return;
          root.StudioMaskEngine.copyImage(candidate, join);
          project.assets ||= [];
          Object.assign(join, { mask: 'image', matteId, matteType: file.type });
          this.app.assetBlobs.set(matteId, bytes);
          if (!project.assets.some(asset => asset.id === matteId)) {
            project.assets.push({ id: matteId, mimeType: file.type, originalFileName: file.name,
              sizeBytes: bytes.length, source: 'imported', storageRef: 'assets/' + hash + (file.type === 'image/png' ? '.png' : '.svg') });
          }
          save();
          this.sync();
        } catch {
          status.textContent = this.label('matteError');
        }
      }, { prefix: '', type: 'file', accept: 'image/png,image/svg+xml' });
      const scrub = field('scrub', Math.min(this.app.currentFrame, to.startFrame + overlap + 10), el => {
        this.app.seekFrame(Number(el.value), { preserveShot: true });
      }, { prefix: '', type: 'range', min: Math.max(0, to.startFrame - 10),
        max: Math.min(project.totalFrames - 1, to.startFrame + overlap + 10), step: 1 });
      scrub.setAttribute('aria-label', this.label('scrub'));
      const updateTiming = () => {
        const applied = effectiveOverlap();
        scrub.min = Math.max(0, to.startFrame - 10);
        scrub.max = Math.min(project.totalFrames - 1, to.startFrame + applied + 10);
        status.textContent = `${applied} f · ${(project.totalFrames / project.fps).toFixed(2)} s · ${this.label('sync')}`;
      };
      updateTiming();
      body.append(status);
      for (const [side, shot] of [['from', from], ['to', to]]) {
        const group = document.createElement('fieldset');
        const legend = document.createElement('legend');
        legend.textContent = this.label(side);
        group.append(legend);
        const data = shot.customData?.sharedProp || {};
        const update = (key, value) => {
          shot.customData ||= {};
          shot.customData.sharedProp = { ...shot.customData.sharedProp, [key]: value };
          save();
        };
        field('sharedId', data.sharedId, el => update('sharedId', el.value.trim()), { prefix: side + '-', maxLength: 64 }, group);
        for (const [key, fallback, min, max, step] of [
          ['x', .72, .15, .85, .01], ['y', .48, .15, .85, .01], ['scale', .13, .04, .28, .01],
          ['angle', 0, -180, 180, 1], ['brightness', 1, .35, 1.5, .01], ['gaze', 0, -1, 1, .1]
        ]) {
          const current = key === 'gaze' ? shot.customData?.continuityGaze : data[key];
          field(key, current ?? fallback, el => {
            if (!Number.isFinite(el.valueAsNumber)) return;
            const value = Math.max(min, Math.min(max, el.valueAsNumber));
            if (key !== 'gaze') return update(key, value);
            shot.customData ||= {};
            shot.customData.continuityGaze = value;
            save();
          }, { prefix: side + '-', type: 'number', min, max, step }, group);
        }
        body.append(group);
      }
    }
  }

  root.StudioTransitionEditor = TransitionEditor;
})(window);
