(function (root) {
  'use strict';

  const api = root.StudioVisualRecipe;
  const registry = root.StudioShotRegistry;
  const locales = ['en','es','da'];
  const domains = {
    launch:['Product launch','Lanzamiento','Produktlancering'],
    education:['Education','Educación','Undervisning'],
    business:['Business','Negocios','Forretning'],
    technology:['Technology','Tecnología','Teknologi'],
    operations:['Operations','Operaciones','Drift'],
    history:['History','Historia','Historie'],
    auto:['Match structured facts','Detectar datos estructurados','Genkend strukturerede fakta']
  };
  const purposes = {
    introduction:['Introduction','Introducción','Indledning'],context:['Context','Contexto','Kontekst'],
    explanation:['Process','Proceso','Proces'],comparison:['Comparison','Comparación','Sammenligning'],
    timeline:['Timeline','Cronología','Tidslinje'],data:['Observations','Observaciones','Observationer'],
    mechanism:['Mechanism','Mecanismo','Mekanisme'],network:['Network','Red','Netværk'],
    hierarchy:['Hierarchy','Jerarquía','Hierarki'],demonstration:['Demonstration','Demostración','Demonstration'],
    narrative:['Narrative','Narración','Fortælling'],conclusion:['Conclusion','Conclusión','Afslutning']
  };
  const make = (tag,value,style) => {
    const element = document.createElement(tag);
    if (value) element.textContent = value;
    if (style) element.className = style;
    return element;
  };

  class StoryboardEditor {
    constructor(app) {
      this.app = app;
      this.locale = locales.includes(document.documentElement.lang) ? document.documentElement.lang : 'en';
      this.language = locales.indexOf(this.locale);
      this.launcher = this.button(this.t('Storyboard','Guion gráfico','Storyboard'), () => this.open());
      this.launcher.id = 'cs-storyboard-open';
      this.launcher.setAttribute('aria-haspopup','dialog');
      document.querySelector('.cs-header-left')?.append(this.launcher);
      if (!this.launcher.isConnected) document.querySelector('#cs-shot-gallery-open').after(this.launcher);

      this.dialog = make('dialog',null,'cs-shot-gallery cs-storyboard-dialog');
      this.dialog.id = 'cs-storyboard';
      this.dialog.setAttribute('aria-labelledby','cs-storyboard-heading');
      const header = make('header',null,'cs-gallery-heading');
      const heading = make('h2',this.launcher.textContent);
      heading.id = 'cs-storyboard-heading';
      header.append(heading,this.button(this.t('Close','Cerrar','Luk'),() => this.dialog.close()));
      this.dialog.addEventListener('close',() => this.launcher.focus());
      this.form = make('form',null,'cs-storyboard-brief');
      this.fields = {};
      this.input('topic',this.t('Topic or product','Tema o producto','Emne eller produkt'),120);
      this.input('purpose',this.t('Purpose or call to action','Objetivo o llamada a la acción','Formål eller opfordring'),144);
      this.input('audience',this.t('Audience','Público','Målgruppe'),96);
      this.input('facts',this.t('Facts or actions, one per line','Datos o acciones, uno por línea','Fakta eller handlinger, én pr. linje'),1800,true);
      this.choice('intent',this.t('Narrative structure','Estructura narrativa','Fortællestruktur'),Object.entries(domains).map(([key,names])=>[key,names[this.language]]));
      this.choice('styleId',this.t('Visual style','Estilo visual','Visuel stil'),Object.entries(registry.directions).map(([key,value])=>[key,value.names[this.language]]));
      this.fields.styleId.value = 'product';
      this.choice('aspect',this.t('Aspect ratio','Formato','Billedformat'),Object.keys(api.sizes).map(key=>[key,key]));
      const generate = make('button',this.t('Generate six shots','Generar seis tomas','Generér seks scener'),'cs-btn');
      generate.type = 'submit';
      this.form.append(generate);
      this.form.addEventListener('submit',event => {
        event.preventDefault();
        this.perform(() => this.stage(api.generate({ ...Object.fromEntries(Object.entries(this.fields).map(([key,input])=>[key,input.value])),locale:this.locale })));
      });

      this.status = make('p',null,'cs-gallery-status');
      this.status.setAttribute('role','status');
      this.grid = make('ol',null,'cs-storyboard-shots');
      const transfer = make('details');
      transfer.append(make('summary',this.t('VisualRecipe JSON','JSON de VisualRecipe','VisualRecipe-JSON')));
      this.json = make('textarea',null,'cs-input');
      this.json.rows = 9;
      this.json.maxLength = api.limits.bytes;
      transfer.append(this.label(this.t('Recipe JSON','JSON de la receta','Opskriftens JSON'),this.json));
      const tools = make('div',null,'cs-storyboard-actions');
      tools.append(
        this.button(this.t('Validate and stage JSON','Validar y preparar JSON','Validér og klargør JSON'),
          () => this.perform(() => this.stage(api.parse(this.json.value)))),
        this.button(this.t('Load current timeline','Cargar línea de tiempo actual','Indlæs aktuel tidslinje'),
          () => this.perform(() => this.stage(api.fromProject(this.app.project)))),
        this.button(this.t('Download recipe','Descargar receta','Download opskrift'),() => this.perform(() => this.download())),
        this.button(this.t('Copy design prompt','Copiar instrucciones de diseño','Kopiér designprompt'),
          () => this.perform(async () => this.copyPrompt())),
        this.button(this.t('Copy validation report','Copiar informe de validación','Kopiér valideringsrapport'),
          () => this.perform(async () => {
            if (this.error) await navigator.clipboard.writeText(this.error.message);
          }))
      );
      const rights = make('input');
      rights.type = 'checkbox';
      const wav = make('input');
      wav.type = 'file';
      wav.accept = '.wav,audio/wav';
      this.audioResources = new Map();
      wav.disabled = true;
      rights.addEventListener('change',()=>{wav.disabled = !rights.checked;});
      wav.addEventListener('change',()=>this.perform(async()=>{
        const file=wav.files[0];
        if (!file || !rights.checked) return;
        if (file.size > 5764096 || this.audioResources.size >= 4) {
          throw new Error('AUDIO_LIMIT · 4 local WAV files, up to 5.5 MiB each');
        }
        const bytes=new Uint8Array(await file.arrayBuffer());
        const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
        const id='sha256:'+Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('');
        const asset={id,mimeType:'audio/wav',originalFileName:file.name,rights:{userOwned:true,confirmed:true}};
        this.audioResources.set(id,{asset,bytes});
        this.status.textContent=this.t('Use this local audio ID in the recipe JSON: ','Usa este ID de audio local en el JSON: ',
          'Brug dette lokale lyd-id i opskriftens JSON: ')+id;
        wav.value='';
      }));
      transfer.append(this.label(this.t('I own the rights to the selected audio','Tengo los derechos del audio seleccionado',
        'Jeg ejer rettighederne til den valgte lyd'),rights),
      this.label(this.t('Local 48 kHz PCM WAV','WAV PCM local de 48 kHz','Lokal 48 kHz PCM-WAV'),wav),tools);
      const footer = make('div',null,'cs-storyboard-actions');
      this.applyButton = this.button(this.t('Replace timeline with storyboard','Sustituir línea de tiempo','Erstat tidslinje med storyboard'),
        () => this.perform(async () => this.apply()));
      this.undoButton = this.button(this.t('Restore previous timeline','Restaurar línea de tiempo anterior','Gendan forrige tidslinje'),
        () => this.perform(() => this.undo()));
      footer.append(this.applyButton,this.undoButton);
      this.dialog.append(header,make('p', this.t('Rule-based planning uses the facts you supply. Enter at least three lines.',
        'La planificación usa los datos que aportas. Escribe al menos tres líneas.',
        'Planlægningen bruger dine oplysninger. Skriv mindst tre linjer.')),this.form,this.status,this.grid,footer,transfer);
      document.body.append(this.dialog);
    }

    t(...values) { return values[this.language]; }
    label(name,input) {
      const label = make('label',name,'cs-gallery-field');
      label.append(input);
      return label;
    }
    button(name,action) {
      const button = make('button',name,'cs-btn');
      button.type = 'button';
      button.addEventListener('click',action);
      return button;
    }
    input(key,label,max,multiline = false) {
      const field = make(multiline?'textarea':'input',null,'cs-input');
      if (multiline) field.rows = 4;
      field.required = true;
      field.maxLength = max;
      field.name = key;
      this.fields[key] = field;
      this.form.append(this.label(label,field));
    }
    options(entries,selected) {
      const select = make('select',null,'cs-select');
      for (const [key,value] of entries) select.add(new Option(value,key));
      if (selected !== undefined) select.value = selected;
      return select;
    }
    choice(key,label,entries) {
      const select = this.options(entries);
      select.name = key;
      this.fields[key] = select;
      this.form.append(this.label(label,select));
    }
    async perform(action) {
      this.error = null;
      try { await action(); } catch (error) {
        const structureHint = {
          AMBIGUOUS_STRUCTURE:this.t('More than one pattern matched. Choose a narrative structure.',
            'Hay varios patrones posibles. Elige una estructura narrativa.','Flere mønstre passer. Vælg en fortællestruktur.'),
          UNRECOGNIZED_STRUCTURE:this.t('Choose a structure or add dates, numeric observations, A -> B links, Before/After or Cause/Effect labels.',
            'Elige una estructura o añade fechas, cifras, enlaces A -> B, Antes/Después o Causa/Efecto.',
            'Vælg en struktur, eller tilføj datoer, tal, A -> B-forbindelser, Før/Efter eller Årsag/Virkning.')
        }[error.code];
        this.error = error;
        if (structureHint) {
          this.status.textContent = structureHint;
          return;
        }
        this.status.textContent = this.t('Check the recipe','Revisa la receta','Kontrollér opskriften') + ' · ' + error.message;
      }
    }
    resources() {
      const result=new Map((this.app.project.assets || []).filter(asset=>this.app.assetBlobs.has(asset.id)).map(asset=>[asset.id,asset]));
      for (const [id,{asset}] of this.audioResources) result.set(id,asset);
      return result;
    }
    open() {
      this.dialog.showModal();
      this.perform(() => {
        const saved = this.app.project.visualRecipe?.original;
        if (!this.recipe || this.projectAtOpen !== this.app.project) {
          this.recipe = undefined;
          if (saved) this.stage(api.parse(JSON.stringify(saved)));
        }
        this.projectAtOpen = this.app.project;
        this.render();
      });
    }
    stage(value) {
      this.recipe = api.validate(value);
      this.json.value = JSON.stringify(this.recipe,null,2);
      this.render();
    }
    edit(id,change,rerender = true) {
      const next = JSON.parse(JSON.stringify(this.recipe));
      const index = next.shots.findIndex(shot=>shot.id===id);
      change(next.shots[index],next,index);
      next.durationFrames = next.shots.reduce((sum,shot)=>sum+shot.durationFrames-shot.transitionOut.overlap,0);
      if (rerender) this.stage(next);
      else {
        this.recipe = api.validate(next);
        this.json.value = JSON.stringify(this.recipe,null,2);
        const canvas = this.grid.children[index]?.querySelector('canvas');
        canvas?.setAttribute('aria-label',next.shots[index].payload.content.title);
        this.renderThumbnail(index);
      }
    }
    renderThumbnail(index) {
      const shot = this.recipe.shots[index];
      const canvas = this.grid.children[index]?.querySelector('canvas');
      if (!canvas) return;
      const revision = String(Number(canvas.dataset.revision || 0)+1);
      canvas.dataset.revision = revision;
      const one = { ...this.recipe,durationFrames:shot.durationFrames,shots:[{...shot,transitionOut:{type:'cut',overlap:0}}] };
      delete one.audio;
      const { project } = api.compile(one,this.resources());
      const frame = Math.floor(shot.durationFrames*.75);
      const paint = () => root.CreativeDirector.renderFrame(canvas.getContext('2d'),project,frame,shot.durationFrames,canvas.width,canvas.height,
        { reducedMotionPreview:this.app.motionEditor?.reduced });
      paint();
      const media = root.StudioShotComposition.mediaNodes(project).filter(node=>node.assetId);
      if (!media.length) return;
      const blobs = this.app.assetBlobs;
      this.thumbnailQueue = (this.thumbnailQueue || Promise.resolve()).then(async ()=>{
        if (!canvas.isConnected || canvas.dataset.revision!==revision) return;
        try {
          await root.StudioShotComposition.restore(project,blobs);
          if (canvas.isConnected && canvas.dataset.revision===revision) paint();
        } finally {
          media.forEach(node=>root.StudioShotComposition.clearImage(node));
        }
      }).catch(()=>{});

    }
    render() {
      const focused = document.activeElement?.dataset.restoreFocus;
      this.grid.replaceChildren();
      this.applyButton.disabled = !this.recipe || Boolean(this.busy);
      this.undoButton.disabled = !this.previous || this.app.project !== this.applied;
      if (!this.recipe) return;
      const { warnings } = api.compile(this.recipe,this.resources());
      this.status.textContent = `${this.recipe.shots.length} · ${(this.recipe.durationFrames/30).toFixed(2)} s · ${this.recipe.aspect}` +
        (warnings.length ? ' · ' + this.t('Assets or observations required','Faltan recursos o datos','Der mangler medier eller data') : '');
      this.recipe.shots.forEach((shot,index) => {
        this.grid.append(this.card(shot,index,warnings.filter(warning=>warning.id===shot.id)));
        this.renderThumbnail(index);
      });
      if (focused) [...this.grid.querySelectorAll('[data-restore-focus]')].find(
        element=>element.dataset.restoreFocus===focused)?.focus();
    }
    card(shot,index,warnings) {
      const card = make('li',null,'cs-storyboard-shot');
      const { id,purpose,componentId,payload } = shot;
      card.dataset.shot = id;
      const heading = make('h3',`${index+1}. ${purposes[purpose][this.language]}`);
      const canvas = make('canvas');
      const [w,h] = api.sizes[this.recipe.aspect];
      canvas.width = Math.round(288*w/Math.max(w,h));
      canvas.height = Math.round(288*h/Math.max(w,h));
      canvas.setAttribute('role','img');
      canvas.setAttribute('aria-label',payload.content.title);
      card.append(heading,canvas,make('p',this.warningText(warnings,shot.transitionOut.type)));
      const controls = make('div',null,'cs-storyboard-fields');
      const on = (input,key,name,update,rerender = true) => {
        input.dataset.restoreFocus = `${id}-${key}`;
        input.addEventListener('change',()=>this.perform(() => this.edit(id,update,rerender)));
        controls.append(this.label(name,input));
      };
      for (const [key,value] of Object.entries(payload.content)) {
        if (!['title','caption','item0','item1','item2','action'].includes(key)) continue;
        const field = make('textarea',null,'cs-input');
        field.rows = key==='caption'?2:1;
        field.value = value;
        field.maxLength = registry.limit(key);
        const labels = {title:this.t('Headline','Título','Overskrift'),caption:this.t('Caption','Subtítulo','Billedtekst'),
          action:this.t('Action','Acción','Handling')};
        on(field,key,labels[key] || `${this.t('Point','Punto','Punkt')} ${Number(key.at(-1))+1}`,
          next=>{ next.payload.content[key]=registry.clean(field.value,registry.limit(key)); },false);
      }
      const duration = make('input',null,'cs-input');
      duration.type = 'number'; duration.min = '30'; duration.max = String(api.limits.frames); duration.value = shot.durationFrames;
      on(duration,'frames',this.t('Duration in frames','Duración en fotogramas','Varighed i billeder'),next=>{next.durationFrames=Number(duration.value);});
      const component = this.options(api.capability[purpose].map(key=>[key,registry.get(key).names[this.language]]),componentId);
      on(component,'component',this.t('Composition','Composición','Komposition'),
        (next,recipe,i)=>{recipe.shots[i]=api.changeComponent(next,component.value,recipe.aspect);});
      const style = this.options(Object.entries(registry.directions).map(([key,value])=>[key,value.names[this.language]]),payload.styleId??this.recipe.styleId);
      on(style,'style',this.t('Visual treatment','Tratamiento visual','Visuel behandling'),next=>{next.payload.styleId=style.value;});
      for (const { id:slot } of registry.get(componentId).assetSlots) {
        const assets = [...this.resources()].filter(([,asset]) => /^image\//.test(asset.mimeType) &&
          root.StudioAssetRegistry.rightsStatus(asset.rights)==='recorded');
        const current = shot.assetRefs[slot];
        const options = [['',this.t('No local asset','Sin recurso local','Intet lokalt medie')],...assets.map(([key,asset])=>[key,asset.originalFileName||key])];
        if (current && !assets.some(([key])=>key===current)) options.push([current,this.t('Unavailable asset','Recurso no disponible','Medie ikke tilgængeligt')]);
        const asset = this.options(options,current||'');
        on(asset,`asset-${slot}`,this.t('Local media','Recurso local','Lokalt medie'),next=>{
          if (asset.value) next.assetRefs[slot]=asset.value;
          else delete next.assetRefs[slot];
        });
      }
      if (index < this.recipe.shots.length-1) {
        const transition = this.options([['cut',this.t('Cut','Corte','Klip')],['fade',this.t('Fade','Fundido','Overtoning')]],shot.transitionOut.type);
        on(transition,'transition',this.t('Transition','Transición','Overgang'),next=>{
          next.transitionOut = { type:transition.value,overlap:transition.value==='cut'?0:12 };
        });
      }
      const actions = make('div',null,'cs-storyboard-actions');
      for (const [offset,name] of [[-1,this.t('Move earlier','Mover antes','Flyt tidligere')],[1,this.t('Move later','Mover después','Flyt senere')]]) {
        const button = this.button(name,()=>this.perform(()=>this.edit(id,(next,recipe,i)=>{
          const j = i+offset;
          [recipe.shots[i],recipe.shots[j]] = [recipe.shots[j],next];
          recipe.shots.at(-1).transitionOut = {type:'cut',overlap:0};
        })));
        button.dataset.restoreFocus = `${id}-move-${offset}`;
        button.disabled = index+offset<0 || index+offset>=this.recipe.shots.length;
        actions.append(button);
      }
      const regenerate = this.button(this.t('Try another treatment','Probar otro tratamiento','Prøv en anden behandling'),
        () => this.perform(()=>this.stage(api.regenerate(this.recipe,id))));
      regenerate.dataset.restoreFocus = `${id}-regenerate`;
      actions.append(regenerate);
      card.append(controls,actions);
      return card;
    }
    warningText(warnings,transition) {
      if (!warnings.length) return (transition==='cut'?this.t('Cut','Corte','Klip'):this.t('Fade','Fundido','Overtoning'));
      return warnings.map(({code})=>({
        NEEDS_ASSET:this.t('Provide a local image with rights recorded.','Añade una imagen local con derechos registrados.','Tilføj et lokalt billede med registrerede rettigheder.'),
        NEEDS_SCREENSHOT:this.t('Select a product screenshot.','Selecciona una captura del producto.','Vælg et skærmbillede af produktet.'),
        NEEDS_OBSERVATIONS:this.t('Supply two lines like Label: 12, or add chart data in recipe JSON.','Escribe dos líneas como Etiqueta: 12 o añade datos al JSON.','Skriv to linjer som Etiket: 12, eller tilføj diagramdata i JSON.'),
        NEEDS_RELATIONSHIPS:this.t('Supply relationships as A -> B in the brief.','Indica las relaciones como A -> B en el encargo.','Angiv forbindelser som A -> B i oplægget.')
      }[code])).join(' ');
    }
    async apply() {
      if (this.busy || this.app.exportInProgress || this.app.renderAdapter.isRendering) return;
      const { project } = api.compile(this.recipe,this.resources());
      const previous = this.app.project;
      const blobs = this.app.assetBlobs;
      this.busy = true;
      this.applyButton.disabled = true;
      try {
        const selectedBlobs = new Map(project.assets.map(asset=>[asset.id,blobs.get(asset.id) || this.audioResources.get(asset.id)?.bytes]));
        api.restoreAudio(project,selectedBlobs);
        await root.StudioShotComposition.restore(project,selectedBlobs);
        if (previous !== this.app.project || blobs !== this.app.assetBlobs) throw new Error('PROJECT_CHANGED');
        const missing = root.StudioShotComposition.mediaNodes(project).some(node=>node.assetId && !root.StudioShotComposition.hasImage(node));
        if (missing) project.visualRecipe.draftOnly = true;
        project.shots = project.shots.map(shot=>new root.ReferenceShot(shot));
        project.projectId = 'project-' + crypto.randomUUID();
        this.previous = { project:previous,mode:this.app.currentMode,blobs,frame:this.app.currentFrame,shot:this.app.activeShotIndex };
        this.applied = project;
        this.install(project,'video',selectedBlobs);
        this.projectAtOpen = project;
        this.audioResources.clear();
        this.dialog.close();
      } finally {
        this.busy = false;
        this.applyButton.disabled = false;
      }
    }
    install(project,mode,blobs,frame = 0,shot = 0) {
      const app = this.app;
      if (app.isPlaying) app.togglePlayback();
      app.project = project;
      app.assetBlobs = blobs;
      if (root.CommandEngine) app.commands = new root.CommandEngine(project);
      app.graphics.layers = project.scenes?.[0]?.layers || [];
      app.activeSceneIndex = 0;
      app.currentMode = mode;
      app.totalFrames = project.totalFrames || 1;
      app.fps = project.fps || 30;
      app.currentFrame = frame;
      app.activeShotIndex = shot;
      app.updateModeUI(mode);
      app.dom.modeSelect.value = mode;
      app.dom.directionSelect.value = project.visualDirection || '';
      app.dom.titleInput.value = project.title;
      if (Array.isArray(project.shots)) app.retimeTransitions();
      app.updateShotSelectOptions();
      app.updateShotsListUI();
      app.updateTimelineTracks();
      app.seekFrame(frame);
    }
    undo() {
      if (!this.previous || this.app.project !== this.applied) return;
      const previous = this.previous;
      this.previous = null;
      this.install(previous.project,previous.mode,previous.blobs,previous.frame,previous.shot);
      this.dialog.close();
    }
    download() {
      const recipe = api.validate(this.recipe);
      const url = URL.createObjectURL(new Blob([JSON.stringify(recipe,null,2)+'\n'],{type:'application/json'}));
      this.app.downloadFile(url,'storyboard.visualrecipe.json');
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
    async copyPrompt() {
      const fields = Object.fromEntries(Object.entries(this.fields).map(([key,input])=>[key,input.value]));
      const ids = [...this.resources().keys()];
      const prompt = [
        'Return only VisualRecipe v1 JSON. Use the six-shot structure and local capability choices shown below.',
        'Never invent data or media. Use only the provided brief and permitted asset IDs.',
        'Use 30fps. A fade subtracts its overlap from the sum of shot durations.',
        JSON.stringify({ brief:fields,capabilities:api.capability,allowedAssetIds:ids,example:this.recipe||null },null,2)
      ].join('\n');
      await navigator.clipboard.writeText(prompt);
      this.status.textContent = this.t('Design prompt copied','Instrucciones copiadas','Designprompt kopieret');
    }
  }

  root.StudioStoryboardEditor = StoryboardEditor;
})(window);
