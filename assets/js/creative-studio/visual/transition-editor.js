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
    smear: ['Soft-edge whip wipe', 'Barrido rápido de borde suave', 'Hurtig overgang med blød kant'],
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
    gaze: ['Continuity gaze (fallback)', 'Mirada de continuidad (alternativa)', 'Kontinuitetsblik (reserve)'],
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
    primitive: ['Native shape', 'Forma nativa', 'Indbygget form'],
    envelope: ['Envelope', 'Sobre', 'Kuvert'], key: ['Key', 'Llave', 'Nøgle'],
    disc: ['Disc', 'Disco', 'Skive'], tile: ['Rounded tile', 'Baldosa redondeada', 'Afrundet flise'],
    color: ['Color', 'Color', 'Farve'], opacity: ['Opacity', 'Opacidad', 'Opacitet'],
    element: ['Shared element', 'Elemento compartido', 'Delt element'],
    remove: ['Remove element', 'Eliminar elemento', 'Fjern element'],
    add: ['Add element', 'Añadir elemento', 'Tilføj element'],
    replaceUnavailable: ['This shot has no replaceable native prop.', 'El plano no tiene una utilería nativa sustituible.', 'Klippet har ingen indbygget rekvisit, der kan erstattes.'],
    replace: ['Replace the native motion prop', 'Sustituir el objeto animado nativo', 'Erstat den indbyggede bevægelige rekvisit'],
    entrance: ['Entrance start (frames, blank for none)', 'Inicio de entrada (fotogramas, vacío para ninguna)', 'Start på indgang (billeder, tom for ingen)'],
    duplicate: ['Each ID must be unique within a shot.', 'Cada ID debe ser único dentro del plano.', 'Hvert ID skal være unikt i klippet.'],
    restricted: ['Unavailable for this transition.', 'No disponible en esta transición.', 'Ikke tilgængelig for denne overgang.'],
    matteMissing: ['Image matte unavailable. Upload a replacement or explicitly choose Rounded or Gradient. Export is blocked.', 'Mate no disponible. Carga otro o elige Redondeada o Degradado. La exportación está bloqueada.', 'Billedmasken mangler. Upload en ny eller vælg Afrundet eller Gradient. Eksport er blokeret.'],
    matchHelp: ['Switch plates at the midpoint. Align the subject in both shots.', 'Cambia de plano en el punto medio. Alinea el sujeto en ambos planos.', 'Skift klip ved midten. Justér motivet i begge klip.'],
    silhouetteHelp: ['Cut to the silhouette after the authored hold.', 'Corta a la silueta después de la pausa.', 'Klip til silhuetten efter den indstillede pause.'],
    sharedHelp: ['Interpolate matching IDs while cutting between the scene plates.', 'Interpola IDs coincidentes al cambiar de plano.', 'Interpolér matchende ID’er, mens der klippes mellem scenerne.'],
    smearHelp: ['Directional wipe with a soft edge.', 'Barrido direccional con borde suave.', 'Retningsbestemt overgang med blød kant.'],
    matteError: ['Could not read the matte.', 'No se pudo leer el mate.', 'Masken kunne ikke læses.']
  };

  const presets = {
    punchline: { type: 'shared', overlap: 20, duration: 20, pre: 0, post: 0, ease: 'bezier' },
    heldReveal: { type: 'silhouette', overlap: 11, duration: 11, pre: 5, post: 0, ease: 'linear' },
    whipAway: { type: 'smear', overlap: 8, duration: 8, pre: 0, post: 0, ease: 'linear', direction: 'left' }
  };

  function validateSvg(text, archive) {
    archive._auditHostilePayload('matte.svg', text);
    if (/<!doctype|<!entity|<\?/i.test(text.replace(/^\s*<\?xml[^?]*\?>/i, ''))) throw new Error('Unsupported SVG declaration');
    const document = new DOMParser().parseFromString(text, 'image/svg+xml');
    if (document.documentElement.localName !== 'svg' || document.documentElement.namespaceURI !== 'http://www.w3.org/2000/svg' ||
        document.querySelector('parsererror')) throw new Error('Invalid SVG');
    for (const element of document.querySelectorAll('*')) {
      if (/^(script|foreignobject|style|iframe|object|animate.*|set)$/i.test(element.localName)) throw new Error('Active SVG content');
      for (const { localName, value } of element.attributes) {
        const urls = Array.from(value.matchAll(/url\s*\(\s*([^)]*)\)/gi));
        const external = urls.some(match => !match[1].trim().replace(/^["']|["']$/g, '').startsWith('#'));
        if (/^on/i.test(localName) || (localName === 'href' && !value.trim().startsWith('#')) ||
            /@import|\\/i.test(value) || external) throw new Error('External SVG references');
      }
    }
  }

  function decodeMatte(join, bytes, archive) {
    if (root.StudioMaskEngine.hasImage(join)) return Promise.resolve();
    if (!bytes || !['image/png', 'image/svg+xml'].includes(join.matteType)) throw new Error('Missing matte data');
    if (join.matteType === 'image/svg+xml') validateSvg(new TextDecoder().decode(bytes), archive);
    else {
      if (bytes.length < 24 || ![137, 80, 78, 71, 13, 10, 26, 10].every((value, i) => value === bytes[i])) {
        throw new Error('Invalid PNG matte');
      }
      const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      const width = header.getUint32(16);
      const height = header.getUint32(20);
      if (!width || !height || width * height > 16_777_216) throw new Error('Unsupported matte dimensions');
    }
    const url = URL.createObjectURL(new Blob([bytes], { type: join.matteType }));
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => {
        URL.revokeObjectURL(url);
        if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 16_777_216) {
          reject(new Error('Unsupported matte dimensions'));
          return;
        }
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
      this.elementIndex = new WeakMap();
      this.summary = document.createElement('summary');
      this.summary.textContent = this.label('heading');
      this.controls = document.createElement('div');
      this.controls.className = 'cs-transition-controls';
      this.host.append(this.summary, this.controls);
    }

    label(key) {
      return words[key]?.[this.language] || key;
    }

    async restore({ forExport = false, revealMissing = false } = {}) {
      for (const join of this.app.project.transitions || []) {
        if (!join || !root.StudioMaskEngine.requiresImage(join)) continue;
        try {
          await decodeMatte(join, this.app.assetBlobs.get(join.matteId), this.app.archive);
        } catch {
          const index = this.app.project.shots?.findIndex((shot, i, shots) => i > 0 &&
            shot.id === join.to && shots[i - 1].id === join.from);
          if (revealMissing && index > 0 && this.host) {
            this.index = index;
            this.host.open = true;
          }
          if (forExport && index > 0) throw new Error(this.label('matteMissing'));
        }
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
        if (key === 'type' || key === 'mask') this.sync();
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
      const clearText = field('clearText', join.clearText, el => { join.clearText = el.checked; save(); }, { prefix: '', type: 'checkbox' });
      for (const key of ['overlap', 'duration', 'pre', 'post']) {
        const timingField = field(key, join[key] || 0, el => {
          join[key] = Math.max(0, Math.min(900, el.valueAsNumber || 0));
          save();
        }, { prefix: '', type: 'number', min: 0, max: 900, step: 1 });
        timingField.disabled = join.type === 'cut' || (join.type === 'silhouette' && ['duration', 'post'].includes(key));
      }
      field('beat', join.beat, el => { join.beat = el.value.slice(0, 160); save(); }, { prefix: '', maxLength: 160 });
      const status = document.createElement('output');
      const effectiveOverlap = () => Math.max(0, from.startFrame + from.durationFrames - to.startFrame);
      const overlap = effectiveOverlap();
      status.setAttribute('aria-live', 'polite');
      const picker = field('image', '', async el => {
        const file = el.files[0];
        if (!file) return;
        if (file.size > 8 * 1024 * 1024 || !['image/png', 'image/svg+xml'].includes(file.type)) {
          status.textContent = this.label('matteError');
          return;
        }
        const bytes = new Uint8Array(await file.arrayBuffer());
        const candidate = { matteType: file.type };
        try {
          const digest = await crypto.subtle.digest('SHA-256', bytes);
          const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
          const matteId = 'sha256:' + hash;
          await decodeMatte(candidate, bytes, this.app.archive);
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
      const options = engine.compatibility[join.type] || [];
      for (const key of ['direction', 'mask', 'ease', 'owner']) {
        const el = body.querySelector('#cs-transition-' + key);
        el.disabled = !options.includes(key);
        if (el.disabled) el.parentElement.title = this.label('restricted');
      }
      clearText.disabled = !engine.supports(join, 'clearText');
      picker.disabled = !options.includes('mask');
      const scrub = field('scrub', Math.min(this.app.currentFrame, to.startFrame + overlap + 10), el => {
        this.app.seekFrame(Number(el.value), { preserveShot: true });
      }, { prefix: '', type: 'range', min: Math.max(0, to.startFrame - 10),
        max: Math.min(project.totalFrames - 1, to.startFrame + overlap + 10), step: 1 });
      scrub.setAttribute('aria-label', this.label('scrub'));
      const updateTiming = () => {
        const sharedIds = new Set(root.StudioChoreography.descriptors(from).map(item => item.sharedId));
        const matching = root.StudioChoreography.descriptors(to).some(item => sharedIds.has(item.sharedId));
        body.querySelector('#cs-transition-owner').disabled = !options.includes('owner') || !matching;
        const applied = effectiveOverlap();
        scrub.min = Math.max(0, to.startFrame - 10);
        scrub.max = Math.min(project.totalFrames - 1, to.startFrame + applied + 10);
        const help = this.label(join.type + 'Help');
        const detail = help === join.type + 'Help' ? '' : ' · ' + help;
        const missing = root.StudioMaskEngine.requiresImage(join) && !root.StudioMaskEngine.hasImage(join);
        status.textContent = `${missing ? this.label('matteMissing') + ' · ' : ''}${applied} f · ${(project.totalFrames / project.fps).toFixed(2)} s · ${this.label('sync')}${detail}`;
      };
      updateTiming();
      body.append(status);
      for (const [side, shot] of [['from', from], ['to', to]]) {
        const group = document.createElement('fieldset');
        const legend = document.createElement('legend');
        legend.textContent = this.label(side);
        group.append(legend);
        const items = root.StudioChoreography.descriptors(shot);
        const slot = Math.min(this.elementIndex.get(shot) || 0, items.length);
        const data = items[slot] || {};
        const currentItem = () => root.StudioChoreography.descriptors(shot)[slot] || data;
        const commitItems = next => {
          shot.customData ||= {};
          shot.customData.sharedElements = next;
          delete shot.customData.sharedProp;
          save();
        };
        const update = patch => {
          const current = root.StudioChoreography.descriptors(shot);
          const item = { ...(current[slot] || {}), ...patch };
          if (item.sharedId && current.some((other, index) => index !== slot && other.sharedId === item.sharedId)) {
            status.textContent = this.label('duplicate');
            this.sync();
            this.controls.querySelector('output').textContent = this.label('duplicate');
            return;
          }
          const next = current.slice();
          next[slot] = item;
          commitItems(next);
        };
        const remove = () => {
          const next = root.StudioChoreography.descriptors(shot).filter((_, index) => index !== slot);
          this.elementIndex.set(shot, Math.min(slot, next.length));
          commitItems(next);
          this.sync();
        };
        const prefix = side + '-';
        field('element', slot, el => { this.elementIndex.set(shot, Number(el.value)); this.sync(); },
          { prefix, choices: [...items.map((item, index) => [index, item.sharedId || String(index + 1)]), [items.length, this.label('add')]] }, group);
        field('sharedId', data.sharedId, el => {
          const sharedId = el.value.trim();
          if (!sharedId) {
            if (data.sharedId) remove();
            return;
          }
          update({ sharedId, appearance: data.appearance || { primitive: 'envelope' }, transform: data.transform || {} });
          this.sync();
        }, { prefix, maxLength: 64 }, group);
        const removeButton = document.createElement('button');
        removeButton.type = 'button';
        removeButton.id = 'cs-transition-' + prefix + 'remove';
        removeButton.textContent = this.label('remove');
        removeButton.disabled = !data.sharedId;
        removeButton.addEventListener('click', remove);
        group.append(removeButton);
        const updateAppearance = patch => update({ appearance: { primitive: 'envelope', ...data.appearance,
          ...currentItem().appearance, ...patch } });
        field('primitive', data.appearance?.primitive || 'envelope', el => updateAppearance({ primitive: el.value }),
          { prefix, choices: root.StudioChoreography.primitives.map(name => [name, this.label(name)]) }, group);
        field('color', data.appearance?.color || '#ffc780', el => updateAppearance({ color: el.value }), { prefix, type: 'color' }, group);
        const replace = field('replace', data.replaces === 'prop', el => update({ replaces: el.checked ? 'prop' : undefined }),
          { prefix, type: 'checkbox' }, group);
        const gallery = root.StudioShotComposition?.dataFor(shot);
        if (gallery && !gallery.children.some(node => node.id === 'prop' && !node.assetId)) {
          replace.disabled = true;
          replace.title = this.label('replaceUnavailable');
        }
        field('entrance', data.entrance?.start, el => {
          const start = el.valueAsNumber;
          update({ entrance: Number.isInteger(start) && start >= 0 ? { start, end: start + 12 } : undefined });
        }, { prefix, type: 'number', min: 0, step: 1 }, group);
        for (const [key, fallback, min, max, step] of [
          ['x', .72, .15, .85, .01], ['y', .48, .15, .85, .01], ['scale', .13, .04, .28, .01],
          ['angle', 0, -180, 180, 1], ['brightness', 1, .35, 1.5, .01], ['opacity', 1, 0, 1, .01],
          ['gaze', 0, -1, 1, .1]
        ]) {
          const current = key === 'gaze' ? shot.customData?.continuityGaze : data.transform?.[key];
          field(key, current ?? fallback, el => {
            if (!Number.isFinite(el.valueAsNumber)) return;
            const value = Math.max(min, Math.min(max, el.valueAsNumber));
            if (key !== 'gaze') return update({ transform: { ...data.transform, ...currentItem().transform, [key]: value } });
            shot.customData ||= {};
            shot.customData.continuityGaze = value;
            save();
          }, { prefix, type: 'number', min, max, step }, group);
        }
        if (!data.sharedId) {
          for (const control of group.querySelectorAll('input, select')) {
            if (![prefix + 'element', prefix + 'sharedId', prefix + 'gaze'].some(key => control.id === 'cs-transition-' + key)) control.disabled = true;
          }
        }
        body.append(group);
      }
    }
  }

  root.StudioTransitionEditor = TransitionEditor;
})(window);
