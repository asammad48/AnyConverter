(function (root) {
  'use strict';
  const catalog = root.StudioProceduralCatalog;
  const registry = root.StudioAssetRegistry;
  const words = {
    steps:["Steps", "Pasos", "Trin"],
    branches:["Branches", "Ramas", "Grene"],
    satellites:["Satellites", "Satélites", "Satellitter"],
    rows:["Rows", "Filas", "Rækker"],
    columns:["Columns", "Columnas", "Kolonner"],
    business:["Business", "Negocios", "Erhverv"],
    education:["Education", "Educación", "Undervisning"],
    security:["Security", "Seguridad", "Sikkerhed"],
    data:["Data", "Datos", "Data"],
    utility:["General", "General", "Generelt"],
    diagram:["Diagram", "Diagrama", "Diagram"],
    image:["Image", "Imagen", "Billede"],
    video:["Video", "Vídeo", "Video"],
    model:["Model", "Modelo", "Model"],
    landscape:["Landscape", "Horizontal", "Liggende"],
    portrait:["Portrait", "Vertical", "Stående"],
    square:["Square", "Cuadrado", "Kvadratisk"],
    line:["Line art", "Arte lineal", "Stregtegning"],
    background:["Background", "Fondo", "Baggrund"],
    transparent:["Transparent", "Transparente", "Gennemsigtig"],
    opaque:["Opaque", "Opaco", "Uigennemsigtig"],
    recorded:["Rights recorded", "Derechos registrados", "Rettigheder registreret"],
    restricted:["Restricted", "Restringido", "Begrænset"],
    confirmation:["Confirmation needed", "Falta confirmación", "Bekræftelse kræves"],
    unknown:["Unknown license", "Licencia desconocida", "Ukendt licens"],
    rightsUnresolved:["Rights unresolved", "Derechos pendientes", "Uafklarede rettigheder"],
    import:["Local import", "Importación local", "Lokal import"],
    bytes:["bytes", "bytes", "byte"],
    session:["Session memory", "Memoria de sesión", "Sessionshukommelse"],
    quota:["Origin quota", "Cuota del sitio", "Webstedets kvote"],
    granted:["Persistent storage granted. Save a project for backups.", "Almacenamiento persistente concedido. Guarda el proyecto como copia.", "Vedvarende lager tildelt. Gem projektet som sikkerhedskopi."],
    denied:["Persistence unavailable. Save a project for backups.", "Almacenamiento persistente no disponible. Guarda el proyecto como copia.", "Vedvarende lager utilgængeligt. Gem projektet som sikkerhedskopi."],
    terms:["Attribution required. Use and modification are subject to the license terms.", "Atribución obligatoria. El uso y la modificación están sujetos a la licencia.", "Kreditering kræves. Brug og ændringer følger licensvilkårene."],

    assets:['Assets','Recursos','Aktiver'], suggest:['Suggested visuals','Recursos sugeridos','Foreslåede motiver'],
    built:['Built-in','Integrados','Indbyggede'], online:['Find online','Buscar en línea','Søg online'],
    uploads:['My uploads','Mis archivos','Mine uploads'], recent:['Recently used','Usados recientemente','Senest brugt'],
    licenses:['Licenses','Licencias','Licenser'], close:['Close','Cerrar','Luk'],
    search:['Search or describe a concept','Busca o describe un concepto','Søg eller beskriv et emne'],
    unresolved:['No matching visual. Choose a built-in visual, text only, or an upload.','Sin recurso adecuado. Elige uno integrado, solo texto o un archivo.','Intet motiv matcher. Vælg et indbygget motiv, kun tekst eller en fil.'],
    required:['Mark visual unresolved','Marcar recurso pendiente','Markér motiv som uafklaret'],
    preview:['Preview selected icon','Vista previa del icono','Vis valgt ikon'],
    text:['Typography only','Solo tipografía','Kun typografi'], file:['Choose my image or video','Elegir mi imagen o vídeo','Vælg mit billede eller video'],
    use:['Insert','Insertar','Indsæt'], previous:['Previous','Anterior','Forrige'], next:['Next','Siguiente','Næste'],
    colour:['Color','Color','Farve'], theme:['Project theme','Tema del proyecto','Projekttema'],
    teal:['Teal','Verde azulado','Blågrøn'], violet:['Violet','Violeta','Violet'],
    catalog:['Any type','Cualquier tipo','Alle typer'], category:['Category','Categoría','Kategori'],
    type:['Media type','Tipo de medio','Medietype'], orientation:['Orientation','Orientación','Retning'],
    style:['Style','Estilo','Stil'], resolution:['Resolution','Resolución','Opløsning'], transparency:['Transparency','Transparencia','Gennemsigtighed'],
    sourceLicense:['License','Licencia','Licens'], duration:['Duration','Duración','Varighed'],
    notice:['Search sends your query to Iconify. Only your selected icon is downloaded. Review the credit before importing.','La búsqueda envía tu consulta a Iconify. Solo se descarga el icono elegido. Revisa el crédito.','Søgning sender dit søgeord til Iconify. Kun det valgte ikon hentes. Se krediteringen.'],
    find:['Search Iconify','Buscar en Iconify','Søg i Iconify'], cancel:['Cancel request','Cancelar solicitud','Annuller forespørgsel'],
    approve:['I reviewed these license and attribution terms.','He revisado la licencia y la atribución.','Jeg har gennemgået licens og kreditering.'],
    confirm:['Review and confirm the rights before importing.','Revisa y confirma los derechos antes de importar.','Gennemgå og bekræft rettighederne før import.'],
    failure:['Provider unavailable or the browser blocked the request. Try later, use a built-in visual or upload a file.','Proveedor no disponible o solicitud bloqueada. Usa un recurso integrado o un archivo.','Udbyder utilgængelig eller forespørgsel blokeret. Brug et indbygget motiv eller en fil.'],
    offline:['You are offline. Use a built-in visual or a cached file.','Sin conexión. Usa un recurso integrado o guardado.','Du er offline. Brug et indbygget eller gemt motiv.'],
    rate:['Provider rate limit reached. Try later or use a built-in visual.','Límite del proveedor alcanzado. Prueba más tarde o usa un recurso integrado.','Udbyderens grænse er nået. Prøv senere eller brug et indbygget motiv.'],
    metadata:['Provider data was invalid. Choose another asset or upload a file.','Datos del proveedor inválidos. Elige otro recurso o un archivo.','Ugyldige udbyderdata. Vælg et andet aktiv eller en fil.'],
    credit:['Export credits','Exportar créditos','Eksportér kreditering'], clear:['Clear unused cached assets','Borrar la caché sin uso','Ryd ubrugte cachede aktiver'],
    empty:['No assets match these filters.','Ningún recurso coincide.','Ingen aktiver matcher.'],
    persist:['Request persistent storage','Solicitar almacenamiento persistente','Anmod om permanent lager'],
    load:['Loading…','Cargando…','Indlæser…'], invalid:['This asset could not be inserted.','No se pudo insertar este recurso.','Aktivet kunne ikke indsættes.']
  };
  const curated = [
    { id:'sand-dunes', digest:'dadd1f9b8205d41badb3adee747099d1f0cbdddc98e2c79a0fd76d1c0f73601b', name:'Sand dunes', category:'utility', style:'background', kind:'image', colour:'violet' },
    { id:'tidal-contours', digest:'caf3189df75a5acc968e05773145a2a5a81c7a40fe6dcdde5a8db53deaa4b2fa', name:'Tidal contours', category:'utility', style:'background', kind:'image', colour:'teal' }
  ].map(entry => ({ ...entry, width:640, height:400, orientation:'landscape', source:'AnyConverter', version:1,
    rights:{ licenseId:'LicenseRef-AnyConverter-Project', license:'Original AnyConverter project artwork',
      creator:'AnyConverter', attribution:'Original artwork produced for AnyConverter', commercialUse:true, confirmed:true } }));
  const make = (tag, text) => {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    return el;
  };
  const fields = {
    category:['business','education','security','data','utility'], type:['diagram','image','video','model'],
    orientation:['landscape','portrait','square'], style:['line','background'], colour:['theme','teal','violet'], resolution:['HD','SD'],
    transparency:['transparent','opaque'], duration:['≤ 6 s','> 6 s']
  };

  function launch({locale, project, query, bind, file, opener}) {
    const t = key => words[key]?.[locale] || key;
    const dialog = make('dialog');
    dialog.className = 'cs-shot-gallery';
    dialog.setAttribute('aria-label', t('assets'));
    const controls = make('nav');
    controls.setAttribute('aria-label',t('assets'));
    const search = make('input');
    search.type = 'search';
    search.className = 'cs-input';
    search.setAttribute('aria-label',t('search'));
    search.value = query;
    const status = make('p');
    status.setAttribute('role','status');
    const filters = make('div');
    const grid = make('div');
    grid.className = 'cs-gallery-grid';
    const extras = make('div');
    const selectedFilters = {};
    let active = 'suggest';
    let ordinal = 0;
    let total = 0;
    let results = [];
    let request;
    let cache = [];
    const button = (key, fn) => {
      const item = make('button',t(key));
      item.type = 'button';
      item.className = 'cs-btn';
      item.addEventListener('click',fn);
      return item;
    };
    const fetchError = error => !navigator.onLine ? 'offline'
      : ['rate','metadata'].includes(error.message) ? error.message : 'failure';

    async function insert(value) {
      status.textContent = t('load');
      try {
        if (await bind(value)) dialog.close();
        else status.textContent = t('invalid');
      } catch (error) {
        if (error.name !== 'AbortError') status.textContent = t(fetchError(error));
      }
    }

    function showProcedural(entry) {
      const value = { id:entry.id, version:entry.version };
      const card = make('article');
      card.className = 'cs-gallery-card';
      const preview = make('canvas');
      preview.width = 140;
      preview.height = 96;
      preview.setAttribute('aria-hidden','true');
      const ctx = preview.getContext('2d');
      const draw = () => {
        ctx.clearRect(0,0,140,96);
        catalog.draw(ctx,value,{x:24,y:0,width:92,height:96},'#74cfb9');
      };
      card.append(make('h3',entry.label[locale]),preview,make('p',t(entry.category) + ' · AnyConverter · ' + t('built')));
      if (entry.parameter) {
        const [label,min,max,start] = entry.parameter;
        value.count = start;
        const control = make('input');
        Object.assign(control,{type:'number',min,max,step:1,value:start});
        control.setAttribute('aria-label',t(label));
        control.addEventListener('change',()=>{
          const candidate = { ...value, count:control.valueAsNumber };
          if (catalog.valid(candidate)) value.count = candidate.count;
          control.value = value.count;
          draw();
        });
        card.append(control);
      }
      draw();
      card.append(button('use',()=>insert({visual:value})));
      grid.append(card);
    }

    function assetCard(item, mode) {
      const card = make('article');
      card.className = 'cs-gallery-card';
      const rights = item.rights || {};
      card.append(make('h3',item.name || item.originalFileName),make('p',
        [t(item.source || mode),rights.creator,rights.licenseId || rights.license || t('unknown'),
          t(registry.rightsStatus(rights) === 'unresolved' ? 'rightsUnresolved' : registry.rightsStatus(rights))].filter(Boolean).join(' · ')));
      if (rights.attribution) card.append(make('p',rights.attribution));
      if (item.thumbnail) {
        const image = make('img');
        const url = URL.createObjectURL(item.thumbnail);
        image.alt = '';
        image.width = 96;
        image.addEventListener('load',()=>URL.revokeObjectURL(url),{once:true});
        image.addEventListener('error',()=>URL.revokeObjectURL(url),{once:true});
        image.src = url;
        card.append(image);
      }
      if (mode === 'online') {
        const terms = make('a',rights.licenseId);
        terms.href = rights.licenseUrl;
        terms.target = '_blank';
        terms.rel = 'noopener noreferrer';
        const details = make('p',t('terms'));
        const label = make('label',t('approve'));
        const checked = make('input');
        checked.type = 'checkbox';
        label.prepend(checked);
        let previewFile;
        card.append(terms,details,label,button('preview',async () => {
          request?.abort();
          request = new AbortController();
          const signal = request.signal;
          status.textContent = t('load');
          try {
            const selected = await registry.selected(item,signal);
            const bytes = new Uint8Array(await selected.arrayBuffer());
            const bitmap = await root.StudioLocalMedia.svgImage(bytes);
            try {
              if (signal.aborted) return;
              previewFile = selected;
              const canvas = make('canvas');
              canvas.width = canvas.height = 80;
              const ctx = canvas.getContext('2d');
              ctx.fillStyle = '#eef4f1';
              ctx.fillRect(0,0,80,80);
              ctx.drawImage(bitmap,12,12,56,56);
              card.querySelector('canvas')?.remove();
              card.append(canvas);
              status.textContent = '';
            } finally { bitmap.close(); }
          } catch(error) {
            if (!signal.aborted) status.textContent = t(fetchError(error));
          }
        }),button('use',async () => {
          if (!checked.checked) { status.textContent = t('confirm'); return; }
          request?.abort();
          request = new AbortController();
          const signal = request.signal;
          status.textContent = t('load');
          try {
            const selected = previewFile || await registry.selected(item,signal);
            if (!signal.aborted) await insert({file:selected,rights:{...rights,confirmed:true,retrievedAt:new Date().toISOString()},method:'iconify-selected'});
          } catch (error) {
            if (!signal.aborted) status.textContent = t(fetchError(error));
          }
        }));
      } else if (mode === 'curated') {
        card.append(button('use',async ()=>{
          status.textContent=t('load');
          try {
            const response=await fetch('/assets/creative-studio/asset-packs/'+item.id+'.svg');
            if (!response.ok) throw new Error('missing');
            const bytes=await response.arrayBuffer();
            const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)), n=>n.toString(16).padStart(2,'0')).join('');
            if (digest!==item.digest) throw new Error('Invalid curated asset checksum');
            await insert({file:new File([bytes],item.id+'.svg',{type:'image/svg+xml'}),rights:item.rights,method:'curated'});
          } catch {
            status.textContent=t('invalid');
          }
        }));
      } else if (item.bytes) {
        card.append(button('use',()=>insert({file:new File([item.bytes],item.originalFileName,{type:item.mimeType}),rights:item.rights,method:item.extractionMethod})));
      }
      grid.append(card);
    }

    function matches(item) {
      const value = queryFilter(item);
      return Object.entries(selectedFilters).every(([key,required])=>!required || value[key] === required);
    }
    function queryFilter(item) {
      return { ...item, type:item.kind || (item.mimeType?.startsWith('video/') ? 'video' :
        item.mimeType?.startsWith('model/') ? 'model' : item.mimeType ? 'image' : 'diagram'),
        orientation:item.orientation || (item.width && item.height
          ? item.width === item.height ? 'square' : item.width > item.height ? 'landscape' : 'portrait' : 'square'),
        colour:item.colour || (item.path ? 'theme' : undefined),
        style:item.style || (item.path ? 'line' : undefined),
        resolution:item.width ? Math.max(item.width,item.height)>=720 ? 'HD' : 'SD' : undefined,
        transparency:item.transparency || (item.path ? 'transparent' : item.style==='background' ? 'opaque' : undefined),
        duration:item.durationSeconds ? item.durationSeconds<=6 ? '≤ 6 s' : '> 6 s' : undefined,
        sourceLicense:item.rights?.licenseId || (item.path ? 'Built-in' : 'UNKNOWN')
      };
    }

    function render() {
      grid.replaceChildren();
      extras.replaceChildren();
      status.textContent='';
      const needle=search.value.toLocaleLowerCase().trim();
      const includes=item=>[item.name,item.originalFileName,item.tags,item.label?.[locale]].filter(Boolean).join(' ').toLocaleLowerCase().includes(needle);
      if (active==='suggest') {
        const items=catalog.suggest(search.value,locale).filter(matches);
        items.forEach(showProcedural);
        if (!items.length) status.textContent=t('unresolved');
        extras.append(button('text',()=>insert({visual:null})),button('required',()=>insert({unresolved:true})),button('file',()=>{dialog.close();file.click();}),
          button('built',()=>tab('built')),button('online',()=>tab('online')));
      } else if (active==='built') {
        catalog.entries.filter(includes).filter(matches).forEach(showProcedural);
        curated.filter(includes).filter(matches).forEach(item=>assetCard(item,'curated'));
      } else if (active==='online') {
        const visible=results.filter(matches);
        visible.forEach(item=>assetCard(item,'online'));
        const back=button('previous',()=>discover(ordinal-1)); back.disabled=!ordinal;
        const forward=button('next',()=>discover(ordinal+1)); forward.disabled=(ordinal+1)*16>=total;
        extras.append(make('p',t('notice')),button('find',()=>discover()),button('cancel',()=>{
          request?.abort();status.textContent='';
        }),back,forward);
      } else if (active==='uploads' || active==='recent') {
        cache.filter(includes).filter(matches).slice(0,active==='recent'?16:64).forEach(item=>assetCard(item,'local'));
        extras.append(button('file',()=>{dialog.close();file.click();}));
      } else {
        (project.assets || []).filter(includes).forEach(item=>assetCard(item,'licenses'));
        extras.append(button('credit',()=>{
          const url=URL.createObjectURL(new Blob([registry.credits(project.assets || [])],{type:'text/plain'}));
          const link=make('a');
          link.href=url; link.download='creative-studio-credits.txt';link.click();
          setTimeout(()=>URL.revokeObjectURL(url),1000);
        }),button('clear',async ()=>{
          try {
            await registry.clear(new Set((project.assets || []).map(item=>item.id)));
            await refresh();
          } catch {status.textContent=t('invalid');}
        }),button('persist',async ()=>{
          const granted=await navigator.storage?.persist?.().catch(()=>false);
          status.textContent=t(granted?'granted':'denied');
        }));
        registry.usage().then(({cached,budget,persistent,quota})=>{
          if (active==='licenses') extras.append(make('p',`${cached} / ${budget} ${t('bytes')} · ${persistent?'IndexedDB':t('session')}${quota?` · ${t('quota')} ${quota} ${t('bytes')}`:''}`));
        }).catch(()=>{});
      }
      if (!grid.children.length && !status.textContent && active!=='online') status.textContent=t('empty');
    }

    async function refresh() {
      try { cache=(await registry.records()).sort((a,b)=>b.lastUsed-a.lastUsed); }
      catch { cache=[]; }
      if (dialog.open) render();
    }

    function tab(key) {
      if (active==='online' && key!=='online') request?.abort();
      active=key;
      for (const el of controls.children) el.setAttribute('aria-pressed',String(el.dataset.tab===key));
      render();
    }
    async function discover(page = 0) {
      request?.abort();
      request=new AbortController();
      const {signal}=request;
      results=[];ordinal=page;total=0;render();
      if (!navigator.onLine) { status.textContent=t('offline'); return; }
      if (search.value.trim().length<2) { status.textContent=t('search'); return; }
      status.textContent=t('load');
      try {
        const found=await registry.search(search.value.trim(),signal,page*16);
        if (!signal.aborted && active==='online') {
          results=found.items;
          total=found.total;
          render();
          if (!results.length) status.textContent=t('empty');
        }
      } catch (error) {
        if (!signal.aborted) status.textContent=t(fetchError(error));
      }
    }
    for (const key of ['suggest','built','online','uploads','recent','licenses']) {
      const item=button(key,()=>tab(key));
      item.dataset.tab=key;
      controls.append(item);
    }
    for (const [key,values] of Object.entries({...fields,sourceLicense:['Built-in','MIT','LicenseRef-AnyConverter-Project','UNKNOWN']})) {
      const select=make('select');
      select.className='cs-input';
      select.setAttribute('aria-label',t(key));
      select.add(new Option(t(key),''));
      for (const value of values) select.add(new Option(t(value),value));
      select.addEventListener('change',()=>{selectedFilters[key]=select.value;ordinal=0;render();});
      filters.append(select);
    }
    dialog.append(make('h2',t('assets')),button('close',()=>dialog.close()),controls,search,filters,status,extras,grid);
    search.addEventListener('input',()=>{
      if(active==='online') {request?.abort();results=[];ordinal=0;total=0;}
      render();
    });
    search.addEventListener('keydown',event=>{
      if(event.key==='Enter' && active==='online'){event.preventDefault();discover();}
    });
    dialog.addEventListener('close',()=>{
      request?.abort();
      dialog.remove();
      opener.focus();
    },{once:true});
    document.body.append(dialog);
    dialog.showModal();
    tab('suggest');
    refresh();
    search.focus();
  }

  root.StudioAssetTray = { launch };
})(window);
