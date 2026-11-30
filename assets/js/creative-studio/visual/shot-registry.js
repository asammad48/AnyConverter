(function (root) {
  'use strict';

  const version = 1;
  const { compose } = root.StudioShotComponents || require('./shot-components/compositions');
  const rows = [
    ['hero', 'hook', ['Title hero', 'Portada', 'Forside'], 'Introduce one strong promise.', 'Convert with clarity', { eyebrow: 'THE FILE WORKFLOW', caption: 'Start with the format you already have.' }, 'left title / orbit', 4, 'drift'],
    ['statistic', 'proof', ['Statistic', 'Estadística', 'Statistik'], 'Put a measured result in context.', 'Steps to a converted file', { value: '3', unit: 'steps', source: 'Source: workflow walkthrough', caption: 'Choose, convert, download.' }, 'left metric', 5, 'rise'],
    ['process', 'explain', ['Process', 'Proceso', 'Proces'], 'Show a sequence from input to outcome.', 'From file to result', { item0: 'Choose a file', item1: 'Select a format', item2: 'Save the result', caption: 'Three decisions, in order.' }, 'ordered panels', 6, 'sequence'],
    ['feature', 'explain', ['Feature stack', 'Funciones', 'Funktioner'], 'Show capabilities next to the product visual.', 'Format controls', { item0: 'Common file types', item1: 'Download the result', caption: 'Keep the output ready for its next destination.' }, 'media flank', 6, 'drift'],
    ['before', 'proof', ['Before / after', 'Antes / después', 'Før / efter'], 'Show one transformation on two plates.', 'A file, transformed', { label0: 'BEFORE', label1: 'AFTER', item0: 'Raw rows', item1: 'Structured records', caption: 'The same information, ready for another tool.' }, 'paired plates', 5, 'sequence'],
    ['comparison', 'proof', ['Comparison', 'Comparación', 'Sammenligning'], 'Compare two options on equal footing.', 'Choose your output', { label0: 'CSV', label1: 'JSON', item0: 'Rows and columns', item1: 'Nested records', caption: 'Choose the structure the destination expects.' }, 'balanced columns', 5, 'rise'],
    ['quote', 'story', ['Quote', 'Cita', 'Citat'], 'Pause to give an attributed statement space.', '“Form follows function.”', { source: 'Louis Sullivan, 1896', caption: 'Let the job determine the format.' }, 'oversized quotation', 5, 'hold'],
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
    ['shadow', 'suspense', ['Shadow reveal', 'Revelación en la sombra', 'Afsløring i skyggen'], 'Let the light expose a hidden prop.', 'Something catches the light', { caption: 'A key appears at the edge of the beam.' }, 'beam and prop', 5, 'reveal']
  ];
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

  const entries = Object.freeze(rows.map(([id, purpose, names, description, title, defaults, focalRegion, holdSeconds, entrance]) => {
    const nodes = compose(id, false);
    const text = nodes.filter(node => node.type === 'text');
    return Object.freeze({
      id, purpose, names: Object.freeze(names), description, focalRegion, holdSeconds, entrance,
      exit: 'hard cut', captionLane: Object.freeze([7, 87, 86, 8]),
      mobileBehavior: 'Reflow to a compact composition with a reserved bottom caption lane',
      focalNode: roles[id] || nodes.find(node => node.type === 'media')?.id || 'title',
      assetSlots: Object.freeze(nodes.filter(node => node.type === 'media').map(node => Object.freeze({ id: node.id, required: false, fallback: node.glyph }))),
      defaults: Object.freeze(Object.fromEntries(text.map(node => [node.id, node.id === 'title' ? title : defaults[node.id] ?? (node.id.startsWith('marker') ? '0' + (Number(node.id.at(-1)) + 1) : '')])))
    });
  }));
  const byId = new Map(entries.map(entry => [entry.id, entry]));
  const hex = /^#[0-9a-f]{6}$/i;
  const paletteKeys = ['background', 'surface', 'shade', 'ink', 'accent', 'muted'];

  function create({ intent, content = {}, palette = {}, assets = {}, aspect = '16:9', durationFrames = 150 }) {
    const entry = byId.get(intent);
    if (!entry || !Object.hasOwn(variants, aspect) || !Number.isInteger(durationFrames) || durationFrames < 1 || durationFrames > 18000) {
      throw new TypeError('Invalid shot intent, aspect or duration');
    }
    const colors = {};
    for (const key of paletteKeys) {
      if (palette[key] !== undefined && !hex.test(palette[key])) throw new TypeError('Invalid palette color');
      colors[key] = palette[key] ?? palettes[entry.purpose][key];
    }
    const children = compose(intent, variants[aspect]).map(node => {
      if (node.type === 'text') {
        const value = content[node.id] ?? entry.defaults[node.id];
        if (typeof value !== 'string') throw new TypeError('Invalid shot copy');
        return { ...node, value: clean(value, limit(node.id)) };
      }
      if (node.type === 'media') {
        const assetId = assets[node.id] || null;
        if (assetId && !hash.test(assetId)) throw new TypeError('Invalid shot asset reference');
        return { ...node, assetId, x: 0, y: 0, scale: 1 };
      }
      return node;
    });
    return { version, intent, aspect, durationFrames, palette: colors, children };
  }

  function read(data) {
    if (data?.version !== version || !byId.has(data.intent) || !Object.hasOwn(variants, data.aspect) ||
      !data.palette || !Array.isArray(data.children) || !Number.isInteger(data.durationFrames) ||
      data.durationFrames < 1 || data.durationFrames > 18000) return null;
    const expected = compose(data.intent, variants[data.aspect]);
    if (data.children.length !== expected.length || !paletteKeys.every(key => typeof data.palette[key] === 'string' && hex.test(data.palette[key]))) return null;
    return expected.every((node, index) => {
      const child = data.children[index];
      if (!child || child.id !== node.id || child.type !== node.type) return false;
      if (node.type === 'text') return typeof child.value === 'string' && clean(child.value, limit(node.id)) === child.value;
      if (node.type === 'shape') return true;
      return (child.assetId === null || typeof child.assetId === 'string' && hash.test(child.assetId)) &&
        [child.x, child.y].every(value => Number.isFinite(value) && Math.abs(value) <= 20) &&
        Number.isFinite(child.scale) && child.scale >= .5 && child.scale <= 1.5 &&
        Number.isInteger(child.z) && child.z >= 0 && child.z <= 8;
    }) ? data : null;
  }

  root.StudioShotRegistry = { version, entries, create, read, limit, clean, get: id => byId.get(id), layout: (id, aspect) => compose(id, variants[aspect]) };
  if (typeof module !== 'undefined') module.exports = root.StudioShotRegistry;
})(typeof window === 'undefined' ? globalThis : window);
