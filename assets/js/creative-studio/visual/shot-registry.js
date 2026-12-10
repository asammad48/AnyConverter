(function (root) {
  'use strict';

  const version = 1;
  const { compose, directions, directionBox } = root.StudioShotComponents || require('./shot-components/compositions');
  const rows = [
    ['hero', 'hook', ['Title hero', 'Portada', 'Forside'], 'Introduce one strong promise.', 'Convert with clarity', { eyebrow: 'THE FILE WORKFLOW', caption: 'Start with the format you already have.' }, 'left title / orbit', 4, 'drift'],
    ['statistic', 'proof', ['Statistic', 'Estadística', 'Statistik'], 'Put a measured result in context.', 'Steps to a converted file', { value: '3', unit: 'steps', source: 'Source: workflow walkthrough', caption: 'Choose, convert, download.' }, 'left metric', 5, 'rise'],
    ['process', 'explain', ['Process', 'Proceso', 'Proces'], 'Show a sequence from input to outcome.', 'From file to result', { item0: 'Choose a file', item1: 'Select a format', item2: 'Save the result', caption: 'Three decisions, in order.' }, 'ordered panels', 6, 'sequence'],
    ['feature', 'explain', ['Feature stack', 'Funciones', 'Funktioner'], 'Show capabilities next to the product visual.', 'Format controls', { item0: 'Common file types', item1: 'Download the result', caption: 'Keep the output ready for its next destination.' }, 'media flank', 6, 'drift'],
    ['before', 'proof', ['Before / after', 'Antes / después', 'Før / efter'], 'Show one transformation on two plates.', 'A file, transformed', { label0: 'BEFORE', label1: 'AFTER', item0: 'Raw rows', item1: 'Structured records', caption: 'The same information, ready for another tool.' }, 'paired plates', 5, 'sequence'],
    ['comparison', 'proof', ['Comparison', 'Comparación', 'Sammenligning'], 'Compare two options on equal footing.', 'Choose your output', { label0: 'CSV', label1: 'JSON', item0: 'Rows and columns', item1: 'Nested records', caption: 'Choose the structure the destination expects.' }, 'balanced columns', 5, 'rise'],
    ['quote', 'story', ['Quote', 'Cita', 'Citat'], 'Pause to give an attributed statement space.', '“Form ever follows function.”', { source: 'Louis Sullivan, 1896', caption: 'Let the job determine the format.' }, 'oversized quotation', 5, 'hold'],
    ['diagram', 'explain', ['Explainer diagram', 'Diagrama explicativo', 'Forklarende diagram'], 'Show one source branching into two outputs.', 'One source, two routes', { item0: 'Source', item1: 'Spreadsheet', item2: 'Application', caption: 'The destination determines the route.' }, 'center branch', 5, 'sequence'],
    ['product', 'explain', ['Product mockup', 'Maqueta de producto', 'Produktmodel'], 'Put a single interface in focus.', 'See the result', { caption: 'Check the preview before sharing.' }, 'center screen', 5, 'drift'],
    ['timeline', 'explain', ['Timeline', 'Cronología', 'Tidslinje'], 'Mark milestones along an editorial time axis.', 'The handoff', { marker0: '09:00', marker1: '09:10', marker2: '09:20', item0: 'Collect', item1: 'Review', item2: 'Deliver', caption: 'Three moments in a handoff.' }, 'time axis', 5, 'sequence'],
    ['testimonial', 'story', ['Testimonial', 'Testimonio', 'Udtalelse'], 'Frame an attributed experience with a portrait.', '“I check the preview first.”', { source: 'Illustrative workflow scenario', caption: 'Review the output before you share it.' }, 'portrait and quote', 5, 'rise'],
    ['cta', 'payoff', ['Final CTA', 'Llamada a la acción', 'Opfordring til handling'], 'End on one clear action.', 'Ready to convert?', { action: 'Choose a file', caption: 'Open the converter to begin.' }, 'central action', 4, 'rise'],
    ['reaction', 'story', ['Facial reaction', 'Reacción facial', 'Ansigtsreaktion'], 'Read a change of expression in close-up.', 'Wait. That worked?', { caption: 'The parrot spots the converted file.' }, 'face close-up', 4, 'snap'],
    ['reveal', 'story', ['Object reveal', 'Revelación de objeto', 'Afsløring af objekt'], 'Give a single prop a motivated entrance.', 'The key', { caption: 'There was one more thing in the box.' }, 'isolated prop', 4, 'reveal'],
    ['dialogue', 'story', ['Call-and-response', 'Pregunta y respuesta', 'Spørgsmål og svar'], 'Stage an alternating eyeline and reply.', '“Ready?”   “Already.”', { caption: 'The second voice cuts in.' }, 'opposed characters', 5, 'sequence'],
    ['shoulder', 'story', ['Over-shoulder', 'Sobre el hombro', 'Over skulderen'], 'Place a foreground character against their point of view.', 'Look at the preview', { caption: 'Follow the parrot’s line of sight.' }, 'foreground to screen', 5, 'drift'],
    ['freeze', 'story', ['Punchline freeze', 'Remate congelado', 'Frossen pointe'], 'Land a joke with a snap and a held pose.', 'That was my cue.', { caption: 'Hold for the reaction.' }, 'face in graphic frame', 4, 'snap'],
    ['number', 'hook', ['Big-number hook', 'Gancho numérico', 'Tal som blikfang'], 'Lead with scale before the explanation.', 'Here is the count', { value: '03', unit: 'moves', source: 'Choose · Convert · Save', caption: 'The workflow at a glance.' }, 'central number', 4, 'snap'],
    ['steps', 'explain', ['Step diagram', 'Diagrama de pasos', 'Trindiagram'], 'Break a task into actionable instructions.', 'Make the switch', { item0: 'Open the tool', item1: 'Choose the output', item2: 'Check the file', caption: 'Follow each step in order.' }, 'staggered steps', 5, 'sequence'],
    ['corridor', 'suspense', ['Dark corridor', 'Pasillo oscuro', 'Mørk gang'], 'Establish depth and a distant point of interest.', 'Beyond the door', { caption: 'A line of light breaks the darkness.' }, 'vanishing point', 5, 'drift'],
    ['silhouette', 'suspense', ['Ominous silhouette', 'Silueta ominosa', 'Truende silhuet'], 'Hold on an unreadable figure.', 'Someone is there', { caption: 'The figure waits at the end of the hall.' }, 'figure against depth', 5, 'hold'],
    ['shadow', 'suspense', ['Shadow reveal', 'Revelación en la sombra', 'Afsløring i skyggen'], 'Let the light expose a hidden prop.', 'Something catches the light', { caption: 'A key appears at the edge of the beam.' }, 'beam and prop', 5, 'reveal'],
    ['spotlight', 'explain', ['Cinematic spotlight', 'Foco cinematográfico', 'Filmisk fokus'], 'One idea in large type beside a topic visual.', 'One clear idea', { eyebrow: '01 / 04', caption: 'One idea on each scene.' }, 'headline and visual', 6, 'rise']
  ];
  const translations = [[["Promesa inicial del vídeo",{"title":"Convierte con claridad","caption":"Empieza con el formato que ya tienes.","eyebrow":"EL FLUJO DE ARCHIVOS"}],["Indled videoen med et klart løfte",{"title":"Konvertér med overblik","caption":"Begynd med det format, du allerede har.","eyebrow":"ARBEJDET MED FILER"}]],
    [["Dato con medida y fuente",{"title":"Pasos para convertir un archivo","caption":"Elige, convierte y descarga.","unit":"pasos","source":"Fuente: demostración del proceso"}],["Vis en måling med kilde",{"title":"Trin til en konverteret fil","caption":"Vælg, konvertér og download.","unit":"trin","source":"Kilde: gennemgang af arbejdsgangen"}]],
    [["Secuencia ordenada de principio a fin",{"title":"De archivo a resultado","caption":"Tres decisiones en orden.","item0":"Elige un archivo","item1":"Selecciona un formato","item2":"Guarda el resultado"}],["Vis en sekvens fra start til slut",{"title":"Fra fil til resultat","caption":"Tre valg i rækkefølge.","item0":"Vælg en fil","item1":"Vælg format","item2":"Gem resultatet"}]],
    [["Lista de funciones junto a la imagen",{"title":"Controles de formato","caption":"Prepara el resultado para el siguiente paso.","item0":"Formatos habituales","item1":"Descarga el resultado"}],["Vis funktioner ved siden af billedet",{"title":"Formatvalg","caption":"Gør resultatet klar til næste trin.","item0":"Almindelige filtyper","item1":"Download resultatet"}]],
    [["Transformación visual en dos paneles",{"title":"Un archivo transformado","caption":"La misma información, lista para otra herramienta.","label0":"ANTES","label1":"DESPUÉS","item0":"Filas sin procesar","item1":"Registros estructurados"}],["Vis forandring i to felter",{"title":"En fil i ny form","caption":"De samme oplysninger til et andet værktøj.","label0":"FØR","label1":"EFTER","item0":"Rå rækker","item1":"Strukturerede poster"}]],
    [["Contrasta dos alternativas",{"title":"Elige el resultado","caption":"Elige la estructura que espera el destino.","item0":"Filas y columnas","item1":"Registros anidados"}],["Sammenlign to muligheder",{"title":"Vælg dit output","caption":"Vælg strukturen, som modtageren forventer.","item0":"Rækker og kolonner","item1":"Indlejrede poster"}]],
    [["Pausa con una cita atribuida",{"title":"«La forma sigue a la función».","caption":"Deja que la tarea determine el formato."}],["En pause med et navngivet citat",{"title":"»Form følger funktion.«","caption":"Lad opgaven bestemme formatet."}]],
    [["Diagrama con ramas y destinos",{"title":"Un origen, dos rutas","caption":"El destino determina la ruta.","item0":"Origen","item1":"Hoja de cálculo","item2":"Aplicación"}],["Diagram med forgreninger og mål",{"title":"Én kilde, to veje","caption":"Målet bestemmer vejen.","item0":"Kilde","item1":"Regneark","item2":"Program"}]],
    [["Interfaz de producto en primer plano",{"title":"Mira el resultado","caption":"Revisa la vista previa antes de compartir."}],["Vis produktets grænseflade",{"title":"Se resultatet","caption":"Kontrollér forhåndsvisningen, før du deler."}]],
    [["Hitos en orden cronológico",{"title":"La entrega","caption":"Tres momentos de una entrega.","item0":"Recopila","item1":"Revisa","item2":"Entrega"}],["Milepæle i kronologisk rækkefølge",{"title":"Overdragelsen","caption":"Tre punkter i en overdragelse.","item0":"Indsaml","item1":"Gennemgå","item2":"Aflevér"}]],
    [["Testimonio con retrato y atribución",{"title":"«Primero miro la vista previa».","caption":"Revisa el resultado antes de compartir.","source":"Ejemplo ilustrativo"}],["Udtalelse med portræt og afsender",{"title":"»Jeg tjekker forhåndsvisningen først.«","caption":"Gennemgå resultatet, før du deler.","source":"Eksempel på arbejdsgang"}]],
    [["Cierre con una acción clara",{"title":"¿Todo listo para convertir?","caption":"Abre el conversor para empezar.","action":"Elige un archivo"}],["Slut med en klar handling",{"title":"Klar til at konvertere?","caption":"Åbn konverteren for at begynde.","action":"Vælg en fil"}]],
    [["Primer plano de expresión y sorpresa",{"title":"Espera, ¿funcionó?","caption":"El loro ve el archivo convertido."}],["Nærbillede af en overrasket figur",{"title":"Vent, virkede det?","caption":"Papegøjen opdager den konverterede fil."}]],
    [["Aparición de un solo objeto",{"title":"La llave","caption":"Había algo más en la caja."}],["Afslør én rekvisit",{"title":"Nøglen","caption":"Der var én ting mere i æsken."}]],
    [["Turnos de diálogo y miradas",{"title":"«¿Listo?» «Ya está».","caption":"La segunda voz interrumpe."}],["Dialog med skiftende blik",{"title":"»Klar?« »Allerede.«","caption":"Den anden stemme bryder ind."}]],
    [["Encuadre desde detrás del personaje",{"title":"Mira la vista previa","caption":"Sigue la mirada del loro."}],["Billede bag figurens skulder",{"title":"Se forhåndsvisningen","caption":"Følg papegøjens blik."}]],
    [["Pausa en la reacción final",{"title":"Esa era mi señal.","caption":"Deja un momento para la reacción."}],["Hold den afsluttende reaktion",{"title":"Det var mit stikord.","caption":"Giv reaktionen et øjeblik."}]],
    [["Cifra grande como entrada",{"title":"Aquí va la cifra","caption":"El proceso de un vistazo.","unit":"pasos","source":"Elige, convierte y guarda"}],["Stort tal som indledning",{"title":"Her er tallet","caption":"Arbejdsgangen i ét blik.","unit":"trin","source":"Vælg, konvertér og gem"}]],
    [["Instrucciones paso a paso",{"title":"Haz el cambio","caption":"Sigue cada paso en orden.","item0":"Abre la herramienta","item1":"Elige el resultado","item2":"Revisa el archivo"}],["En vejledning trin for trin",{"title":"Skift format","caption":"Følg hvert trin i rækkefølge.","item0":"Åbn værktøjet","item1":"Vælg output","item2":"Kontrollér filen"}]],
    [["Perspectiva profunda y punto lejano",{"title":"Al otro lado de la puerta","caption":"Una línea de luz corta la oscuridad."}],["Dyb perspektiv og fjernt fokus",{"title":"På den anden side af døren","caption":"En stribe lys bryder mørket."}]],
    [["Figura amenazante en penumbra",{"title":"Hay alguien ahí","caption":"La figura espera al fondo del pasillo."}],["Truende figur i halvmørke",{"title":"Der er nogen","caption":"Figuren venter for enden af gangen."}]],
    [["Una luz descubre una pista",{"title":"Algo refleja la luz","caption":"Una llave aparece al borde del haz."}],["En lyskegle afslører et spor",{"title":"Noget fanger lyset","caption":"En nøgle dukker op i kanten af lyset."}]],
    [["Una idea en grande junto a un elemento visual",{"title":"Una idea clara","caption":"Una idea en cada escena.","eyebrow":"01 / 04"}],["Én idé i stor skrift ved siden af et motiv",{"title":"Én klar idé","caption":"Én idé i hver scene.","eyebrow":"01 / 04"}]]];
  const palettes = {
    hook: { background: '#102622', surface: '#233f35', shade: '#385448', ink: '#f2f4e7', accent: '#d0ed8e', muted: '#b4c8bc' },
    explain: { background: '#102423', surface: '#25403c', shade: '#39564e', ink: '#f2f4e7', accent: '#ade0ad', muted: '#b2c7bc' },
    proof: { background: '#192720', surface: '#2b4134', shade: '#394539', ink: '#fbf3e0', accent: '#efd382', muted: '#d0ceb3' },
    story: { background: '#234039', surface: '#30574c', shade: '#45645a', ink: '#fcf2de', accent: '#efcb74', muted: '#ccd6bf' },
    suspense: { background: '#121917', surface: '#233530', shade: '#3d5147', ink: '#f3eee0', accent: '#e6cc91', muted: '#b1b7a2' },
    payoff: { background: '#14312a', surface: '#28483f', shade: '#426052', ink: '#f5f5e7', accent: '#d8ef9c', muted: '#cbdbbd' }
  };
  const limits = { title: 120, caption: 144, value: 12, unit: 35, source: 90, eyebrow: 36, action: 40 };
  const limit = key => limits[key] || (key.startsWith('marker') ? 14 : 64);
  const clean = (value, max) => Array.from(value.normalize('NFC').replace(/[\u0000-\u001f\u007f]/g, ' ')).slice(0, max).join('');
  const hash = /^sha256:[a-f0-9]{64}$/;
  const variants = { '16:9': false, '9:16': true, '1:1': true };
  const roles = { hero: 'title', statistic: 'value', number: 'value', cta: 'action' };

  const entries = Object.freeze(rows.map(([id, purpose, names, description, title, defaults, focalRegion, holdSeconds, entrance], index) => {
    const nodes = compose(id, false);
    const text = nodes.filter(node => node.type === 'text');
    return Object.freeze({
      id, purpose, names: Object.freeze(names), description, translations: translations[index], focalRegion, holdSeconds, entrance,
      exit: 'hard cut', captionLane: Object.freeze([7, 86, 86, 12]),
      mobileBehavior: 'Reflow to a compact composition with a reserved bottom caption lane',
      focalNode: roles[id] || nodes.find(node => node.type === 'media')?.id || 'title',
      assetSlots: Object.freeze(nodes.filter(node => node.type === 'media').map(node => Object.freeze({ id: node.id, required: false, fallback: node.glyph }))),
      defaults: Object.freeze(Object.fromEntries(text.map(node => [node.id, node.id === 'title' ? title : defaults[node.id] ?? (node.id.startsWith('marker') ? '0' + (Number(node.id.at(-1)) + 1) : '')])))
    });
  }));
  const byId = new Map(entries.map(entry => [entry.id, entry]));
  const hex = /^#[0-9a-f]{6}$/i;
  const formats = ['PNG','JPEG','WEBP','AVIF','GIF','CSV','JSON'];
  function formatMismatch(data) {
    if (!data.observedFormat || !data.children.some(node => node.id === 'visual' && node.assetId)) return false;
    const title = data.children.find(node => node.id === 'title').value;
    const claims = title.match(/\b(?:PNG|JPE?G|WEBP|AVIF|GIF|CSV|JSON)\b/gi) || [];
    return claims.length > 0 && !claims.some(claim => claim.toUpperCase().replace(/^JPG$/, 'JPEG') === data.observedFormat);
  }

  const paletteKeys = ['background', 'surface', 'shade', 'ink', 'accent', 'muted'];

  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const keysAre = (value, allowed) => record(value) && Object.keys(value).every(key => allowed.includes(key));

  function create({ intent, content = {}, palette = {}, assets = {}, direction, sceneActions, diagram, chart, aspect = '16:9', durationFrames = 150, ...extra }) {
    const entry = byId.get(intent);
    if (!entry || (direction !== undefined && !Object.hasOwn(directions, direction)) || !Object.hasOwn(variants, aspect) || !Number.isInteger(durationFrames) || durationFrames < 1 || durationFrames > 18000) {
      throw new TypeError('Invalid shot intent, aspect or duration');
    }
    if (Object.keys(extra).length || !keysAre(content, Object.keys(entry.defaults)) ||
        !keysAre(assets, entry.assetSlots.map(slot => slot.id)) || !keysAre(palette, paletteKeys)) {
      throw new TypeError('Unsupported shot parameter');
    }
    if (sceneActions !== undefined && !root.StudioSceneActions?.validate(sceneActions,
      entry.assetSlots.map(slot=>slot.id),durationFrames)) throw new TypeError('Invalid scene actions');
    if (diagram !== undefined && !root.StudioDiagramLayout?.validate(diagram)) throw new TypeError('Invalid diagram');
    if (chart !== undefined && !root.StudioChartComponents?.validate(chart)) throw new TypeError('Invalid chart');
    const colors = {};
    for (const [index, key] of paletteKeys.entries()) {
      if (palette[key] !== undefined && !hex.test(palette[key])) throw new TypeError('Invalid palette color');
      colors[key] = palette[key] ?? directions[direction]?.colors[index] ?? palettes[entry.purpose][key];
    }
    const children = compose(intent, variants[aspect]).map(node => {
      if (node.type === 'text') {
        const value = Object.hasOwn(content, node.id) ? content[node.id] : entry.defaults[node.id];
        if (typeof value !== 'string' || Array.from(value.normalize('NFC')).length > limit(node.id)) throw new TypeError('Invalid shot copy');
        return { ...node, value: clean(value, limit(node.id)) };
      }
      if (node.type === 'media') {
        const assetId = assets[node.id] || null;
        if (Object.hasOwn(assets, node.id) && (typeof assets[node.id] !== 'string' || !hash.test(assetId))) throw new TypeError('Invalid shot asset reference');
        return { ...node, assetId, x: 0, y: 0, scale: 1 };
      }
      return node;
    });
    return { version, intent, aspect, durationFrames, palette: colors, children, ...(direction === undefined ? {} : {direction}),
      ...(sceneActions === undefined ? {} : {sceneActions}), ...(diagram === undefined ? {} : {diagram}),
      ...(chart === undefined ? {} : {chart}) };
  }

  function read(data) {
    if (!keysAre(data, ['version', 'intent', 'aspect', 'durationFrames', 'palette', 'children', 'direction', 'observedFormat', 'sceneActions', 'diagram', 'chart']) || data.version !== version ||
      (data.observedFormat !== undefined && (data.intent !== 'product' || !formats.includes(data.observedFormat))) ||
      (data.direction !== undefined && !Object.hasOwn(directions, data.direction)) || !byId.has(data.intent) || !Object.hasOwn(variants, data.aspect) ||
      !keysAre(data.palette, paletteKeys) || !Array.isArray(data.children) || !Number.isInteger(data.durationFrames) ||
      data.durationFrames < 1 || data.durationFrames > 18000) return null;
    const expected = compose(data.intent, variants[data.aspect]);
    if (data.children.length !== expected.length || !paletteKeys.every(key => typeof data.palette[key] === 'string' && hex.test(data.palette[key]))) return null;
    if (data.sceneActions !== undefined && !root.StudioSceneActions?.validate(data.sceneActions,
      expected.filter(node=>node.type==='media').map(node=>node.id), data.durationFrames)) return null;
    if (data.diagram !== undefined && !root.StudioDiagramLayout?.validate(data.diagram)) return null;
    if (data.chart !== undefined && !root.StudioChartComponents?.validate(data.chart)) return null;
    return expected.every((node, index) => {
      const child = data.children[index];
      const adjustable = { text: ['value'], shape: ['fill'], media: ['assetId', 'x', 'y', 'scale', 'treatment', 'atlas', 'visual', 'requiredMedia', 'modelStage', 'modelLight', 'modelRoughness', 'modelAction', 'modelMaterialOverrides', 'modelScene', 'sourceStartFrame'] }[node.type];
      if (!keysAre(child, [...Object.keys(node), ...adjustable]) || child.id !== node.id || child.type !== node.type) return false;
      if (node.type === 'text') return typeof child.value === 'string' && clean(child.value, limit(node.id)) === child.value;
      if (node.type === 'shape') return child.fill === undefined || typeof child.fill === 'string' && hex.test(child.fill);
      return (child.assetId === null || typeof child.assetId === 'string' && hash.test(child.assetId)) &&
        [child.x, child.y].every(value => Number.isFinite(value) && Math.abs(value) <= 20) &&
        Number.isFinite(child.scale) && child.scale >= .5 && child.scale <= 1.5 &&
        Number.isInteger(child.z) && child.z >= 0 && child.z <= 8 &&
        (child.treatment === undefined || root.StudioMediaPresenter?.valid(child.treatment)) &&
        (child.modelStage === undefined || root.StudioModelPoster?.validStage(child.modelStage)) &&
        (child.modelLight === undefined || root.StudioModelPoster?.validLighting(child.modelLight)) &&
        (child.modelRoughness === undefined || root.StudioModelPoster?.validRoughness(child.modelRoughness)) &&
        (child.modelAction === undefined || root.StudioModelPoster?.validAction(child.modelAction)) &&
        (child.modelMaterialOverrides === undefined || root.StudioModelPoster?.validMaterialOverrides(child.modelMaterialOverrides)) &&
        (child.modelScene === undefined || root.StudioModelPoster?.validModelScene(child.modelScene)) &&
        (child.sourceStartFrame === undefined || (child.assetId && Number.isInteger(child.sourceStartFrame) &&
          child.sourceStartFrame >= 0 && child.sourceStartFrame <= 180000)) &&
        (child.atlas === undefined || root.StudioPoseAtlas?.valid(child.atlas)) &&
        (child.visual === undefined || (!child.assetId && root.StudioProceduralCatalog?.reference(child.visual))) &&
        (child.requiredMedia === undefined || typeof child.requiredMedia === 'boolean');
    }) ? data : null;
  }

  root.StudioShotRegistry = { version, entries, create, read, limit, clean, directions, directionBox, formats, formatMismatch,
    directionPalette: id => Object.fromEntries(paletteKeys.map((key,index)=>[key,directions[id].colors[index]])),
    get: id => byId.get(id), layout: (id, aspect) => compose(id, variants[aspect]) };
  if (typeof module !== 'undefined') module.exports = root.StudioShotRegistry;
})(typeof window === 'undefined' ? globalThis : window);
