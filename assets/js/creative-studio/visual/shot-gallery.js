(function (root) {
  'use strict';
  const registry = root.StudioShotRegistry;
  const composition = root.StudioShotComposition;
  const copy = {
    open: ['Shot gallery', 'Galería de planos', 'Klipgalleri'],
    edit: ['Shot layers', 'Capas del plano', 'Kliplag'],
    search: ['Search shots', 'Buscar planos', 'Søg efter klip'],
    purpose: ['Purpose', 'Propósito', 'Formål'],
    all: ['All purposes', 'Todos los propósitos', 'Alle formål'],
    hook: ['Hook · establish interest', 'Gancho · genera interés', 'Anslag · skab interesse'],
    explain: ['Explain · show how it works', 'Explicación · muestra el proceso', 'Forklaring · vis hvordan det virker'],
    proof: ['Proof · support a claim', 'Prueba · apoya una afirmación', 'Bevis · understøt et udsagn'],
    story: ['Story · stage a narrative beat', 'Historia · representa un momento', 'Fortælling · iscenesæt en handling'],
    suspense: ['Suspense · build anticipation', 'Suspenso · crea expectación', 'Spænding · opbyg forventning'],
    payoff: ['Payoff · close with an action', 'Cierre · termina con una acción', 'Afslutning · slut med en handling'],
    guidance: ['Alternate purpose, framing and pace as the story develops.', 'Alterna propósito, encuadre y ritmo a lo largo de la historia.', 'Variér formål, beskæring og tempo, efterhånden som historien udvikler sig.'],
    close: ['Close gallery', 'Cerrar galería', 'Luk galleri'],
    empty: ['No matching shots', 'No hay planos que coincidan', 'Ingen klip matcher'],
    newSequence: ['Gallery sequence', 'Secuencia de galería', 'Gallerisekvens'],
    target: ['Insert into', 'Insertar en', 'Indsæt i'],
    missing: ['Media missing · using illustration', 'Falta el archivo · se usa la ilustración', 'Mediet mangler · illustrationen bruges'],
    accent: ['Accent color', 'Color de acento', 'Accentfarve'],
    count: ['matching shots', 'planos encontrados', 'matchende klip'],
    append: ['Add to current sequence', 'Añadir a la secuencia actual', 'Føj til den aktuelle sekvens'],
    panel: ['Panel', 'Panel', 'Felt'],
    axis: ['Axis', 'Eje', 'Akse'],
    join: ['Connector', 'Conector', 'Forbindelse'],
    set: ['Set', 'Escenario', 'Scenografi'],
    stage: ['Stage', 'Escena', 'Scene'],
    stamp: ['Arrow', 'Flecha', 'Pil'],
    mark: ['Quote mark', 'Comillas', 'Citattegn'],
    burst: ['Rings', 'Anillos', 'Ringe'],
    orbit: ['Orbit', 'Órbita', 'Bane'],
    underline: ['Underline', 'Subrayado', 'Understregning'],
    baseline: ['Baseline', 'Línea base', 'Grundlinje'],
    links: ['Branches', 'Ramas', 'Grene'],
    'action-plate': ['Action plate', 'Panel de acción', 'Handlingsfelt'],
    shapeFill: ['Shape color', 'Color de forma', 'Formfarve'],
    overflow: ['Text shortened in preview', 'Texto recortado en la vista previa', 'Tekst forkortet i forhåndsvisningen'],
    timeWarning: ['Caption needs a longer reading hold', 'El subtítulo necesita más tiempo', 'Underteksten kræver længere læsetid'],
    geometryWarning: ['Layer extends outside its safe lane', 'La capa supera su zona segura', 'Laget går uden for det sikre område'],
    title: ['Title', 'Título', 'Titel'],
    caption: ['Caption', 'Subtítulo', 'Undertekst'],
    value: ['Value', 'Valor', 'Værdi'],
    unit: ['Unit', 'Unidad', 'Enhed'],
    source: ['Source', 'Fuente', 'Kilde'],
    item: ['Item', 'Elemento', 'Punkt'],
    label: ['Label', 'Etiqueta', 'Mærkat'],
    marker: ['Marker', 'Marcador', 'Markør'],
    action: ['Action', 'Acción', 'Handling'],
    eyebrow: ['Kicker', 'Antetítulo', 'Overlinje'],
    visual: ['Media', 'Imagen', 'Medie'],
    character: ['Character', 'Personaje', 'Figur'],
    reply: ['Reply character', 'Personaje que responde', 'Svarfigur'],
    portrait: ['Portrait', 'Retrato', 'Portræt'],
    prop: ['Prop', 'Objeto', 'Rekvisit'],
    horizontal: ['Horizontal offset', 'Desplazamiento horizontal', 'Vandret forskydning'],
    vertical: ['Vertical offset', 'Desplazamiento vertical', 'Lodret forskydning'],
    scale: ['Scale', 'Escala', 'Størrelse'],
    depth: ['Layer depth', 'Profundidad', 'Lagdybde'],
    fallback: ['Use illustration', 'Usar ilustración', 'Brug illustration'],
    fileError: ['Choose a valid PNG, JPEG or WebP under 15 MB.', 'Elige un PNG, JPEG o WebP válido de menos de 15 MB.', 'Vælg en gyldig PNG, JPEG eller WebP under 15 MB.'],
    remove: ['Remove this shot', 'Eliminar este plano', 'Fjern dette klip'],
    chirp: ['Reaction chirp', 'Gorjeo de reacción', 'Reaktionskvidder'],
    revealSound: ['Reveal cue', 'Sonido de revelación', 'Afsløringslyd'],
    soundtrack: ['Instrumental backing', 'Música instrumental', 'Instrumental baggrundsmusik'],
    aspect: ['Aspect ratio', 'Relación de aspecto', 'Billedformat'],
    unknown: ['This shot uses an unsupported or damaged gallery format.', 'Este plano usa un formato de galería no compatible o dañado.', 'Klippet bruger et ukendt eller beskadiget galleriformat.']
  };
  const formats = { '16:9': [1280, 720], '9:16': [720, 1280], '1:1': [960, 960] };
  const trackId = 'gallery-instrumental';
  const make = (tag, className, value) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (value) element.textContent = value;
    return element;
  };

  class StudioShotGallery {
    constructor(app) {
      this.app = app;
      this.locale = Math.max(0, ['en', 'es', 'da'].indexOf(document.documentElement.lang.slice(0, 2)));
      this.opener = document.getElementById('cs-shot-gallery-open');
      this.host = document.getElementById('cs-shot-gallery-editor');
      this.mobile = document.getElementById('cs-shot-gallery-mobile');
      this.mobile.hidden = false;
      for (const button of [this.opener, this.mobile]) {
        button.textContent = this.tr('open');
        button.addEventListener('click', () => this.open(button));
      }
      this.thumbnails = new Map();
    }

    tr(key) {
      return copy[key]?.[this.locale] || key;
    }

    name(key) {
      const match = /^(.*?)([0-9])$/.exec(key);
      return match ? this.tr(match[1]) + ' ' + (Number(match[2]) + 1) : this.tr(key);
    }

    label(text, input) {
      const label = make('label', 'cs-gallery-field', text);
      label.append(input);
      return label;
    }

    open(launcher) {
      this.launcher = launcher;
      if (!this.dialog) this.build();
      const galleryActive = this.app.project.visualDirection === 'shot-gallery';
      this.target.options[0].disabled = galleryActive;
      this.target.value = galleryActive ? 'append' : 'sequence';
      this.dialog.showModal();
      this.search.focus();
      this.results();
    }

    build() {
      const dialog = this.dialog = make('dialog', 'cs-shot-gallery');
      const heading = make('h2', '', this.tr('open'));
      heading.id = 'cs-shot-gallery-title';
      dialog.setAttribute('aria-labelledby', heading.id);
      dialog.addEventListener('close', () => {
        if (!this.committed) this.launcher?.focus();
        this.committed = false;
      });
      const close = make('button', 'cs-btn', this.tr('close'));
      close.type = 'button';
      close.addEventListener('click', () => dialog.close());
      const header = make('header', 'cs-gallery-heading');
      header.append(heading, close);
      this.search = make('input', 'cs-input');
      this.search.type = 'search';
      this.search.id = 'cs-gallery-search';
      this.purpose = make('select', 'cs-select');
      this.purpose.id = 'cs-gallery-purpose';
      for (const key of ['all', ...new Set(registry.entries.map(entry => entry.purpose))]) this.purpose.add(new Option(this.tr(key), key));
      this.target = make('select', 'cs-select');
      this.target.id = 'cs-gallery-target';
      this.target.setAttribute('aria-label', this.tr('target'));
      this.target.add(new Option(this.tr('newSequence'), 'sequence'));
      this.target.add(new Option(this.tr('append'), 'append'));
      const controls = make('div', 'cs-gallery-controls');
      controls.append(this.label(this.tr('search'), this.search), this.label(this.tr('purpose'), this.purpose), this.target);
      this.status = make('p', 'cs-gallery-status');
      this.status.setAttribute('role', 'status');
      this.list = make('div', 'cs-gallery-grid');
      this.observer = new IntersectionObserver(items => {
        for (const item of items) {
          if (!item.isIntersecting) continue;
          this.thumbnail(item.target, item.target.dataset.shot);
          this.observer.unobserve(item.target);
        }
      }, { root: dialog });
      dialog.append(header, controls, make('p', 'cs-gallery-guidance', this.tr('guidance')), this.status, this.list);
      this.search.addEventListener('input', () => this.results());
      this.purpose.addEventListener('change', () => this.results());
      this.list.addEventListener('keydown', event => {
        const buttons = Array.from(this.list.querySelectorAll('button'));
        const index = buttons.indexOf(event.target);
        if (index < 0 || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: buttons.length - 1 }[event.key];
        buttons[Math.max(0, Math.min(buttons.length - 1, next))].focus();
      });
      document.body.append(dialog);
    }

    description(entry) {
      return entry.translations[this.locale - 1]?.[0] || entry.description;
    }

    defaults(entry) {
      return { ...entry.defaults, ...entry.translations[this.locale - 1]?.[1] };
    }

    results() {
      const searchText = value => value.normalize('NFD').replace(/\p{Mark}/gu, '').toLocaleLowerCase().trim();
      const query = searchText(this.search.value);
      const purpose = this.purpose.value;
      const entries = registry.entries.filter(entry => (purpose === 'all' || entry.purpose === purpose) &&
        searchText([entry.id, ...entry.names, this.description(entry), this.tr(entry.purpose), ...Object.values(this.defaults(entry))].join(' ')).includes(query));
      this.observer.disconnect();
      this.list.replaceChildren();
      this.status.textContent = entries.length ? entries.length + ' ' + this.tr('count') : this.tr('empty');
      for (const entry of entries) {
        const button = make('button', 'cs-gallery-card');
        button.type = 'button';
        button.dataset.intent = entry.id;
        const canvas = make('canvas', 'cs-gallery-thumbnail');
        canvas.width = 256;
        canvas.height = 144;
        canvas.dataset.shot = entry.id;
        canvas.setAttribute('aria-hidden', 'true');
        button.append(canvas, make('strong', '', entry.names[this.locale]), make('span', '', this.tr(entry.purpose)));
        button.title = this.description(entry);
        button.addEventListener('click', () => this.insert(entry));
        this.list.append(button);
        this.observer.observe(canvas);
      }
    }

    characterMotion(gallery) {
      return gallery.children.some(node => ['parrot', 'reaction'].includes(node.glyph))
        ? { version: 1, puppet: 'parrot', layers: [] } : undefined;
    }

    async thumbnail(canvas, intent) {
      const ctx = canvas.getContext('2d');
      if (!this.thumbnails.has(intent)) {
        const sample = make('canvas');
        sample.width = canvas.width;
        sample.height = canvas.height;
        const gallery = registry.create({ intent, content: this.defaults(registry.get(intent)) });
        const motion = this.characterMotion(gallery);
        if (motion) await root.StudioPuppet.prepare().catch(() => {});
        root.CreativeDirector.renderFrame(sample.getContext('2d'), {
          shots: [{ startFrame: 0, durationFrames: 150, customData: { gallery, motion } }]
        }, 75, 150, sample.width, sample.height);
        this.thumbnails.set(intent, sample);
      }
      ctx.drawImage(this.thumbnails.get(intent), 0, 0);
    }

    insert(entry) {
      const { app } = this;
      if (this.target.value === 'sequence') app.switchArtDirection('shot-gallery');
      const { width, height } = app.project.canvas;
      const durationFrames = Math.round(entry.holdSeconds * app.fps);
      const content = this.defaults(entry);
      const gallery = registry.create({ intent: entry.id, content, aspect: composition.aspectFor(width, height), durationFrames });
      app.project.shots ||= [];
      const shot = new root.ReferenceShot({
        id: 'shot-' + crypto.randomUUID(), title: entry.names[this.locale], purpose: entry.purpose,
        headline: content.title, subhead: content.caption, durationFrames,
        artDirection: 'shot-gallery', customData: { gallery, motion: this.characterMotion(gallery) }
      });
      app.project.shots.push(shot);
      if (shot.customData.motion) app.prepareMotionAssets();
      app.retimeTransitions();
      app.updateShotSelectOptions();
      app.selectShot(app.project.shots.length - 1);
      this.committed = true;
      this.dialog.close();
      this.host.open = true;
      if (matchMedia('(max-width: 1024px)').matches) app.dom.sidebarRight?.classList.add('mobile-open');
      this.host.querySelector('summary')?.focus();
    }

    updateText(shot, node, value) {
      node.value = registry.clean(value, registry.limit(node.id));
      if (node.id === 'title') shot.headline = node.value;
      if (node.id === 'caption') shot.subhead = node.value;
      if (this.app.typographyEditor?.track === node.id) this.app.typographyEditor.sync();
    }

    sync() {
      const { app } = this;
      const shot = app.project.shots?.[app.activeShotIndex];
      const data = composition.dataFor(shot);
      const previous = this.host.dataset.active;
      this.host.dataset.active = shot?.id || '';
      this.host.hidden = !shot?.customData?.gallery;
      if (this.host.hidden) {
        this.host.replaceChildren();
        return;
      }
      if (previous !== this.host.dataset.active) this.host.replaceChildren();
      if (!data) {
        this.host.replaceChildren(make('summary', '', this.tr('edit')), make('p', '', this.tr('unknown')));
        return;
      }
      if (this.host.childElementCount) return;
      this.host.append(make('summary', '', this.tr('edit')));
      const aspect = make('select', 'cs-select');
      for (const ratio of Object.keys(formats)) aspect.add(new Option(ratio, ratio));
      aspect.value = composition.aspectFor(app.project.canvas.width, app.project.canvas.height);
      aspect.addEventListener('change', () => {
        const [width, height] = formats[aspect.value];
        Object.assign(app.project.canvas, { width, height });
        app.render();
      });
      this.host.append(this.label(this.tr('aspect'), aspect));
      const accent = make('input');
      accent.type = 'color';
      accent.value = data.palette.accent;
      accent.addEventListener('input', () => {
        data.palette.accent = accent.value;
        app.render();
      });
      this.host.append(this.label(this.tr('accent'), accent));
      this.warnings = make('p', 'cs-gallery-status');
      this.warnings.setAttribute('role', 'status');
      this.host.append(this.warnings);
      for (const node of data.children) {
        if (node.type === 'text') {
          const field = make('textarea', 'cs-input');
          field.rows = 2;
          field.dataset.field = node.id;
          field.maxLength = registry.limit(node.id);
          field.value = node.value;
          field.addEventListener('input', () => {
            this.updateText(shot, node, field.value);
            if (node.id === 'title') app.dom.shotHeadline.value = node.value;
            if (node.id === 'caption') app.dom.shotSubhead.value = node.value;
            app.updateShotsListUI();
            app.updateMotionTimeline(app.totalFrames);
            app.render();
          });
          this.host.append(this.label(this.name(node.id) + ' · ' + registry.limit(node.id), field));
        }
        if (node.type === 'media') this.media(node, data);
        if (node.type === 'shape') {
          const fill = make('input');
          fill.type = 'color';
          fill.value = node.fill || data.palette[node.color] || data.palette.accent;
          fill.addEventListener('input', () => {
            node.fill = fill.value;
            app.render();
          });
          this.host.append(this.label(this.tr('shapeFill') + ' · ' + this.name(node.id), fill));
        }
      }
      const audio = make('input');
      audio.type = 'checkbox';
      audio.checked = app.project.audioClips?.some(clip => clip.clipId === trackId) || false;
      audio.addEventListener('change', () => {
        app.project.audioClips = (app.project.audioClips || []).filter(clip => clip.clipId !== trackId);
        if (audio.checked) app.project.audioClips.push({ clipId: trackId, startSample: 0, durationSamples: 0, theme: 'saas', volume: .55 });
        app.syncLayoutSoundtrack();
        app.updateMotionTimeline(app.totalFrames);
      });
      this.host.append(this.label(this.tr('soundtrack'), audio));
      if (['reaction', 'freeze', 'reveal', 'shadow'].includes(data.intent)) this.cue(shot, data.intent);
      const remove = make('button', 'cs-btn', this.tr('remove'));
      remove.type = 'button';
      remove.disabled = app.project.shots.length < 2;
      remove.addEventListener('click', () => {
        const index = app.project.shots.indexOf(shot);
        if (index < 0 || app.project.shots.length < 2) return;
        app.project.shots.splice(index, 1);
        app.project.audioClips = app.project.audioClips?.filter(clip => clip.shotId !== shot.id);
        app.project.transitions = app.project.transitions?.filter(join => join.from !== shot.id && join.to !== shot.id);
        app.retimeTransitions();
        app.updateShotSelectOptions();
        app.selectShot(Math.min(index, app.project.shots.length - 1));
      });
      this.host.append(remove);
    }

    afterRender(resolved) {
      if (!this.warnings || !resolved?.gallery) return;
      const notes = resolved.warnings.map(warning => {
        const kind = { text: 'overflow', timing: 'timeWarning', outside: 'geometryWarning' }[warning.type];
        return kind ? this.tr(kind) + ' · ' + this.name(warning.roles[0]) : '';
      }).filter(Boolean);
      const message = [...new Set(notes)].join('. ');
      if (this.warnings.textContent !== message) this.warnings.textContent = message;
    }

    cue(shot, intent) {
      const { app } = this;
      const chirp = intent === 'reaction' || intent === 'freeze';
      const theme = chirp ? 'gallery-chirp' : 'gallery-reveal';
      const control = make('input');
      control.type = 'checkbox';
      control.checked = app.project.audioClips?.some(clip => clip.shotId === shot.id && clip.clipId === theme) || false;
      control.addEventListener('change', () => {
        app.project.audioClips = (app.project.audioClips || []).filter(clip => clip.shotId !== shot.id || clip.clipId !== theme);
        if (control.checked) {
          const length = chirp ? .37 : .68;
          app.project.audioClips.push({
            clipId: theme, shotId: shot.id, startSample: 0, offsetFrames: 0, theme,
            durationSamples: Math.round(length * 48000), volume: .72,
            pcmData: root.CreativeDirector.synthesizeAudibleAudio(length, theme, 48000)
          });
        }
        app.retimeTransitions();
        app.updateMotionTimeline(app.totalFrames);
      });
      this.host.append(this.label(this.tr(chirp ? 'chirp' : 'revealSound'), control));
    }

    media(node, data) {
      const { app } = this;
      const group = make('fieldset', 'cs-gallery-media');
      group.append(make('legend', '', this.name(node.id)));
      const input = make('input', 'cs-input');
      input.type = 'file';
      input.accept = 'image/png,image/jpeg,image/webp';
      input.dataset.slot = node.id;
      const restore = make('button', 'cs-btn', this.tr('fallback'));
      restore.type = 'button';
      const status = make('span');
      status.setAttribute('role', 'status');
      if (node.assetId) {
        const asset = app.project.assets?.find(asset => asset.id === node.assetId);
        status.textContent = composition.hasImage(node) ? asset?.originalFileName || this.name(node.id) : this.tr('missing');
      }
      let revision = 0;
      input.addEventListener('change', async () => {
        const file = input.files[0];
        if (!file) return;
        const project = app.project;
        const blobs = app.assetBlobs;
        const current = ++revision;
        try {
          if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 15 * 1024 * 1024) throw new Error('Unsupported image');
          const bytes = new Uint8Array(await file.arrayBuffer());
          const bitmap = await composition.decode(bytes, file.type);
          const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
          if (current !== revision || app.project !== project || !project.shots.some(shot => composition.dataFor(shot) === data)) {
            bitmap.close();
            return;
          }
          const id = 'sha256:' + Array.from(digest, n => n.toString(16).padStart(2, '0')).join('');
          blobs.set(id, bytes);
          project.assets ||= [];
          if (!project.assets.some(asset => asset.id === id)) project.assets.push({ id, mimeType: file.type, originalFileName: file.name, source: 'import', sizeBytes: bytes.length });
          node.assetId = id;
          composition.setImage(node, bitmap);
          status.textContent = file.name;
          app.render();
        } catch {
          if (current === revision) status.textContent = this.tr('fileError');
        } finally {
          if (current === revision) input.value = '';
        }
      });
      restore.addEventListener('click', () => {
        revision++;
        node.assetId = null;
        composition.clearImage(node);
        input.value = '';
        status.textContent = '';
        app.render();
      });
      group.append(this.label(this.name(node.id), input), restore, status);
      for (const [key, label, min, max, step] of [
        ['x', 'horizontal', -20, 20, 1], ['y', 'vertical', -20, 20, 1],
        ['scale', 'scale', .5, 1.5, .05], ['z', 'depth', 0, 8, 1]
      ]) {
        const control = make('input');
        Object.assign(control, { type: 'range', min, max, step, value: node[key] });
        control.dataset.blocking = key;
        control.addEventListener('input', () => {
          node[key] = control.valueAsNumber;
          app.render();
        });
        group.append(this.label(this.tr(label), control));
      }
      this.host.append(group);
    }
  }

  root.StudioShotGallery = StudioShotGallery;
})(window);
