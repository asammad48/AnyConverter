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
    narrative:['Narrative','Narración','Fortælling'],conclusion:['Conclusion','Conclusión','Afslutning'],
    spotlight:['Spotlight','Foco','Fokus']
  };
  const remixTemplates = [
    { id:'educational-diagram',version:1,category:['Educational diagram','Diagrama educativo','Forklarende diagram'],
      editableSlots:['title','caption','item0','item1','item2'],
      intent:'education',aspect:'16:9',styleId:'explain',brief:[
      ['How sound travels','Follow a vibration to your ear','Students','Speaker cone -> Air wave','Air wave -> Eardrum','Eardrum -> Auditory signal'],
      ['Cómo viaja el sonido','Sigue una vibración hasta el oído','Estudiantes','Cono del altavoz -> Onda aérea','Onda aérea -> Tímpano','Tímpano -> Señal auditiva'],
      ['Sådan bevæger lyd sig','Følg en vibration frem til øret','Elever','Højttalermembran -> Trykbølge','Trykbølge -> Trommehinde','Trommehinde -> Nervesignal']
    ]},
    { id:'data-story',version:1,category:['Data story','Historia de datos','Datafortælling'],
      editableSlots:['title','caption','value','unit','source'],
      intent:'business',aspect:'1:1',styleId:'corporate',brief:[
      ['Study-room usage','Compare illustrative weekly booking counts','Library staff','Morning: 12','Afternoon: 28','Evening: 18'],
      ['Uso de las salas de estudio','Compara reservas semanales de ejemplo','Personal de biblioteca','Mañana: 12','Tarde: 28','Noche: 18'],
      ['Brug af studierum','Sammenlign ugentlige reservationstal fra et eksempel','Bibliotekspersonale','Formiddag: 12','Eftermiddag: 28','Aften: 18']
    ]},
    { id:'editorial-kinetic',version:1,category:['Editorial kinetic','Tipografía editorial','Redaktionel typografi'],
      editableSlots:['title','caption','marker0','item0','source'],
      intent:'history',aspect:'9:16',styleId:'editorial',brief:[
      ['A seedling journal','Follow an example seedling through three days','Home gardeners','Day 1: Sow the seed','Day 7: The shoot appears','Day 14: The first true leaves unfold'],
      ['Diario de una plántula','Sigue una plántula de ejemplo en tres días clave','Jardineros aficionados','Día 1: Siembra la semilla','Día 7: Aparece el brote','Día 14: Se abren las primeras hojas verdaderas'],
      ['En kimplantes dagbog','Følg en kimplante på tre udvalgte dage','Haveejere','Dag 1: Så frøet','Dag 7: Spiringen bliver synlig','Dag 14: De første rigtige blade folder sig ud']
    ]},
    { id:'saas-launch',version:1,category:['SaaS launch','Lanzamiento SaaS','SaaS-lancering'],
      editableSlots:['title','caption','eyebrow','action'],
      intent:'launch',aspect:'16:9',styleId:'product',brief:[
      ['A cleaner file workflow','Show how to save an editable copy','People sharing reports','Choose a source file','Choose a format the recipient can open','Review the result before sharing'],
      ['Un flujo de archivos más claro','Muestra cómo guardar una copia editable','Personas que comparten informes','Elige un archivo de origen','Elige un formato que pueda abrir el destinatario','Revisa el resultado antes de compartir'],
      ['En enklere arbejdsgang for filer','Vis, hvordan man gemmer en redigerbar kopi','Personer der deler rapporter','Vælg en kildefil','Vælg et format modtageren kan åbne','Kontrollér resultatet inden deling']
    ]},
    { id:'product-tutorial',version:1,category:['Product tutorial','Tutorial de producto','Produktvejledning'],
      editableSlots:['title','caption','item0','item1','item2'],
      intent:'operations',aspect:'16:9',styleId:'corporate',brief:[
      ['A library hold moves to pickup','Trace a requested item from the shelf to the desk','Library volunteers','Shelf -> Collection cart','Collection cart -> Hold shelf','Hold shelf -> Pickup desk'],
      ['De la estantería al mostrador','Sigue el recorrido de un libro reservado','Voluntarios de biblioteca','Estantería -> Carro','Carro -> Estante de reservas','Estante de reservas -> Mostrador'],
      ['Fra boghylde til afhentning','Følg en reserveret bog fra hylden til skranken','Biblioteksfrivillige','Boghylde -> Bogvogn','Bogvogn -> Reservationshylde','Reservationshylde -> Skranke']
    ]},
    { id:'cinematic-3d-opener',version:1,category:['Cinematic 3D opener','Apertura 3D cinematográfica','Filmisk 3D-åbner'],
      editableSlots:['title','caption','item0','item1','item2'],
      intent:'technology',aspect:'16:9',styleId:'cinematic',seed:1,brief:[
      ['A signal reaches a display','Trace an example path from touch to display','New technology learners','Touch sensor -> Controller','Controller -> Application','Application -> Display'],
      ['Una señal llega a la pantalla','Sigue una ruta de ejemplo desde el toque hasta la pantalla','Estudiantes de tecnología','Sensor táctil -> Controlador','Controlador -> Aplicación','Aplicación -> Pantalla'],
      ['Et signal når skærmen','Følg et signal fra berøring til skærm','Teknologielever','Berøringssensor -> Styring','Styring -> Program','Program -> Skærm']
    ]},
    { id:'social-vertical-story',version:1,category:['Social vertical story','Historia vertical social','Lodret social historie'],
      editableSlots:['title','caption','action'],
      intent:'launch',aspect:'9:16',styleId:'playful',seed:2,brief:[
      ['A field-notes pouch','Pack essential items for a short walk','City walkers','Take a notebook and pencil','Leave space for an observation','Record the place, date and detail'],
      ['Estuche para notas de campo','Prepara lo esencial para un paseo corto','Personas que pasean por la ciudad','Lleva un cuaderno y un lápiz','Deja espacio para una observación','Anota el lugar, la fecha y el detalle'],
      ['En taske til feltnoter','Pak det vigtigste til en kort gåtur','Byvandrere','Tag en notesbog og en blyant med','Gør plads til en observation','Notér sted, dato og detalje']
    ]},
    { id:'startup-case-study',version:1,category:['Startup case study','Caso de estudio','Casebeskrivelse'],
      editableSlots:['title','caption','marker0','item0','source'],
      intent:'history',aspect:'16:9',styleId:'cinematic',seed:1,brief:[
      ['The evening lantern','Tell a short story about returning a lost lantern','Short-film viewers','A keeper notices an empty hook','A warm light appears beyond the gate','A neighbour returns the borrowed lantern'],
      ['El farol de la tarde','Cuenta la devolución de un farol perdido','Público de cortometrajes','El guardián ve un gancho vacío','Se ve una luz cálida al otro lado del portón','Un vecino devuelve el farol prestado'],
      ['Aftenlanternen','Fortæl en kort historie om en forsvundet lanterne','Kortfilmseere','Passeren ser en tom krog','Et varmt lys dukker op bag porten','En nabo kommer tilbage med den lånte lanterne']
    ]}
  ];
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
      this.dialog.addEventListener('close',() => {
        this.stopAudioPreview();
        this.cancelRecording?.();
        this.cancelSoundEffect?.();
        this.cancelProviderBrief?.();
        this.cancelAiGeneration?.();
        this.resetGuideReview();
        (this.returnFocus ?? this.launcher).focus();
        this.returnFocus = null;
      });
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
      this.choice('seconds',this.t('Target run time','Duración prevista','Mål for spilletid'),[
        ['20','20 s'],['30','30 s'],['45','45 s'],['60','1 min'],['120','2 min'],['300','5 min']
      ]);
      this.fields.seconds.value = '45';
      const generate = make('button',this.t('Generate six shots','Generar seis tomas','Generér seks scener'),'cs-btn');
      generate.type = 'submit';
      this.form.append(generate);
      this.form.addEventListener('submit',event => {
        event.preventDefault();
        const { seconds,...brief } = Object.fromEntries(Object.entries(this.fields).map(([key,input])=>[key,input.value]));
        this.perform(() => this.stage(api.generate({ ...brief,seconds:Number(seconds),locale:this.locale })));
      });

      this.status = make('p',null,'cs-gallery-status');
      this.status.setAttribute('role','status');
      this.draftUndo = [];
      this.draftRedo = [];
      this.draftActions = make('div',null,'cs-storyboard-actions');
      this.addShotButton = this.button(this.t('Add shot','Añadir toma','Tilføj scene'),
        () => this.perform(() => this.addShot()));
      this.draftUndoButton = this.button(this.t('Undo shot edit','Deshacer edición','Fortryd sceneskift'),
        () => this.perform(() => this.restoreDraft(this.draftUndo,this.draftRedo)));
      this.draftRedoButton = this.button(this.t('Redo shot edit','Rehacer edición','Gentag sceneskift'),
        () => this.perform(() => this.restoreDraft(this.draftRedo,this.draftUndo)));
      this.draftActions.append(this.addShotButton,this.draftUndoButton,this.draftRedoButton);
      this.formatChooser = this.options(Object.keys(api.sizes).map(aspect=>[aspect,aspect]));
      this.formatChooser.addEventListener('change',()=>this.perform(()=>{
        const next = { ...this.recipe,aspect:this.formatChooser.value };
        this.stage(next);
      }));
      this.draftActions.append(this.label(this.t('Storyboard format','Formato del guion','Storyboardformat'),this.formatChooser));
      this.resolutionChooser = this.options([['',''],['full-hd','']]);
      this.resolutionChooser.addEventListener('change',()=>this.perform(()=>{
        const next = {...this.recipe};
        if (this.resolutionChooser.value) next.resolution = this.resolutionChooser.value;
        else delete next.resolution;
        this.stage(next);
      }));
      this.draftActions.append(this.label(this.t('Output resolution','Resolución de salida','Outputopløsning'),this.resolutionChooser));
      this.storyboardLook = this.options(Object.entries(registry.directions).map(([id,direction])=>[id,direction.names[this.language]]));
      this.storyboardLook.addEventListener('change',()=>this.perform(()=>{
        this.stage({...this.recipe,styleId:this.storyboardLook.value});
      }));
      this.draftActions.append(this.label(this.t('Storyboard look','Estilo del guion','Storyboardudtryk'),this.storyboardLook));
      const comparisonPanel = make('div');
      this.formatComparison = make('details',null,'cs-format-comparison');
      this.formatComparison.append(make('summary',this.t('Compare formats','Comparar formatos','Sammenlign formater')));
      comparisonPanel.append(this.formatComparison);
      this.comparisonFrames = make('div');
      this.comparisonMetrics = new WeakMap();
      this.guideReviewButton = this.button(this.t('Check all shots','Comprobar todas las tomas','Kontrollér alle scener'),
        ()=>void this.perform(()=>this.reviewFormatGuides()));
      this.guideReviewButton.hidden = true;
      this.guideReviewStatus = make('p',null,'cs-gallery-status');
      this.guideReviewStatus.setAttribute('role','status');
      this.guideReviewResults = make('ul');
      this.guideReviewResults.hidden = true;
      this.comparisonShot = this.options([]);
      this.comparisonShot.addEventListener('change',()=>this.perform(()=>this.renderFormatComparison()));
      this.formatGuide = make('input');
      this.formatGuide.type = 'checkbox';
      const guideLegend = make('p',this.t(
        'Dashed white marks the safe area, gold marks subtitles, and blue marks a watermark. Shaded edges may be covered by the player.',
        'La línea blanca marca la zona segura, la dorada los subtítulos y la azul la marca de agua. El reproductor puede cubrir los bordes sombreados.',
        'Hvid stipling viser det sikre område, guld viser undertekster, og blå viser vandmærket. Afspilleren kan dække de skyggede kanter.'));
      guideLegend.hidden = true;
      this.customFormatGuide = make('fieldset');
      this.customFormatGuide.hidden = true;
      this.customFormatGuide.append(make('legend',this.t('Custom vertical guide','Guía vertical personalizada','Tilpasset lodret guide')));
      for (const [label,value] of [
        [this.t('Top obstruction (%)','Obstrucción superior (%)','Dækning øverst (%)'),8],
        [this.t('Right obstruction (%)','Obstrucción derecha (%)','Dækning til højre (%)'),15],
        [this.t('Bottom obstruction (%)','Obstrucción inferior (%)','Dækning nederst (%)'),18],
        [this.t('Left obstruction (%)','Obstrucción izquierda (%)','Dækning til venstre (%)'),5]
      ]) {
        const input = make('input',null,'cs-input');
        input.type = 'number';
        input.min = '0';
        input.max = '40';
        input.value = String(value);
        input.addEventListener('change',()=>{
          input.value = String(Math.max(0,Math.min(40,Math.round(input.valueAsNumber || 0))));
          this.updateVerticalGuide();
          this.resetGuideReview();
        });
        this.customFormatGuide.append(this.label(label,input));
      }
      this.formatGuide.addEventListener('change',()=>{
        this.comparisonFrames.classList.toggle('cs-show-format-guides',this.formatGuide.checked);
        this.formatGuideProfile.disabled = !this.formatGuide.checked;
        guideLegend.hidden = !this.formatGuide.checked;
        this.updateVerticalGuide();
        this.resetGuideReview();
      });
      this.formatGuideProfile = this.options([
        ['general',this.t('General','General','Generel')],
        ['shorts','YouTube Shorts'],
        ['reels','Instagram Reels'],
        ['tiktok','TikTok'],
        ['custom',this.t('Custom','Personalizada','Tilpasset')]
      ]);
      this.formatGuideProfile.disabled = true;
      this.formatGuideProfile.addEventListener('change',()=>{
        this.updateVerticalGuide();
        this.resetGuideReview();
      });
      this.formatComparison.append(
        this.label(this.t('Shot to compare','Toma para comparar','Scene til sammenligning'),this.comparisonShot),
        this.label(this.t('Show editor safe areas','Mostrar zonas seguras del editor','Vis sikre områder i editoren'),this.formatGuide),
        this.label(this.t('Vertical platform guide','Guía de plataforma vertical','Lodret platformguide'),this.formatGuideProfile),
        make('p',this.t('Approximate guides. Overlay positions can vary by device and app.',
          'Guías aproximadas. Los controles superpuestos pueden variar según el dispositivo y la aplicación.',
          'Vejledende zoner. Placeringen af betjeningselementer kan variere mellem enheder og apps.')),
        guideLegend,this.customFormatGuide,this.comparisonFrames,this.guideReviewButton,this.guideReviewStatus,this.guideReviewResults
      );
      this.formatComparison.addEventListener('toggle',()=>{
        this.resetGuideReview();
        this.perform(()=>this.renderFormatComparison());
      });
      this.rail = make('nav',null,'cs-storyboard-actions cs-storyboard-rail');
      this.rail.setAttribute('aria-label',this.t('Shot navigator','Navegador de tomas','Scenenavigation'));
      this.chapters = make('nav',null,'cs-storyboard-actions');
      this.chapters.setAttribute('aria-label',this.t('Chapters','Capítulos','Kapitler'));
      this.pacing = make('ul');
      this.pacing.hidden = true;
      this.pacing.setAttribute('aria-label',this.t('Pacing review','Revisión del ritmo','Tempogennemgang'));
      this.grid = make('ol',null,'cs-storyboard-shots');
      this.transcript = this.transcriptEditor();
      const transfer = make('details');
      transfer.append(make('summary',this.t('VisualRecipe JSON','JSON de VisualRecipe','VisualRecipe-JSON')));
      this.json = make('textarea',null,'cs-input');
      this.json.rows = 9;
      this.json.maxLength = api.limits.bytes;
      transfer.append(this.label(this.t('Recipe JSON','JSON de la receta','Opskriftens JSON'),this.json));
      this.designPrompt = this.buildPrompt();
      const tools = make('div',null,'cs-storyboard-actions');
      tools.append(
        this.button(this.t('Check recipe','Comprobar receta','Kontrollér opskrift'),
          () => this.perform(() => this.checkRecipe(this.json.value))),
        this.button(this.t('Validate and stage JSON','Validar y preparar JSON','Validér og klargør JSON'),
          () => this.perform(() => this.stage(api.parse(this.json.value)))),
        this.button(this.t('Load current timeline','Cargar línea de tiempo actual','Indlæs aktuel tidslinje'),
          () => this.perform(() => this.stage(api.fromProject(this.app.project)))),
        this.button(this.t('Download recipe','Descargar receta','Download opskrift'),() => this.perform(() => this.download())),
        this.button(this.t('Download captions (.vtt)','Descargar subtítulos (.vtt)','Download undertekster (.vtt)'),
          ()=>this.perform(()=>this.downloadCaptions()))
      );
      const rights = make('input');
      rights.type = 'checkbox';
      const wav = make('input');
      wav.type = 'file';
      wav.accept = '.wav,audio/wav';
      this.audioResources = new Map();
      this.logoResources = new Map();
      this.footageResources = new Map();
      wav.disabled = true;
      const canRecord = Boolean(navigator.mediaDevices?.getUserMedia && root.MediaRecorder && root.AudioContext);
      const record = this.button(this.t('Record local narration','Grabar narración local','Optag lokal fortællerstemme'),
        ()=>this.perform(()=>beginRecording()));
      const stop = this.button(this.t('Stop and keep recording','Detener y guardar la grabación','Stop og gem optagelsen'),
        ()=>this.perform(()=>finishRecording(true)));
      const cancel = this.button(this.t('Discard recording','Descartar grabación','Kassér optagelsen'),()=>finishRecording(false));
      let recording;
      let pending;
      let processing = null;
      const updateControls = ()=>{
        wav.disabled = !rights.checked || Boolean(processing);
        record.disabled = !canRecord || !rights.checked || Boolean(recording || pending || processing);
        stop.hidden = !recording;
        cancel.hidden = !recording && !pending;
      };
      const release = session => {
        clearTimeout(session.timeout);
        session.stream.getTracks().forEach(track=>track.stop());
      };
      const finishRecording = async keep=>{
        pending = null;
        if (!keep) processing = null;
        const current = recording;
        recording = null;
        if (!current) {
          updateControls();
          return;
        }
        processing = keep ? current : null;
        updateControls();
        try {
          if (current.recorder.state!=='inactive') current.recorder.stop();
          release(current);
          if (!keep) return;
          const audio = await current.result;
          const bytes = await this.recordingWav(audio);
          if (processing===current && this.dialog.open && transfer.open && rights.checked) {
            const id = await this.addLocalAudio(bytes,this.t('Recorded narration.wav','Narración grabada.wav','Optaget fortællerstemme.wav'));
            if (!this.audioEdit) {
              this.audioAsset.value = id;
              this.audioRole.value = 'narration';
              this.audioRole.dispatchEvent(new Event('change'));
            }
          }
        } finally {
          release(current);
          if (processing===current) processing = null;
          updateControls();
        }
      };
      const beginRecording = async ()=>{
        if (this.audioResources.size>=4) throw new Error('AUDIO_LIMIT · 4 local WAV files');
        if (!canRecord || !rights.checked || pending || recording || processing) return;
        const token = Symbol();
        pending = token;
        updateControls();
        let stream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({audio:{channelCount:1},video:false});
          if (pending!==token || !rights.checked || !this.dialog.open || !transfer.open) return;
          const recorder = new root.MediaRecorder(stream);
          const parts = [];
          const result = new Promise((resolve,reject)=>{
            recorder.addEventListener('dataavailable',event=>{ if (event.data.size) parts.push(event.data); });
            recorder.addEventListener('stop',()=>resolve(new Blob(parts,{type:recorder.mimeType})),{once:true});
            recorder.addEventListener('error',event=>reject(event.error),{once:true});
          });
          result.catch(()=>{});
          recorder.start(1000);
          recording = {stream,recorder,result,timeout:setTimeout(()=>this.perform(()=>finishRecording(true)),60000)};
          recorder.addEventListener('error',()=>this.perform(()=>finishRecording(true)),{once:true});
          this.status.textContent = this.t('Recording locally…','Grabando en este dispositivo…','Optager lokalt…');
        } finally {
          if (pending===token) pending = null;
          if (stream && recording?.stream!==stream) stream.getTracks().forEach(track=>track.stop());
          updateControls();
        }
      };
      this.cancelRecording = ()=>{void finishRecording(false);};
      updateControls();
      rights.addEventListener('change',()=>{
        if (!rights.checked) this.cancelRecording();
        updateControls();
      });
      wav.addEventListener('change',()=>this.perform(async()=>{
        const file = wav.files[0];
        wav.value = '';
        if (!file || !rights.checked) return;
        if (file.size>5764096) throw new Error('AUDIO_LIMIT · 4 local WAV files, up to 5.5 MiB each');
        await this.addLocalAudio(new Uint8Array(await file.arrayBuffer()),file.name);
      }));
      transfer.append(this.label(this.t('I own the rights to the selected audio','Tengo los derechos del audio seleccionado',
        'Jeg ejer rettighederne til den valgte lyd'),rights),
      this.label(this.t('Local 48 kHz PCM WAV','WAV PCM local de 48 kHz','Lokal 48 kHz PCM-WAV'),wav));
      if (canRecord) transfer.append(record,stop,cancel);
      transfer.append(tools,this.proceduralAudioEditor(),this.localVoiceEditor(),this.audioEditor());
      transfer.addEventListener('toggle',()=>{
        if (!transfer.open) {
          this.stopAudioPreview();
          this.cancelRecording();
          this.cancelSoundEffect();
          this.cancelLocalVoice?.();
        }
      });
      this.blenderCamera = this.options([
        ['static',this.t('Static camera','Cámara fija','Fast kamera')],
        ['push',this.t('Slow camera push','Acercamiento lento','Langsom indkørsel')]
      ]);
      transfer.append(this.label(this.t('Blender camera movement','Movimiento de cámara en Blender','Kamerabevægelse i Blender'),this.blenderCamera));
      this.blenderModel = this.options([]);
      this.blenderAction = this.options([]);
      this.blenderPropPitch = make('input',null,'cs-input');
      Object.assign(this.blenderPropPitch,{type:'number',min:'-180',max:'180',step:'1',value:'0',required:true,disabled:true});
      this.blenderCues = make('fieldset');
      this.blenderCueValues = new Map();
      this.blenderModel.addEventListener('change',()=>{
        this.refreshBlenderActions('');
        this.refreshBlenderCues();
      });
      transfer.append(make('p',this.t(
        'Blender receives shot timing, cameras, titles and captions. Add audio separately in Blender.',
        'Blender recibe la duración de las tomas, las cámaras, los títulos y los subtítulos. Añade el audio por separado en Blender.',
        'Blender modtager scenetider, kameraer, titler og undertekster. Tilføj lyd separat i Blender.')));
      transfer.append(this.label(this.t('Local GLB prop for Blender','Accesorio GLB local para Blender','Lokal GLB-rekvisit til Blender'),this.blenderModel),
        this.label(this.t('Blender prop action','Acción del accesorio en Blender','Rekvishandling i Blender'),this.blenderAction),
        this.label(this.t('Prop pitch adjustment (degrees)','Ajuste de inclinación del accesorio (grados)',
          'Justering af rekvishældning (grader)'),this.blenderPropPitch),
        this.button(this.t('Download verified GLB prop','Descargar accesorio GLB verificado','Download verificeret GLB-rekvisit'),
          ()=>this.perform(()=>this.downloadBlenderModel())));
      this.blenderReview = make('fieldset');
      this.blenderReview.hidden = true;
      const reviewTitle = make('legend',this.t('Blender shot plan','Plan de tomas para Blender','Sceneplan til Blender'));
      this.blenderReviewSummary = make('p');
      this.blenderReviewShots = make('ol');
      this.blenderApplyBrowser = this.button(this.t('Apply 3D shot plan in browser','Aplicar plan 3D en el navegador',
        'Anvend 3D-sceneplan i browseren'),()=>this.perform(async ()=>this.applyBlenderPlanInBrowser()));
      this.blenderApproval = this.button(this.t('Approve and download Blender shot plan','Aprobar y descargar el plan para Blender',
        'Godkend og download sceneplan til Blender'),()=>this.perform(()=>this.downloadBlenderPlan()));
      this.blenderReview.append(reviewTitle,this.blenderReviewSummary,this.blenderReviewShots,this.blenderApplyBrowser,this.blenderApproval);
      const review = this.button(this.t('Review Blender shot plan','Revisar plan de tomas para Blender',
        'Gennemgå sceneplan til Blender'),()=>this.perform(()=>this.reviewBlenderPlan()));
      for (const control of [this.blenderCamera,this.blenderModel,this.blenderPropPitch,this.blenderAction]) {
        control.addEventListener('input',()=>this.clearBlenderReview());
        control.addEventListener('change',()=>this.clearBlenderReview());
      }
      transfer.append(this.blenderCues,review,this.blenderReview);
      const rendered = make('fieldset');
      rendered.append(make('legend',this.t('Reassemble rendered shots','Montar tomas renderizadas','Saml renderede scener')));
      const planFile = make('input');
      planFile.type = 'file';
      planFile.accept = '.json,application/json';
      const clips = make('input');
      clips.type = 'file';
      clips.multiple = true;
      clips.accept = '.mp4,.webm,video/mp4,video/webm';
      const owned = make('input');
      owned.type = 'checkbox';
      let stagingRendered = false;
      const updateRenderedControls = ()=>{
        stageRendered.disabled = stagingRendered || !owned.checked || !planFile.files[0] || !clips.files.length;
      };
      const stageRendered = this.button(this.t('Stage rendered shots','Preparar tomas renderizadas','Klargør renderede scener'),
        ()=>this.perform(async()=>{
          stagingRendered = true;
          updateRenderedControls();
          try { await this.stageRenderedShots(planFile.files[0],Array.from(clips.files)); }
          finally { stagingRendered = false; updateRenderedControls(); }
        }));
      for (const input of [planFile,clips,owned]) input.addEventListener('change',updateRenderedControls);
      updateRenderedControls();
      rendered.append(
        make('p',this.t('Use the matching storyboard. Select the manifest from Blender, or use the approved plan and name each clip with its shot ID.',
          'Usa el guion correspondiente. Selecciona el manifiesto de Blender o usa el plan aprobado y nombra cada clip con el ID de la toma.',
          'Brug det tilhørende storyboard. Vælg manifestet fra Blender, eller brug den godkendte plan med scene-id som klipnavn.')),
        this.label(this.t('Shot plan or render manifest','Plan de tomas o manifiesto de renderizado','Sceneplan eller rendermanifest'),planFile),
        this.label(this.t('Rendered clips','Clips renderizados','Renderede klip'),clips),
        this.label(this.t('I own publishing rights to these clips','Tengo los derechos de publicación de estos clips',
          'Jeg har udgivelsesrettighederne til disse klip'),owned),stageRendered);
      transfer.append(rendered);


      const footer = make('div',null,'cs-storyboard-actions');
      this.applyButton = this.button(this.t('Replace timeline with storyboard','Sustituir línea de tiempo','Erstat tidslinje med storyboard'),
        () => this.perform(async () => this.apply()));
      this.undoButton = this.button(this.t('Restore previous timeline','Restaurar línea de tiempo anterior','Gendan forrige tidslinje'),
        () => this.perform(() => this.undo()));
      footer.append(this.applyButton,this.undoButton);
      const quick = this.quickCreate();
      const remix = this.templateRemix();
      const assisted = this.assistedDesign();
      const aiStudio = this.aiPromptStudio();
      const modeBar = make('nav',null,'cs-storyboard-actions');
      modeBar.setAttribute('aria-label',this.t('Creation workflow','Flujo de creación','Oprettelsesforløb'));
      const jump = (name,container) => this.button(name,()=>{
        const disclosure = container.matches('details') ? container : container.querySelector('details');
        if (disclosure) {
          disclosure.open = true;
          disclosure.querySelector('summary').focus();
        } else container.querySelector('input').focus();
      });
      modeBar.append(
        jump(this.t('AI Prompt Video','Vídeo por prompt IA','AI-promptvideo'),aiStudio),
        jump(this.t('Quick Create','Creación rápida','Hurtig oprettelse'),quick),
        jump(this.t('Guided Storyboard','Guion guiado','Guidet storyboard'),this.form),
        jump(this.t('Template Remix','Remezcla de plantillas','Tilpas en skabelon'),remix),
        jump(this.t('AI Copy/Paste','Copiar y pegar con IA','Kopiér og indsæt med AI'),assisted),
        this.button(this.t('Advanced Visual Editor','Editor visual avanzado','Avanceret visuel editor'),()=>{
          this.returnFocus = this.app.dom.modeSelect;
          this.dialog.close();
        }),
        jump(this.t('Developer JSON','JSON para desarrolladores','JSON for udviklere'),transfer)
      );
      this.dialog.append(header,modeBar,aiStudio,quick,remix,this.brandEditor(),make('p', this.t('Rule-based planning uses the facts you supply. Enter at least three lines.',
        'La planificación usa los datos que aportas. Escribe al menos tres líneas.',
        'Planlægningen bruger dine oplysninger. Skriv mindst tre linjer.')),this.form,this.status,this.draftActions,comparisonPanel,
        this.rail,this.chapters,this.pacing,this.transcript,this.grid,footer,assisted,transfer);
      document.body.append(this.dialog);
    }

    brandEditor() {
      const container = make('div');
      this.brandPanel = make('details');
      this.brandPanel.append(make('summary',this.t('Brand colours','Colores de marca','Brandfarver')));
      this.brandBackground = make('input');
      this.brandBackground.type = 'color';
      this.brandAccent = make('input');
      this.brandAccent.type = 'color';
      this.brandContrast = make('output');
      this.brandContrast.setAttribute('aria-label',this.t('Brand contrast','Contraste de marca','Brandkontrast'));
      for (const input of [this.brandBackground,this.brandAccent]) {
        input.addEventListener('input',()=>this.updateBrandContrast());
      }
      this.brandLogo = this.options([]);
      this.brandFont = this.options([
        ['',this.t('Template font','Fuente de la plantilla','Skabelonens skrifttype')],
        ['sans',this.t('Clean sans serif','Palo seco','Enkel sans serif')],
        ['display',this.t('Display','De exhibición','Display')],
        ['serif',this.t('Editorial serif','Serifa editorial','Redaktionel serif')]
      ]);
      const rights = make('input');
      rights.type = 'checkbox';
      const file = make('input');
      file.type = 'file';
      file.accept = '.png,image/png';
      file.disabled = true;
      rights.addEventListener('change',()=>{file.disabled = !rights.checked;});
      file.addEventListener('change',()=>this.perform(async()=>{
        const selected = file.files[0];
        file.value = '';
        if (!selected || !rights.checked) return;
        if (selected.size>2*1024*1024 || this.logoResources.size>=3) {
          throw new Error(this.t('Use up to three PNG logos under 2 MiB.', 'Usa hasta tres logos PNG de menos de 2 MiB.',
            'Brug op til tre PNG-logoer på under 2 MiB.'));
        }
        const bytes = new Uint8Array(await selected.arrayBuffer());
        const media = await root.StudioShotComposition.load(bytes,'image/png');
        try {
          if (media.bitmap.width>2048 || media.bitmap.height>2048) throw new Error('LOGO_SIZE_LIMIT');
        } finally {
          media.close();
        }
        const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
        const id = 'sha256:'+Array.from(hash,byte=>byte.toString(16).padStart(2,'0')).join('');
        const asset = {id,mimeType:'image/png',originalFileName:selected.name,rights:{userOwned:true,confirmed:true}};
        this.logoResources.set(id,{asset,bytes});
        this.refreshLogo(id);
      }));
      const brandProject = make('input');
      brandProject.type = 'file';
      brandProject.accept = '.acstudio,.acbrand';
      brandProject.addEventListener('change',()=>this.perform(async()=>{
        const selected = brandProject.files[0];
        brandProject.value = '';
        if (selected) await this.importProjectBrand(selected);
      }));
      this.brandPanel.append(
        this.label(this.t('Background colour','Color de fondo','Baggrundsfarve'),this.brandBackground),
        this.label(this.t('Accent colour','Color de acento','Accentfarve'),this.brandAccent),
        this.brandContrast,
        this.label(this.t('Logo','Logotipo','Logo'),this.brandLogo),
        this.label(this.t('Heading font','Fuente de títulos','Skrifttype til overskrifter'),this.brandFont),
        this.label(this.t('I own publishing rights to this logo','Tengo los derechos de publicación de este logotipo',
          'Jeg har udgivelsesrettighederne til dette logo'),rights),
        this.label(this.t('Upload PNG logo','Subir logotipo PNG','Upload PNG-logo'),file),
        this.label(this.t('Import brand kit or project','Importar kit de marca o proyecto','Importér brandpakke eller projekt'),brandProject),
        this.button(this.t('Download brand kit','Descargar kit de marca','Download brandpakke'),
          ()=>this.perform(()=>this.downloadBrandKit())),
        this.button(this.t('Apply brand colours','Aplicar colores de marca','Anvend brandfarver'),()=>this.perform(()=>{
          const logoAssetId = this.brandLogo.value;
          const font = this.brandFont.value;
          this.stage({...this.recipe,brand:{background:this.brandBackground.value,accent:this.brandAccent.value,
            ...(logoAssetId ? {logoAssetId} : {}),...(font ? {font} : {})}});
        })),
        this.button(this.t('Use template colours','Usar colores de la plantilla','Brug skabelonfarver'),()=>this.perform(()=>{
          const {brand,...original} = this.recipe;
          if (brand) this.stage(original);
        }))
      );
      this.brandLibrary = make('details');
      this.brandLibrary.append(make('summary',this.t('Local brand library','Biblioteca local de marcas','Lokalt brandbibliotek')));
      const kitName = make('input',null,'cs-input');
      kitName.maxLength = 64;
      const savedKits = this.options([['','']]);
      const refresh = async selected=>{
        const names = await this.brandStorage('readonly',store=>store.getAllKeys());
        savedKits.replaceChildren(new Option(this.t('Choose a saved kit','Elige un kit guardado','Vælg en gemt pakke'),''),
          ...names.map(name=>new Option(name,name)));
        savedKits.value = names.includes(selected) ? selected : '';
      };
      this.brandLibrary.addEventListener('toggle',()=>{
        if (this.brandLibrary.open) this.perform(()=>refresh(savedKits.value));
      });
      savedKits.addEventListener('change',()=>{kitName.value = savedKits.value;});
      this.brandLibrary.append(
        this.label(this.t('Saved brand kits','Kits de marca guardados','Gemte brandpakker'),savedKits),
        this.label(this.t('Kit name','Nombre del kit','Pakkens navn'),kitName),
        this.button(this.t('Save or replace local kit','Guardar o reemplazar kit local','Gem eller erstat lokal pakke'),()=>this.perform(async()=>{
          const name = registry.clean(kitName.value,64).trim();
          if (!name) throw new Error(this.t('Give the kit a name.','Ponle un nombre al kit.','Giv pakken et navn.'));
          const archive = this.packageBrandKit();
          const names = await this.brandStorage('readonly',store=>store.getAllKeys());
          if (names.length>=12 && !names.includes(name)) throw new Error(this.t(
            'Remove a kit before saving another.','Elimina un kit antes de guardar otro.','Fjern en pakke, før du gemmer en ny.'));
          await this.brandStorage('readwrite',store=>store.put(archive,name));
          await refresh(name);
        })),
        this.button(this.t('Apply saved kit','Aplicar kit guardado','Anvend gemt pakke'),()=>this.perform(async()=>{
          const selected = savedKits.value;
          const draft = this.recipe;
          if (!selected) return;
          const archive = await this.brandStorage('readonly',store=>store.get(selected));
          if (archive && this.recipe===draft) await this.importProjectBrand(new Blob([archive]));
        })),
        this.button(this.t('Remove saved kit','Eliminar kit guardado','Fjern gemt pakke'),()=>this.perform(async()=>{
          if (!savedKits.value) return;
          await this.brandStorage('readwrite',store=>store.delete(savedKits.value));
          kitName.value = '';
          await refresh('');
        }))
      );
      this.brandPanel.append(this.brandLibrary);
      container.append(this.brandPanel);
      return container;
    }

    updateBrandContrast() {
      const background = this.brandBackground.value;
      const accent = this.brandAccent.value;
      const palette = api.brandPalette({background,accent});
      const surfaces = [palette.background,palette.surface,palette.shade];
      const contrast = root.StudioDesignTokens.contrast;
      const format = new Intl.NumberFormat(this.locale,{maximumFractionDigits:2});
      const ratio = color => format.format(Math.min(...surfaces.map(surface=>contrast(surface,color)))) + ':1';
      const text = ratio(palette.ink);
      const renderedAccent = ratio(palette.accent);
      this.brandContrast.textContent = this.t(
        `Minimum palette contrast. Text ${text}. Accent ${renderedAccent}.`,
        `Contraste mínimo de la paleta. Texto ${text}. Acento ${renderedAccent}.`,
        `Mindste kontrast i paletten. Tekst ${text}. Accent ${renderedAccent}.`);
      if (palette.accent!==accent) this.brandContrast.append(' ' + this.t(
        `Studio renders the accent as ${palette.accent} to improve contrast.`,
        `Studio muestra el acento como ${palette.accent} para mejorar el contraste.`,
        `Studio viser accentfarven som ${palette.accent} for at øge kontrasten.`));
    }

    async addLocalAudio(bytes,name,active=()=>true,provenance=null) {
      const normalized = root.StudioPcmAudio?.normalizeWavTo48kMono ? root.StudioPcmAudio.normalizeWavTo48kMono(bytes) : bytes;
      api.wavSamples(normalized);
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',normalized));
      const id = 'sha256:'+Array.from(digest,byte=>byte.toString(16).padStart(2,'0')).join('');
      if (!active()) return null;
      if (this.audioResources.size>=4 && !this.audioResources.has(id)) throw new Error('AUDIO_LIMIT · 4 local WAV files');
      const rights = {
        userOwned:true,
        confirmed:true,
        ...(provenance ? {
          attribution: provenance.attribution || `Local voice (${provenance.voiceModel || 'synthetic-fallback'})`,
          modifications: provenance.method || 'Generated locally in browser'
        } : {})
      };
      const asset = {id,mimeType:'audio/wav',originalFileName:name,rights};
      this.audioResources.set(id,{asset,bytes:normalized});
      this.refreshAudioEditor();
      this.status.textContent = this.t('Use this local audio ID in the recipe JSON: ','Usa este ID de audio local en el JSON: ',
        'Brug dette lokale lyd-id i opskriftens JSON: ')+id;
      return id;
    }

    async recordingWav(blob) {
      const context = new root.AudioContext({sampleRate:48000});
      try {
        const audio = await context.decodeAudioData(await blob.arrayBuffer());
        if (audio.sampleRate!==48000) throw new Error('AUDIO_SAMPLE_RATE');
        const channels = Array.from({length:audio.numberOfChannels},(_,index)=>audio.getChannelData(index));
        const length = Math.min(audio.length,60*48000);
        return root.StudioPcmAudio.encodeMonoWav(length,index=>
          channels.reduce((sum,channel)=>sum+channel[index],0)/channels.length);
      } finally {
        await context.close();
      }
    }

    async brandStorage(mode,operation) {
      const db = await new Promise((resolve,reject)=>{
        const request = indexedDB.open('anyconverter-studio-brand-library',1);
        request.onupgradeneeded = ()=>request.result.createObjectStore('kits');
        request.onsuccess = ()=>resolve(request.result);
        request.onerror = ()=>reject(request.error);
      });
      try {
        return await new Promise((resolve,reject)=>{
          const transaction = db.transaction('kits',mode);
          const request = operation(transaction.objectStore('kits'));
          transaction.oncomplete = ()=>resolve(request.result);
          transaction.onabort = ()=>reject(transaction.error ?? request.error);
        });
      } finally {
        db.close();
      }
    }

    packageBrandKit() {
      const brand = this.recipe?.brand;
      if (!brand) throw new Error(this.t('Apply a brand before downloading the kit.',
        'Aplica una marca antes de descargar el kit.','Anvend et brand, før du downloader pakken.'));
      const id = brand.logoAssetId;
      const asset = id ? this.resources().get(id) : undefined;
      const bytes = id ? this.logoResources.get(id)?.bytes ?? this.app.assetBlobs.get(id) : undefined;
      if (id && (asset?.mimeType!=='image/png' || !bytes || root.StudioAssetRegistry.rightsStatus(asset.rights)!=='recorded')) {
        throw new Error(this.t('The brand needs its embedded PNG logo and recorded rights.',
          'La marca requiere el logotipo PNG incorporado y sus derechos registrados.',
          'Brandet kræver sit indlejrede PNG-logo og registrerede rettigheder.'));
      }
      const kit = {brandKitVersion:1,brand,projectId:crypto.randomUUID(),revisionId:crypto.randomUUID(),
        title:'AnyConverter Brand Kit',kind:'brand-kit',assets:asset ? [asset] : []};
      return this.app.archive.package(kit,id ? new Map([[id,bytes]]) : new Map());
    }

    downloadBrandKit() {
      const archive = this.packageBrandKit();
      const url = URL.createObjectURL(new Blob([archive],{type:'application/zip'}));
      this.app.downloadFile(url,'brand-kit.acbrand');
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }

    async importProjectBrand(file) {
      const draft = this.recipe;
      if (!draft) return;
      if (file.size>this.app.archive.maxTotalDecompressed) {
        throw new Error(this.t('This project exceeds the archive size limit.','Este proyecto supera el tamaño máximo de archivo.',
          'Projektet overskrider arkivets størrelsesgrænse.'));
      }
      const {project,assets} = this.app.archive.unpackage(new Uint8Array(await file.arrayBuffer()));
      const brand = project.brandKitVersion===1 ? project.brand : project.visualRecipe?.original?.brand;
      if (!brand) throw new Error(this.t('This project has no saved brand.','Este proyecto no tiene una marca guardada.','Projektet har intet gemt brand.'));
      const next = {...draft,brand};
      api.validate(next);
      const id = brand.logoAssetId;
      if (!id) {
        if (draft===this.recipe) this.stage(next);
        return;
      }
      const asset = project.assets?.find(item=>item.id===id);
      const bytes = assets.get(id);
      if (asset?.mimeType!=='image/png' || !bytes || bytes.byteLength>2*1024*1024 ||
          root.StudioAssetRegistry.rightsStatus(asset.rights)!=='recorded') {
        throw new Error(this.t('The brand needs its embedded PNG logo and recorded rights.',
          'La marca requiere el logotipo PNG incorporado y sus derechos registrados.',
          'Brandet kræver sit indlejrede PNG-logo og registrerede rettigheder.'));
      }
      const media = await root.StudioShotComposition.load(bytes,'image/png');
      try {
        if (media.bitmap.width>2048 || media.bitmap.height>2048) throw new Error('LOGO_SIZE_LIMIT');
      } finally {
        media.close();
      }
      if (draft!==this.recipe) return;
      const previous = this.logoResources.get(id);
      if (!previous && this.logoResources.size>=3) throw new Error('LOGO_SIZE_LIMIT');
      this.logoResources.set(id,{asset,bytes});
      try {
        this.stage(next);
      } catch (error) {
        if (previous) this.logoResources.set(id,previous);
        else this.logoResources.delete(id);
        throw error;
      }
    }

    refreshLogo(selected) {
      const options = [['',this.t('No logo','Sin logotipo','Intet logo')]];
      for (const [id,asset] of this.resources()) {
        if (asset.mimeType==='image/png' && root.StudioAssetRegistry.rightsStatus(asset.rights)==='recorded') {
          options.push([id,asset.originalFileName ?? id]);
        }
      }
      this.brandLogo.replaceChildren(...options.map(([id,label])=>new Option(label,id)));
      this.brandLogo.value = selected ?? this.recipe?.brand?.logoAssetId ?? '';
    }

    aiPromptStudio() {
      const container = make('div');
      const panel = make('details',null,'cs-ai-prompt-studio');
      panel.append(make('summary',this.t(
        'AI Prompt to Video (Free Local / Hugging Face / Kaggle / Gemini)',
        'Crear vídeo desde prompt con IA (Local gratuito / Hugging Face / Kaggle / Gemini)',
        'AI-prompt til video (Gratis lokal / Hugging Face / Kaggle / Gemini)')));
      const promptInput = make('textarea',null,'cs-input');
      Object.assign(promptInput,{
        rows:3,maxLength:1800,
        placeholder:this.t(
          'Describe the video you want AnyConverter to create (e.g. Explain how solar panels work in 4 visual steps)…',
          'Describe el vídeo que quieres crear en AnyConverter (p. ej., Explica cómo funciona la energía solar en 4 pasos)…',
          'Beskriv den video, du vil have AnyConverter til at oprette (f.eks. Forklar hvordan solceller virker i 4 trin)…')
      });
      const providerSelect = this.options([
        ['free-local',this.t('Built-in storyboard + background music (No Key)','Guion integrado + música de fondo (sin clave)','Indbygget storyboard + baggrundsmusik (uden nøgle)')],
        ['huggingface-free',this.t('Hugging Face Inference (hf_ token · Qwen3.5 + SD3)','Hugging Face Inference (token hf_ · Qwen3.5 + SD3)','Hugging Face Inference (hf_-token · Qwen3.5 + SD3)')],
        ['gemini-free',this.t('Google Gemini Free Developer Tier (API key)','Google Gemini nivel gratuito (clave API)','Google Gemini gratis udviklerniveau (API-nøgle)')],
        ['kaggle-colab',this.t('Kaggle / Google Colab Free GPU Notebook (.ipynb + .zip)','Cuaderno GPU gratuito en Kaggle / Colab (.ipynb + .zip)','Gratis GPU-notebook i Kaggle / Colab (.ipynb + .zip)')]
      ],'free-local');
      const aspectSelect = this.options([
        ['9:16',this.t('Vertical (9:16)','Vertical (9:16)','Lodret (9:16)')],
        ['16:9',this.t('Wide (16:9)','Horizontal (16:9)','Bred (16:9)')],
        ['1:1',this.t('Square (1:1)','Cuadrado (1:1)','Kvadratisk (1:1)')]
      ],'16:9');
      const durationSelect = this.options([['20','20 s'],['30','30 s'],['45','45 s']],'30');
      const styleSelect = this.options(Object.entries(registry.directions).map(([id,dir])=>[id,dir.names[this.language]]),'product');
      const keyInput = make('input',null,'cs-input');
      Object.assign(keyInput,{type:'password',autocomplete:'off',spellcheck:false,maxLength:160});
      const keyLabel = this.label(this.t('AI provider token or key (optional, header-only, never saved)',
        'Token o clave del proveedor de IA (opcional, solo en cabecera, nunca se guarda)',
        'AI-udbyder-token eller -nøgle (valgfrit, kun i header, gemmes aldrig)'),keyInput);
      const workerUrlInput = make('input',null,'cs-input');
      Object.assign(workerUrlInput,{type:'url',autocomplete:'off',spellcheck:false,maxLength:300,placeholder:'https://your-worker.workers.dev'});
      const workerUrlLabel = this.label(this.t('Kaggle Worker / Proxy URL (optional)',
        'URL del Worker / proxy de Kaggle (opcional)',
        'Kaggle Worker-/proxy-URL (valgfri)'),workerUrlInput);
      const workerPinInput = make('input',null,'cs-input');
      Object.assign(workerPinInput,{type:'password',autocomplete:'off',spellcheck:false,maxLength:200});
      const workerPinLabel = this.label(this.t('Worker PIN or username:key (optional)',
        'PIN del Worker o usuario:clave (opcional)',
        'Worker-PIN eller brugernavn:nøgle (valgfri)'),workerPinInput);
      const continuityInput = make('textarea',null,'cs-input');
      Object.assign(continuityInput,{rows:2,maxLength:140});
      const continuityLabel = this.label(this.t('Characters and setting for every GPU scene (optional; helps consistency, cannot guarantee it)',
        'Personajes y entorno de todas las escenas GPU (opcional; ayuda, no lo garantiza)',
        'Figurer og miljø i alle GPU-scener (valgfrit; hjælper, men garanterer ikke)'),continuityInput);
      const syncKeyField = ()=>{
        continuityLabel.hidden = providerSelect.value !== 'kaggle-colab';
        keyLabel.hidden = !['huggingface-free','gemini-free'].includes(providerSelect.value);
        workerUrlLabel.hidden = workerPinLabel.hidden = providerSelect.value !== 'kaggle-colab';
      };
      providerSelect.addEventListener('change',syncKeyField);
      syncKeyField();

      const narrateInput = make('input');
      narrateInput.type = 'checkbox';
      const narrateLabel = this.label(this.t('Add spoken voice-over (English; downloads about 90 MB the first time)',
        'Añadir locución hablada (solo en inglés)','Tilføj speak (kun engelsk)'),narrateInput);
      narrateLabel.hidden = !root.StudioKokoroTTS?.supports(this.locale);
      const licenceInput = make('input');
      licenceInput.type = 'checkbox';
      const licenceLabel = this.label(this.t('I have checked the AI model licences and may use their output',
        'He revisado las licencias de los modelos de IA y puedo usar sus resultados',
        'Jeg har tjekket AI-modellernes licenser og må bruge deres resultater'),licenceInput);
      const requireLicence = ()=>{
        if (!licenceInput.checked) throw new Error(this.t('Confirm the AI model licences before using generated media.',
          'Confirma las licencias de los modelos de IA antes de usar contenido generado.',
          'Bekræft AI-modellernes licenser, før genereret indhold bruges.'));
      };

      const statusLine = make('p',null,'cs-gallery-status');
      statusLine.setAttribute('role','status');
      let pendingCtrl = null;
      this.cancelAiGeneration = ()=>{
        pendingCtrl?.abort();
        keyInput.value = '';
        workerPinInput.value = '';
      };

      const generateBtn = this.button(this.t('Generate AI Video Project','Generar proyecto de vídeo IA','Generér AI-videoprojekt'),()=>this.perform(async ()=>{
        const rawPrompt = promptInput.value.trim();
        if (!rawPrompt) {
          throw new Error(this.t('Enter a video prompt before generating.',
            'Escribe una descripción del vídeo antes de generar.',
            'Indtast en videoprompt, før du genererer.'));
        }
        const compiler = root.CreativeStudio?.PromptCompiler ? new root.CreativeStudio.PromptCompiler() : null;
        if (!compiler) throw new Error('PromptCompiler unavailable');
        const mode = providerSelect.value;
        const token = keyInput.value.trim();
        keyInput.value = '';
        const workerRaw = workerUrlInput.value.trim();
        const workerSecret = workerPinInput.value.trim();
        workerPinInput.value = '';
        const useWorker = mode === 'kaggle-colab' && workerRaw !== '';
        if (useWorker && !/^https?:\/\/[^\s/]+/i.test(workerRaw)) {
          throw new Error(this.t('Worker URL must start with http:// or https://.',
            'La URL del Worker debe empezar por http:// o https://.',
            'Worker-URL skal starte med http:// eller https://.'));
        }
        if (useWorker || (mode === 'huggingface-free' && token)) requireLicence();
        const narrate = narrateInput.checked && !narrateLabel.hidden;
        pendingCtrl = new AbortController();
        const signal = pendingCtrl.signal;
        const onStatus = message=>{ statusLine.textContent = message; };
        generateBtn.disabled = true;
        const notes = [];
        let brief = compiler.buildBriefFromPrompt(rawPrompt,{
          locale:this.locale,aspect:aspectSelect.value,styleId:styleSelect.value,seconds:Number(durationSelect.value)
        });
        const generatedAssets = [];
        try {
          if (mode === 'huggingface-free') {
            const HfAdapter = root.CreativeStudio?.AiProviderAdapter?.HuggingFaceProviderAdapter || root.CreativeStudio?.HuggingFaceProviderAdapter;
            if (!token || !/^hf_[A-Za-z0-9]{20,140}$/.test(token)) {
              notes.push(this.t('No hf_ token entered; used free local prompt compiler.',
                'Sin token hf_; se usó el planificador local gratuito.',
                'Intet hf_-token angivet; brugte gratis lokal promptplanlægger.'));
            } else if (HfAdapter) {
              const hf = new HfAdapter({apiKey:token});
              try {
                statusLine.textContent = this.t('Requesting Hugging Face brief plan…','Solicitando guion a Hugging Face…','Anmoder om Hugging Face-oplæg…');
                const remoteBrief = await hf.draftBrief(rawPrompt,{locale:this.locale,approval:{approvedByUser:true,maxApprovedRequests:1}},signal);
                brief = { ...brief, ...remoteBrief, scenes:null };
              } catch {
                notes.push(this.t('HF text endpoint unavailable; used local prompt plan.',
                  'Endpoint de texto HF no disponible; se usó plan local.',
                  'HF-teksttjeneste utilgængelig; brugte lokal plan.'));
              }
              try {
                statusLine.textContent = this.t('Requesting Hugging Face FLUX visual plate…','Generando imagen con Hugging Face FLUX…','Genererer billede med Hugging Face FLUX…');
                const job = await hf.submitApprovedJob({prompt:`Clean editorial visual illustration for: ${brief.topic}`,count:1},
                  {approvedByUser:true,maxApprovedRequests:1});
                if (job.status !== 'COMPLETED' && job.error) {
                  notes.push(job.statusCode === 402
                    ? this.t('Hugging Face account requires credits/PRO (HTTP 402); using built-in visuals.',
                      'La cuenta de Hugging Face requiere créditos o PRO (HTTP 402); usando gráficos integrados.',
                      'Hugging Face-kontoen kræver kreditter/PRO (HTTP 402); bruger indbygget grafik.')
                    : job.error);
                }
                const outputs = job.status === 'COMPLETED' ? await hf.fetchResults(job) : [];
                for (const item of outputs) {
                  const raw = item.blob ? new Uint8Array(await item.blob.arrayBuffer())
                    : item.base64 ? Uint8Array.from(atob(item.base64),c=>c.charCodeAt(0)) : null;
                  if (raw && /^image\/(png|jpeg|webp)$/.test(item.mimeType || '')) {
                    const hashBuf = new Uint8Array(await crypto.subtle.digest('SHA-256',raw));
                    const id = 'sha256:'+Array.from(hashBuf,b=>b.toString(16).padStart(2,'0')).join('');
                    const asset = {
                      id,mimeType:item.mimeType,originalFileName:'hf-generated.'+(item.mimeType==='image/png'?'png':'jpg'),
                      sizeBytes:raw.byteLength,rights:{license:'Hugging Face Inference (User Token)',creator:'Hugging Face Router',
                        attribution:hf.modelId,userOwned:true,confirmed:true}
                    };
                    this.footageResources.set(id,{asset,bytes:raw});
                    generatedAssets.push(id);
                  }
                }
              } catch {
                notes.push(this.t('HF image endpoint skipped (CORS/quota); using procedural visuals.',
                  'Imagen HF omitida (CORS/cuota); usando gráficos integrados.',
                  'HF-billedgenerering sprunget over (CORS/kvote); bruger indbygget grafik.'));
              } finally {
                await hf.disconnect();
              }
            }
          } else if (mode === 'gemini-free') {
            if (!token || !/^[A-Za-z0-9_-]{20,128}$/.test(token)) {
              notes.push(this.t('No Gemini key entered; used free local prompt compiler.',
                'Sin clave Gemini; se usó el planificador local gratuito.',
                'Ingen Gemini-nøgle angivet; brugte gratis lokal planlægger.'));
            } else {
              try {
                statusLine.textContent = this.t('Requesting Gemini storyboard brief…','Solicitando borrador a Gemini…','Anmoder om Gemini-oplæg…');
                const remoteBrief = await this.requestProviderBrief(rawPrompt,token,signal);
                brief = { ...brief, ...remoteBrief, scenes:null };
              } catch {
                notes.push(this.t('Gemini request fell back to local prompt planner.',
                  'La solicitud a Gemini usó el planificador local.',
                  'Gemini faldt tilbage på lokal planlægger.'));
              }
            }
          } else if (useWorker) {
            // One GPU scene per user-written clause; the Worker adds shot-type variety to any others.
            const scenes = brief.scenes.slice(0,Math.min(8,Math.floor(Number(durationSelect.value)/4))).map((line,index)=>index ? `${brief.topic}, ${line}` : line);
            const job = { prompt:rawPrompt,scenes,aspect:aspectSelect.value,seconds:Number(durationSelect.value),styleId:styleSelect.value,
              continuity:continuityInput.value.trim(),narrate,signal,onStatus };
            const zipBlob = await this.runKaggleWorkerJob(workerRaw,workerSecret,job,signal,(msg)=>{ statusLine.textContent = msg; });
            statusLine.textContent = this.t('Importing Kaggle GPU package…','Importando paquete GPU de Kaggle…','Importerer Kaggle GPU-pakke…');
            const result = await this.importAiNotebookPackage(zipBlob,job);
            statusLine.textContent = this.t(
              'Kaggle GPU video package imported with its soundtrack. Click Export Video when ready.',
              'Paquete de vídeo GPU de Kaggle importado con música de fondo. Pulsa Exportar vídeo.',
              'Kaggle GPU-videopakke importeret med baggrundsmusik. Klik på Eksporter video, når du er klar.')
              + this.packageWarning(result);
            return;
          } else if (mode === 'kaggle-colab') {
            notes.push(this.t('Built local preview draft; download the Kaggle/Colab notebook below for GPU clips.',
              'Borrador local creado; descarga el cuaderno Kaggle/Colab abajo para clips con GPU.',
              'Lokal kladde oprettet; download Kaggle/Colab-notebooken nedenfor til GPU-klip.'));
          }

          const recipe = compiler.buildPromptRecipe(brief);
          if (generatedAssets.length) recipe.shots[0].assetRefs = { visual:generatedAssets[0] };
          if (recipe.durationFrames < Number(durationSelect.value) * 30) {
            notes.push(this.t(`Video is ${recipe.durationFrames/30} s: add more sentences for a longer one.`,
              `El vídeo dura ${recipe.durationFrames/30} s: añade más frases para alargarlo.`,
              `Videoen er ${recipe.durationFrames/30} s: tilføj flere sætninger for en længere video.`));
          }

          await this.attachSoundtrack(recipe,{narrate,signal,onStatus});

          this.stage(recipe);
          for (const [k,v] of Object.entries(brief)) if (v != null && this.fields[k]) this.fields[k].value = String(v);
          await this.apply();
          statusLine.textContent = (notes.length ? notes.join(' ') + ' ' : '') + (narrate ? this.t(
            'Video with spoken voice-over and background music applied to the timeline. Click Export Video when ready.',
            'Vídeo con locución y música aplicado a la línea de tiempo. Pulsa Exportar vídeo.',
            'Video med speak og musik lagt på tidslinjen. Klik på Eksporter video når du er klar.') : this.t(
            'Video with background music applied to the timeline (no voice-over; add yours in the audio panel). Click Export Video when ready.',
            'Vídeo con música de fondo aplicado a la línea de tiempo (sin locución; añade la tuya en el panel de audio). Pulsa Exportar vídeo.',
            'Video med baggrundsmusik lagt på tidslinjen (ingen speak; tilføj din egen i lydpanelet). Klik på Eksporter video når du er klar.'));
        } finally {
          pendingCtrl = null;
          generateBtn.disabled = false;
        }
      }));

      const notebookBtn = this.button(this.t('Download Kaggle / Colab GPU Notebook (.ipynb)',
        'Descargar cuaderno GPU Kaggle / Colab (.ipynb)',
        'Download Kaggle / Colab GPU-notebook (.ipynb)'),()=>this.perform(()=>{
        const gen = root.CreativeStudio?.NotebookWorkflow?.NotebookWorkflowGenerator;
        if (!gen) throw new Error('NotebookWorkflowGenerator unavailable');
        const text = (promptInput.value.trim() || this.fields.topic?.value || 'Cinematic AI Video Story').replace(/"/g,"'");
        const compiler = new root.CreativeStudio.PromptCompiler();
        const seconds = Number(durationSelect.value);
        const nb = gen.generateNotebook({
          aspect:aspectSelect.value,
          styleId:styleSelect.value,
          continuity:continuityInput.value.trim(),
          scenes:compiler.buildBriefFromPrompt(text,{locale:this.locale,seconds}).scenes.slice(0,Math.min(8,Math.floor(seconds/4))),
          title:'AnyConverter AI Video Generator',
          modelId:'stabilityai/stable-video-diffusion-img2vid-xt',
          defaultPrompt:text
        });
        const url = URL.createObjectURL(new Blob([JSON.stringify(nb,null,2)],{type:'application/x-ipynb+json'}));
        this.app.downloadFile(url,'anyconverter-ai-video-kaggle-colab.ipynb');
        setTimeout(()=>URL.revokeObjectURL(url),1000);
        statusLine.textContent = this.t(
          'Downloaded .ipynb notebook. Run it on free Kaggle or Colab GPU, then import the output .zip below.',
          'Cuaderno .ipynb descargado. Ejecútalo en Kaggle o Colab GPU gratuito e importa el .zip abajo.',
          'Notebook (.ipynb) downloadet. Kør den på gratis Kaggle- eller Colab-GPU, og importér output-.zip nedenfor.');
      }));

      const zipInput = make('input');
      zipInput.type = 'file';
      zipInput.accept = '.zip,application/zip';
      zipInput.addEventListener('change',()=>this.perform(async ()=>{
        const file = zipInput.files?.[0];
        if (!file) return;
        zipInput.value = '';
        requireLicence();
        const result = await this.importAiNotebookPackage(file);
        zipInput.value = '';
        statusLine.textContent = this.t(
          'Imported AI output package (.zip) into timeline shots cleanly.',
          'Paquete de salida IA (.zip) importado a las tomas de la línea de tiempo.',
          'AI-outputpakke (.zip) importeret i tidslinjens scener.')
          + this.packageWarning(result);
      }));

      const cancelBtn = this.button(this.t('Cancel AI generation','Cancelar generación IA','Annuller AI-generering'),()=>{
        this.cancelAiGeneration?.();
        statusLine.textContent = this.t('AI generation cancelled.','Generación IA cancelada.','AI-generering annulleret.');
      });
      const actions = make('div',null,'cs-storyboard-actions');
      actions.append(generateBtn,cancelBtn,notebookBtn);
      panel.append(
        this.label(this.t('Video idea or prompt','Idea o prompt del vídeo','Videoidé eller prompt'),promptInput),
        this.label(this.t('Free AI engine','Motor de IA gratuito','Gratis AI-motor'),providerSelect),
        this.label(this.t('Output shape','Formato de salida','Outputformat'),aspectSelect),
        this.label(this.t('Video duration','Duración del vídeo','Videolængde'),durationSelect),
        this.label(this.t('Visual direction','Dirección visual','Visuel retning'),styleSelect),
        keyLabel,workerUrlLabel,workerPinLabel,continuityLabel,narrateLabel,licenceLabel,actions,
        this.label(this.t('Import AI output package (.zip from Kaggle/Colab)',
          'Importar paquete de salida IA (.zip de Kaggle/Colab)',
          'Importér AI-outputpakke (.zip fra Kaggle/Colab)'),zipInput),
        statusLine
      );
      container.append(panel);
      return container;
    }

    async runKaggleWorkerJob(rawUrl,secret,job,signal,onStatus) {
      const base = rawUrl.replace(/\/+$/,'');
      const headers = {};
      if (secret) {
        const sep = secret.indexOf(':');
        if (sep > 0) {
          headers['X-Kaggle-Username'] = secret.slice(0,sep).trim();
          headers['X-Kaggle-Key'] = secret.slice(sep + 1).trim();
        } else {
          headers['X-Studio-Pin'] = secret;
        }
      }
      const redact = (text)=>{
        let out = String(text ?? '');
        for (const part of [secret,headers['X-Kaggle-Key'],headers['X-Kaggle-Username']]) {
          if (part && part.length > 1) out = out.split(part).join('***');
        }
        return out.slice(0,200);
      };
      const call = async (path,init)=>{
        let res;
        try {
          res = await fetch(base + path,{
            ...init,signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',
            headers:{...headers,...(init?.headers || {})}
          });
        } catch (err) {
          if (signal.aborted) throw err;
          throw new Error(this.t('Could not reach the Kaggle Worker. Check the URL and your connection.',
            'No se pudo conectar con el Worker de Kaggle. Revisa la URL y tu conexión.',
            'Kunne ikke nå Kaggle Worker. Tjek URL og din forbindelse.'));
        }
        if (!res.ok) {
          let detail = '';
          try { detail = (await res.json())?.error || ''; } catch { /* non-JSON error */ }
          throw new Error(this.t('Kaggle Worker error','Error del Worker de Kaggle','Fejl fra Kaggle Worker')
            + ` (HTTP ${res.status})` + (detail ? ': ' + redact(detail) : ''));
        }
        return res;
      };
      const sleep = (ms)=>new Promise((resolve,reject)=>{
        const timer = setTimeout(resolve,ms);
        signal.addEventListener('abort',()=>{ clearTimeout(timer); reject(new DOMException('Aborted','AbortError')); },{once:true});
      });
      onStatus(this.t('Starting Kaggle GPU job…','Iniciando trabajo GPU de Kaggle…','Starter Kaggle GPU-job…'));
      const started = await (await call('/kaggle/start',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({prompt:job.prompt,scenes:job.scenes,aspect:job.aspect,seconds:job.seconds,
          styleId:job.styleId,continuity:job.continuity})
      })).json();
      if (!started?.ok || !started.slug) throw new Error(this.t('Kaggle Worker did not start the job.','El Worker no inició el trabajo.','Worker startede ikke jobbet.'));
      const slug = encodeURIComponent(started.slug);
      const deadline = Date.now() + 60 * 60 * 1000;
      let delay = 2000;
      for (;;) {
        await sleep(delay);
        delay = Math.min(delay + 1000,10000);
        const state = await (await call(`/kaggle/status?slug=${slug}`)).json();
        const status = String(state?.status || '').toLowerCase();
        onStatus(this.t('Kaggle GPU job status: ','Estado del trabajo GPU de Kaggle: ','Kaggle GPU-jobstatus: ') + redact(status || 'unknown'));
        if (status === 'complete') break;
        if (status === 'error' || status === 'cancelacknowledged' || status === 'failed') {
          throw new Error(this.t('Kaggle GPU job failed','El trabajo GPU de Kaggle falló','Kaggle GPU-jobbet fejlede')
            + (state?.failureMessage ? ': ' + redact(state.failureMessage) : ''));
        }
        if (Date.now() > deadline) throw new Error(this.t('Kaggle GPU job timed out.','El trabajo GPU de Kaggle agotó el tiempo.','Kaggle GPU-jobbet fik timeout.'));
      }
      return await (await call(`/kaggle/output?slug=${slug}`)).blob();
    }

    async attachSoundtrack(recipe,{narrate=false,signal,onStatus}={}) {
      if (!root.StudioPcmAudio?.synthesizeMusicBedWav) return;
      // Scenes that repeat one line (several clips for it) are narrated once across all of them.
      const groups = [];
      for (const shot of recipe.shots) {
        const content = shot.payload?.content || {};
        const text = String(content.caption || content.title || '').replace(/…$/,'').trim();
        if (groups.length && groups.at(-1).text === text) groups.at(-1).shots.push(shot);
        else groups.push({text,shots:[shot]});
      }
      if (narrate) {
        for (const [index,group] of groups.entries()) {
          if (!group.text) continue;
          onStatus?.(this.t(`Generating voice-over ${index + 1} of ${groups.length}… (the first run downloads about 90 MB)`,
            `Generando locución ${index + 1} de ${groups.length}…`,`Genererer speak ${index + 1} af ${groups.length}…`));
          group.samples = await root.StudioKokoroTTS.speak(group.text,{signal});
          // Lengthen the scene when the sentence needs longer than its planned time.
          const needed = Math.ceil((group.samples.length / 48000 + .8) * 30);
          const planned = group.shots.reduce((sum,shot)=>sum + shot.durationFrames - shot.transitionOut.overlap,0);
          if (needed > planned) group.shots.at(-1).durationFrames += needed - planned;
        }
        recipe.durationFrames = recipe.shots.reduce((sum,shot)=>sum + shot.durationFrames - shot.transitionOut.overlap,0);
        if (recipe.durationFrames > 1800) throw new Error(this.t(
          'The voice-over is longer than 60 seconds. Use fewer or shorter sentences.',
          'La locución supera los 60 segundos. Usa menos frases o más cortas.',
          'Speaken er længere end 60 sekunder. Brug færre eller kortere sætninger.'));
      }
      let frame = 0;
      const starts = recipe.shots.map(shot=>{
        const at = frame / 30;
        frame += shot.durationFrames - shot.transitionOut.overlap;
        return at;
      });
      const speech = groups.filter(group=>group.samples)
        .map(group=>({at:starts[recipe.shots.indexOf(group.shots[0])] + .4,samples:group.samples}));
      const seconds = Math.min(60,recipe.durationFrames / 30);
      const { bytes:wavBytes } = root.StudioPcmAudio.synthesizeMusicBedWav(seconds,starts.slice(1),speech);
      const wavHash = new Uint8Array(await crypto.subtle.digest('SHA-256',wavBytes));
      const wavId = 'sha256:'+Array.from(wavHash,b=>b.toString(16).padStart(2,'0')).join('');
      const wavAsset = {
        id:wavId,mimeType:'audio/wav',originalFileName:speech.length ? 'ai-prompt-narration.wav' : 'ai-prompt-music.wav',
        sizeBytes:wavBytes.byteLength,rights:{userOwned:true,confirmed:true}
      };
      this.audioResources.set(wavId,{asset:wavAsset,bytes:wavBytes});
      recipe.audio = {
        version:1,
        clips:[{
          id:'clip-ai-music',assetId:wavId,startSample:0,trimSample:0,
          durationSamples:Math.round(seconds * 48000),volume:0.9,fadeInSamples:0,fadeOutSamples:0,role:speech.length ? 'narration' : 'music'
        }]
      };
    }

    async importAiNotebookPackage(file,opts = null) {
      const archive = this.app.archive || (root.AcStudioArchive ? new root.AcStudioArchive() : null);
      if (!archive?.readZipEntriesAsync) throw new Error('ZIP reader unavailable');
      const entries = await archive.readZipEntriesAsync(new Uint8Array(await file.arrayBuffer()));
      const manifestEntry = entries.find(e=>e.name==='manifest.json' || e.name.endsWith('/manifest.json'));
      if (!manifestEntry) throw new Error('Package missing manifest.json');
      const manifestText = new TextDecoder('utf-8',{fatal:true}).decode(manifestEntry.data);
      const manifest = JSON.parse(manifestText);
      const declared = Array.isArray(manifest.files) ? manifest.files : [];
      if (!declared.length) throw new Error('Package manifest contains no media entries');
      const importedAssets = [];
      const byScene = new Map();
      let stills = 0;
      let doubtful = 0;
      for (const item of declared) {
        const match = entries.find(e=>e.name===item.name || e.name.endsWith('/'+item.name));
        if (!match) throw new Error(`Missing declared media in ZIP: ${item.name}`);
        const raw = new Uint8Array(match.data);
        const mimeType = item.type || (item.name.endsWith('.webm') ? 'video/webm'
          : item.name.endsWith('.mp4') ? 'video/mp4'
          : item.name.endsWith('.png') ? 'image/png' : 'image/jpeg');
        const h = new Uint8Array(await crypto.subtle.digest('SHA-256',raw));
        const id = 'sha256:'+Array.from(h,b=>b.toString(16).padStart(2,'0')).join('');
        if (item.sha256 && id !== 'sha256:'+item.sha256) throw new Error(`Package file does not match its manifest hash: ${item.name}`);
        if (item.fallback) stills += 1;
        if (item.quality?.passed === false) doubtful += 1;
        if (Number.isInteger(item.scene)) byScene.set(item.scene,id);
        const asset = {
          id,mimeType,originalFileName:item.name.split('/').pop(),sizeBytes:raw.byteLength,
          rights:{license:manifest.model_id || 'AI Notebook Output',creator:'Kaggle / Colab GPU',
            attribution:manifest.prompt || '',userOwned:true,confirmed:true}
        };
        this.footageResources.set(id,{asset,bytes:raw});
        importedAssets.push(asset);
      }
      let base;
      if (!opts && this.recipe) base = structuredClone(this.recipe);
      else {
        const compiler = new root.CreativeStudio.PromptCompiler();
        base = compiler.buildPromptRecipe(compiler.buildBriefFromPrompt(opts?.prompt || manifest.prompt || 'AI Generated Notebook Video',{
          locale:this.locale,seconds:opts?.seconds || 30,aspect:opts?.aspect || '16:9',...(opts?.styleId ? {styleId:opts.styleId} : {})
        }),{keepDuration:true,minScenes:byScene.size ? Math.max(...byScene.keys()) : importedAssets.length});
      }
      base.shots = base.shots.map((shot,index)=>{
        // A numbered clip belongs to its own scene only; older unnumbered packages are placed in order.
        const chosen = byScene.size ? byScene.get(index + 1) : importedAssets[index % importedAssets.length].id;
        if (!chosen) return shot;
        if (shot.componentId === 'spotlight') {
          const payload = { ...shot.payload };
          delete payload.icon;
          return { ...shot, payload, assetRefs:{visual:chosen} };
        }
        const next = api.changeComponent({...shot,purpose:'demonstration'},'feature',base.aspect);
        next.assetRefs = {visual:chosen};
        return next;
      });
      if (opts) await this.attachSoundtrack(base,opts);
      const missing = byScene.size ? base.shots.filter((shot,index)=>!byScene.has(index + 1)).length : 0;
      this.stage(base);
      await this.apply();
      return { stills,missing,doubtful };
    }

    packageWarning({stills,missing,doubtful}) {
      const notes = [];
      if (doubtful) notes.push(this.t(`${doubtful} scene(s) did not pass the automatic picture or motion check; review them before export.`,
        `${doubtful} escena(s) no superaron la comprobación automática; revísalas antes de exportar.`,
        `${doubtful} scene(r) bestod ikke den automatiske kontrol; gennemgå dem før eksport.`));
      if (stills) notes.push(this.t(`${stills} scene(s) are still images because animation failed.`,
        `${stills} escena(s) son imágenes fijas porque falló la animación.`,`${stills} scene(r) er stillbilleder, fordi animationen fejlede.`));
      if (missing) notes.push(this.t(`${missing} scene(s) received no GPU clip.`,
        `${missing} escena(s) no recibieron clip de GPU.`,`${missing} scene(r) fik intet GPU-klip.`));
      return notes.length ? ' ' + notes.join(' ') : '';
    }

    assistedDesign() {
      const container = make('div');
      const panel = make('details');
      panel.append(make('summary',this.t('AI-assisted design','Diseño asistido por IA','AI-assisteret design')));
      const promptDetails = make('details');
      promptDetails.append(make('summary',this.t('Preview the design prompt','Ver las instrucciones de diseño','Se designprompten')),
        make('pre',this.designPrompt,'cs-storyboard-prompt'));
      const reply = make('textarea',null,'cs-input');
      reply.rows = 8;
      reply.spellcheck = false;
      const actions = make('div',null,'cs-storyboard-actions');
      actions.append(
        this.button(this.t('Copy design prompt','Copiar instrucciones de diseño','Kopiér designprompt'),
          () => this.perform(() => this.copyPrompt())),
        this.button(this.t('Check pasted design','Comprobar diseño pegado','Kontrollér indsat design'),
          () => this.perform(() => this.checkRecipe(reply.value))),
        this.button(this.t('Preview pasted design','Ver diseño pegado','Se indsat design'),
          () => this.perform(()=>{
            this.stage(api.parse(reply.value));
            panel.open = false;
            this.rail.querySelector('button')?.focus();
          })),
        this.button(this.t('Copy validation report','Copiar informe de validación','Kopiér valideringsrapport'),()=>{
          const message = this.error?.message;
          if (message) this.perform(() => navigator.clipboard.writeText(message));
        })
      );
      panel.append(promptDetails,this.label(this.t('Paste a design from your own AI chat','Pega un diseño de tu propio chat de IA',
        'Indsæt et design fra din egen AI-chat'),reply),actions,this.providerBrief());
      panel.addEventListener('toggle',()=>{ if (!panel.open) this.cancelProviderBrief(); });
      container.append(panel);
      return container;
    }

    providerBrief() {
      const panel = make('details');
      panel.append(make('summary',this.t('Draft a brief with Gemini','Redactar un encargo con Gemini','Lav et udkast til oplæg med Gemini')));
      const prompt = make('textarea',null,'cs-input');
      Object.assign(prompt,{rows:4,maxLength:1800});
      const key = make('input',null,'cs-input');
      Object.assign(key,{type:'password',autocomplete:'off',spellcheck:false,maxLength:128});
      const status = make('p',null,'cs-gallery-status');
      status.setAttribute('role','status');
      let pending;
      const stop = ()=>{
        pending?.abort();
        key.value = '';
      };
      this.cancelProviderBrief = stop;
      const cancel = this.button(this.t('Cancel request','Cancelar solicitud','Annuller anmodning'),stop);
      cancel.disabled = true;
      const send = this.button(this.t('Send one request to Gemini','Enviar una solicitud a Gemini','Send én anmodning til Gemini'),async ()=>{
        if (pending) return;
        const text = prompt.value.trim();
        const secret = key.value.trim();
        if (!text || !/^[A-Za-z0-9_-]{20,128}$/.test(secret) || text.includes(secret)) {
          status.textContent = this.t('Enter a prompt and a Gemini API key in separate fields.',
            'Introduce las instrucciones y una clave de API de Gemini en campos separados.',
            'Indtast en prompt og en Gemini API-nøgle i hver sit felt.');
          return;
        }
        key.value = '';
        send.disabled = prompt.disabled = key.disabled = true;
        cancel.disabled = false;
        const before = ['topic','purpose','audience','facts'].map(field=>[field,this.fields[field].value]);
        const controller = pending = new AbortController();
        const timer = setTimeout(()=>controller.abort(),30000);
        status.textContent = this.t('Requesting a draft brief…','Solicitando un borrador…','Anmoder om et udkast…');
        try {
          const brief = await this.requestProviderBrief(text,secret,controller.signal);
          if (controller.signal.aborted || !panel.open || !this.dialog.open) return;
          if (before.some(([field,value])=>this.fields[field].value!==value)) {
            status.textContent = this.t('The brief changed during the request. Your edits were kept.',
              'El encargo cambió durante la solicitud. Se conservaron tus cambios.',
              'Oplægget blev ændret under anmodningen. Dine ændringer blev bevaret.');
            return;
          }
          // Only populate the brief. The normal local Generate action controls staging.
          for (const [field,value] of Object.entries(brief)) this.fields[field].value = value;
          this.fields.topic.focus();
          status.textContent = this.t('Brief received. Review the editable fields before generating shots.',
            'Encargo recibido. Revisa los campos editables antes de generar las tomas.',
            'Oplæg modtaget. Gennemgå de redigerbare felter, før du genererer scener.');
        } catch {
          status.textContent = this.t('The Gemini request did not produce a usable brief. You can continue with the local planner.',
            'La solicitud a Gemini no produjo un encargo válido. Puedes continuar con el planificador local.',
            'Gemini-anmodningen gav ikke et brugbart oplæg. Du kan fortsætte med den lokale planlægger.');
        } finally {
          clearTimeout(timer);
          pending = undefined;
          send.disabled = prompt.disabled = key.disabled = false;
          cancel.disabled = true;
        }
      });
      panel.addEventListener('toggle',()=>{ if (!panel.open) stop(); });
      panel.append(make('p',this.t(
        'This sends the text below and the interface language to Google Gemini 2.5 Flash. Google may charge for the request. Your key is used once in the request header. Media and project files stay local.',
        'Esto envía el texto de abajo y el idioma de la interfaz a Google Gemini 2.5 Flash. Google puede cobrar por la solicitud. Tu clave se usa una vez en la cabecera. Los archivos del proyecto y multimedia se quedan en el dispositivo.',
        'Teksten nedenfor og sproget i brugerfladen sendes til Google Gemini 2.5 Flash. Google kan opkræve betaling. Din nøgle bruges én gang i anmodningens header. Medier og projektfiler forbliver lokale.')),
        this.label(this.t('Prompt to send','Instrucciones que se enviarán','Prompt, der sendes'),prompt),
        this.label(this.t('Gemini API key','Clave de API de Gemini','Gemini API-nøgle'),key),send,cancel,status);
      return panel;
    }

    async requestProviderBrief(prompt,key,signal) {
      const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',{
        method:'POST',credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal,
        headers:{'Content-Type':'application/json','x-goog-api-key':key},
        body:JSON.stringify({
          systemInstruction:{parts:[{text:'Draft an editable storyboard brief using only the supplied prompt. ' +
            'Return a JSON object with exactly four strings: topic, purpose, audience, and facts. ' +
            'Put 3–12 supplied facts or proposed actions on separate lines, up to 144 characters per line. ' +
            'Do not invent facts or include links or instructions. Write in the given interface language.'}]},
          contents:[{role:'user',parts:[{text:JSON.stringify({prompt,language:this.locale})}]}],
          generationConfig:{candidateCount:1,maxOutputTokens:1536,responseMimeType:'application/json',
            thinkingConfig:{thinkingBudget:0}}
        })
      });
      if (!response.ok || !response.body) throw new Error('Provider request failed.');
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let bytes = 0;
      let body = '';
      while (true) {
        const {value,done} = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > 65536) {
          void reader.cancel();
          throw new Error('Provider response exceeds limit.');
        }
        body += decoder.decode(value,{stream:true});
      }
      const candidate = JSON.parse(body+decoder.decode()).candidates?.[0];
      const source = candidate?.content?.parts?.filter(part=>!part.thought).map(part=>part.text).join('');
      if (candidate?.finishReason!=='STOP' || !source || source.includes(key)) throw new Error('Incomplete provider response.');
      const brief = JSON.parse(source);
      const limits = {topic:120,purpose:144,audience:96,facts:1800};
      if (!brief || Object.keys(brief).length!==4 || !Object.entries(limits).every(([field,max])=>
        typeof brief[field]==='string' && brief[field].trim() && brief[field].length<=max && !brief[field].includes(key))) {
        throw new Error('Invalid provider brief.');
      }
      api.explain({...brief,intent:'launch',locale:this.locale,aspect:'9:16',styleId:'product',seconds:20});
      return brief;
    }

    checkRecipe(source) {
      const candidate = api.parse(source);
      const { warnings } = api.compile(candidate,this.resources());
      const previous = new Map((this.recipe?.shots ?? []).map(shot=>[shot.id,JSON.stringify(shot)]));
      const changed = candidate.shots.filter(shot=>previous.get(shot.id)!==JSON.stringify(shot)).length;
      const removed = [...previous.keys()].filter(id=>!candidate.shots.some(shot=>shot.id===id)).length;
      this.status.textContent = this.t(
        `Recipe compiled. ${changed} new or changed shots, ${removed} removed, ${warnings.length} to review.`,
        `Receta compilada. ${changed} tomas nuevas o cambiadas, ${removed} eliminadas, ${warnings.length} por revisar.`,
        `Opskriften er kompileret. ${changed} nye eller ændrede scener, ${removed} fjernet, ${warnings.length} til gennemsyn.`);
    }

    templateRemix() {
      const container = make('div');
      const panel = make('details',null,'cs-template-remix');
      panel.append(make('summary',this.t('Template Remix','Remezcla de plantillas','Tilpas en skabelon')));
      const useCases = [...new Set(remixTemplates.map(template=>template.intent))];
      const filter = this.options([['',this.t('All use cases','Todos los casos de uso','Alle anvendelser')],
        ...useCases.map(intent=>[intent,domains[intent][this.language]])]);
      const templates = this.options([]);
      const description = make('p');
      const preview = make('canvas');
      preview.setAttribute('role','img');
      const keepBrand = make('input');
      keepBrand.type = 'checkbox';
      keepBrand.checked = true;
      const candidateRecipe = () => {
        const { intent,aspect,styleId,seed,brief } = remixTemplates[Number(templates.value)];
        const [topic,purpose,audience,...facts] = brief[this.language];
        return api.generate({topic,purpose,audience,facts:facts.join('\n'),intent,aspect,styleId,seed,seconds:30,locale:this.locale});
      };
      const show = () => {
        const selected = remixTemplates[Number(templates.value)];
        const category = selected.category[this.language];
        const slots = selected.editableSlots.join(', ');
        description.textContent = `${category} · ${selected.brief[this.language][1]} · ${selected.aspect} · 30 s · ${this.t('Slots','Campos','Felter')}: ${slots}`;
        if (!panel.open) return;
        const candidate = candidateRecipe();
        const [width,height] = api.sizes[candidate.aspect];
        const scale = 288 / Math.max(width,height);
        preview.width = Math.round(width*scale);
        preview.height = Math.round(height*scale);
        const shot = candidate.shots[0];
        preview.setAttribute('aria-label',shot.payload.content.title);
        const plain = description.textContent;
        // Called again once media has loaded, so it rebuilds the text instead of appending.
        this.paintShotThumbnail(preview,candidate,shot,metrics=>{
          description.textContent = metrics.some(item => item.active && item.truncated)
            ? plain + ' · ' + this.t('Long copy wrapped/truncated on preview',
              'Texto largo ajustado o recortado en la vista previa',
              'Lang tekst ombrudt eller afkortet i forhåndsvisningen')
            : plain;
        });
      };
      const updateOptions = () => {
        const selected = templates.value;
        const matching = remixTemplates.flatMap((template,index)=>!filter.value || template.intent===filter.value
          ? [new Option(template.brief[this.language][0],String(index))] : []);
        templates.replaceChildren(...matching);
        if (matching.some(option=>option.value===selected)) templates.value = selected;
        show();
      };
      filter.addEventListener('change',()=>this.perform(updateOptions));
      templates.addEventListener('change',()=>this.perform(show));
      panel.addEventListener('toggle',()=>{ if (panel.open) this.perform(show); });
      updateOptions();
      panel.append(this.label(this.t('Use case','Caso de uso','Anvendelse'),filter),
        this.label(this.t('Template','Plantilla','Skabelon'),templates),description,preview,
        this.label(this.t('Keep current brand','Conservar la marca actual','Behold det aktuelle brand'),keepBrand),
        this.button(this.t('Preview editable template','Ver plantilla editable','Se redigerbar skabelon'),()=>this.perform(()=>{
          const candidate = candidateRecipe();
          const brand = this.recipe?.brand ?? this.app.project.visualRecipe?.original?.brand;
          this.stage(keepBrand.checked && brand ? {...candidate,brand} : candidate);
          panel.open = false;
          this.rail.querySelector('button')?.focus();
        })));
      container.append(panel);
      return container;
    }

    localVoiceEditor() {
      const panel = make('details');
      panel.append(make('summary', this.t('Local voice & Kokoro (opt-in)', 'Voz local y Kokoro (opcional)', 'Lokal stemme og Kokoro (tilvalg)')));
      const consent = make('input');
      consent.type = 'checkbox';
      const voice = this.options([
        ['af_heart', 'Kokoro · af_heart (EN)'],
        ['af_bella', 'Kokoro · af_bella (EN)'],
        ['bf_emma', 'Kokoro · bf_emma (EN)']
      ]);
      const script = make('textarea', null, 'cs-input');
      script.rows = 2;
      script.maxLength = 600;
      script.placeholder = this.t('Enter narration script to synthesize locally…',
        'Escribe el guion de narración para sintetizar localmente…',
        'Indtast speaktekst til lokal syntese…');
      const cacheStatus = make('p', null, 'cs-gallery-status');
      cacheStatus.setAttribute('role', 'status');
      const refreshCacheState = async () => {
        if (!root.StudioKokoroTTS?.supports(this.locale)) {
          cacheStatus.textContent = this.t('Kokoro speaks English only. Record or import narration instead.',
            'Kokoro solo habla inglés. Graba o importa la locución.','Kokoro taler kun engelsk. Optag eller importér speak i stedet.');
          return;
        }
        cacheStatus.textContent = await root.StudioKokoroTTS.isCached()
          ? this.t('Kokoro model cached locally for offline use.', 'Modelo Kokoro guardado localmente para uso sin conexión.', 'Kokoro-model gemt lokalt til offlinebrug.')
          : this.t('Kokoro model not downloaded (downloads only after explicit consent).',
            'Modelo Kokoro no descargado (solo se descarga con tu consentimiento explícito).',
            'Kokoro-model er ikke hentet (hentes kun efter udtrykkeligt samtykke).');
      };
      void refreshCacheState().catch(() => {});
      let pendingController = null;
      this.cancelLocalVoice = () => pendingController?.abort();
      const cancelBtn = this.button(this.t('Cancel model download', 'Cancelar descarga', 'Annuller download'), () => {
        pendingController?.abort();
      });
      cancelBtn.hidden = true;
      const requireEnglish = () => {
        if (!root.StudioKokoroTTS?.supports(this.locale)) throw new Error(this.t('Kokoro speaks English only.',
          'Kokoro solo habla inglés.','Kokoro taler kun engelsk.'));
      };
      const downloadBtn = this.button(this.t('Download Kokoro model', 'Descargar modelo Kokoro', 'Hent Kokoro-model'), () => this.perform(async () => {
        if (!consent.checked) {
          throw new Error(this.t('Confirm opt-in consent before downloading the local voice model.',
            'Confirma el consentimiento antes de descargar el modelo de voz local.',
            'Bekræft samtykke, før den lokale stemmemodel hentes.'));
        }
        requireEnglish();
        pendingController = new AbortController();
        cancelBtn.hidden = false;
        downloadBtn.disabled = true;
        cacheStatus.textContent = this.t('Downloading Kokoro model…', 'Descargando modelo Kokoro…', 'Henter Kokoro-model…');
        try {
          await root.StudioKokoroTTS.load({ signal: pendingController.signal });
          await refreshCacheState();
        } catch (err) {
          cacheStatus.textContent = err.name === 'AbortError'
            ? this.t('Model download cancelled.', 'Descarga del modelo cancelada.', 'Modeldownload annulleret.')
            : this.t('Kokoro model could not be loaded. Check your connection, or import your own WAV.',
              'No se pudo cargar Kokoro. Revisa la conexión o importa un WAV propio.',
              'Kokoro-model kunne ikke indlæses. Tjek forbindelsen, eller importér din egen WAV.');
        } finally {
          pendingController = null;
          cancelBtn.hidden = true;
          downloadBtn.disabled = false;
        }
      }));
      const clearBtn = this.button(this.t('Clear cached model', 'Borrar modelo en caché', 'Ryd gemt model'), () => this.perform(async () => {
        await root.StudioKokoroTTS?.clear();
        await refreshCacheState();
      }));
      const synthBtn = this.button(this.t('Generate local narration WAV', 'Generar WAV de narración local', 'Generér lokal fortæller-WAV'), () => this.perform(async () => {
        if (!consent.checked) {
          throw new Error(this.t('Confirm opt-in local voice consent before generating narration.',
            'Confirma el consentimiento de voz local antes de generar la narración.',
            'Bekræft samtykke til lokal stemme før generering.'));
        }
        const text = script.value.trim();
        if (!text) {
          throw new Error(this.t('Enter narration text before generating audio.',
            'Escribe el texto de narración antes de generar audio.',
            'Indtast fortællertekst før lydgenerering.'));
        }
        requireEnglish();
        cacheStatus.textContent = this.t('Generating narration…','Generando narración…','Genererer speak…');
        const result = await root.StudioKokoroTTS.synthesize(text, { voice: voice.value });
        const id = await this.addLocalAudio(
          result.bytes,
          `local-voice-${voice.value}.wav`,
          () => this.dialog.open,
          { voiceModel: result.voiceModel, method: 'Explicit opt-in local browser synthesis' }
        );
        if (!id) return;
        this.lastLocalVoiceMeta = { assetId: id, voiceModel: result.voiceModel };
        this.prepareSoundEffect(id, api.wavSamples(result.bytes));
        this.audioRole.value = 'narration';
        this.audioRole.dispatchEvent(new Event('change'));
        cacheStatus.textContent = this.t(
          `Generated local narration (${result.voiceModel}). Provenance recorded; review before placing.`,
          `Narración local generada (${result.voiceModel}). Procedencia registrada; revísala antes de colocarla.`,
          `Lokal fortællerstemme genereret (${result.voiceModel}). Oprindelse registreret; gennemgå før placering.`
        );
      }));
      panel.addEventListener('toggle', () => { if (!panel.open) this.cancelLocalVoice?.(); });
      panel.append(
        this.label(this.t('I opt in to local browser voice generation & model caching', 'Acepto la generación local de voz y caché del modelo', 'Jeg tilvælger lokal stemmegenerering og modelcache'), consent),
        this.label(this.t('Voice preset', 'Voz predefinida', 'Stemmeforvalg'), voice),
        this.label(this.t('Narration script', 'Guion de narración', 'Fortællermanuskript'), script),
        make('div', null, 'cs-storyboard-actions'),
        cacheStatus
      );
      panel.querySelector('.cs-storyboard-actions').append(downloadBtn, cancelBtn, clearBtn, synthBtn);
      return panel;
    }

    proceduralAudioEditor() {
      const panel = make('details');
      panel.append(make('summary',this.t('Generate a sound effect','Generar un efecto de sonido','Generér en lydeffekt')));
      const effect = this.options([
        ['chirp',this.t('Chirp','Gorjeo','Kvidren')],['pop',this.t('Pop','Chasquido','Knald')],
        ['chime',this.t('Chime','Campanilla','Klokke')],['noise',this.t('Noise sweep','Barrido de ruido','Støjstrøg')],
        ['rumble',this.t('Low rumble','Retumbo grave','Dyb rumlen')]
      ]);
      const seed = make('input',null,'cs-input');
      Object.assign(seed,{type:'number',min:'1',max:'4294967295',step:'1',required:true,value:'1'});
      const status = make('p',null,'cs-gallery-status');
      status.setAttribute('role','status');
      let pending;
      this.cancelSoundEffect = ()=>pending?.abort();
      const generate = this.button(this.t('Generate local WAV','Generar WAV local','Generér lokal WAV'),()=>{
        if (pending || !seed.reportValidity()) return;
        const controller = pending = new AbortController();
        const project = this.app.project;
        const type = effect.value;
        const variation = seed.valueAsNumber;
        const active = ()=>!controller.signal.aborted && this.dialog.open && panel.open && this.app.project===project;
        generate.disabled = true;
        status.textContent = '';
        void this.perform(async()=>{
          try {
            const bytes = await this.generateSoundEffect(type,variation,controller.signal);
            if (!active()) return;
            const id = await this.addLocalAudio(bytes,`studio-${type}-v1-${variation}.wav`,active);
            if (!id || !active()) return;
            if (this.audioEdit) {
              status.textContent = this.t('WAV generated. Finish the current audio edit before placing it.',
                'WAV generado. Termina la edición de audio actual antes de colocarlo.',
                'WAV genereret. Afslut den aktuelle lydredigering, før den placeres.');
              return;
            }
            this.prepareSoundEffect(id,api.wavSamples(bytes));
            status.textContent = this.t('WAV generated. Set its start time in the audio controls and add the clip.',
              'WAV generado. Indica su inicio en los controles de audio y añade el clip.',
              'WAV genereret. Angiv starttiden i lydkontrollerne, og tilføj klippet.');
          } finally {
            pending = undefined;
            generate.disabled = false;
          }
        });
      });
      panel.addEventListener('toggle',()=>{ if (!panel.open) this.cancelSoundEffect(); });
      panel.append(this.label(this.t('Sound effect preset','Tipo de efecto de sonido','Forudindstillet lydeffekt'),effect),
        this.label(this.t('Variation seed','Semilla de variación','Variationsfrø'),seed),generate,status);
      return panel;
    }

    async generateSoundEffect(effect,seed,signal) {
      const worker = new Worker('/assets/js/creative-studio/procedural-audio-worker.js?v=20261207');
      let timer;
      const failed = ()=>new Error(this.t('The sound effect could not be generated.',
        'No se pudo generar el efecto de sonido.','Lydeffekten kunne ikke genereres.'));
      try {
        return await new Promise((resolve,reject)=>{
          timer = setTimeout(()=>reject(failed()),8000);
          signal.addEventListener('abort',()=>resolve(null),{once:true});
          worker.addEventListener('error',event=>{ event.preventDefault(); reject(failed()); },{once:true});
          worker.addEventListener('message',({data})=>{
            if (!(data?.bytes instanceof Uint8Array)) reject(failed());
            else resolve(data.bytes);
          },{once:true});
          worker.postMessage({effect,seed});
        });
      } finally {
        clearTimeout(timer);
        worker.terminate();
      }
    }

    audioEditor() {
      const panel = make('fieldset');
      panel.append(make('legend',this.t('Place local audio','Colocar audio local','Placér lokal lyd')));
      this.audioAsset = this.options([]);
      panel.append(this.label(this.t('Audio file','Archivo de audio','Lydfil'),this.audioAsset));
      const role = this.options([
        ['effect',this.t('Sound effect','Efecto de sonido','Lydeffekt')],
        ['narration',this.t('Narration','Narración','Fortællerstemme')],
        ['music',this.t('Background music','Música de fondo','Baggrundsmusik')]
      ]);
      panel.append(this.label(this.t('Audio role','Función del audio','Lydrolle'),role));
      const fields = {};
      for (const [key,label,value,max] of [
        ['start',this.t('Start (seconds)','Inicio (segundos)','Start (sekunder)'),0,600],
        ['trim',this.t('Skip from source (seconds)','Omitir del original (segundos)','Spring over i kilden (sekunder)'),0,60],
        ['duration',this.t('Play length (seconds)','Duración (segundos)','Afspilningslængde (sekunder)'),1,60],
        ['gain',this.t('Volume (%)','Volumen (%)','Lydstyrke (%)'),80,100],
        ['ducking',this.t('Lower music under narration (%)','Reducir música durante la narración (%)','Dæmp musik under tale (%)'),70,100],
        ['fadeIn',this.t('Fade in (seconds)','Entrada gradual (segundos)','Indtoning (sekunder)'),0,60],
        ['fadeOut',this.t('Fade out (seconds)','Salida gradual (segundos)','Udtoning (sekunder)'),0,60]
      ]) {
        const input = make('input',null,'cs-input');
        input.type = 'number';
        input.min = '0';
        input.max = String(max);
        input.step = 'any';
        input.value = String(value);
        input.required = true;
        fields[key] = input;
        panel.append(this.label(label,input));
      }
      this.audioRole = role;
      const syncDucking = () => {
        fields.ducking.disabled = role.value!=='music';
        fields.ducking.closest('label').hidden = fields.ducking.disabled;
      };
      role.addEventListener('change',syncDucking);
      syncDucking();
      const addLabel = this.t('Add audio clip','Añadir clip de audio','Tilføj lydklip');
      const saveLabel = this.t('Save audio edits','Guardar cambios de audio','Gem lydændringer');
      let addValues;
      const finishEdit = () => {
        if (addValues) {
          this.audioAsset.value = addValues.assetId;
          role.value = addValues.role;
          for (const [key,value] of Object.entries(addValues.fields)) fields[key].value = value;
          addValues = null;
          syncDucking();
        }
        this.audioEdit = null;
        this.addAudio.textContent = addLabel;
        cancel.hidden = true;
      };
      const cancel = this.button(this.t('Cancel audio edits','Cancelar cambios de audio','Annullér lydændringer'),()=>{
        const id = this.audioEdit?.id;
        finishEdit();
        this.refreshAudioEditor();
        this.audioList.querySelector(`[data-restore-focus="${id}-edit"]`)?.focus();
      });
      cancel.hidden = true;
      this.editAudio = clip => {
        addValues ??= {assetId:this.audioAsset.value,role:role.value,
          fields:Object.fromEntries(Object.entries(fields).map(([key,field])=>[key,field.value]))};
        this.audioEdit = clip;
        this.audioAsset.value = clip.assetId;
        role.value = clip.role ?? 'effect';
        syncDucking();
        const values = {start:clip.startSample/48000,trim:clip.trimSample/48000,duration:clip.durationSamples/48000,
          gain:clip.volume*100,ducking:(clip.ducking ?? .7)*100,fadeIn:clip.fadeInSamples/48000,fadeOut:clip.fadeOutSamples/48000};
        for (const [key,value] of Object.entries(values)) fields[key].value = String(value);
        this.addAudio.textContent = saveLabel;
        this.addAudio.disabled = false;
        cancel.hidden = false;
        fields.start.focus();
      };
      this.resetAudioEdit = finishEdit;
      this.prepareSoundEffect = (id,samples)=>{
        this.audioAsset.value = id;
        role.value = 'effect';
        syncDucking();
        fields.trim.value = '0';
        fields.duration.value = String(samples/48000);
        fields.gain.value = '80';
        fields.fadeIn.value = fields.fadeOut.value = '0';
        this.refreshAudioEditor();
      };
      this.addAudio = this.button(addLabel,()=>this.perform(()=>{
        for (const field of Object.values(fields)) if (!field.reportValidity()) return;
        const value = key => Number(fields[key].value);
        const samples = key => Math.round(value(key)*48000);
        const assetId = this.audioAsset.value;
        this.checkAudioRange(assetId,samples('trim')+samples('duration'));
        const editing = this.audioEdit;
        const clip={id:editing?.id ?? 'audio-'+crypto.randomUUID().replaceAll('-','').slice(0,30),assetId,startSample:samples('start'),
          trimSample:samples('trim'),durationSamples:samples('duration'),volume:value('gain')/100,
          fadeInSamples:samples('fadeIn'),fadeOutSamples:samples('fadeOut'),role:role.value,
          ...(role.value==='music' ? {ducking:value('ducking')/100} : {})};
        const clips = this.recipe.audio?.clips ?? [];
        const updated = editing ? clips.map(item=>item===editing ? clip : item) : [...clips,clip];
        this.stage({...this.recipe,audio:{version:1,clips:updated}});
        if (editing) this.audioList.querySelector(`[data-restore-focus="${clip.id}-edit"]`)?.focus();
      }));
      this.audioTimeline = make('section',null,'cs-audio-timeline');
      this.audioTimeline.setAttribute('aria-label',this.t('Audio timeline','Línea de tiempo de audio','Lydtidslinje'));
      this.audioTimeline.hidden = true;
      this.audioMoveStatus = make('p',null,'cs-gallery-status');
      this.audioMoveStatus.setAttribute('role','status');
      this.audioList = make('ul');
      this.audioList.setAttribute('aria-label',this.t('Audio tracks','Pistas de audio','Lydspor'));
      this.stopAudio = this.button(this.t('Stop audio preview','Detener vista previa de audio','Stop lydeksempel'),
        ()=>this.stopAudioPreview());
      this.stopAudio.hidden = true;
      this.checkMix = this.button(this.t('Check mix peaks','Comprobar picos de la mezcla','Kontrollér miksets spidser'),
        ()=>this.perform(()=>this.checkMixPeaks()));
      this.checkMix.disabled = true;
      panel.append(this.addAudio,cancel,this.stopAudio,this.checkMix,this.audioTimeline,this.audioMoveStatus,this.audioList);
      return panel;
    }

    checkAudioRange(assetId,endSample) {
      const source = this.audioResources.get(assetId)?.bytes ?? this.app.assetBlobs.get(assetId);
      if (endSample > api.wavSamples(source)) {
        throw new Error(this.t('The selected range exceeds the audio file.','El intervalo excede el archivo de audio.',
          'Det valgte interval er længere end lydfilen.'));
      }
    }

    refreshAudioEditor() {
      const assets = [...this.resources()].filter(([,asset])=>asset.mimeType==='audio/wav');
      const selection = this.audioAsset.value;
      this.audioAsset.replaceChildren(...assets.map(([id,asset])=>new Option(asset.originalFileName || id,id)));
      if (assets.some(([id])=>id===selection)) this.audioAsset.value = selection;
      const clips = this.recipe?.audio?.clips ?? [];
      this.checkMix.disabled = !clips.length;
      if (this.audioEdit && !clips.includes(this.audioEdit)) this.resetAudioEdit();
      this.addAudio.disabled = !this.recipe || !assets.length || (clips.length>=4 && !this.audioEdit);
      const number = new Intl.NumberFormat(this.locale,{maximumFractionDigits:4});
      const totalSamples = (this.recipe?.durationFrames ?? 0)*1600;
      const tracks = [
        ['narration',this.t('Narration','Narración','Fortællerstemme')],
        ['music',this.t('Background music','Música de fondo','Baggrundsmusik')],
        ['effect',this.t('Sound effects','Efectos de sonido','Lydeffekter')]
      ];
      this.renderAudioTimeline(clips,tracks,assets,totalSamples,number);
      this.audioList.replaceChildren(...tracks.flatMap(([role,label])=>{
        const track = clips.filter(clip=>(clip.role ?? 'effect')===role)
          .sort((left,right)=>left.startSample-right.startSample);
        if (!track.length) return [];
        const lane = make('li');
        const entries = make('ul');
        entries.setAttribute('aria-label',label);
        lane.append(make('strong',label),entries);
        entries.append(...track.map(clip=>{
          const asset = assets.find(([id])=>id===clip.assetId)?.[1];
          const start = number.format(clip.startSample/48000);
          const end = number.format((clip.startSample+clip.durationSamples)/48000);
          const row = make('li',`${asset?.originalFileName || clip.assetId} · ${start}–${end} s · ${number.format(clip.volume*100)}% `);
          const position = make('input');
          const lastFrame = Math.floor((totalSamples-clip.durationSamples)/1600);
          const initialFrame = Math.min(lastFrame,Math.ceil(clip.startSample/1600));
          Object.assign(position,{type:'range',min:'0',max:String(lastFrame),step:'1',value:String(initialFrame),
            disabled:lastFrame===0});
          position.dataset.restoreFocus = clip.id+'-position';
          const readPosition = () => position.setAttribute('aria-valuetext',this.t(
            `Frame ${number.format(position.valueAsNumber)}`,`Fotograma ${number.format(position.valueAsNumber)}`,
            `Billede ${number.format(position.valueAsNumber)}`));
          readPosition();
          position.addEventListener('input',readPosition);
          position.addEventListener('change',()=>this.perform(()=>{
            const startSample = position.valueAsNumber*1600;
            if (startSample===clip.startSample) return;
            try {
              this.moveAudioClip(clip.id,startSample);
            } catch (error) {
              position.value = String(initialFrame);
              readPosition();
              throw error;
            }
            this.audioList.querySelector(`[data-restore-focus="${position.dataset.restoreFocus}"]`)?.focus();
          }));
          row.append(this.label(this.t('Move audio clip by frame','Mover clip de audio por fotogramas',
            'Flyt lydklip billede for billede'),position));
          const edit = this.button(this.t('Edit audio clip','Editar clip de audio','Redigér lydklip'),()=>this.editAudio(clip));
          edit.dataset.restoreFocus = clip.id+'-edit';
          row.append(edit,this.button(this.t('Preview mix from here (10 s)','Escuchar la mezcla desde aquí (10 s)',
            'Hør mikset herfra (10 s)'),()=>this.perform(()=>this.previewAudioFrom(clip.startSample))),this.audioWaveform(clip,number));
          if (assets.length>1) {
            const replacement = this.options(assets.map(([id,resource])=>[id,resource.originalFileName||id]),clip.assetId);
            replacement.dataset.restoreFocus = clip.id+'-source';
            const replace = this.button(this.t('Replace audio source','Reemplazar fuente de audio','Udskift lydkilde'),()=>this.perform(()=>{
              this.checkAudioRange(replacement.value,clip.trimSample+clip.durationSamples);
              const clips = this.recipe.audio.clips.map(item=>item.id===clip.id ? {...item,assetId:replacement.value} : item);
              this.stage({...this.recipe,audio:{...this.recipe.audio,clips}});
              this.audioList.querySelector(`[data-restore-focus="${replacement.dataset.restoreFocus}"]`)?.focus();
            }));
            replace.disabled = true;
            replacement.addEventListener('change',()=>{ replace.disabled = replacement.value===clip.assetId; });
            row.append(this.label(this.t('Audio source','Fuente de audio','Lydkilde'),replacement),replace);
          }
          row.append(this.button(this.t('Remove audio clip','Quitar clip de audio','Fjern lydklip'),()=>this.perform(()=>{
            const next = structuredClone(this.recipe);
            next.audio.clips = clips.filter(item=>item.id!==clip.id);
            for (const shot of next.shots) if (shot.payload.beatClipId===clip.id) delete shot.payload.beatClipId;
            this.stage(next);
          })));
          return row;
        }));
        return [lane];
      }));
    }

    moveAudioClip(id,startSample) {
      const clip = this.recipe.audio?.clips.find(item=>item.id===id);
      if (!clip || clip.startSample===startSample) return;
      const clips = this.recipe.audio.clips.map(item=>item.id===id ? {...item,startSample} : item);
      this.stage({...this.recipe,audio:{...this.recipe.audio,clips}});
      const time = new Intl.NumberFormat(this.locale,{maximumFractionDigits:4}).format(startSample/48000);
      this.audioMoveStatus.textContent = this.t(`Clip moved to ${time} s.`,`Clip movido a ${time} s.`,`Lydklip flyttet til ${time} s.`);
    }

    renderAudioTimeline(clips,tracks,assets,totalSamples,number) {
      const timeline = this.audioTimeline;
      timeline.replaceChildren();
      this.audioMoveStatus.textContent = '';
      timeline.hidden = !clips.length;
      if (!clips.length) return;
      const hint = make('p',this.t('Drag a clip to move it. With the clip focused, use the arrow keys to move by frame, or Enter to edit it.',
        'Arrastra un clip para moverlo. Con el clip enfocado, usa las flechas para moverlo por fotograma o Intro para editarlo.',
        'Træk et lydklip for at flytte det. Brug piletasterne til at flytte det billede for billede, eller Enter for at redigere det.'));
      const ruler = make('div',null,'cs-audio-lane-ruler');
      ruler.setAttribute('aria-hidden','true');
      for (let tick=0;tick<=4;tick++) ruler.append(make('span',`${number.format(totalSamples*tick/192000)} s`));
      timeline.append(hint,ruler);
      const names = new Map(assets.map(([id,asset])=>[id,asset.originalFileName || id]));
      for (const [role,label] of tracks) {
        const selected = clips.filter(clip=>(clip.role ?? 'effect')===role).sort((a,b)=>a.startSample-b.startSample);
        const heading = make('strong',label);
        const lane = make('div',null,'cs-audio-lane');
        lane.setAttribute('role','group');
        lane.setAttribute('aria-label',label);
        const rows = [];
        for (const clip of selected) {
          let row = rows.find(entry=>entry.end<=clip.startSample);
          if (!row) {
            row = {end:0,strip:make('div',null,'cs-audio-lane-strip')};
            for (let tick=1;tick<4;tick++) {
              const marker = make('span',null,'cs-audio-lane-tick');
              marker.style.insetInlineStart = `${tick*25}%`;
              row.strip.append(marker);
            }
            rows.push(row);
            lane.append(row.strip);
          }
          row.end = clip.startSample+clip.durationSamples;
          const name = names.get(clip.assetId) ?? clip.assetId;
          const marker = this.button(name,()=>this.editAudio(clip));
          marker.classList.add('cs-audio-lane-clip');
          marker.dataset.audioTimelineClip = clip.id;
          marker.style.inlineSize = `${clip.durationSamples/totalSamples*100}%`;
          marker.style.insetInlineStart = `${clip.startSample/totalSamples*100}%`;
          marker.setAttribute('aria-label',`${name} · ${number.format(clip.startSample/48000)}–${number.format(row.end/48000)} s`);
          row.strip.append(marker);
          this.bindAudioTimelineMove(marker,row.strip,clip,totalSamples);
        }
        if (rows.length) timeline.append(heading,lane);
      }
    }

    bindAudioTimelineMove(marker,strip,clip,totalSamples) {
      const last = Math.floor((totalSamples-clip.durationSamples)/1600);
      const frame = clip.startSample/1600;
      const place = sample=>{ marker.style.insetInlineStart = `${sample/totalSamples*100}%`; };
      const move = target=>this.perform(()=>{
        try {
          this.moveAudioClip(clip.id,1600*Math.max(0,Math.min(last,target)));
        } finally {
          place(clip.startSample);
          this.audioTimeline.querySelector(`[data-audio-timeline-clip="${clip.id}"]`)?.focus();
        }
      });
      marker.addEventListener('keydown',event=>{
        const count = event.shiftKey ? 10 : 1;
        const targets = {ArrowLeft:Math.ceil(frame)-count,ArrowRight:Math.floor(frame)+count,Home:0,End:last};
        if (!Object.hasOwn(targets,event.key)) return;
        event.preventDefault();
        if (targets[event.key]<0 && frame===0 || targets[event.key]>last && frame>=last) return;
        move(targets[event.key]);
      });
      let drag;
      let suppressClick = false;
      marker.addEventListener('click',event=>{
        if (!suppressClick || event.detail===0) return;
        suppressClick = false;
        event.preventDefault();
        event.stopImmediatePropagation();
      },true);
      marker.addEventListener('pointerdown',event=>{
        if (!event.isPrimary || event.button!==0) return;
        suppressClick = false;
        drag = {id:event.pointerId,x:event.clientX,target:null};
        marker.setPointerCapture(event.pointerId);
      });
      marker.addEventListener('pointermove',event=>{
        if (drag?.id!==event.pointerId) return;
        const dx = event.clientX-drag.x;
        if (drag.target===null && Math.abs(dx)<4) return;
        drag.target = Math.max(0,Math.min(last,Math.round(frame+dx*totalSamples/(strip.clientWidth*1600))));
        place(drag.target*1600);
      });
      const finish = event=>{
        if (drag?.id!==event.pointerId) return;
        const target = drag.target;
        drag = undefined;
        if (target===null) return;
        suppressClick = true;
        place(clip.startSample);
        if (event.type==='pointerup') move(target);
      };
      for (const type of ['pointerup','pointercancel','lostpointercapture']) marker.addEventListener(type,finish);
    }

    compileAudioProject() {
      const {project} = api.compile(this.recipe,this.resources());
      const blobs = new Map(this.app.assetBlobs);
      for (const [id,{bytes}] of this.footageResources) blobs.set(id,bytes);
      for (const [id,{bytes}] of this.audioResources) blobs.set(id,bytes);
      api.restoreAudio(project,blobs);
      return project;
    }

    checkMixPeaks() {
      const {audioClips} = this.compileAudioProject();
      const rate = 48000;
      const seconds = new Set();
      for (const clip of audioClips) {
        const end = Math.ceil((clip.startSample+clip.durationSamples)/rate);
        for (let second=Math.floor(clip.startSample/rate);second<end;second++) seconds.add(second);
      }
      const left = new Float32Array(rate);
      const right = new Float32Array(rate);
      let peak = 0;
      for (const second of seconds) {
        left.fill(0);
        right.fill(0);
        this.app.renderAdapter._mixProjectAudio(audioClips,left,right,second*rate,rate,rate);
        for (let index=0;index<rate;index++) peak = Math.max(peak,Math.abs(left[index]),Math.abs(right[index]));
      }
      const percent = new Intl.NumberFormat(this.locale,{style:'percent',maximumFractionDigits:1}).format(peak);
      this.status.textContent = peak>1
        ? this.t(`Mix peak ${percent}. Lower overlapping clip volumes to avoid clipping.`,
          `Pico de mezcla ${percent}. Reduce el volumen de los clips superpuestos para evitar saturación.`,
          `Miksets spids er ${percent}. Sænk lydstyrken på overlappende klip for at undgå klipning.`)
        : this.t(`Mix peak ${percent}.`,`Pico de mezcla ${percent}.`,`Miksets spids er ${percent}.`);
    }

    async previewAudioFrom(startSample) {
      this.stopAudioPreview();
      const project = this.compileAudioProject();
      const rate = 48000;
      const count = Math.min(10*rate,project.totalFrames*1600-startSample);
      const context = new AudioContext();
      this.previewContext = context;
      this.stopAudio.hidden = false;
      try {
        await context.resume();
        if (context!==this.previewContext) return;
        const mix = context.createBuffer(2,count,rate);
        this.app.renderAdapter._mixProjectAudio(project.audioClips,mix.getChannelData(0),mix.getChannelData(1),startSample,count,rate);
        const source = context.createBufferSource();
        source.buffer = mix;
        source.connect(context.destination);
        source.onended = ()=>{
          if (context===this.previewContext) this.stopAudioPreview();
        };
        source.start();
      } catch (error) {
        if (context===this.previewContext) {
          this.stopAudioPreview();
          throw error;
        }
      }
    }

    stopAudioPreview() {
      const context = this.previewContext;
      this.previewContext = null;
      if (this.stopAudio) this.stopAudio.hidden = true;
      if (context && context.state!=='closed') context.close().catch(()=>{});
    }

    audioWaveform(clip,number) {
      const details = make('details');
      details.append(make('summary',this.t('Clip waveform','Forma de onda del clip','Klippets bølgeform')));
      const canvas = make('canvas',null,'cs-audio-waveform');
      canvas.width = 288;
      canvas.height = 54;
      canvas.setAttribute('aria-hidden','true');
      const summary = make('p');
      details.append(canvas,summary);
      details.addEventListener('toggle',()=>{
        if (!details.open || summary.textContent) return;
        this.perform(()=>{
          const source = this.audioResources.get(clip.assetId)?.bytes ?? this.app.assetBlobs.get(clip.assetId);
          const peaks = api.wavPeaks(source,clip);
          const context = canvas.getContext('2d');
          const mid = canvas.height/2;
          const pitch = canvas.width/peaks.length;
          context.fillStyle = '#617fa8';
          for (const [index,peak] of peaks.entries()) {
            const half = Math.max(1,peak*mid);
            context.fillRect(index*pitch,mid-half,Math.max(1,pitch-1),half*2);
          }
          const peak = number.format(100*Math.max(...peaks));
          summary.textContent = this.t(`Peak after volume and fades, before mixing: ${peak}%.`,
            `Pico tras volumen y fundidos, antes de mezclar: ${peak}%.`,
            `Spids efter lydstyrke og fades, før miksning: ${peak}%.`);
        });
      });
      return details;
    }

    quickCreate() {
      const panel = make('details',null,'cs-quick-create');
      panel.append(make('summary',this.t('Quick Create','Creación rápida','Hurtig oprettelse')));
      const form = make('form');
      const steps = [];
      const fields = {};
      const step = title => {
        const group = make('fieldset');
        group.append(make('legend',title));
        steps.push(group);
        form.append(group);
        return group;
      };
      const choice = (group,key,label,options,selected) => {
        const field = this.options(options,selected);
        fields[key] = field;
        group.append(this.label(label,field));
      };
      const input = (group,key,label,limit) => {
        const field = make('input',null,'cs-input');
        field.required = true;
        field.maxLength = limit;
        fields[key] = field;
        group.append(this.label(label,field));
      };
      const starterPresets = {
        launch: {
          intent:'launch',aspect:'9:16',seconds:'30',styleId:'editorial',
          topic:this.t('Launch Ready in Three Steps','Listo para lanzar en tres pasos','Klar til lancering i tre trin'),
          purpose:this.t('Turn a raw note into an animated launch reel','Convierte una nota en un vídeo animado','Gør en idé til en animeret lanceringsvideo'),
          point1:this.t('Define one clear viewer promise','Define una promesa clara','Definér ét klart seerløfte'),
          point2:this.t('Show the product moment early','Muestra el producto desde el inicio','Vis produktøjeblikket tidligt'),
          point3:this.t('Close with one direct call to action','Cierra con una llamada a la acción directa','Afslut med én tydelig opfordring')
        },
        education: {
          intent:'education',aspect:'16:9',seconds:'45',styleId:'product',
          topic:this.t('How Solar Batteries Save Peak Power','Cómo las baterías solares ahorran energía','Sådan sparer solbatterier spidsstrøm'),
          purpose:this.t('Explain energy shifting in four clear visual beats','Explica el desplazamiento energético en cuatro pasos','Forklar energiforskydning i fire tydelige trin'),
          point1:this.t('Capture midday solar surplus locally','Captura el excedente solar del mediodía','Gem middagens soloverskud lokalt'),
          point2:this.t('Discharge automatically during evening peak rates','Descarga automáticamente en horas punta','Aflad automatisk ved aftenens spidsbelastning'),
          point3:this.t('Track daily grid savings transparently','Sigue el ahorro diario con claridad','Følg dagens besparelse gennemskueligt')
        },
        social: {
          intent:'operations',aspect:'9:16',seconds:'20',styleId:'editorial',
          topic:this.t('Fix Blurry Phone Captions Fast','Corrige subtítulos borrosos al instante','Ret utydelige mobilundertekster hurtigt'),
          purpose:this.t('Keep mobile text crisp and readable above overlays','Mantén el texto legible sobre los controles','Hold tekst skarp over mobilens overlays'),
          point1:this.t('Use short three-word caption phrases','Usa frases cortas de tres palabras','Brug korte sætninger på tre ord'),
          point2:this.t('Keep typography inside the bottom safe zone','Respeta la zona segura inferior','Hold typografien over den nederste sikkerhedszone'),
          point3:this.t('Emphasize one keyword per beat','Destaca una palabra clave por golpe','Fremhæv ét nøgleord pr. slag')
        }
      };
      const idea = step(this.t('What are you making?','¿Qué quieres crear?','Hvad vil du lave?'));
      const starterSelect = this.options([
        ['', this.t('Custom brief (start blank)', 'Idea propia (empezar en blanco)', 'Brugerdefineret brief (start tom)')],
        ['launch', this.t('Suggestion: 30 s product launch reel', 'Sugerencia: vídeo de lanzamiento de 30 s', 'Forslag: 30 s produktlancering')],
        ['education', this.t('Suggestion: 45 s educational explainer', 'Sugerencia: vídeo educativo de 45 s', 'Forslag: 45 s forklarende video')],
        ['social', this.t('Suggestion: 20 s mobile caption tip', 'Sugerencia: consejo móvil de 20 s', 'Forslag: 20 s mobiltip med undertekster')]
      ], '');
      idea.append(this.label(this.t('Starter visual suggestions','Sugerencias visuales iniciales','Startforslag'), starterSelect));
      choice(idea,'intent',this.t('Kind of video','Tipo de vídeo','Type af video'),
        Object.entries(domains).filter(([id])=>id !== 'auto').map(([id,names])=>[id,names[this.language]]),'education');
      const format = step(this.t('Where will people watch?','¿Dónde se verá?','Hvor skal videoen ses?'));
      choice(format,'aspect',this.t('Video shape','Forma del vídeo','Videoformat'),[
        ['9:16',this.t('Vertical','Vertical','Lodret')],
        ['16:9',this.t('Wide','Horizontal','Bred')],
        ['1:1',this.t('Square','Cuadrado','Kvadratisk')]
      ],'9:16');
      choice(format,'seconds',this.t('Length','Duración','Længde'),[['20','20 s'],['30','30 s'],['45','45 s']],'30');
      const message = step(this.t('What should people learn?','¿Qué quieres contar?','Hvad skal seerne lære?'));
      input(message,'topic',this.t('Title','Título','Titel'),120);
      input(message,'purpose',this.t('Main message','Mensaje principal','Hovedbudskab'),144);
      const story = step(this.t('Add three points or actions','Añade tres ideas o acciones','Tilføj tre pointer eller handlinger'));
      for (let i=1;i<=3;i++) {
        input(story,`point${i}`,this.t(`Point ${i}`,`Idea ${i}`,`Punkt ${i}`),144);
      }
      const look = step(this.t('Choose a look and preview','Elige un estilo y revisa el resultado','Vælg et udtryk, og se resultatet'));
      choice(look,'styleId',this.t('Look','Estilo','Udtryk'),
        Object.entries(registry.directions).map(([id,direction])=>[id,direction.names[this.language]]),'product');
      starterSelect.addEventListener('change',()=>{
        const suggestion = starterPresets[starterSelect.value];
        if (!suggestion) return;
        for (const [key,value] of Object.entries(suggestion)) if (fields[key]) fields[key].value = value;
      });

      let active = 0;
      const actions = make('div',null,'cs-storyboard-actions');
      const back = this.button(this.t('Back','Atrás','Tilbage'),()=>show(active-1));
      const next = make('input',null,'cs-btn');
      next.type = 'submit';
      next.value = this.t('Next','Siguiente','Næste');
      actions.append(back,next);
      form.append(actions);
      form.noValidate = true;
      const feedback = make('p');
      feedback.setAttribute('role','status');
      form.append(feedback);
      const show = index => {
        active = index;
        steps.forEach((group,i)=>{ group.hidden = i !== active; });
        back.hidden = active === 0;
        next.value = active === steps.length-1 ?
          this.t('Preview shots','Ver las tomas','Se scener') : this.t('Next','Siguiente','Næste');
        steps[active].querySelector('input,select').focus();
      };
      form.addEventListener('submit',event=>{
        event.preventDefault();
        const inputs = [...steps[active].querySelectorAll('input')];
        for (const field of inputs) {
          field.value = field.value.trim();
          if (!field.reportValidity()) return;
        }
        if (active < steps.length-1) {
          show(active+1);
          return;
        }
        feedback.textContent = '';
        try {
          const brief = Object.fromEntries(Object.entries(fields).map(([key,field])=>[key,field.value]));
          const { point1,point2,point3,seconds,...rest } = brief;
          this.stage(api.generate({ ...rest,seconds:Number(seconds),facts:[point1,point2,point3].join('\n'),
            audience:this.t('General audience','Público general','Bredt publikum'),locale:this.locale }));
          panel.open = false;
          this.rail.querySelector('button')?.focus();
        } catch {
          feedback.textContent = this.t('Check your title and three points. Use plain text without links.',
            'Revisa el título y las tres ideas. Usa texto sin enlaces.',
            'Kontrollér titlen og de tre pointer. Brug tekst uden links.');
        }
      });
      panel.append(form);
      panel.addEventListener('toggle',()=>{ if (panel.open) show(active); });
      steps.slice(1).forEach(group=>{ group.hidden = true; });
      back.hidden = true;
      const section = make('div');
      section.append(panel);
      return section;
    }

    t(...values) { return values[this.language]; }
    label(name,input) {
      const label = make('label',name,'cs-gallery-field');
      if (input.tagName==='SELECT' && !input.hasAttribute('aria-label')) input.setAttribute('aria-label',name);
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
        const localizedHints = {
          AMBIGUOUS_STRUCTURE:this.t('More than one pattern matched. Choose a narrative structure.',
            'Hay varios patrones posibles. Elige una estructura narrativa.','Flere mønstre passer. Vælg en fortællestruktur.'),
          UNRECOGNIZED_STRUCTURE:this.t('Choose a structure or add dates, numeric observations, A -> B links, Before/After or Cause/Effect labels.',
            'Elige una estructura o añade fechas, cifras, enlaces A -> B, Antes/Después o Causa/Efecto.',
            'Vælg en struktur, eller tilføj datoer, tal, A -> B-forbindelser, Før/Efter eller Årsag/Virkning.'),
          INVALID_JSON:this.t('Invalid JSON syntax. Check brackets, quotes and commas before pasting.',
            'Sintaxis JSON no válida. Revisa llaves, comillas y comas antes de pegar.',
            'Ugyldig JSON-syntaks. Kontrollér parenteser, anførselstegn og kommaer før indsætning.'),
          SIZE_LIMIT:this.t('The recipe exceeds the 128 KiB JSON size limit.',
            'La receta supera el límite de tamaño de 128 KiB.',
            'Opskriften overskrider størrelsesgrænsen på 128 KiB.'),
          UNSUPPORTED_VERSION:this.t('Unsupported recipe version. Use schemaVersion and plannerVersion 1.',
            'Versión de receta no compatible. Usa schemaVersion y plannerVersion 1.',
            'Ikke-understøttet opskriftsversion. Brug schemaVersion og plannerVersion 1.'),
          UNKNOWN_FIELD:this.t('The recipe includes an unrecognized field name.',
            'La receta incluye un nombre de campo no reconocido.',
            'Opskriften indeholder et ukendt feltnavn.'),
          REQUIRED_FIELD:this.t('A required recipe field is missing.',
            'Falta un campo obligatorio en la receta.',
            'Et påkrævet opskriftsfelt mangler.'),
          UNSUPPORTED_COMPONENT:this.t('A shot component does not match its declared purpose.',
            'El componente de una toma no corresponde con su propósito.',
            'En scenes komponent passer ikke til dens formål.'),
          INVALID_ID:this.t('Shot IDs must be unique lowercase identifiers.',
            'Los identificadores de toma deben ser únicos y en minúsculas.',
            'Scene-id skal være unikke identifikatorer med små bogstaver.'),
          INVALID_TIMING:this.t('Shot timing is outside the supported frame range (30–18,000 frames).',
            'La duración de la toma está fuera del rango permitido (30–18 000 fotogramas).',
            'Scenens varighed ligger uden for det understøttede område (30–18.000 billeder).'),
          INVALID_TRANSITION:this.t('Transition overlaps conflict with neighboring shot durations.',
            'Las superposiciones de transición entran en conflicto con las tomas vecinas.',
            'Overgangsoverlap er i konflikt med de tilstødende sceners varighed.'),
          UNSAFE_TEXT:this.t('Recipe text contains blocked markup, script tokens or unsafe links.',
            'El texto de la receta contiene etiquetas, scripts o enlaces no permitidos.',
            'Opskriftens tekst indeholder blokeret markup, scripts eller usikre links.'),
          UNSAFE_KEY:this.t('Recipe JSON contains a forbidden property name.',
            'El JSON de la receta contiene un nombre de propiedad prohibido.',
            'Opskriftens JSON indeholder et forbudt egenskabsnavn.'),
          INVALID_NUMBER:this.t('A numeric recipe value is missing or out of finite range.',
            'Un valor numérico de la receta falta o está fuera de rango.',
            'En numerisk opskriftsværdi mangler eller er uden for gyldigt område.'),
          INVALID_FRAME_BOUNDARIES:this.t('Total recipe frames do not match the sum of shots and overlaps.',
            'Los fotogramas totales no coinciden con la suma de tomas y transiciones.',
            'Det samlede billedtal stemmer ikke med summen af scener og overgange.'),
          INVALID_COPY:this.t('Shot text exceeds the character limit or contains invalid characters.',
            'El texto de la toma supera el límite o contiene caracteres no válidos.',
            'Sceneteksten overskrider tegngrænsen eller indeholder ugyldige tegn.'),
          INVALID_AUDIO_TIMING:this.t('Audio cue start, trim, duration or gain is outside valid bounds.',
            'El inicio, recorte, duración o volumen de una pista de audio está fuera de rango.',
            'Lydklippets start, beskæring, varighed eller styrke er uden for gyldige grænser.'),
          NEEDS_AUDIO_ASSET:this.t('Referenced local PCM WAV audio asset is missing or lacks recorded rights.',
            'Falta el archivo WAV PCM local o no tiene derechos registrados.',
            'Den lokale PCM WAV-lydfil mangler eller har ikke registrerede rettigheder.'),
          INVALID_AUDIO_WAV:this.t('Audio files must be valid 16-bit mono 48 kHz PCM WAV.',
            'Los archivos de audio deben ser WAV PCM mono de 16 bits a 48 kHz.',
            'Lydfiler skal være gyldige 16-bit mono 48 kHz PCM WAV.'),
          SHOT_LIMIT:this.t('Storyboards support 1 to 24 shots.',
            'Los guiones gráficos admiten de 1 a 24 tomas.',
            'Storyboards understøtter 1 til 24 scener.')
        };
        const hint = localizedHints[error.code];
        this.error = error;
        if (hint) {
          const detail = error.path && error.path !== '$' ? ` (${error.path})` : '';
          this.status.textContent = `${hint}${detail}`;
          return;
        }
        this.status.textContent = this.t('Check the recipe','Revisa la receta','Kontrollér opskriften') + ' · ' + error.message;
      }
    }
    resources() {
      const result=new Map((this.app.project.assets || []).filter(asset=>this.app.assetBlobs.has(asset.id)).map(asset=>[asset.id,asset]));
      for (const [id,{asset}] of this.audioResources) result.set(id,asset);
      for (const [id,{asset}] of this.logoResources) result.set(id,asset);
      for (const [id,{asset}] of this.footageResources) result.set(id,asset);
      return result;
    }
    open() {
      this.dialog.showModal();
      this.perform(() => {
        const saved = this.app.project.visualRecipe?.original;
        if (!this.recipe || this.projectAtOpen !== this.app.project ||
            (this.app.project === this.applied && !this.draftUndo.length && !this.draftRedo.length)) {
          this.recipe = undefined;
          this.json.value = '';
          this.draftUndo.length = 0;
          this.draftRedo.length = 0;
          this.status.textContent = '';
          if (saved) {
            try {
              this.showDraft(api.fromProject(this.app.project));
            } catch (error) {
              this.render();
              throw error;
            }
          }
        }
        this.projectAtOpen = this.app.project;
        this.render();
      });
    }
    stage(value, editedIndex) {
      // Compile before mutating the draft so missing resources cannot partially apply.
      const { project,warnings } = api.compile(value,this.resources());
      this.draftUndo.push(this.recipe);
      if (this.draftUndo.length > 50) this.draftUndo.shift();
      this.draftRedo.length = 0;
      this.showDraft(project.visualRecipe.original,editedIndex,warnings);
    }

    showDraft(recipe,editedIndex,warnings) {
      this.stopAudioPreview();
      this.clearBlenderReview();
      this.recipe = recipe;
      this.resetGuideReview();
      this.json.value = recipe ? JSON.stringify(recipe,null,2) : '';
      if (editedIndex === undefined) {
        this.render(warnings);
      } else {
        const canvas = this.grid.children[editedIndex]?.querySelector('canvas');
        const title = recipe.shots[editedIndex].payload.content.title;
        canvas?.setAttribute('aria-label',title);
        this.rail.children[editedIndex]?.setAttribute('aria-label',`${editedIndex+1}. ${title}`);
        this.updateDraftActions();
        this.renderThumbnail(editedIndex);
        this.renderFormatComparison();
        const card = this.grid.children[editedIndex];
        const shot = recipe.shots[editedIndex];
        const summary = card?.querySelector('[data-content-warning]');
        if (summary) summary.textContent = this.warningText(warnings.filter(warning=>warning.id===shot.id),shot.transitionOut.type);
        this.updateContentStatus(warnings);
        this.renderPacing(warnings);
        this.refreshTranscript();
      }
    }

    restoreDraft(source,destination) {
      if (!source.length) return;
      destination.push(this.recipe);
      this.showDraft(source.pop());
    }

    updateDraftActions() {
      this.addShotButton.disabled = this.recipe?.shots.length >= api.limits.shots;
      this.draftUndoButton.disabled = !this.draftUndo.length;
      this.draftRedoButton.disabled = !this.draftRedo.length;
    }

    addShot() {
      const title = api.draftShotTitles[this.language];
      const shot = {
        id:'shot-'+crypto.randomUUID().replaceAll('-','').slice(0,31),
        purpose:'introduction',componentId:'hero',
        payload:{content:{eyebrow:'',title,caption:''}},
        durationFrames:300,transitionOut:{type:'cut',overlap:0},assetRefs:{},alternative:0
      };
      const next = this.recipe ? structuredClone(this.recipe) : {
        schemaVersion:1,plannerVersion:1,seed:0,intent:'launch',
        topic:title,purpose:title,audience:this.t('General audience','Público general','Bredt publikum'),
        locale:this.locale,aspect:this.fields.aspect.value,styleId:this.fields.styleId.value,shots:[]
      };
      next.shots.push(shot);
      this.stageTimeline(next);
      this.grid.lastElementChild?.querySelector('[data-restore-focus$="-title"]')?.focus();
    }

    stageTimeline(next, editedIndex) {
      next.durationFrames = next.shots.reduce((sum,shot)=>sum+shot.durationFrames-shot.transitionOut.overlap,0);
      this.stage(next, editedIndex);
    }

    edit(id,change,rerender = true) {
      const next = structuredClone(this.recipe);
      const index = next.shots.findIndex(shot=>shot.id===id);
      if (index < 0) return;
      change(next.shots[index],next,index);
      this.stageTimeline(next, rerender ? undefined : index);
    }

    transcriptEditor() {
      const panel = make('details');
      panel.hidden = true;
      const summary = make('summary',this.t('Timeline transcript','Transcripción de la línea de tiempo','Transskription af tidslinjen'));
      this.transcriptInput = make('textarea',null,'cs-input');
      this.transcriptInput.rows = 7;
      this.transcriptInput.maxLength = api.limits.bytes;
      this.transcriptStatus = make('p',null,'cs-gallery-status');
      this.transcriptStatus.setAttribute('role','status');
      panel.append(summary,
        make('p',this.t('Use one line per caption, such as “0–45 | First line”. Frames start at zero. End frames are exclusive. Captions that cross a cut are split between shots.',
          'Usa una línea por subtítulo, por ejemplo «0–45 | Primera línea». Los fotogramas empiezan en cero. El final se excluye. Los subtítulos que cruzan un corte se dividen entre tomas.',
          'Brug én linje pr. undertekst, f.eks. “0–45 | Første linje”. Billednumre starter ved nul. Slutbilledet er udeladt. Undertekster, der krydser et klip, deles mellem scenerne.')),
        this.label(this.t('Transcript by timeline frame','Transcripción por fotograma','Transskription efter billednummer'),this.transcriptInput),
        this.button(this.t('Reload from storyboard','Volver a cargar desde el guion','Genindlæs fra storyboard'),()=>this.refreshTranscript(true)),
        this.button(this.t('Apply transcript','Aplicar transcripción','Anvend transskription'),()=>this.perform(()=>this.applyTranscript())),
        this.button(this.t('Download transcript (.txt)','Descargar transcripción (.txt)','Download transskription (.txt)'),()=>this.perform(()=>{
          const {text} = this.transcriptSnapshot();
          if (!text) return;
          const url = URL.createObjectURL(new Blob([text+'\n'],{type:'text/plain;charset=utf-8'}));
          this.app.downloadFile(url,'storyboard-transcript.txt');
          setTimeout(()=>URL.revokeObjectURL(url),1000);
        })),this.transcriptStatus);
      panel.addEventListener('toggle',()=>this.refreshTranscript());
      return panel;
    }

    transcriptSnapshot() {
      let start = 0;
      const cues = [];
      const windows = this.recipe.shots.map(shot=>{
        for (const cue of this.captionSegments(shot)) {
          cues.push({startFrame:start+cue.startFrame,endFrame:start+cue.endFrame,text:cue.text});
        }
        const window = {id:shot.id,start,end:start+shot.durationFrames-shot.transitionOut.overlap};
        start = window.end;
        return window;
      });
      cues.sort((a,b)=>a.startFrame-b.startFrame || a.endFrame-b.endFrame);
      const text = cues.map(cue=>`${cue.startFrame}–${cue.endFrame} | ${cue.text}`).join('\n');
      return {windows,text,version:JSON.stringify([windows,text])};
    }

    refreshTranscript(force = false) {
      this.transcript.hidden = !this.recipe;
      if (!this.recipe || !this.transcript.open) return;
      const snapshot = this.transcriptSnapshot();
      const previous = this.loadedTranscript;
      if (!force && previous && this.transcriptInput.value!==previous.text) {
        if (this.app.project!==previous.project || snapshot.version!==previous.version) {
          this.transcriptStatus.textContent = this.t('The storyboard changed. Reload its transcript before applying edits.',
            'El guion cambió. Vuelve a cargar su transcripción antes de aplicar cambios.',
            'Storyboardet blev ændret. Genindlæs transskriptionen, før ændringer anvendes.');
        }
        return;
      }
      this.loadedTranscript = {...snapshot,project:this.app.project};
      this.transcriptInput.value = snapshot.text;
      this.transcriptStatus.textContent = '';
    }

    applyTranscript() {
      const previous = this.loadedTranscript;
      const current = this.transcriptSnapshot();
      if (!previous || previous.project!==this.app.project || current.version!==previous.version) {
        throw new Error(this.t('Reload the transcript after changing the storyboard.',
          'Vuelve a cargar la transcripción tras cambiar el guion.','Genindlæs transskriptionen efter ændringer i storyboardet.'));
      }
      if (this.transcriptInput.value===current.text) return;
      const cues = this.readTimedCaptionLines(this.transcriptInput.value,registry.limit('caption'),true);
      if (cues.some(({startFrame,endFrame},index)=>endFrame<=startFrame || endFrame>this.recipe.durationFrames ||
          (index>0 && startFrame<cues[index-1].endFrame))) {
        throw new Error(this.t('Use ordered captions with no overlap inside the timeline.',
          'Ordena los subtítulos y evita solapamientos dentro de la línea de tiempo.',
          'Brug undertekster i rækkefølge uden overlap inden for tidslinjen.'));
      }
      const next = structuredClone(this.recipe);
      next.shots.forEach((shot,index)=>{
        const {start,end} = current.windows[index];
        const segments = cues.filter(cue=>cue.startFrame<end && cue.endFrame>start).map(cue=>({
          startFrame:Math.max(cue.startFrame,start)-start,endFrame:Math.min(cue.endFrame,end)-start,text:cue.text
        }));
        const payload = shot.payload;
        const oldSegments = this.captionSegments(shot);
        if (segments.length===oldSegments.length && segments.every((cue,i)=>cue.startFrame===oldSegments[i].startFrame &&
            cue.endFrame===oldSegments[i].endFrame && cue.text===oldSegments[i].text)) return;
        if (segments.length && !Object.hasOwn(payload.content,'caption')) {
          throw new Error(this.t('One of the selected shots does not support captions.',
            'Una de las tomas seleccionadas no admite subtítulos.','En af de valgte scener understøtter ikke undertekster.'));
        }
        delete payload.captionWindow;
        if (segments.length) payload.captionSegments = segments;
        else {
          delete payload.captionSegments;
          if (Object.hasOwn(payload.content,'caption')) payload.content.caption = '';
        }
        if (payload.captionEmphasis) {
          const retained = payload.captionEmphasis.filter(item=>segments.some(segment=>segment.startFrame<=item.startFrame &&
            segment.endFrame>=item.endFrame && api.captionEmphasisMatches(item,segment)));
          if (retained.length) payload.captionEmphasis = retained;
          else delete payload.captionEmphasis;
        }
      });
      this.stage(next);
      this.refreshTranscript(true);
      this.transcriptStatus.textContent = this.t('Transcript applied to storyboard captions.',
        'Transcripción aplicada a los subtítulos del guion.','Transskription anvendt på storyboardets undertekster.');
    }

    readTimedCaptionLines(value,limit,strict = false) {
      return value.split(/\r?\n/).filter(line=>line.trim()).map(line=>{
        const timing = /^\s*(\d{1,5})\s*[-–]\s*(\d{1,5})\s*\|\s*(.+)$/.exec(line);
        if (!timing) throw new Error(this.t('Enter a start frame, end frame and caption on each line.',
          'Introduce el fotograma inicial, el final y el subtítulo en cada línea.',
          'Angiv startbillede, slutbillede og undertekst på hver linje.'));
        const text = timing[3].trim();
        if (strict && (!text || registry.clean(text,limit)!==text)) throw new Error(this.t(
          `Use plain captions of at most ${limit} characters.`,`Usa subtítulos de texto de hasta ${limit} caracteres.`,
          `Brug undertekster i almindelig tekst på højst ${limit} tegn.`));
        return {startFrame:Number(timing[1]),endFrame:Number(timing[2]),text:registry.clean(strict ? text : timing[3],limit)};
      });
    }

    formatCaptionEmphasis(items) {
      return items.map(item=>`${item.startFrame}–${item.endFrame}${item.style || item.occurrence ? ` [${item.style ?? ''}${item.occurrence ? `#${item.occurrence}` : ''}]` : ''} | ${item.text}`).join('\n');
    }

    readCaptionEmphasis(value) {
      return value.split(/\r?\n/).filter(line=>line.trim()).map(line=>{
        const match = /^(\s*\d{1,5}\s*[-–]\s*\d{1,5})\s*(?:\[(underline|bold|highlight)?(?:#(\d{1,3}))?\])?\s*(\|.*)$/.exec(line);
        if (!match) throw new Error(this.t('Enter a frame range, optional style and exact caption text.',
          'Introduce un intervalo de fotogramas, un estilo opcional y el texto exacto.',
          'Indtast et billedinterval, en valgfri stil og den nøjagtige undertekst.'));
        const [,range,style,occurrence,copy] = match;
        const [item] = this.readTimedCaptionLines(range+copy,48,true);
        return {...item,...(style ? {style} : {}),...(occurrence ? {occurrence:Number(occurrence)} : {})};
      });
    }

    captionWords(text) {
      return [...text.matchAll(/[\p{Letter}\p{Number}][\p{Letter}\p{Number}\p{Mark}'’]*/gu)];
    }

    importCaptionWordTimings(data,shot,clip,shotStart,style) {
      const source = data?.words ?? (Array.isArray(data?.segments) && data.segments.flatMap(segment=>segment?.words ?? []));
      const invalid = ()=>new Error(this.t(
        'Use ordered word timestamps in source-audio seconds. Each matched caption must contain those words in order.',
        'Usa tiempos de palabras ordenados en segundos del audio original. Cada subtítulo debe contener esas palabras en orden.',
        'Brug ordtider i rækkefølge målt i sekunder i kildelyden. Hver undertekst skal indeholde ordene i rækkefølge.'));
      if (!Array.isArray(source) || !source.length || source.length>4096) throw invalid();
      let cursor = 0;
      const slots = this.captionSegments(shot).map(cue=>({cue,words:[]}));
      for (const item of source) {
        const {word,start,end} = item ?? {};
        if (typeof word!=='string' || !word.trim() || word.length>96 ||
            !Number.isFinite(start) || !Number.isFinite(end) || start<cursor || end<=start || end>60) throw invalid();
        cursor = end;
        const from = Math.round(start*48000);
        const to = Math.round(end*48000);
        const sample = clip.startSample-clip.trimSample;
        const startFrame = Math.round((sample+from)/1600)-shotStart;
        const endFrame = Math.round((sample+to)/1600)-shotStart;
        if (to<=clip.trimSample || from>=clip.trimSample+clip.durationSamples ||
            endFrame<=0 || startFrame>=shot.durationFrames) continue;
        const slot = slots.find(({cue})=>cue.startFrame<=startFrame && cue.endFrame>=endFrame);
        if (!slot || endFrame<=startFrame || from<clip.trimSample || to>clip.trimSample+clip.durationSamples) throw invalid();
        const tokens = this.captionWords(word.normalize('NFC'));
        if (tokens.length!==1) throw invalid();
        slot.words.push({startFrame,endFrame,word:tokens[0][0]});
      }
      const result = [];
      let imported = 0;
      for (const {cue,words} of slots) {
        if (!words.length) {
          result.push(...(shot.payload.captionEmphasis ?? []).filter(item=>item.startFrame>=cue.startFrame && item.endFrame<=cue.endFrame));
          continue;
        }
        const tokens = this.captionWords(cue.text);
        const same = (left,right)=>left.replaceAll('’',"'").toLocaleLowerCase(this.locale)===right.replaceAll('’',"'").toLocaleLowerCase(this.locale);
        if (tokens.length!==words.length || tokens.some((token,index)=>!same(token[0],words[index].word))) throw invalid();
        words.forEach(({startFrame,endFrame},index)=>{
          const token = tokens[index];
          const [text] = token;
          const offsets = api.captionPhraseOffsets(cue.text,text);
          const occurrence = offsets.indexOf(token.index)+1;
          if (!occurrence || [...text].length>48) throw invalid();
          result.push({startFrame,endFrame,text,style,...(offsets.length>1 ? {occurrence} : {})});
          imported++;
        });
      }
      if (!imported || result.length>48) throw invalid();
      return {result,imported};
    }

    addCaptionTimingImport(timed,emphasis,emphasisStyle,status,id) {
      const clips = (this.recipe.audio?.clips ?? []).filter(clip=>clip.role==='narration');
      if (!clips.length) return {clear:()=>{},canApply:()=>true};
      const resources = this.resources();
      const local = new Intl.NumberFormat(this.locale,{maximumFractionDigits:3});
      const select = this.options(clips.map(clip=>{
        const name = resources.get(clip.assetId)?.originalFileName ?? clip.id;
        return [clip.id,`${name} · ${local.format(clip.startSample/48000)} s`];
      }));
      const file = make('input');
      file.type = 'file';
      file.accept = '.json,application/json';
      let importedFrom;
      const clear = ()=>{ importedFrom = undefined; };
      emphasis.addEventListener('input',()=>{ if (!emphasis.value) clear(); });
      file.addEventListener('change',()=>this.perform(async()=>{
        const selected = file.files[0];
        if (!selected) return;
        file.value = '';
        const draft = this.recipe;
        const index = draft.shots.findIndex(shot=>shot.id===id);
        const clip = draft.audio.clips.find(item=>item.id===select.value);
        const start = draft.shots.slice(0,index).reduce((frame,shot)=>frame+shot.durationFrames-shot.transitionOut.overlap,0);
        const initial = emphasis.value;
        const style = emphasisStyle.value;
        if (selected.size>256*1024) throw new Error(this.t('Word timing files must be at most 256 KiB.',
          'Los archivos de tiempos deben ocupar como máximo 256 KiB.','Filer med ordtider må højst være 256 KiB.'));
        const source = await selected.text();
        if (!timed.isConnected || this.recipe!==draft || select.value!==clip?.id || emphasis.value!==initial) return;
        const {result,imported} = this.importCaptionWordTimings(JSON.parse(source),draft.shots[index],clip,start,style);
        emphasis.value = this.formatCaptionEmphasis(result);
        importedFrom = {draft,clip};
        emphasis.focus();
        status.textContent = this.t(`Loaded ${imported} timed words from the file. Review them before applying.`,
          `Se cargaron ${imported} palabras con tiempos. Revísalas antes de aplicar.`,
          `${imported} ordtider blev indlæst fra filen. Gennemgå dem, før de anvendes.`);
      }));
      const alignAudio = this.button(this.t('Align words from audio energy','Alinear palabras por energía de audio','Juster ord ud fra lydenergi'),()=>{
        this.perform(()=>{
          const draft = this.recipe;
          const index = draft.shots.findIndex(shot=>shot.id===id);
          const clip = draft.audio.clips.find(item=>item.id===select.value);
          if (!clip) return;
          const wav = this.audioResources.get(clip.assetId)?.bytes ?? this.app.assetBlobs.get(clip.assetId);
          if (!wav || !root.StudioPcmAudio?.detectSpeechWordOnsets) return;
          const start = draft.shots.slice(0,index).reduce((frame,shot)=>frame+shot.durationFrames-shot.transitionOut.overlap,0);
          const shot = draft.shots[index];
          const style = emphasisStyle.value;
          const result = [];
          const visemes = [];
          for (const cue of this.captionSegments(shot)) {
            const tokens = this.captionWords(cue.text);
            if (!tokens.length) continue;
            const cueStartSample = Math.max(0, (start + cue.startFrame) * 1600 - clip.startSample);
            const cueDurSamples = Math.max(480, (cue.endFrame - cue.startFrame) * 1600);
            const alignment = root.StudioPcmAudio.detectSpeechWordOnsets(
              wav, tokens.map(t => t[0]), clip.trimSample + cueStartSample,
              Math.min(clip.durationSamples - cueStartSample, cueDurSamples),
              clip.startSample + cueStartSample, start, shot.durationFrames
            );
            visemes.push(...alignment.visemeCues);
            alignment.spans.forEach((span, idx) => {
              const token = tokens[idx];
              const wordText = token[0];
              const offsets = api.captionPhraseOffsets(cue.text, wordText);
              const occurrence = offsets.indexOf(token.index) + 1;
              if (occurrence && [...wordText].length <= 48 && result.length < 48) {
                result.push({
                  startFrame: Math.max(cue.startFrame, span.startFrame),
                  endFrame: Math.max(Math.max(cue.startFrame, span.startFrame) + 1, Math.min(cue.endFrame, span.endFrame)),
                  text: wordText, style, ...(offsets.length > 1 ? { occurrence } : {})
                });
              }
            });
          }
          if (!result.length) throw new Error(this.t('No captioned words available to align.',
            'No hay palabras con subtítulos para alinear.','Ingen undertekstord at justere.'));
          emphasis.value = this.formatCaptionEmphasis(result);
          importedFrom = {draft,clip};
          this.lastAlignedVisemes = visemes;
          emphasis.focus();
          status.textContent = this.t(
            `Aligned ${result.length} words from audio energy (${visemes.length} viseme cues). Review before applying.`,
            `Se alinearon ${result.length} palabras por energía de audio (${visemes.length} visemas). Revísalas antes de aplicar.`,
            `${result.length} ord justeret ud fra lydenergi (${visemes.length} visem-markører). Gennemgå før anvendelse.`
          );
        });
      });
      timed.append(this.label(this.t('Narration source for word timings','Fuente de narración para tiempos','Fortællerkilde til ordtider'),select),
        this.label(this.t('Import source word timings (.json)','Importar tiempos de palabras (.json)','Importér ordtider fra kilde (.json)'),file),
        alignAudio,
        make('p',this.t('Use JSON with a words list, each entry containing word, start and end in seconds of the original narration file.',
          'Usa JSON con una lista words. Cada entrada contiene word, start y end en segundos de la narración original.',
          'Brug JSON med en words-liste. Hvert element indeholder word, start og end i sekunder af den oprindelige fortællerfil.')));
      const canApply = ()=>{
        if (!importedFrom || (this.recipe===importedFrom.draft && select.value===importedFrom.clip.id)) return true;
        status.textContent = this.t('The narration or storyboard changed. Import the timestamps again before applying.',
          'La narración o el guion cambió. Importa los tiempos de nuevo antes de aplicar.',
          'Fortællingen eller storyboardet blev ændret. Importér tiderne igen, før de anvendes.');
        return false;
      };
      return {clear,canApply};
    }

    estimateCaptionEmphasis(shot,style) {
      const result = [];
      for (const cue of this.captionSegments(shot)) {
        const tokens = this.captionWords(cue.text);
        const duration = cue.endFrame-cue.startFrame;
        for (const [index,token] of tokens.entries()) {
          const [text] = token;
          const startFrame = cue.startFrame+Math.floor(index*duration/tokens.length);
          const endFrame = cue.startFrame+Math.floor((index+1)*duration/tokens.length);
          const offsets = api.captionPhraseOffsets(cue.text,text);
          const occurrence = offsets.indexOf(token.index)+1;
          if (endFrame>startFrame && [...text].length<=48 && occurrence) {
            result.push({startFrame,endFrame,text,style,...(offsets.length>1 ? {occurrence} : {})});
          }
          if (result.length===48) return result;
        }
      }
      return result;
    }

    captionSegments(shot) {
      const {content,captionWindow,captionSegments} = shot.payload;
      return captionSegments ?? (content.caption ? [{
        text:content.caption,...(captionWindow ?? {startFrame:0,endFrame:shot.durationFrames})
      }] : []);
    }

    trimCaptions(payload,from,to) {
      const slice = items=>items.filter(item=>item.startFrame<to && item.endFrame>from)
        .map(item=>({...item,startFrame:Math.max(item.startFrame,from)-from,endFrame:Math.min(item.endFrame,to)-from}));
      if (payload.captionEmphasis) {
        const highlights = slice(payload.captionEmphasis);
        if (highlights.length) payload.captionEmphasis = highlights;
        else delete payload.captionEmphasis;
      }

      const window = payload.captionWindow;
      if (window) {
        const startFrame = Math.max(window.startFrame,from)-from;
        const endFrame = Math.min(window.endFrame,to)-from;
        if (startFrame<endFrame) payload.captionWindow = {startFrame,endFrame};
        else {
          delete payload.captionWindow;
          payload.content.caption = '';
        }
      }
      if (!payload.captionSegments) return;
      const segments = slice(payload.captionSegments);
      if (segments.length) payload.captionSegments = segments;
      else {
        delete payload.captionSegments;
        payload.content.caption = '';
      }
    }

    splitDraftShot(id,frame) {
      this.edit(id,(left,recipe,index)=>{
        const originalDuration = left.durationFrames;
        const right = structuredClone(left);
        delete right.payload.storyBeat;
        for (const record of api.continuityRecords(right.payload.characterContinuity)) delete record.intentional;
        right.id = 'shot-'+crypto.randomUUID().replaceAll('-','').slice(0,31);
        right.durationFrames = originalDuration-frame;
        left.durationFrames = frame;
        left.transitionOut = {type:'cut',overlap:0};

        const motion = left.payload.motionWindow ?? {offset:0,duration:originalDuration};
        left.payload.motionWindow = motion;
        right.payload.motionWindow = {...motion,offset:motion.offset+frame};
        this.trimCaptions(left.payload,0,frame);
        this.trimCaptions(right.payload,frame,originalDuration);
        recipe.shots.splice(index+1,0,right);
      });
    }

    resizeDraftShotWithRipple(id,duration) {
      this.edit(id,(shot,recipe,index)=>{
        const delta = duration-shot.durationFrames;
        const start = recipe.shots.slice(0,index).reduce((sum,item)=>sum+item.durationFrames-item.transitionOut.overlap,0);
        const samplesPerFrame = 1600;
        const boundary = (start+shot.durationFrames-shot.transitionOut.overlap)*samplesPerFrame;
        const removedStart = boundary+delta*samplesPerFrame;
        const earlierCues = new Set(recipe.shots.slice(0,index+1).map(item=>item.payload.beatClipId));
        const laterCues = new Set(recipe.shots.slice(index+1).map(item=>item.payload.beatClipId));
        for (const clip of recipe.audio?.clips ?? []) {
          const belongsEarlier = earlierCues.has(clip.id);
          const belongsLater = laterCues.has(clip.id);
          if (belongsEarlier && belongsLater) {
            throw new Error(this.t('Unlink the audio cue shared across this cut before changing the shot length.',
              'Desvincula la señal de audio compartida a ambos lados del corte antes de cambiar la duración.',
              'Fjern forbindelsen til lydsignalet på begge sider af klippet, før du ændrer scenens længde.'));
          }
          if (belongsLater || (!belongsEarlier && clip.startSample>=boundary)) {
            clip.startSample += delta*samplesPerFrame;
          } else if (delta<0 && clip.startSample<boundary && clip.startSample+clip.durationSamples>removedStart) {
            throw this.trimAudioConflict();
          }
        }
        this.trimCaptions(shot.payload,0,duration);
        shot.durationFrames = duration;
      });
    }

    trimDraftShotStart(id,frames) {
      this.edit(id,(shot,recipe,index)=>{
        const duration = shot.durationFrames;
        const newDuration = duration-frames;
        const startFrame = recipe.shots.slice(0,index)
          .reduce((sum,item)=>sum+item.durationFrames-item.transitionOut.overlap,0);
        const start = startFrame*1600;
        const removedSamples = frames*1600;
        const end = start+removedSamples;
        for (const clip of recipe.audio?.clips ?? []) {
          if (clip.startSample>=end) clip.startSample -= removedSamples;
          else if (clip.startSample+clip.durationSamples>start) throw this.trimAudioConflict();
        }
        const original = shot.payload.motionWindow ?? {offset:0,duration};
        shot.payload.motionWindow = {...original,offset:original.offset+frames};
        this.trimCaptions(shot.payload,frames,duration);
        shot.durationFrames = newDuration;
      });
    }

    formatFocusPoints(points) {
      return points.map(({frame,x,y})=>`${frame} | ${+(x*100).toFixed(3)} | ${+(y*100).toFixed(3)}`).join('\n');
    }

    addSubjectFocus(layout,track,id,aspect,asset) {
      const status = make('p',null,'cs-gallery-status');
      status.setAttribute('role','status');
      const suggest = this.button(this.t('Suggest video focus points','Sugerir puntos de enfoque del vídeo','Foreslå fokuspunkter for video'),async ()=>{
        const draft = this.recipe;
        const shot = draft.shots.find(item=>item.id===id);
        const initialText = track.value;
        const active = ()=>this.dialog.open && track.isConnected && layout.open &&
          this.recipe===draft && track.value===initialText;
        suggest.disabled = true;
        let media;
        const pending = this.t('Following the selected area…','Siguiendo la zona seleccionada…','Følger det valgte område…');
        status.textContent = pending;
        const failed = this.t('No reliable path found. Set the focus on a textured subject in the first frame or enter points manually.',
          'No se encontró una trayectoria fiable. Enfoca un sujeto con textura en el primer fotograma o introduce puntos manualmente.',
          'Fandt ingen pålidelig bane. Placér fokus på et motiv med struktur i første billede, eller indtast punkter manuelt.');
        try {
          const bytes = this.app.assetBlobs.get(asset.id) ?? this.footageResources.get(asset.id)?.bytes;
          if (!bytes) throw new Error('Local video is unavailable.');
          const project = this.compileThumbnail(draft,shot,this.resources());
          const node = root.StudioShotComposition.mediaNodes(project).find(item=>item.assetId===asset.id);
          const first = shot.payload.motionWindow?.offset ?? 0;
          const variant = shot.payload.variants?.[aspect];
          media = await root.StudioShotComposition.load(bytes,asset.mimeType);
          const points = active() && await root.StudioSubjectFocus.suggest(media,{
            first,last:first+shot.durationFrames-1,sourceStart:node?.sourceStartFrame ?? 0,
            x:variant?.focalX ?? .5,y:variant?.focalY ?? .5,active
          });
          if (!active()) return;
          if (!points) {
            status.textContent = failed;
            return;
          }
          track.value = this.formatFocusPoints(points);
          status.textContent = this.t('Review the suggested points, then apply them when ready.',
            'Revisa los puntos sugeridos y aplícalos cuando estén listos.',
            'Gennemgå de foreslåede punkter, og anvend dem, når de er klar.');
        } catch {
          if (active()) status.textContent = failed;
        } finally {
          media?.close();
          suggest.disabled = false;
          if (status.textContent===pending) status.textContent = '';
        }
      });
      layout.append(make('p',this.t('Set the horizontal and vertical focus on a textured part of the subject in the first visible video frame, then suggest a path.',
        'Sitúa el enfoque horizontal y vertical en una parte con textura del sujeto en el primer fotograma visible y sugiere una trayectoria.',
        'Placér det vandrette og lodrette fokus på en del af motivet med struktur i første synlige videobillede, og få foreslået en bane.')),
        suggest,status);
    }

    trimAudioConflict() {
      return new Error(this.t('An audio clip crosses the frames being removed. Trim or move the clip first.',
        'Un clip de audio pasa por los fotogramas que se van a quitar. Recórtalo o muévelo primero.',
        'Et lydklip overlapper billederne, der fjernes. Beskær eller flyt lydklippet først.'));
    }

    moveDraftShot(id,destination) {
      this.edit(id,(shot,recipe,index) => {
        if (destination === index) return;
        // Cuts belong to the timeline boundaries. Preserve each boundary's
        // settings when a different shot is moved next to it.
        const transitions = recipe.shots.map(item=>item.transitionOut);
        recipe.shots.splice(index,1);
        recipe.shots.splice(destination,0,shot);
        recipe.shots.forEach((item,i)=>{ item.transitionOut = transitions[i]; });
      });
    }

    renderThumbnail(index) {
      const canvas = this.grid.children[index]?.querySelector('canvas');
      if (canvas) this.paintShotThumbnail(canvas,this.recipe,this.recipe.shots[index]);
    }

    updateVerticalGuide() {
      const profile = this.formatGuideProfile.value;
      this.customFormatGuide.hidden = !this.formatGuide.checked || profile!=='custom';
      const guide = this.comparisonFrames.querySelector('[data-profile]');
      if (guide) {
        guide.dataset.profile = profile;
        const margins = [...this.customFormatGuide.querySelectorAll('input')].map(input=>`${input.value}%`);
        guide.style.inset = profile==='custom' ? margins.join(' ') : '';
      }
      for (const figure of this.comparisonFrames.children) this.updateGuideWarnings(figure);
    }

    updateGuideWarnings(figure) {
      const status = figure.querySelector('.cs-format-warning');
      const canvas = figure.querySelector('canvas');
      const metrics = this.comparisonMetrics.get(canvas);
      if (!metrics || !this.formatGuide.checked || !figure.isConnected) {
        status.hidden = true;
        return;
      }
      const notes = this.guideCollisions(metrics,this.guideZones(figure));
      status.textContent = notes.map(key=>this.guideMessage(key)).join(' ');
      status.hidden = !notes.length;
    }

    guideZones(figure) {
      const canvas = figure.querySelector('canvas');
      const display = canvas.getBoundingClientRect();
      const scaleX = canvas.width/display.width;
      const scaleY = canvas.height/display.height;
      const bounds = selector=>{
        const rect = figure.querySelector(selector).getBoundingClientRect();
        return {left:(rect.left-display.left)*scaleX,right:(rect.right-display.left)*scaleX,
          top:(rect.top-display.top)*scaleY,bottom:(rect.bottom-display.top)*scaleY};
      };
      return {safe:bounds('.cs-format-guide'),subtitle:bounds('.cs-format-subtitle'),watermark:bounds('.cs-format-watermark')};
    }

    guideCollisions(metrics,{safe,subtitle,watermark}) {
      const rows = metrics.filter(item=>item.active).flatMap(item=>item.rows);
      const overlaps = zone=>rows.some(({x,y,width,height})=>x<zone.right && x+width>zone.left && y<zone.bottom && y+height>zone.top);
      const notes = [];
      if (rows.some(({x,y,width,height})=>x<safe.left || x+width>safe.right || y<safe.top || y+height>safe.bottom)) notes.push('safe');
      if (overlaps(subtitle)) notes.push('subtitle');
      if (overlaps(watermark)) notes.push('watermark');
      return notes;
    }

    guideMessage(key) {
      return {
        safe:this.t('Text crosses the safe area.','El texto cruza la zona segura.','Tekst går uden for det sikre område.'),
        subtitle:this.t('Text overlaps the subtitle area.','El texto invade la zona de subtítulos.','Tekst overlapper undertekstområdet.'),
        watermark:this.t('Text overlaps the watermark area.','El texto invade la zona de marca de agua.','Tekst overlapper vandmærkeområdet.')
      }[key];
    }

    resetGuideReview() {
      this.guideReviewRun = null;
      this.guideReviewButton.hidden = !this.formatGuide.checked;
      this.guideReviewButton.disabled = false;
      this.guideReviewStatus.textContent = '';
      this.guideReviewResults.replaceChildren();
      this.guideReviewResults.hidden = true;
    }

    async reviewFormatGuides() {
      this.resetGuideReview();
      if (!this.recipe || !this.formatGuide.checked || !this.formatComparison.open) return;
      const run = this.guideReviewRun = {};
      const recipe = this.recipe;
      const resources = this.resources();
      const reducedMotionPreview = Boolean(this.app.motionEditor?.reduced);
      const formats = Object.keys(api.sizes).map((aspect,index)=>{
        const figure = this.comparisonFrames.children[index];
        const canvas = make('canvas');
        const preview = figure.querySelector('canvas');
        canvas.width = preview.width;
        canvas.height = preview.height;
        return {aspect,canvas,zones:this.guideZones(figure)};
      });
      const number = new Intl.NumberFormat(this.locale,{maximumFractionDigits:2});
      const results = document.createDocumentFragment();
      let start = 0;
      this.guideReviewButton.disabled = true;
      this.guideReviewStatus.textContent = this.t('Checking sampled frames…','Comprobando fotogramas de muestra…','Kontrollerer udvalgte billeder…');
      try {
        for (const [index,shot] of recipe.shots.entries()) {
          // Yield between shots so closing the panel or editing can cancel the review.
          await new Promise(resolve=>requestAnimationFrame(resolve));
          if (this.guideReviewRun!==run) return;
          const duration = shot.durationFrames;
          const {captionSegments,captionWindow,captionEmphasis} = shot.payload;
          const windows = [...(captionSegments ?? (captionWindow ? [captionWindow] : [])),...(captionEmphasis ?? [])];
          const last = duration-1;
          const frames = [...new Set([0,Math.floor(last/4),Math.floor(last/2),Math.floor(last*3/4),last,
            ...windows.flatMap(({startFrame,endFrame})=>[startFrame,Math.floor((startFrame+endFrame-1)/2),endFrame-1])])]
            .sort((a,b)=>a-b);
          for (const {aspect,canvas,zones} of formats) {
            const project = this.compileThumbnail({...recipe,aspect},shot,resources);
            const ctx = canvas.getContext('2d');
            const found = new Map();
            for (const frame of frames) {
              const rendered = root.CreativeDirector.renderFrame(ctx,project,frame,duration,canvas.width,canvas.height,{reducedMotionPreview});
              for (const key of this.guideCollisions(rendered?.textMetrics ?? [],zones)) {
                if (!found.has(key)) found.set(key,frame);
              }
              if (found.size===3) break;
            }
            if (!found.size) continue;
            const row = make('li');
            row.append(this.button(`${index+1}. ${shot.payload.content.title} · ${aspect}`,()=>{
              this.comparisonShot.value = shot.id;
              this.renderFormatComparison();
              this.comparisonShot.focus();
            }));
            const findings = make('ul');
            for (const [key,frame] of found) {
              findings.append(make('li',`${number.format((start+frame)/30)} s · ${this.guideMessage(key)}`));
            }
            row.append(findings);
            results.append(row);
          }
          start += duration-shot.transitionOut.overlap;
        }
        const count = results.childElementCount;
        this.guideReviewResults.replaceChildren(results);
        this.guideReviewResults.hidden = !count;
        this.guideReviewStatus.textContent = count ?
          this.t(`Shot and format combinations with warnings: ${count}.`,`Combinaciones de toma y formato con avisos: ${count}.`,
            `Kombinationer af scene og format med advarsler: ${count}.`) :
          this.t('No guide collisions in the sampled frames.','Sin cruces con las guías en los fotogramas de muestra.',
            'Ingen overlap med guiderne i de udvalgte billeder.');
      } finally {
        if (this.guideReviewRun===run) this.guideReviewButton.disabled = false;
      }
    }

    renderFormatComparison() {
      this.comparisonFrames.replaceChildren();
      if (!this.recipe || !this.formatComparison.open) return;
      const selectedId = this.comparisonShot.value;
      const shots = this.recipe.shots;
      const current = shots.find(shot=>shot.id===selectedId) ?? shots[0];
      const options = shots.map((shot,index)=>new Option(`${index+1}. ${shot.payload.content.title}`,shot.id));
      this.comparisonShot.replaceChildren(...options);
      this.comparisonShot.value = current.id;
      for (const [aspect,[width,height]] of Object.entries(this.recipe.resolution==='full-hd' ? api.fullSizes : api.sizes)) {
        const figure = make('figure');
        const canvas = make('canvas');
        const scale = 240 / Math.max(width,height);
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
        figure.style.inlineSize = `${canvas.width}px`;
        canvas.setAttribute('role','img');
        canvas.setAttribute('aria-label',current.payload.content.title);
        const preview = make('div',null,'cs-format-preview');
        const guide = make('div',null,'cs-format-guide');
        if (aspect==='9:16') guide.dataset.profile = this.formatGuideProfile.value;
        guide.setAttribute('aria-hidden','true');
        guide.append(make('span',null,'cs-format-subtitle'),make('span',null,'cs-format-watermark'));
        preview.append(canvas,guide);
        const warning = make('p',null,'cs-format-warning');
        warning.hidden = true;
        warning.setAttribute('role','status');
        figure.append(preview,make('figcaption',aspect),warning);
        this.comparisonFrames.append(figure);
        this.paintShotThumbnail(canvas,{ ...this.recipe,aspect },current,metrics=>{
          this.comparisonMetrics.set(canvas,metrics);
          this.updateGuideWarnings(figure);
        });
      }
      this.updateVerticalGuide();
    }

    compileThumbnail(recipe,shot,resources) {
      const one = { ...recipe,durationFrames:shot.durationFrames,shots:[{...shot,transitionOut:{type:'cut',overlap:0}}] };
      delete one.audio;
      delete one.chapters;
      one.shots[0].payload = {...one.shots[0].payload};
      delete one.shots[0].payload.beatClipId;
      return api.compile(one,resources).project;
    }

    paintShotThumbnail(canvas,recipe,shot,reportMetrics) {
      const revision = String(Number(canvas.dataset.revision || 0)+1);
      canvas.dataset.revision = revision;
      const project = this.compileThumbnail(recipe,shot,this.resources());
      const caption = reportMetrics ? shot.payload.captionSegments?.[0] ?? shot.payload.captionWindow : null;
      const frame = caption ? Math.floor((caption.startFrame+caption.endFrame-1)/2) : Math.floor(shot.durationFrames*.75);
      const paint = () => {
        const rendered = root.CreativeDirector.renderFrame(canvas.getContext('2d'),project,frame,shot.durationFrames,canvas.width,canvas.height,
          { reducedMotionPreview:this.app.motionEditor?.reduced });
        reportMetrics?.(rendered?.textMetrics ?? []);
      };
      paint();
      const media = root.StudioShotComposition.mediaNodes(project).filter(node=>node.assetId);
      if (!media.length && !project.brandLogoAssetId) return;
      const blobs = new Map(this.app.assetBlobs);
      if (project.brandLogoAssetId && this.logoResources.has(project.brandLogoAssetId)) {
        blobs.set(project.brandLogoAssetId,this.logoResources.get(project.brandLogoAssetId).bytes);
      }
      this.thumbnailQueue = (this.thumbnailQueue || Promise.resolve()).then(async ()=>{
        if (!canvas.isConnected || canvas.dataset.revision!==revision) return;
        try {
          await root.StudioShotComposition.restore(project,blobs);
          await root.StudioShotComposition.frameTasks(project,frame,project.fps,Boolean(this.app.motionEditor?.reduced));
          if (canvas.isConnected && canvas.dataset.revision===revision) paint();
        } finally {
          root.StudioShotComposition.release(project);
        }
      }).catch(()=>{});

    }
    render(checkedWarnings) {
      const focused = document.activeElement?.dataset.restoreFocus;
      this.rail.replaceChildren();
      this.grid.replaceChildren();
      this.updateDraftActions();
      this.refreshAudioEditor();
      this.brandPanel.hidden = !this.recipe;
      this.refreshLogo();
      this.refreshBlenderModels();
      this.refreshBlenderCues();
      if (this.recipe) {
        const palette = this.recipe.brand ?? registry.directionPalette(this.recipe.styleId);
        this.brandBackground.value = palette.background;
        this.brandAccent.value = palette.accent;
        this.brandFont.value = this.recipe.brand?.font ?? '';
        this.updateBrandContrast();
      }
      this.formatChooser.disabled = !this.recipe;
      this.resolutionChooser.disabled = !this.recipe;
      this.formatComparison.hidden = !this.recipe;
      this.storyboardLook.disabled = !this.recipe;
      if (this.recipe) {
        this.formatChooser.value = this.recipe.aspect;
        const dimensions = sizes=>sizes[this.recipe.aspect].join(' × ');
        this.resolutionChooser.options[0].textContent = this.t('Standard','Estándar','Standard')+' · '+dimensions(api.sizes);
        this.resolutionChooser.options[1].textContent = this.t('High resolution','Alta resolución','Høj opløsning')+' · '+dimensions(api.fullSizes);
        this.resolutionChooser.value = this.recipe.resolution ?? '';
        this.storyboardLook.value = this.recipe.styleId;
      }
      this.renderFormatComparison();
      const warnings = checkedWarnings ?? (this.recipe ? api.compile(this.recipe,this.resources()).warnings : []);
      this.renderPacing(warnings);
      this.refreshTranscript();
      this.status.textContent = '';
      this.applyButton.disabled = !this.recipe || Boolean(this.busy);
      this.undoButton.disabled = !this.previous || this.app.project !== this.applied;
      if (!this.recipe) return;
      this.updateContentStatus(warnings);
      this.recipe.shots.forEach((shot,index) => {
        const card = this.card(shot,index,warnings.filter(warning=>warning.id===shot.id));
        this.grid.append(card);
        const jump = this.button(String(index+1),()=>card.querySelector('[data-restore-focus$="-title"]')?.focus());
        jump.setAttribute('aria-label',`${index+1}. ${shot.payload.content.title}`);
        jump.dataset.restoreFocus = `${shot.id}-jump`;
        this.bindShotDrag(jump,shot.id,index);
        this.rail.append(jump);
        this.renderThumbnail(index);
      });
      if (focused) [...this.dialog.querySelectorAll('[data-restore-focus]')].find(
        element=>element.dataset.restoreFocus===focused)?.focus();
    }
    updateContentStatus(warnings) {
      this.status.textContent = `${this.recipe.shots.length} · ${(this.recipe.durationFrames/30).toFixed(2)} s · ${this.recipe.aspect}` +
        (warnings.length ? ' · ' + this.t('Shots need content review','Hay tomas que requieren revisión de contenido','Scener kræver indholdsgennemgang') : '');
    }

    pacingGaps(ranges,from,to,minimum) {
      const gaps = [];
      let cursor = from;
      for (const [start,end] of [...ranges].sort(([left],[right])=>left-right)) {
        if (start>=to) break;
        if (end<=cursor) continue;
        if (start-cursor>=minimum) gaps.push([cursor,start]);
        cursor = end;
      }
      if (to-cursor>=minimum) gaps.push([cursor,to]);
      return gaps;
    }

    renderPacing(warnings) {
      this.chapters.replaceChildren();
      this.pacing.replaceChildren();
      this.pacing.hidden = true;
      if (!this.recipe) return;
      const chapters = new Map((this.recipe.chapters ?? []).map(chapter=>[chapter.shotId,chapter.title]));
      const chapterTitleKey = title => title.trim().replace(/\s+/g,' ').toLocaleLowerCase(this.locale);
      const chapterTitleCounts = new Map();
      for (const title of chapters.values()) {
        const key = chapterTitleKey(title);
        chapterTitleCounts.set(key,(chapterTitleCounts.get(key) ?? 0)+1);
      }
      const samplesPerFrame = 1600;
      const reviewGapSamples = 3 * 48000;
      const clips = this.recipe.audio?.clips ?? [];
      const scheduled = clips.filter(clip=>clip.volume>0);
      const interval = clip=>[clip.startSample,clip.startSample+clip.durationSamples];
      const narration = scheduled.filter(clip=>clip.role==='narration').map(interval);
      const audioGaps = clips.length ?
        this.pacingGaps(scheduled.map(interval),0,this.recipe.durationFrames*samplesPerFrame,reviewGapSamples) : [];

      const timeFormat = new Intl.NumberFormat(this.locale,{maximumFractionDigits:2});
      const time = frame => timeFormat.format(frame/30) + ' s';
      let start = 0;
      let previousVisual;
      let previousBackground;
      let backgroundRun = 0;
      let previousCaptions = [];
      const framingHistory = [];
      let preparedBeat = false;
      let raisedStakes = false;
      const characterStates = new Map();
      this.recipe.shots.forEach((shot,index)=>{
        const shotEnd = start+shot.durationFrames-shot.transitionOut.overlap;
        const {caption,...visibleCopy} = shot.payload.content;
        const {styleId,variants,diagram,chart,sceneActions} = shot.payload;
        const visual = JSON.stringify([shot.componentId,visibleCopy,shot.assetRefs,styleId ?? this.recipe.styleId,
          variants?.[this.recipe.aspect],diagram,chart,sceneActions]);
        const pacingNotes = this.warningMessages(warnings.filter(warning=>warning.id===shot.id));
        const chapterTitle = chapters.get(shot.id);
        if (chapterTitle) {
          preparedBeat = raisedStakes = false;
          framingHistory.length = 0;
          backgroundRun = 0;
        }
        const direction = registry.directions[styleId ?? this.recipe.styleId];
        const background = JSON.stringify([this.recipe.brand?.background ?? direction.colors[0],direction.motif,shot.assetRefs.background]);
        backgroundRun = background===previousBackground ? backgroundRun+1 : 1;
        previousBackground = background;
        if (backgroundRun===4) pacingNotes.push(this.t(
          'Four consecutive shots use the same background treatment.',
          'Cuatro tomas consecutivas usan el mismo tratamiento de fondo.',
          'Fire scener i træk bruger samme baggrundsbehandling.'));
        const framing = variants?.[this.recipe.aspect];
        const compositionKey = JSON.stringify([shot.componentId,direction.margin,framing?.titleOffset ?? 0,framing?.captionOffset ?? 0,
          framing?.focalX ?? .5,framing?.focalY ?? .5,framing?.focalTrack]);
        framingHistory.push(compositionKey);
        if (framingHistory.length>4) framingHistory.shift();
        const [a,b,c,d] = framingHistory;
        if ((framingHistory.length===3 && a===b && b===c) ||
            (framingHistory.length===4 && ((a!==b && a===c && b===d) || (a!==b && b===c && c===d)))) {
          pacingNotes.push(this.t('Review the repeated framing in these shots.',
            'Revisa el encuadre repetido en estas tomas.','Gennemgå den gentagne billedbeskæring i disse scener.'));
        }
        const {storyBeat,continuityNote} = shot.payload;
        if (storyBeat === 'hook' || storyBeat === 'setup' || storyBeat === 'development') preparedBeat = true;
        if (storyBeat === 'tension' || storyBeat === 'escalation') raisedStakes = true;
        if (storyBeat === 'reversal' && !raisedStakes) pacingNotes.push(this.t(
          'Review the reversal before annotated tension or escalation in this chapter.',
          'Revisa el giro antes de un momento de tensión o escalada marcado en este capítulo.',
          'Gennemgå vendingen før markeret spænding eller optrapning i dette kapitel.'));
        if (storyBeat === 'payoff' && !preparedBeat) pacingNotes.push(this.t(
          'Review the payoff before an annotated setup in this chapter.',
          'Revisa el desenlace antes de una preparación marcada en este capítulo.',
          'Gennemgå afslutningen før en markeret optakt i dette kapitel.'));
        if (continuityNote) pacingNotes.push(continuityNote);
        for (const record of api.continuityRecords(shot.payload.characterContinuity)) {
          pacingNotes.push(...this.characterContinuityNotes(shot,record,characterStates));
        }
        if (chapterTitle && chapterTitleCounts.get(chapterTitleKey(chapterTitle))>1) {
          pacingNotes.push(this.t('Another chapter uses this title.',
            'Otro capítulo usa este título.','Et andet kapitel bruger denne titel.'));
        }
        if (visual===previousVisual) pacingNotes.push(this.t(
          'The previous shot repeats this composition and visible copy.',
          'La toma anterior repite esta composición y el texto visible.',
          'Den foregående scene gentager denne komposition og synlige tekst.'));
        previousVisual = visual;
        if (shotEnd-start>300) pacingNotes.push(this.t('Review visual changes during this hold of more than 10 seconds.',
          'Revisa los cambios visuales durante esta toma de más de 10 segundos.',
          'Gennemgå de visuelle skift i denne scene på over 10 sekunder.'));
        const segments = this.captionSegments(shot);
        if (segments.some(segment=>[...segment.text].length*30/(segment.endFrame-segment.startFrame)>20)) {
          pacingNotes.push(this.t('Caption exceeds 20 characters per second.',
            'El subtítulo supera los 20 caracteres por segundo.',
            'Underteksten overstiger 20 tegn pr. sekund.'));
        }
        const sameText = (a,b)=>a && b && api.continuityKey(a.text)===api.continuityKey(b.text);
        if (sameText(segments[0],previousCaptions.at(-1)) ||
            segments.some((segment,i)=>i>0 && segments[i-1].endFrame===segment.startFrame && sameText(segments[i-1],segment))) {
          pacingNotes.push(this.t('Review the repeated caption text.',
            'Revisa el texto de subtítulo repetido.','Gennemgå den gentagne undertekst.'));
        }
        previousCaptions = segments;
        const firstSample = start*samplesPerFrame;
        const lastSample = shotEnd*samplesPerFrame;
        const rangeAt = (from,to)=>`${time(from/samplesPerFrame)} – ${time(to/samplesPerFrame)}`;
        for (const [from,to] of audioGaps) {
          if (from<firstSample || from>=lastSample) continue;
          const range = rangeAt(from,to);
          pacingNotes.push(this.t(`No audio clip with gain above zero is scheduled at ${range}.`,
            `No hay clips de audio con ganancia superior a cero programados en ${range}.`,
            `Intet lydklip med forstærkning over nul er planlagt ved ${range}.`));
        }
        if (narration.length) {
          const coverage = narration.filter(([from,to])=>from<lastSample && to>firstSample);
          for (const segment of segments) {
            const from = (start+segment.startFrame)*samplesPerFrame;
            if (from<lastSample) coverage.push([from,(start+segment.endFrame)*samplesPerFrame]);
          }
          if (!coverage.length) {
            pacingNotes.push(this.t('No narration clip or caption covers this shot.',
              'Ningún clip de narración ni subtítulo cubre esta toma.',
              'Intet fortællerklip eller undertekst dækker denne scene.'));
          } else {
            for (const [from,to] of this.pacingGaps(coverage,firstSample,lastSample,reviewGapSamples)) {
              const range = rangeAt(from,to);
              pacingNotes.push(this.t(`Review the gap without narration or captions at ${range}.`,
                `Revisa el tramo sin narración ni subtítulos en ${range}.`,
                `Gennemgå passagen uden fortællerstemme eller undertekster ved ${range}.`));
            }
          }
        }
        if (pacingNotes.length) {
          const item = make('li');
          item.append(this.button(`${time(start)} · ${shot.payload.content.title}`,()=>
            this.grid.children[index]?.querySelector('[data-restore-focus$="-title"]')?.focus()),document.createTextNode(' ' + pacingNotes.join(' ')));
          this.pacing.append(item);
          this.pacing.hidden = false;
        }
        if (chapters.has(shot.id)) {
          this.chapters.append(this.button(`${time(start)} · ${chapters.get(shot.id)}`,()=>this.grid.children[index]?.querySelector('input[data-chapter]')?.focus()));
        }
        start = shotEnd;
      });
    }

    characterLabels() {
      return {
        character:this.t('Character name','Nombre del personaje','Figurens navn'),
        role:this.t('Role','Papel','Rolle'),appearance:this.t('Appearance','Apariencia','Udseende'),
        voice:this.t('Voice','Voz','Stemme'),pose:this.t('Pose or expression','Postura o expresión','Positur eller udtryk'),
        costume:this.t('Costume or colour','Vestuario o color','Kostume eller farve'),
        prop:this.t('Prop state','Estado del accesorio','Rekvissens tilstand'),
        position:this.t('Position relative to others','Posición relativa a otros','Placering i forhold til andre'),
        look:this.t('Look direction','Dirección de la mirada','Blikretning'),
        asset:this.t('Linked media','Medio vinculado','Tilknyttet medie'),
        sceneSecond:this.t('Story time (seconds)','Tiempo narrativo (segundos)','Fortælletid (sekunder)')
      };
    }

    characterContinuityNotes(shot,record,states) {
      const {character,sceneSecond,assetSlot,intentional,...next} = record;
      const normalized = api.continuityKey;
      const key = normalized(character);
      const previous = states.get(key) ?? {};
      const asset = assetSlot && shot.assetRefs[assetSlot];
      if (asset) next.asset = asset;
      const labels = this.characterLabels();
      const changed = Object.keys(next).filter(field=>previous[field]!==undefined && normalized(previous[field])!==normalized(next[field]));
      if (sceneSecond!==undefined && previous.sceneSecond!==undefined && sceneSecond<previous.sceneSecond) changed.push('sceneSecond');
      states.set(key,{...previous,...next,...(sceneSecond!==undefined ? {sceneSecond} : {})});
      const issues = [];
      if (assetSlot && !asset) issues.push(this.t(
        `${character}: the continuity media slot has no linked asset.`,
        `${character}: la ranura de continuidad no tiene un archivo vinculado.`,
        `${character}: mediepladsen til kontinuitet har intet tilknyttet medie.`));
      if (!intentional && changed.length) {
        const fields = changed.map(field=>labels[field]).join(', ');
        issues.push(this.t(`${character}: review continuity changes in ${fields}.`,
          `${character}: revisa los cambios de continuidad en ${fields}.`,
          `${character}: gennemgå kontinuitetsændringer i ${fields}.`));
      }
      return issues;
    }

    characterContinuityEditor(shot) {
      const details = make('details');
      const heading = make('summary',this.t('Character continuity','Continuidad del personaje','Figurkontinuitet'));
      heading.dataset.restoreFocus = shot.id+'-character-continuity';
      details.append(heading);
      const labels = this.characterLabels();
      const fields = {};
      const records = api.continuityRecords(shot.payload.characterContinuity);
      const options = records.map(({character},index)=>[String(index),character]);
      if (options.length<api.maxContinuityCharacters) options.push(['new',this.t('Add character','Añadir personaje','Tilføj figur')]);
      const selection = this.options(options);
      selection.dataset.characterRecord = '';
      details.append(this.label(this.t('Character to edit','Personaje para editar','Figur til redigering'),selection));
      for (const [field,maxLength] of Object.entries(api.continuityFields)) {
        const input = make('input',null,'cs-input');
        input.maxLength = maxLength;
        details.append(this.label(labels[field],input));
        fields[field] = input;
      }
      const unmarked = this.t('Unmarked','Sin marcar','Ikke markeret');
      const look = this.options([['',unmarked],
        ['left',this.t('Left','Izquierda','Venstre')],['right',this.t('Right','Derecha','Højre')],
        ['forward',this.t('Forward','Al frente','Fremad')]]);
      const sceneSecond = make('input',null,'cs-input');
      Object.assign(sceneSecond,{type:'number',min:'0',max:'86400',step:'1'});
      const slots = registry.get(shot.componentId).assetSlots;
      const media = this.resources();
      const assetSlot = this.options([['',unmarked],...slots.map(({id})=>[id,media.get(shot.assetRefs[id])?.originalFileName ?? id])]);
      const intentional = make('input');
      intentional.type = 'checkbox';
      const updateRecords = (nextRecords,selected)=>{
        this.edit(shot.id,next=>{
          if (nextRecords.length) next.payload.characterContinuity = nextRecords.length===1 ? nextRecords[0] : nextRecords;
          else delete next.payload.characterContinuity;
        });
        const updated = this.grid.querySelector(`[data-restore-focus="${shot.id}-character-continuity"]`);
        if (!updated) return;
        updated.parentElement.open = true;
        const nextSelection = updated.parentElement.querySelector('[data-character-record]');
        if (nextSelection.options[selected]) {
          nextSelection.selectedIndex = selected;
          nextSelection.dispatchEvent(new Event('change'));
        }
        nextSelection.focus();
      };
      const remove = this.button(this.t('Remove character','Quitar personaje','Fjern figur'),()=>this.perform(()=>{
        const index = Number(selection.value);
        if (Number.isInteger(index)) updateRecords(records.filter((_,i)=>i!==index),Math.max(0,index-1));
      }));
      const showRecord = ()=>{
        const saved = records[Number(selection.value)] ?? {};
        for (const [field,input] of Object.entries(fields)) input.value = saved[field] ?? '';
        look.value = saved.look ?? '';
        assetSlot.value = saved.assetSlot ?? '';
        sceneSecond.value = saved.sceneSecond ?? '';
        intentional.checked = Boolean(saved.intentional);
        remove.hidden = selection.value==='new';
      };
      selection.addEventListener('change',showRecord);
      showRecord();
      details.append(this.label(labels.look,look),this.label(labels.sceneSecond,sceneSecond));
      if (slots.length) details.append(this.label(labels.asset,assetSlot));
      details.append(this.label(this.t('Changes are intentional','Los cambios son intencionales','Ændringerne er tilsigtede'),intentional),
        this.button(this.t('Save character continuity','Guardar continuidad del personaje','Gem figurkontinuitet'),()=>this.perform(()=>{
          if (!sceneSecond.reportValidity()) return;
          const record = Object.fromEntries(Object.entries(fields).map(([key,input])=>[key,registry.clean(input.value.trim(),api.continuityFields[key])])
            .filter(([,value])=>value));
          if (!record.character) {
            fields.character.focus();
            throw new Error(this.t('Enter a character name.','Introduce el nombre del personaje.','Indtast figurens navn.'));
          }
          if (look.value) record.look = look.value;
          if (assetSlot.value) record.assetSlot = assetSlot.value;
          if (sceneSecond.value) record.sceneSecond = sceneSecond.valueAsNumber;
          if (intentional.checked) record.intentional = true;
          const nextRecords = [...records];
          const index = selection.value==='new' ? records.length : Number(selection.value);
          nextRecords[index] = record;
          updateRecords(nextRecords,index);
        })),remove);
      return details;
    }

    bindShotDrag(handle,id,index,target = handle) {
      handle.draggable = true;
      handle.addEventListener('dragstart',event=>{
        this.draggedShot = id;
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain',id);
      });
      handle.addEventListener('dragend',()=>{ this.draggedShot = null; });
      target.addEventListener('dragover',event=>{
        if (this.draggedShot && this.draggedShot !== id) event.preventDefault();
      });
      target.addEventListener('drop',event=>{
        if (!this.draggedShot || this.draggedShot === id) return;
        event.preventDefault();
        const source = this.draggedShot;
        this.draggedShot = null;
        this.perform(()=>this.moveDraftShot(source,index));
      });
    }

    card(shot,index,warnings) {
      const card = make('li',null,'cs-storyboard-shot');
      const { id,purpose,componentId,payload } = shot;
      card.dataset.shot = id;
      const heading = make('h3',`${index+1}. ${purposes[purpose][this.language]} · ${new Intl.NumberFormat(this.locale,{maximumFractionDigits:2}).format(shot.durationFrames/30)} s`);
      this.bindShotDrag(heading,id,index,card);
      const canvas = make('canvas');
      const [w,h] = api.sizes[this.recipe.aspect];
      canvas.width = Math.round(288*w/Math.max(w,h));
      canvas.height = Math.round(288*h/Math.max(w,h));
      canvas.setAttribute('role','img');
      canvas.setAttribute('aria-label',payload.content.title);
      const contentWarning = make('p',this.warningText(warnings,shot.transitionOut.type));
      contentWarning.dataset.contentWarning = '';
      card.append(heading,canvas,contentWarning);
      const controls = make('div',null,'cs-storyboard-fields');
      const on = (input,key,name,update,rerender = true) => {
        input.dataset.restoreFocus = `${id}-${key}`;
        input.addEventListener('change',()=>this.perform(() => this.edit(id,update,rerender)));
        controls.append(this.label(name,input));
      };
      for (const [key,value] of Object.entries(payload.content)) {
        const field = make('textarea',null,'cs-input');
        field.rows = key==='caption'?2:1;
        field.value = value;
        field.maxLength = registry.limit(key);
        const labels = {
          title:this.t('Headline','Título','Overskrift'),caption:this.t('Caption','Subtítulo','Billedtekst'),
          eyebrow:this.t('Label above headline','Etiqueta sobre el título','Etiket over overskriften'),
          action:this.t('Action','Acción','Handling'),source:this.t('Source','Fuente','Kilde'),
          unit:this.t('Unit','Unidad','Enhed'),value:this.t('Value','Valor','Værdi')
        };
        if (key === 'value' && componentId === 'statistic') field.readOnly = true;
        const number = Number(key.match(/\d+$/)?.[0]) + 1;
        const label = labels[key] ?? (key.startsWith('marker') ?
          this.t(`Marker ${number}`,`Marcador ${number}`,`Markør ${number}`) :
          this.t(`Point ${number}`,`Punto ${number}`,`Punkt ${number}`));
        on(field,key,label,
          next=>{ next.payload.content[key]=registry.clean(field.value,registry.limit(key)); },false);
      }
      const duration = make('input',null,'cs-input');
      duration.type = 'number'; duration.min = '30'; duration.max = String(api.limits.frames); duration.value = shot.durationFrames;
      on(duration,'frames',this.t('Duration in frames','Duración en fotogramas','Varighed i billeder'),next=>{next.durationFrames=Number(duration.value);});
      if (Object.hasOwn(payload.content,'caption')) {
        const timed = make('details');
        timed.append(make('summary',this.t('Timed caption segments','Segmentos de subtítulos','Tidsinddelte undertekster')));
        const list = make('textarea',null,'cs-input');
        list.rows = 3;
        list.maxLength = 4000;
        list.value = (payload.captionSegments ?? []).map(segment=>
          `${segment.startFrame}–${segment.endFrame} | ${segment.text}`).join('\n');
        timed.append(this.label(this.t('Caption segments by frame','Segmentos por fotograma','Undertekster efter billednummer'),list),
          make('p',this.t('Use one line per segment, such as “0–45 | First line”. The end frame is exclusive. Clear all lines to use the single caption.',
            'Usa una línea por segmento, por ejemplo «0–45 | Primera línea». El fotograma final se excluye. Borra las líneas para usar el subtítulo único.',
            'Brug én linje pr. del, f.eks. “0–45 | Første linje”. Slutbilledet er udeladt. Ryd linjerne for at bruge én undertekst.')),
          this.button(this.t('Apply caption segments','Aplicar segmentos de subtítulos','Anvend undertekstsegmenter'),()=>this.perform(()=>{
            const segments = this.readTimedCaptionLines(list.value,registry.limit('caption'));
            this.edit(id,next=>{
              if (segments.length) next.payload.captionSegments = segments;
              else delete next.payload.captionSegments;
            });
            this.grid.querySelector(`[data-shot="${id}"] [data-caption-segments] summary`)?.focus();
          })));
        const emphasis = make('textarea',null,'cs-input');
        emphasis.rows = 2;
        emphasis.maxLength = 6144;
        emphasis.value = this.formatCaptionEmphasis(payload.captionEmphasis ?? []);
        const emphasisStyle = this.options([
          ['underline',this.t('Underline','Subrayado','Understregning')],
          ['bold',this.t('Bold','Negrita','Fed')],
          ['highlight',this.t('Highlight','Resaltado','Fremhævning')]
        ]);
        const estimateStatus = make('p',null,'cs-gallery-status');
        estimateStatus.setAttribute('role','status');
        const timingImport = this.addCaptionTimingImport(timed,emphasis,emphasisStyle,estimateStatus,id);
        timed.append(this.label(this.t('Timed caption emphasis','Énfasis de subtítulos con tiempo','Tidsinddelt fremhævning'),emphasis),
          make('p',this.t('Enter a frame range and exact caption text, for example “0–15 [highlight] | First”. Use [highlight#2] for the second occurrence. Leave off the style for underline.',
            'Introduce un intervalo y el texto exacto, por ejemplo «0–15 [highlight] | Primero». Usa [highlight#2] para la segunda aparición. Omite el estilo para subrayar.',
            'Indtast et interval og den nøjagtige tekst, f.eks. “0–15 [highlight] | Først”. Brug [highlight#2] for anden forekomst. Udelad stilen for understregning.')),
          this.label(this.t('Style for suggested words','Estilo para las palabras sugeridas','Stil til foreslåede ord'),emphasisStyle),
          this.button(this.t('Estimate word timings','Estimar tiempos de palabras','Anslå ordtiming'),()=>{
            const current = this.recipe.shots.find(shot=>shot.id===id);
            const points = this.estimateCaptionEmphasis(current,emphasisStyle.value);
            if (points.length) {
              timingImport.clear();
              emphasis.value = this.formatCaptionEmphasis(points);
              estimateStatus.textContent = this.t(
                'Estimated from the caption duration. Check the words against the audio before applying.',
                'La estimación usa la duración del subtítulo. Comprueba las palabras con el audio antes de aplicar.',
                'Anslået ud fra undertekstens varighed. Kontrollér ordene mod lyden før anvendelse.');
            } else {
              estimateStatus.textContent = this.t('No caption words could be timed.',
                'No se pudieron calcular tiempos para las palabras.','Der kunne ikke anslås tider for undertekstord.');
            }
          }),estimateStatus,
          this.button(this.t('Apply timed emphasis','Aplicar énfasis con tiempo','Anvend tidsinddelt fremhævning'),
          ()=>this.perform(()=>{
            if (!timingImport.canApply()) return;
            const values = this.readCaptionEmphasis(emphasis.value);
            this.edit(id,next=>{
              if (values.length) next.payload.captionEmphasis = values;
              else delete next.payload.captionEmphasis;
            });
            const panel = this.grid.querySelector(`[data-shot="${id}"] [data-caption-segments]`);
            if (panel) {
              panel.open = true;
              panel.querySelector('summary').focus();
            }
          })));
        timed.dataset.captionSegments = '';
        controls.append(timed);
        const appearance = this.options([
          ['',this.t('Default panel','Panel predeterminado','Standardpanel')],
          ['outline',this.t('Outlined text','Texto con contorno','Tekst med kontur')],
          ['pattern',this.t('Patterned panel','Panel con trama','Panel med mønster')]
        ],payload.captionStyle === 'panel' ? '' : payload.captionStyle ?? '');
        on(appearance,'caption-style',this.t('Caption appearance','Aspecto del subtítulo','Undertekstens udseende'),next=>{
          if (appearance.value) next.payload.captionStyle = appearance.value;
          else delete next.payload.captionStyle;
        });
        for (const [key,label] of [
          ['startFrame',this.t('Caption starts at frame','El subtítulo empieza en el fotograma','Undertekst starter ved billede')],
          ['endFrame',this.t('Caption ends before frame','El subtítulo termina antes del fotograma','Undertekst slutter før billede')]
        ]) {
          const control = make('input',null,'cs-input');
          control.type = 'number';
          control.min = key==='startFrame'?'0':'1';
          control.max = String(key==='startFrame'?shot.durationFrames-1:shot.durationFrames);
          control.value = payload.captionWindow?.[key] ?? '';
          on(control,`caption-${key}`,label,next=>{
            const window = {...next.payload.captionWindow};
            if (!control.value) delete window[key];
            else window[key] = Number(control.value);
            if (Object.keys(window).length) next.payload.captionWindow = {startFrame:0,endFrame:next.durationFrames,...window};
            else delete next.payload.captionWindow;
          });
        }
      }
      const start = this.recipe.shots.slice(0,index).reduce((frame,item)=>frame+item.durationFrames-item.transitionOut.overlap,0);
      const cues = (this.recipe.audio?.clips ?? []).filter(clip=>{
        const frame = Math.ceil(clip.startSample/1600);
        return clip.id===payload.beatClipId || (frame>=start && frame<start+shot.durationFrames);
      });
      if (cues.length) {
        const resources = this.resources();
        const cue = this.options([['',this.t('At shot start','Al inicio de la toma','Ved scenestart')],
          ...cues.map(clip=>[clip.id,`${resources.get(clip.assetId)?.originalFileName ?? clip.id} · ${(clip.startSample/48000).toFixed(3)} s`])],
          payload.beatClipId ?? '');
        on(cue,'beat',this.t('Reveal title on audio cue','Mostrar título con señal de audio','Vis titel ved lydsignal'),next=>{
          if (cue.value) next.payload.beatClipId = cue.value;
          else delete next.payload.beatClipId;
        });
      }
      const layout = make('details');
      const aspect = this.recipe.aspect;
      layout.append(make('summary',this.t(`Layout for ${aspect}`,`Diseño para ${aspect}`,`Layout til ${aspect}`)));
      for (const [key,label,min,max] of [
        ['titleOffset',this.t('Title vertical offset (%)','Desplazamiento vertical del título (%)','Lodret titelforskydning (%)'),-10,10],
        ['captionOffset',this.t('Caption vertical offset (%)','Desplazamiento vertical del subtítulo (%)','Lodret undertekstforskydning (%)'),-10,10],
        ['focalX',this.t('Media focus from left (%)','Enfoque del medio desde la izquierda (%)','Mediefokus fra venstre (%)'),0,100],
        ['focalY',this.t('Media focus from top (%)','Enfoque del medio desde arriba (%)','Mediefokus fra toppen (%)'),0,100]
      ]) {
        if (key.startsWith('focal') && !Object.keys(shot.assetRefs).length) continue;
        const input = make('input',null,'cs-input');
        const divisor = key.startsWith('focal') ? 100 : 1;
        const value = payload.variants?.[aspect]?.[key];
        Object.assign(input,{type:'number',min:String(min),max:String(max),value:value===undefined?'':String(value*divisor)});
        input.addEventListener('change',()=>this.perform(()=>{
          if (!input.reportValidity()) return;
          this.edit(id,next=>{
            const variants = {...next.payload.variants};
            const current = {...variants[aspect]};
            if (input.value==='') delete current[key];
            else current[key] = Number(input.value)/divisor;
            if (Object.keys(current).length) variants[aspect] = current;
            else delete variants[aspect];
            next.payload.variants = variants;
          },false);
        }));
        layout.append(this.label(label,input));
      }
      if (registry.get(componentId).assetSlots.length) {
        const track = make('textarea',null,'cs-input');
        track.rows = 3;
        track.maxLength = 600;
        track.value = this.formatFocusPoints(payload.variants?.[aspect]?.focalTrack ?? []);
        layout.append(this.label(this.t('Focus points by frame','Puntos de enfoque por fotograma','Fokuspunkter efter billednummer'),track),
          make('p',this.t('Enter source frame, horizontal % and vertical % on each line, for example “0 | 25 | 50”. Use a decimal point for fractions.',
            'Introduce el fotograma de origen y los porcentajes horizontal y vertical por línea, por ejemplo «0 | 25 | 50». Usa un punto decimal.',
            'Angiv kildebillede samt vandret og lodret procent på hver linje, f.eks. “0 | 25 | 50”. Brug punktum som decimaltegn.')),
          this.button(this.t('Apply focus points','Aplicar puntos de enfoque','Anvend fokuspunkter'),()=>this.perform(()=>{
            const points = track.value.split(/\r?\n/).filter(line=>line.trim()).map(line=>{
              const match = /^\s*(\d{1,5})\s*\|\s*(\d{1,3}(?:\.\d{1,3})?)\s*\|\s*(\d{1,3}(?:\.\d{1,3})?)\s*$/.exec(line);
              if (!match) throw new Error(this.t('Enter three numbers separated by vertical bars.',
                'Introduce tres números separados por barras verticales.','Angiv tre tal adskilt af lodrette streger.'));
              return {frame:Number(match[1]),x:Number(match[2])/100,y:Number(match[3])/100};
            });
            this.edit(id,next=>{
              const variants = next.payload.variants ?? {};
              const variant = variants[aspect] ?? {};
              if (points.length) variant.focalTrack = points;
              else delete variant.focalTrack;
              if (Object.keys(variant).length) variants[aspect] = variant;
              else delete variants[aspect];
              next.payload.variants = variants;
            });
            this.grid.querySelector(`[data-shot="${id}"] [data-aspect-layout] summary`)?.focus();
          })));
        const refs = Object.values(shot.assetRefs);
        const asset = refs.length===1 ? this.resources().get(refs[0]) : null;
        if (asset?.mimeType?.startsWith('video/')) this.addSubjectFocus(layout,track,id,aspect,asset);
        layout.dataset.aspectLayout = '';
      }
      controls.append(layout);
      const chapter = make('input',null,'cs-input');
      chapter.dataset.chapter = '';
      chapter.maxLength = 96;
      chapter.value = this.recipe.chapters?.find(item=>item.shotId===id)?.title ?? '';
      on(chapter,'chapter',this.t('Chapter heading (optional)','Título de capítulo (opcional)','Kapiteloverskrift (valgfri)'),
        (_next,recipe)=>{
          const chapters = (recipe.chapters ?? []).filter(item=>item.shotId!==id);
          const title = registry.clean(chapter.value.trim(),96);
          if (title) chapters.push({shotId:id,title});
          recipe.chapters = chapters;
        });
      const beat = this.options([
        ['',this.t('Unmarked','Sin marcar','Ikke markeret')],['hook',this.t('Hook','Gancho','Anslag')],
        ['setup',this.t('Setup','Planteamiento','Optakt')],['development',this.t('Development','Desarrollo','Udvikling')],
        ['tension',this.t('Tension','Tensión','Spænding')],['escalation',this.t('Escalation','Escalada','Optrapning')],
        ['reversal',this.t('Reversal','Giro','Vending')],
        ['payoff',this.t('Payoff','Desenlace','Afslutning')],['recap',this.t('Recap','Resumen','Opsamling')]
      ],payload.storyBeat ?? '');
      on(beat,'story-beat',this.t('Story beat','Momento narrativo','Fortællepunkt'),next=>{
        if (beat.value) next.payload.storyBeat = beat.value;
        else delete next.payload.storyBeat;
      });
      const continuity = make('input',null,'cs-input');
      continuity.maxLength = 160;
      continuity.value = payload.continuityNote ?? '';
      on(continuity,'continuity-note',this.t('Continuity note','Nota de continuidad','Kontinuitetsnote'),next=>{
        const note = registry.clean(continuity.value,160);
        if (note) next.payload.continuityNote = note;
        else delete next.payload.continuityNote;
      });
      controls.append(this.characterContinuityEditor(shot));
      const role = this.options(Object.entries(purposes).map(([key,names])=>[key,names[this.language]]),purpose);
      on(role,'purpose',this.t('Purpose in the story','Función en la historia','Funktion i fortællingen'),
        (next,recipe,i)=>{
          next.purpose = role.value;
          if (!api.capability[next.purpose].includes(next.componentId)) {
            recipe.shots[i] = api.changeComponent(next,api.capability[next.purpose][0],recipe.aspect);
          }
        });
      const component = this.options(api.capability[purpose].map(key=>[key,registry.get(key).names[this.language]]),componentId);
      on(component,'component',this.t('Composition','Composición','Komposition'),
        (next,recipe,i)=>{recipe.shots[i]=api.changeComponent(next,component.value,recipe.aspect);});
      const style = this.options(Object.entries(registry.directions).map(([key,value])=>[key,value.names[this.language]]),payload.styleId??this.recipe.styleId);
      on(style,'style',this.t('Visual treatment','Tratamiento visual','Visuel behandling'),next=>{next.payload.styleId=style.value;});
      for (const { id:slot } of registry.get(componentId).assetSlots) {
        const assets = [...this.resources()].filter(([,asset]) => /^(image|video)\//.test(asset.mimeType) &&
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
        const button = this.button(name,()=>this.perform(()=>this.moveDraftShot(id,index+offset)));
        button.dataset.restoreFocus = `${id}-move-${offset}`;
        button.disabled = index+offset<0 || index+offset>=this.recipe.shots.length;
        actions.append(button);
      }
      const minSplit = Math.max(30,(this.recipe.shots[index-1]?.transitionOut.overlap ?? 0)+1);
      const maxSplit = shot.durationFrames-Math.max(30,shot.transitionOut.overlap+1);
      if (minSplit<=maxSplit && this.recipe.shots.length<api.limits.shots) {
        const split = make('details');
        const frame = make('input',null,'cs-input');
        Object.assign(frame,{type:'number',min:String(minSplit),max:String(maxSplit),step:'1',required:true,
          value:String(Math.max(minSplit,Math.min(maxSplit,Math.floor(shot.durationFrames/2))))});
        split.append(make('summary',this.t('Split shot','Dividir toma','Del scene')),
          this.label(this.t('Cut after this many frames','Cortar después de estos fotogramas','Klip efter dette antal billeder'),frame),
          make('p',this.t('Both shots keep the original motion and cue timing.',
            'Ambas tomas conservan la sincronización original del movimiento y de la señal.',
            'Begge scener bevarer den oprindelige timing for bevægelse og lydsignal.')),
          this.button(this.t('Create cut','Crear corte','Opret klip'),()=>this.perform(()=>{
            if (!frame.reportValidity()) return;
            this.splitDraftShot(id,Number(frame.value));
            this.grid.children[index+1]?.querySelector('[data-restore-focus$="-title"]')?.focus();
          })));
        actions.append(split);
      }
      const resize = make('details',null,'cs-storyboard-resize');
      const length = make('input',null,'cs-input');
      Object.assign(length,{type:'number',min:'30',max:String(api.limits.frames),step:'1',required:true,
        value:String(shot.durationFrames)});
      const resizeSummary = make('summary',this.t('Trim and shift timeline','Recortar y desplazar la línea de tiempo',
        'Beskær og forskyd tidslinjen'));
      resizeSummary.dataset.restoreFocus = id+'-ripple';
      resize.append(resizeSummary,
        this.label(this.t('New length in frames','Nueva duración en fotogramas','Ny længde i billeder'),length),
        make('p',this.t('Changes the end of this shot, shifts later shots and audio, and trims captions at the new end.',
          'Cambia el final de la toma, desplaza las tomas y el audio posteriores y recorta los subtítulos en el nuevo final.',
          'Ændrer scenens slutning, flytter efterfølgende scener og lyd og afkorter undertekster ved den nye slutning.')),
        this.button(this.t('Apply length change','Aplicar cambio de duración','Anvend ny længde'),()=>this.perform(()=>{
          if (!length.reportValidity() || Number(length.value)===shot.durationFrames) return;
          this.resizeDraftShotWithRipple(id,Number(length.value));
          this.grid.children[index]?.querySelector('[data-restore-focus$="-ripple"]')?.focus();
        })));
      const maxStartTrim = shot.durationFrames-Math.max(30,(this.recipe.shots[index-1]?.transitionOut.overlap ?? 0)+shot.transitionOut.overlap+1);
      if (maxStartTrim>0) {
        const trimStart = make('input',null,'cs-input');
        Object.assign(trimStart,{type:'number',min:'1',max:String(maxStartTrim),step:'1',required:true,value:'1'});
        resize.append(this.label(this.t('Frames to remove from the start','Fotogramas que se quitan del inicio',
          'Billeder der fjernes fra starten'),trimStart),
        this.button(this.t('Trim start and shift timeline','Recortar inicio y desplazar la línea de tiempo',
          'Beskær starten og forskyd tidslinjen'),()=>this.perform(()=>{
          if (!trimStart.reportValidity()) return;
          this.trimDraftShotStart(id,trimStart.valueAsNumber);
          this.grid.children[index]?.querySelector('[data-restore-focus$="-ripple"]')?.focus();
        })));
      }
      actions.append(resize);
      const duplicate = this.button(this.t('Duplicate shot','Duplicar toma','Duplikér scene'),
        () => this.perform(()=>this.edit(id,(next,recipe,i)=>{
          const copy = structuredClone(next);
          copy.id = 'shot-'+crypto.randomUUID().replaceAll('-','').slice(0,31);
          next.transitionOut = {type:'cut',overlap:0};
          recipe.shots.splice(i+1,0,copy);
        })));
      duplicate.dataset.restoreFocus = `${id}-duplicate`;
      duplicate.disabled = this.recipe.shots.length >= api.limits.shots;
      const remove = this.button(this.t('Delete shot','Eliminar toma','Slet scene'),
        () => this.perform(()=> {
          this.edit(id,(_next,recipe,i)=>{
            recipe.shots.splice(i,1);
            if (recipe.chapters) recipe.chapters = recipe.chapters.filter(chapter=>chapter.shotId!==id);
            recipe.shots.at(-1).transitionOut = {type:'cut',overlap:0};
          });
          this.grid.children[Math.min(index,this.grid.children.length-1)]?.querySelector('[data-restore-focus$="-title"]')?.focus();
        }));
      remove.disabled = this.recipe.shots.length <= 1;
      actions.append(duplicate,remove);
      const regenerate = this.button(this.t('Try another treatment','Probar otro tratamiento','Prøv en anden behandling'),
        () => this.perform(()=>this.stage(api.regenerate(this.recipe,id))));
      regenerate.dataset.restoreFocus = `${id}-regenerate`;
      actions.append(regenerate);
      card.append(controls,actions);
      return card;
    }
    warningText(warnings,transition) {
      const messages = this.warningMessages(warnings);
      return messages.length ? messages.join(' ') :
        (transition==='cut'?this.t('Cut','Corte','Klip'):this.t('Fade','Fundido','Overtoning'));
    }

    warningMessages(warnings) {
      const codes = [...new Set(warnings.map(({code})=>code))];
      return codes.map(code=>({
        NEEDS_SHOT_TITLE:this.t('Replace the temporary shot title.','Sustituye el título provisional de la toma.','Erstat den midlertidige scenetitel.'),
        NEEDS_SHOT_BODY:this.t('Add content to this shot, such as entries, a caption or media.',
          'Añade contenido a la toma, como entradas, un subtítulo o un archivo multimedia.',
          'Tilføj indhold til scenen, f.eks. punkter, undertekst eller medier.'),
        NEEDS_ASSET:this.t('Provide local media with rights recorded.','Añade un archivo multimedia local con derechos registrados.','Tilføj lokale medier med registrerede rettigheder.'),
        NEEDS_SCREENSHOT:this.t('Select a product screenshot.','Selecciona una captura del producto.','Vælg et skærmbillede af produktet.'),
        NEEDS_OBSERVATIONS:this.t('Supply two lines like Label: 12, or add chart data in recipe JSON.','Escribe dos líneas como Etiqueta: 12 o añade datos al JSON.','Skriv to linjer som Etiket: 12, eller tilføj diagramdata i JSON.'),
        NEEDS_RELATIONSHIPS:this.t('Supply relationships as A -> B in the brief.','Indica las relaciones como A -> B en el encargo.','Angiv forbindelser som A -> B i oplægget.')
      }[code])).filter(Boolean);
    }
    async apply() {
      if (this.busy || this.app.exportInProgress || this.app.renderAdapter.isRendering) return;
      const recipe = this.recipe;
      const { project } = api.compile(recipe,this.resources());
      const previous = this.snapshot();
      const blobs = previous.blobs;
      let installed = false;
      this.busy = true;
      this.applyButton.disabled = true;
      try {
        const selectedBlobs = new Map(project.assets.map(asset=>[asset.id,blobs.get(asset.id) || this.audioResources.get(asset.id)?.bytes || this.logoResources.get(asset.id)?.bytes || this.footageResources.get(asset.id)?.bytes]));
        api.restoreAudio(project,selectedBlobs);
        await root.StudioShotComposition.restore(project,selectedBlobs);
        if (!this.dialog.open || recipe !== this.recipe ||
          previous.project !== this.app.project || blobs !== this.app.assetBlobs) {
          throw new Error(this.t('The project changed while the storyboard was loading. Apply it again.',
            'El proyecto cambió mientras se cargaba el guion. Vuelve a aplicarlo.',
            'Projektet blev ændret, mens storyboardet blev indlæst. Anvend det igen.'));
        }
        const missing = root.StudioShotComposition.mediaNodes(project).some(node=>node.assetId && !root.StudioShotComposition.hasImage(node));
        if (missing) project.visualRecipe.draftOnly = true;
        project.shots = project.shots.map(shot=>new root.ReferenceShot(shot));
        project.projectId = previous.project.projectId;
        project.revisionId = 'rev-' + crypto.randomUUID();
        this.install({project,mode:'video',blobs:selectedBlobs});
        installed = true;
        this.previous = previous;
        this.applied = project;
        this.redoSnapshot = null;
        this.projectAtOpen = project;
        this.draftUndo.length = 0;
        this.draftRedo.length = 0;
        this.audioResources.clear();
        this.logoResources.clear();
        this.footageResources.clear();
        this.dialog.close();
      } finally {
        if (!installed) root.StudioShotComposition.release(project);
        this.busy = false;
        this.applyButton.disabled = !this.recipe;
      }
    }

    snapshot() {
      const { project,currentMode:mode,assetBlobs:blobs,currentFrame:frame,activeShotIndex:shot,commands,
        activeSceneIndex:scene,selectedLayerId } = this.app;
      return { project,mode,blobs,frame,shot,commands,scene,selectedLayerId };
    }

    install({project,mode,blobs,frame = 0,shot = 0,scene = 0,selectedLayerId = null,commands}) {
      const app = this.app;
      if (app.isPlaying) app.togglePlayback();
      app.project = project;
      app.assetBlobs = blobs;
      if (root.CommandEngine) app.commands = commands ?? new root.CommandEngine(project);
      app.graphics.layers = project.scenes?.[scene]?.layers || [];
      app.activeSceneIndex = scene;
      app.selectedLayerId = selectedLayerId;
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
      app.updateShotInspectorUI();
      app.updateShotsListUI();
      app.updateTimelineTracks();
      app.seekFrame(frame);
    }
    undoApplied() {
      if (this.busy || this.app.exportInProgress || this.app.renderAdapter.isRendering ||
        !this.previous || this.app.project !== this.applied) return false;
      this.redoSnapshot = this.snapshot();
      this.install(this.previous);
      return true;
    }

    redoApplied() {
      if (this.busy || this.app.exportInProgress || this.app.renderAdapter.isRendering ||
        !this.redoSnapshot || this.app.project !== this.previous?.project) return false;
      const restored = this.redoSnapshot;
      this.previous = this.snapshot();
      this.install(restored);
      this.redoSnapshot = null;
      return true;
    }

    undo() {
      if (this.undoApplied()) this.dialog.close();
    }

    download() {
      const recipe = api.validate(this.recipe);
      const url = URL.createObjectURL(new Blob([JSON.stringify(recipe,null,2)+'\n'],{type:'application/json'}));
      this.app.downloadFile(url,'storyboard.visualrecipe.json');
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
    downloadCaptions() {
      const {project} = api.compile(this.recipe,this.resources());
      const track = new CaptionEditor({fps:project.fps});
      for (const [index,shot] of this.recipe.shots.entries()) {
        const start = project.shots[index].startFrame;
        for (const {text,startFrame,endFrame} of this.captionSegments(shot)) {
          const cue = track.addCue({text,startMs:Math.round((start+startFrame)*1000/project.fps),
            endMs:Math.round((start+endFrame)*1000/project.fps)});
          cue.text = cue.text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
        }
      }
      if (!track.cues.length) throw new Error(this.t('Add a caption before downloading subtitles.',
        'Añade un subtítulo antes de descargar los subtítulos.','Tilføj en undertekst før download.'));
      const url = URL.createObjectURL(new Blob([track.exportVtt()],{type:'text/vtt;charset=utf-8'}));
      this.app.downloadFile(url,'storyboard.vtt');
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }

    buildPrompt() {
      const example = api.generate({
        locale:'en',intent:'education',aspect:'9:16',styleId:'product',seconds:30,
        topic:'How a pencil works',purpose:'Explain an everyday tool',audience:'Students',
        facts:'Wood protects the graphite core\nSharpening exposes the core\nGraphite leaves a mark on paper'
      });
      return [
        'Return only validated VisualRecipe v1 JSON. Ask me for the brief and any local asset IDs I choose to share.',
        'Use the field names and structure in the example. Never invent factual data or media.',
        'Use 30 fps. Subtract each fade overlap from the sum of shot durations.',
        JSON.stringify({ capabilities:api.capability,sizes:Object.keys(api.sizes),example },null,2)
      ].join('\n');
    }

    refreshBlenderModels() {
      this.clearBlenderReview();
      const selected = this.blenderModel.value;
      const active = [['',this.t('No prop','Sin accesorio','Ingen rekvisit')]];
      for (const [id,asset] of this.resources()) {
        if (asset.mimeType==='model/gltf-binary' && root.StudioAssetRegistry.rightsStatus(asset.rights)==='recorded') {
          active.push([id,asset.originalFileName ?? id]);
        }
      }
      this.blenderModel.replaceChildren(...active.map(([id,name])=>new Option(name,id)));
      if (active.some(([id])=>id===selected)) this.blenderModel.value = selected;
      this.refreshBlenderActions(this.blenderModel.value===selected ? this.blenderAction.value : '');
    }

    refreshBlenderActions(selected) {
      const id = this.blenderModel.value;
      const composition = root.StudioShotComposition;
      const node = composition.mediaNodes(this.app.project).find(node=>node.assetId===id && composition.hasImage(node));
      const actions = node ? composition.modelActions(node).map(({name})=>name) : [];
      const eligible = actions.filter(name=>name?.trim() && new TextEncoder().encode(name).byteLength<=48 &&
        !/\p{C}/u.test(name) && actions.indexOf(name)===actions.lastIndexOf(name));
      const placeholder = eligible.length ? this.t('Choose an action','Elige una acción','Vælg en handling') :
        this.t('Static prop','Accesorio estático','Statisk rekvisit');
      this.blenderAction.replaceChildren(new Option(placeholder,''),...eligible.map(name=>new Option(name,name)));
      this.blenderAction.value = eligible.includes(selected) ? selected : '';
      this.blenderAction.disabled = !eligible.length;
      this.blenderPropPitch.disabled = !this.blenderModel.value;
    }

    blenderLightOptions() {
      return [
        ['balanced',this.t('Balanced','Equilibrada','Balanceret')],
        ['soft',this.t('Soft','Suave','Blød')],
        ['dramatic',this.t('Dramatic','Dramática','Dramatisk')],
        ['cel',this.t('Cel / Toon shading','Sombreado cel / toon','Cel- / tegneserieskygge')]
      ];
    }

    blenderActionModes() {
      return [
        ['play',this.t('Play across the shot','Reproducir durante la toma','Afspil gennem scenen')],
        ['hold-start',this.t('Hold first pose','Mantener pose inicial','Hold første positur')],
        ['hold-end',this.t('Hold last pose','Mantener pose final','Hold sidste positur')]
      ];
    }

    refreshBlenderCues() {
      const shots = this.recipe?.shots ?? [];
      const previous = this.blenderCueValues;
      const actionOptions = Array.from(this.blenderAction.options).slice(1).map(option=>[option.value,option.text]);
      this.blenderCueValues = new Map(shots.map(({id})=>{
        const {lighting='balanced',propVisible=true,action='',actionMode='play'} = previous.get(id) ?? {};
        return [id,{lighting,propVisible,action:actionOptions.some(([value])=>value===action) ? action : '',
          actionMode:actionOptions.length ? actionMode : 'play'}];
      }));
      this.blenderCues.replaceChildren(make('legend',this.t('Blender shot cues','Indicaciones de tomas en Blender','Scenestyring i Blender')));
      this.blenderCues.hidden = !this.blenderModel.value || !shots.length;
      if (this.blenderCues.hidden) return;
      shots.forEach((shot,index)=>{
        const cue = this.blenderCueValues.get(shot.id);
        const row = make('fieldset');
        row.append(make('legend',`${index+1}. ${shot.payload.content.title}`));
        const lighting = this.options(this.blenderLightOptions());
        lighting.value = cue.lighting;
        const visible = make('input');
        visible.type = 'checkbox';
        visible.checked = cue.propVisible;
        const action = this.options([['',this.t('Use plan action','Usar acción del plan','Brug planens handling')],...actionOptions]);
        action.value = cue.action;
        const mode = this.options(this.blenderActionModes());
        mode.value = cue.actionMode;
        const update = ()=>{
          this.blenderCueValues.set(shot.id,{lighting:lighting.value,propVisible:visible.checked,action:action.value,actionMode:mode.value});
          this.clearBlenderReview();
        };
        for (const control of [lighting,visible,action,mode]) control.addEventListener('change',update);
        row.append(this.label(this.t('Lighting','Iluminación','Belysning'),lighting),
          this.label(this.t('Show prop','Mostrar accesorio','Vis rekvisit'),visible));
        if (actionOptions.length) {
          row.append(this.label(this.t('Shot action','Acción de la toma','Scenehandling'),action),
            this.label(this.t('Action playback','Reproducción de la acción','Afspilning af handling'),mode));
        }
        this.blenderCues.append(row);
      });
    }

    downloadBlenderModel() {
      const id = this.blenderModel.value;
      const bytes = this.app.assetBlobs.get(id);
      if (!bytes || this.resources().get(id)?.mimeType!=='model/gltf-binary') {
        throw new Error(this.t('Select a local GLB with publishing rights recorded.',
          'Selecciona un GLB local con derechos de publicación registrados.',
          'Vælg en lokal GLB med registrerede udgivelsesrettigheder.'));
      }
      const url = URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}));
      this.app.downloadFile(url,id.slice('sha256:'.length)+'.glb');
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }

    async stageRenderedShots(planFile,files) {
      const draft = this.recipe;
      const {project} = api.compile(draft,this.resources());
      const activeProject = this.app.project;
      const stale = ()=>draft!==this.recipe || activeProject!==this.app.project || !this.dialog.open;
      const mismatch = ()=>new Error(this.t('The plan and clip names must match the staged storyboard.',
        'El plan y los nombres de los clips deben coincidir con el guion preparado.',
        'Planen og klipnavnene skal passe til det klargjorte storyboard.'));
      if (planFile.size>65536 || files.length!==draft.shots.length ||
          files.reduce((total,file)=>total+file.size,0)>64*1024*1024) throw mismatch();
      const plan = JSON.parse(await planFile.text());
      const manifest = plan?.manifestVersion===1;
      const planMatches = (manifest || (plan?.manifestVersion===undefined && [2,3,4,5,6,7].includes(plan?.version))) && plan.fps===30 &&
        plan.durationFrames===draft.durationFrames && plan.width===project.canvas.width &&
        plan.height===project.canvas.height && Array.isArray(plan.shots) &&
        plan.shots.length===draft.shots.length && draft.shots.every((shot,index)=>
          !shot.transitionOut.overlap && plan.shots[index]?.id===shot.id &&
          plan.shots[index].durationFrames===shot.durationFrames &&
          plan.shots[index].startFrame===project.shots[index].startFrame);
      if (!planMatches) throw mismatch();
      const incoming = new Map();
      const shots = [];
      for (const [index,shot] of draft.shots.entries()) {
        if (stale()) return;
        const entry = plan.shots[index];
        if (manifest && (entry.file!==shot.id+'.mp4' || !/^[0-9a-f]{64}$/.test(entry.sha256) ||
            !Number.isSafeInteger(entry.bytes) || entry.bytes<=0)) throw mismatch();
        const matching = files.filter(file=>manifest ? file.name===entry.file :
          file.name===shot.id+'.mp4' || file.name===shot.id+'.webm');
        if (matching.length!==1 || matching[0].size>48*1024*1024) throw mismatch();
        const file = matching[0];
        const mimeType = file.name.endsWith('.mp4') ? 'video/mp4' : 'video/webm';
        const bytes = new Uint8Array(await file.arrayBuffer());
        const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
        const hash = Array.from(digest,byte=>byte.toString(16).padStart(2,'0')).join('');
        if (manifest && (hash!==entry.sha256 || bytes.length!==entry.bytes)) throw new Error(this.t(
          'A clip differs from the Blender render manifest.',
          'Un clip difiere del manifiesto de renderizado de Blender.',
          'Et klip afviger fra Blenders rendermanifest.'));
        const media = await root.StudioShotComposition.load(bytes,mimeType);
        try {
          if (!Number.isFinite(media.duration) || Math.abs(media.duration*30-shot.durationFrames)>1) throw new Error(this.t(
            'A rendered clip does not match its planned duration.',
            'Un clip renderizado no coincide con su duración planificada.',
            'Et renderet klip har ikke den planlagte varighed.'));
        } finally {
          media.close();
        }
        const id = 'sha256:'+hash;
        const asset = {id,mimeType,originalFileName:file.name,sizeBytes:bytes.length,rights:{userOwned:true,confirmed:true}};
        incoming.set(id,{asset,bytes});
        const next = api.changeComponent({...shot,purpose:'demonstration'},'feature',draft.aspect);
        next.assetRefs = {visual:id};
        shots.push(next);
      }
      if (stale()) return;
      const previous = this.footageResources;
      const combined = new Map([...previous,...incoming]);
      if ([...combined.values()].reduce((sum,{bytes})=>sum+bytes.length,0)>192*1024*1024) {
        throw new Error(this.t('Rendered footage exceeds the local import budget.',
          'Los clips renderizados exceden el límite de importación local.',
          'De renderede klip overskrider grænsen for lokal import.'));
      }
      this.footageResources = combined;
      try { this.stage({...draft,shots}); }
      catch (error) {
        this.footageResources = previous;
        throw error;
      }
    }

    buildBlenderPlan() {
      const recipe = api.validate(this.recipe);
      if (recipe.durationFrames > 1800) {
        throw new Error(this.t('Use a storyboard of 60 seconds or less for the Blender shot plan.',
          'Usa un guion de 60 segundos o menos para el plan de Blender.',
          'Brug et storyboard på højst 60 sekunder til Blender-planen.'));
      }
      if (recipe.shots.some(shot=>shot.payload.captionSegments)) {
        throw new Error(this.t('Export timed caption segments separately as WebVTT for the Blender workflow.',
          'Exporta los segmentos de subtítulos por separado como WebVTT para Blender.',
          'Eksportér tidsinddelte undertekster separat som WebVTT til Blender.'));
      }
      const unsupported = recipe.shots.find(shot=>shot.transitionOut.overlap || Object.keys(shot.assetRefs).length);
      if (unsupported) {
        throw new Error(this.t(
          `Shot ${unsupported.id}: the Blender typography stage supports cuts and built-in visuals.`,
          `Toma ${unsupported.id}: el escenario tipográfico de Blender admite cortes y gráficos integrados.`,
          `Scene ${unsupported.id}: typografiscenen i Blender understøtter klip og indbygget grafik.`));
      }
      let startFrame = 0;
      const shots = recipe.shots.map(shot=>{
        const start = startFrame;
        startFrame += shot.durationFrames - shot.transitionOut.overlap;
        return {
          id:shot.id,startFrame:start,durationFrames:shot.durationFrames,
          title:shot.payload.content.title,caption:shot.payload.content.caption || '',
          framing:shot.purpose === 'introduction' ? 'wide' : 'medium',
          cameraMove:this.blenderCamera.value,
          captionWindow:shot.payload.captionWindow ?? {startFrame:0,endFrame:shot.durationFrames},
          assetIds:Object.values(shot.assetRefs)
        };
      });
      const [width,height] = (recipe.resolution==='full-hd' ? api.fullSizes : api.sizes)[recipe.aspect];
      const propAssetId = this.blenderModel.value;
      if (propAssetId && !this.blenderPropPitch.reportValidity()) return;
      const propPitch = propAssetId ? this.blenderPropPitch.valueAsNumber : 0;
      const propAction = propAssetId ? this.blenderAction.value : '';
      if (propAssetId && !this.blenderAction.disabled && !propAction) {
        throw new Error(this.t('Choose a named action for this GLB.',
          'Elige una acción con nombre para este GLB.','Vælg en navngiven handling til denne GLB.'));
      }
      const cues = propAssetId && shots.some(({id})=>{
        const cue = this.blenderCueValues.get(id);
        return cue && (cue.lighting!=='balanced' || !cue.propVisible);
      });
      const scheduled = propAction && shots.some(({id})=>{
        const cue = this.blenderCueValues.get(id);
        return cue && (cue.action || cue.actionMode!=='play');
      });
      if (scheduled || cues) for (const shot of shots) {
        const {lighting,propVisible,action,actionMode} = this.blenderCueValues.get(shot.id);
        Object.assign(shot,{lighting,propVisible},scheduled ? {action:action || propAction,actionMode} : {});
      }
      return {
        version:scheduled ? 7 : cues ? 6 : propAction ? 5 : propPitch ? 4 : propAssetId ? 3 : 2,template:propAssetId ? 'prop-stage' : 'typography-stage',fps:30,width,height,
        durationFrames:recipe.durationFrames,shots,
        ...(propAssetId ? {propAssetId} : {}),...(propPitch || propAction || cues ? {propPitch} : {}),...(propAction || cues ? {propAction} : {})
      };
    }

    clearBlenderReview() {
      this.reviewedBlenderPlan = null;
      this.blenderReview.hidden = true;
    }

    reviewBlenderPlan() {
      this.clearBlenderReview();
      const plan = this.buildBlenderPlan();
      if (!plan) return;
      this.reviewedBlenderPlan = JSON.stringify(plan);
      const number = new Intl.NumberFormat(this.locale,{maximumFractionDigits:2});
      const movement = this.blenderCamera.selectedOptions[0].textContent;
      const prop = this.blenderModel.selectedOptions[0].textContent;
      this.blenderReviewSummary.textContent =
        `${plan.width} × ${plan.height} · ${number.format(plan.durationFrames/plan.fps)} s · ${movement} · ${prop}` +
        (plan.propAssetId ? ` · ${number.format(plan.propPitch ?? 0)}°` : '') + (plan.propAction ? ` · ${plan.propAction}` : '');
      this.blenderReviewShots.replaceChildren(...plan.shots.map(shot=>{
        const time = frame=>number.format(frame/plan.fps)+' s';
        const framing = shot.framing==='wide' ? this.t('Wide','Plano general','Totalbillede') :
          this.t('Medium','Plano medio','Halvnær');
        const item = make('li',`${time(shot.startFrame)}–${time(shot.startFrame+shot.durationFrames)} · ${framing} · ${shot.title}`);
        if (plan.version>=6) {
          const lighting = this.blenderLightOptions().find(([value])=>value===shot.lighting)[1];
          const presence = shot.propVisible ? this.t('Prop visible','Accesorio visible','Rekvisit synlig') :
            this.t('Prop hidden','Accesorio oculto','Rekvisit skjult');
          item.append(make('p',`${lighting} · ${presence}`));
          if (shot.action) {
            const mode = this.blenderActionModes().find(([value])=>value===shot.actionMode)[1];
            item.append(make('p',`${shot.action} · ${mode}`));
          }
        }
        if (shot.caption) {
          const {startFrame,endFrame} = shot.captionWindow;
          item.append(make('p',`${time(shot.startFrame+startFrame)}–${time(shot.startFrame+endFrame)} · ${shot.caption}`));
        }
        return item;
      }));
      this.blenderReview.hidden = false;
      this.blenderReviewSummary.tabIndex = -1;
      this.blenderReviewSummary.focus();
    }

    downloadBlenderPlan() {
      const plan = this.buildBlenderPlan();
      if (!plan || this.reviewedBlenderPlan!==JSON.stringify(plan)) {
        this.clearBlenderReview();
        throw new Error(this.t('Review the current Blender shot plan before approving the download.',
          'Revisa el plan de tomas actual antes de aprobar la descarga.',
          'Gennemgå den aktuelle sceneplan til Blender, før du godkender download.'));
      }
      const url = URL.createObjectURL(new Blob([JSON.stringify(plan,null,2)+'\n'],{type:'application/json'}));
      this.app.downloadFile(url,'storyboard.blender-shot-plan.json');
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }

    async applyBlenderPlanInBrowser() {
      if (this.busy || this.app.exportInProgress || this.app.renderAdapter.isRendering) return;
      const plan = this.buildBlenderPlan();
      if (!plan || this.reviewedBlenderPlan!==JSON.stringify(plan)) {
        this.clearBlenderReview();
        throw new Error(this.t('Review the current Blender shot plan before applying it in the browser.',
          'Revisa el plan de tomas actual antes de aplicarlo en el navegador.',
          'Gennemgå den aktuelle sceneplan, før du anvender den i browseren.'));
      }
      const draft = structuredClone(this.recipe);
      const resources = this.resources();
      const propId = plan.propAssetId;
      const actionMap = new Map();
      let propBytes = null;
      let propAsset = null;
      if (propId) {
        propAsset = resources.get(propId);
        propBytes = this.app.assetBlobs.get(propId) || this.footageResources.get(propId)?.bytes;
        if (!propBytes || propAsset?.mimeType!=='model/gltf-binary' || root.StudioAssetRegistry.rightsStatus(propAsset.rights)!=='recorded') {
          throw new Error(this.t('Select a verified local GLB asset with recorded rights before applying the 3D shot plan.',
            'Selecciona un GLB local verificado con derechos registrados antes de aplicar el plan 3D.',
            'Vælg et verificeret lokalt GLB-aktiv med registrerede rettigheder, før 3D-planen anvendes.'));
        }
        const probe = await root.StudioShotComposition.load(propBytes,'model/gltf-binary','studio');
        try {
          (probe.actions || []).forEach((item,index)=>{
            if (item?.name) actionMap.set(item.name,index);
          });
        } finally {
          probe.close?.();
        }
      }
      draft.shots = draft.shots.map((shot,index)=>{
        const planShot = plan.shots[index];
        const visible = !propId ? false : planShot.propVisible !== false;
        if (!visible) return shot;
        return api.changeComponent({...shot,purpose:'demonstration'},'feature',draft.aspect);
      });
      const { project } = api.compile(draft,resources);
      const previous = this.snapshot();
      const blobs = previous.blobs;
      let installed = false;
      this.busy = true;
      this.applyButton.disabled = true;
      this.blenderApplyBrowser.disabled = true;
      try {
        const selectedBlobs = new Map(project.assets.map(asset=>[asset.id,blobs.get(asset.id) || this.audioResources.get(asset.id)?.bytes || this.logoResources.get(asset.id)?.bytes || this.footageResources.get(asset.id)?.bytes]));
        if (propId && propAsset && propBytes) {
          if (!project.assets.some(item=>item.id===propId)) project.assets.push(structuredClone(propAsset));
          selectedBlobs.set(propId,propBytes);
        }
        let motionUsed = 0;
        for (const [index,shot] of project.shots.entries()) {
          const planShot = plan.shots[index];
          const cue = this.blenderCueValues.get(shot.id) || {};
          const lighting = planShot.lighting || cue.lighting || 'balanced';
          const visible = Boolean(propId) && (planShot.propVisible ?? cue.propVisible ?? true) !== false;
          if (!visible) continue;
          const gallery = shot.customData?.gallery;
          const mediaNode = gallery?.children?.find(node=>node.type==='media');
          if (!mediaNode) continue;
          mediaNode.assetId = propId;
          const actionName = planShot.action || cue.action || plan.propAction || '';
          const hasAction = Boolean(actionName && actionMap.has(actionName));
          if (hasAction) mediaNode.modelAction = actionMap.get(actionName);
          const requestedStage = planShot.cameraMove === 'push' ? 'push' : planShot.cameraMove === 'orbit' ? 'orbit' : 'studio';
          const requestedHold = planShot.actionMode || cue.actionMode || 'play';
          const wantsMotion = requestedStage !== 'studio' || (hasAction && requestedHold === 'play');
          const useLiveMotion = wantsMotion && motionUsed < 2;
          if (useLiveMotion) {
            motionUsed++;
            mediaNode.modelStage = requestedStage;
          } else {
            mediaNode.modelStage = 'studio';
          }
          if (lighting === 'dramatic') mediaNode.modelLight = 'lowkey';
          else if (lighting === 'soft') mediaNode.modelLight = 'softbox';
          else if (lighting === 'cel') mediaNode.modelLight = 'cel';
          else delete mediaNode.modelLight;
          const actionMode = useLiveMotion ? requestedHold
            : (hasAction && requestedHold === 'play' ? (index % 2 === 0 ? 'hold-start' : 'hold-end') : requestedHold);
          const pitch = Number.isFinite(plan.propPitch) ? plan.propPitch : 0;
          if ((hasAction && actionMode) || pitch) {
            mediaNode.modelScene = {
              ...(hasAction && actionMode ? {actionMode} : {}),
              ...(pitch ? {pitch} : {})
            };
          }
        }
        api.restoreAudio(project,selectedBlobs);
        await root.StudioShotComposition.restore(project,selectedBlobs);
        if (!this.dialog.open || previous.project !== this.app.project || blobs !== this.app.assetBlobs) {
          throw new Error(this.t('The project changed while the 3D shot plan was loading. Apply it again.',
            'El proyecto cambió mientras se cargaba el plan 3D. Vuelve a aplicarlo.',
            'Projektet blev ændret under indlæsning af 3D-planen. Anvend den igen.'));
        }
        project.shots = project.shots.map(shot=>new root.ReferenceShot(shot));
        project.projectId = previous.project.projectId;
        project.revisionId = 'rev-' + crypto.randomUUID();
        this.install({project,mode:'video',blobs:selectedBlobs});
        installed = true;
        this.previous = previous;
        this.applied = project;
        this.redoSnapshot = null;
        this.projectAtOpen = project;
        this.draftUndo.length = 0;
        this.draftRedo.length = 0;
        this.audioResources.clear();
        this.logoResources.clear();
        this.footageResources.clear();
        this.app.scheduleAutosave?.();
        this.status.textContent = this.t('Applied 3D shot plan in browser.',
          'Plan 3D aplicado en el navegador.',
          '3D-sceneplan anvendt i browseren.');
        this.dialog.close();
      } finally {
        if (!installed) root.StudioShotComposition.release(project);
        this.busy = false;
        this.applyButton.disabled = !this.recipe;
        this.blenderApplyBrowser.disabled = false;
      }
    }

    async copyPrompt() {
      await navigator.clipboard.writeText(this.designPrompt);
      this.status.textContent = this.t('Design prompt copied','Instrucciones copiadas','Designprompt kopieret');
    }
  }

  root.StudioStoryboardEditor = StoryboardEditor;
})(window);
