'use strict';

// Hand-written bundles in the shape a Kaggle job returns, one for each registry template.
// The script and the figures are fixtures, NOT AI output, and the pictures are flat placeholders
// tinted with the template's own palette. They prove the browser can load, narrate, draw, grade and
// export each template; they say nothing about how Qwen or SDXL would do on a real topic.
// Money figures are calculated here, never typed.
const fs = require('node:fs');
const path = require('node:path');
const { PNG } = require('pngjs');

const ROOT = path.resolve(__dirname, '..', '..');
const REGISTRY = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/js/creative-studio/toon/templates.json'), 'utf8'));

const PRINCIPAL = 1000, RATE = 0.10;
const simple = years => PRINCIPAL * (1 + RATE * years);
const compound = years => PRINCIPAL * (1 + RATE) ** years;
const cents = value => Math.round(value * 100) / 100;
const dollars = value => value.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2 });

/** The finance fixture's required figures, derived from principal, rate and years. */
const FINANCE = {
  principal: PRINCIPAL, rate: RATE,
  simple5: cents(simple(5)), compound5: cents(compound(5)), simple10: cents(simple(10)), compound10: cents(compound(10))
};

const DATA = {
  counter: () => ({ type: 'counter', title: 'Savings', subtitle: 'Hypothetical example: $1,000 at 10% a year', currency: 'USD', assumption: 'Compounded annually. No deposits, fees or taxes.',
    items: [{ label: 'Start', value: PRINCIPAL }, { label: 'After 5 years', value: FINANCE.compound5, note: 'Compound interest' }, { label: 'After 10 years', value: FINANCE.compound10, note: 'Compound interest' }] }),
  growth: () => ({ type: 'growth', title: 'Compound vs simple', subtitle: '$1,000 at 10% a year', currency: 'USD', names: ['Compound interest', 'Simple interest'],
    items: [{ label: 'Start', value: PRINCIPAL, plain: PRINCIPAL }, { label: '5 years', value: FINANCE.compound5, plain: FINANCE.simple5 }, { label: '10 years', value: FINANCE.compound10, plain: FINANCE.simple10 }],
    assumption: 'Hypothetical example. Interest paid once a year.' }),
  line: () => ({ type: 'line', title: 'Balance over time', subtitle: 'Compounded annually at 10%', currency: 'USD', unit: 'Balance (USD)', xLabel: 'Years', labels: ['0', '2', '4', '6', '8', '10'],
    series: [{ name: 'Compound', values: [0, 2, 4, 6, 8, 10].map(y => cents(compound(y))) }, { name: 'Simple', values: [0, 2, 4, 6, 8, 10].map(y => cents(simple(y))) }], assumption: 'Hypothetical example.' }),
  area: () => ({ type: 'area', title: 'Savings built up', currency: 'USD', labels: ['0', '2', '4', '6', '8', '10'], series: [{ name: 'Compound', values: [0, 2, 4, 6, 8, 10].map(y => cents(compound(y))) }] }),
  bars: () => ({ type: 'bars', title: 'Monthly spending', currency: 'USD', labels: ['Jan', 'Feb', 'Mar'], series: [{ name: 'Housing', values: [1200, 1200, 1200] }, { name: 'Food', values: [550, 600, 580] }] }),
  donut: () => ({ type: 'donut', title: 'Where the money goes', currency: 'USD', centre: '$3,000', items: [{ label: 'Housing', value: 1200 }, { label: 'Food', value: 600 }, { label: 'Savings', value: 450 }, { label: 'Other', value: 750 }] }),
  waterfall: () => ({ type: 'waterfall', title: 'Revenue to cash', currency: 'USD', items: [{ label: 'Revenue', value: 500000, kind: 'total' }, { label: 'Costs', value: -320000, kind: 'delta' }, { label: 'Tax', value: -45000, kind: 'delta' }, { label: 'Cash', value: 135000, kind: 'total' }] }),
  table: () => ({ type: 'table', title: 'Scenario table', columns: ['Year', 'Simple', 'Compound'], rows: [0, 5, 10].map(y => [String(y), '$' + dollars(cents(simple(y))), '$' + dollars(cents(compound(y)))]), highlight: 2 }),
  dashboard: () => ({ type: 'dashboard', title: 'Account snapshot', kpis: [{ label: 'Balance', value: '$' + dollars(FINANCE.compound10), delta: '+159%' }, { label: 'Interest earned', value: '$' + dollars(cents(FINANCE.compound10 - PRINCIPAL)) }, { label: 'Rate', value: '10%' }],
    labels: ['0', '2', '4', '6', '8', '10'], values: [0, 2, 4, 6, 8, 10].map(y => cents(compound(y))) }),
  moneyflow: () => ({ type: 'moneyflow', title: 'Where income goes', currency: 'USD', items: [{ label: 'Income', value: 3000 }, { label: 'Housing', value: 1200 }, { label: 'Food', value: 600 }, { label: 'Savings', value: 450 }, { label: 'Other', value: 750 }] }),
  split: () => ({ type: 'split', title: 'Two ways to earn interest', currency: 'USD', left: { title: 'Simple', items: [{ label: 'Year 5', value: FINANCE.simple5 }, { label: 'Year 10', value: FINANCE.simple10 }] },
    right: { title: 'Compound', items: [{ label: 'Year 5', value: FINANCE.compound5 }, { label: 'Year 10', value: FINANCE.compound10 }] } }),
  timeline: () => ({ type: 'timeline', title: 'Printing in Europe', scale: 'proportional', items: [{ label: '1440 Gutenberg develops movable type', note: 'Mainz', icon: 'gear' }, { label: '1455 The 42-line Bible is printed', icon: 'book' }, { label: '1500 Presses operate across Europe', icon: 'building' }] }),
  source: () => ({ type: 'source', title: 'What we know', cards: [{ kind: 'source', title: 'Interest is paid on the balance each year.', source: 'Example textbook', year: 2020, note: 'Definition' }, { kind: 'evidence', title: 'A balance of $1,000 at 10% is $1,100 after one year.', source: 'Calculated in code' }] }),
  equation: () => ({ type: 'equation', title: 'Solve x² − 5x + 6 = 0', steps: [{ math: 'x^{2} - 5x + 6 = 0', note: 'Start with the equation' }, { math: '(x - 2)(x - 3) = 0', note: 'Factor: 2 × 3 = 6 and 2 + 3 = 5' }, { math: 'x = 2 \\quad \\text{or} \\quad x = 3', note: 'Each factor can be zero' }], check: { math: '2^{2} - 5 \\cdot 2 + 6 = 0', note: 'Substitute x = 2' } }),
  plot: () => ({ type: 'plot', title: 'Where it crosses zero', fn: 'quadratic', params: [1, -5, 6], range: [-1, 6], points: [{ x: 2, label: 'x = 2' }, { x: 3, label: 'x = 3' }] }),
  code: () => ({ type: 'code', title: 'Binary search', lines: ['lo, hi = 0, len(a) - 1', 'while lo <= hi:', '    mid = (lo + hi) // 2', '    if a[mid] == target: return mid', '    if a[mid] < target: lo = mid + 1', '    else: hi = mid - 1'],
    trace: [{ line: 2, vars: { lo: 0, hi: 7, mid: 3 }, note: 'Middle of the range is index 3.' }, { line: 4, vars: { lo: 4, hi: 7, mid: 3 }, note: '7 < 11, so everything left of mid is excluded.' }] }),
  array: () => ({ type: 'array', title: 'Binary search for 11', array: [1, 3, 5, 7, 9, 11, 13, 15], target: 11, steps: [{ lo: 0, hi: 7, mid: 3, note: 'Compare 7 with 11. Too small.' }, { lo: 4, hi: 7, mid: 5, note: 'Compare 11 with 11. Found at index 5.' }] }),
  network: () => ({ type: 'network', title: 'A REST request', nodes: [{ id: 'c', label: 'Browser', kind: 'client' }, { id: 'g', label: 'API gateway', kind: 'gateway' }, { id: 's', label: 'Service', kind: 'service' }, { id: 'd', label: 'Database', kind: 'database' }],
    edges: [{ from: 'c', to: 'g' }, { from: 'g', to: 's' }, { from: 's', to: 'd' }], packets: [{ label: 'GET /users', path: ['c', 'g', 's', 'd'] }] }),
  map: () => ({ type: 'map', title: 'The Silk Road', route: ['Beijing', 'Tashkent', 'Tehran', 'Istanbul', 'Rome'], highlight: ['China', 'Iran'] }),
  anatomy: t => ({ type: 'anatomy', title: /^03B/.test(t?.id) ? 'Digestion' : /^13A/.test(t?.id) ? 'Breathing' : 'The heart',
    ...(/^03B/.test(t?.id) ? { flow: 'digestion', highlight: ['stomach'] } : /^13A/.test(t?.id) ? { flow: 'breathing', highlight: ['lungs'] } : { highlight: ['heart'], magnify: 'heart', flow: 'circulation' }) }),
  exploded: () => ({ type: 'exploded', title: 'Inside the engine', assembly: 'piston', highlight: ['piston'] }),
  cutaway: () => ({ type: 'cutaway', title: 'Inside the gearbox', assembly: 'gears' }),
  pose: () => ({ type: 'pose', title: 'The squat', sequence: ['stand', 'squat'], highlight: ['knee', 'hip'] }),
  flow: () => ({ type: 'flow', title: 'Step by step', items: [{ label: 'Start' }, { label: 'Do the work' }, { label: 'Check it' }, { label: 'Finish' }] }),
  cycle: () => ({ type: 'cycle', title: 'It repeats', items: [{ label: 'Plan' }, { label: 'Try' }, { label: 'Learn' }] }),
  compare: () => ({ type: 'compare', title: 'Two ways', items: [{ label: 'Option A' }, { label: 'Option B' }] }),
  title: () => ({ type: 'title', lines: ['Small changes', 'add up'], subtitle: 'Repeated every year' })
};

/** One spoken line for each scene type, saying what the scene shows. */
const SAY = {
  counter: `Start with ${dollars(PRINCIPAL)} dollars. After five years it becomes ${dollars(FINANCE.compound5)} dollars, and after ten years ${dollars(FINANCE.compound10)} dollars.`,
  growth: `With simple interest, ten years gives ${dollars(FINANCE.simple10)} dollars, but compound interest gives ${dollars(FINANCE.compound10)} dollars.`,
  line: 'The compound line bends upward because each year earns interest on the earlier interest.',
  area: 'The shaded area shows the balance building up year after year.',
  bars: 'Housing stays the same each month, while food spending moves a little.',
  donut: 'Of the three thousand dollars, housing takes the largest share, then other costs, food and savings.',
  waterfall: 'From five hundred thousand dollars of revenue, costs and tax leave one hundred thirty five thousand dollars in cash.',
  table: `At five years simple interest gives ${dollars(FINANCE.simple5)} dollars and compound gives ${dollars(FINANCE.compound5)} dollars.`,
  dashboard: 'This snapshot shows the balance, the interest earned and the rate in one place.',
  moneyflow: 'Income of three thousand dollars is split between housing, food, savings and other costs.',
  split: 'Side by side, compound interest pulls ahead of simple interest at both five and ten years.',
  timeline: 'Gutenberg developed movable type around 1440, and by 1500 presses operated across Europe.',
  source: 'The definition comes from a textbook, and the one year result is calculated here.',
  equation: 'Factor the equation, set each factor to zero, and check the answer by substituting back.',
  plot: 'The curve crosses zero at x equals 2 and x equals 3, matching the two solutions.',
  code: 'The code halves the search range on every step, so the middle index moves.',
  array: 'Compare the middle value with the target, then keep only the half that can still hold it.',
  network: 'A request travels from the browser through the gateway and service to the database.',
  map: 'Traders carried goods along this route from Beijing through Tashkent and Tehran to Istanbul and Rome.',
  anatomy: 'This simplified diagram shows where the organ sits and how the flow moves between organs.',
  exploded: 'Pulled apart, the engine cylinder shows the spark plug, head, block, piston, rod and crankshaft.',
  cutaway: 'Cut open, the gear train shows how the input gear turns the output gear.',
  pose: 'The figure moves from standing to a squat, and the highlighted joints are the knee and the hip.',
  flow: 'The work moves through four steps, one after the other.',
  cycle: 'The three steps repeat, and each round builds on the last.',
  compare: 'Two options are placed next to each other so the difference is easy to see.',
  title: 'Small changes, repeated, add up.'
};


/**
 * Sample subject for the domains that are not about money, so a nutrition fixture talks about food and
 * a history fixture about history. Each is made-up sample data and is labelled as such on screen.
 */
const THEMES = {
  '03': { title: 'Daily energy', unit: ' kcal', noun: 'energy', stages: ['Breakfast', 'Lunch', 'Dinner'], series: ['Week 1', 'Week 2'], a: [500, 700, 650], b: [450, 720, 600], parts: [['Carbohydrate', 50], ['Fat', 30], ['Protein', 20], ['Fibre', 10]], events: [['1912', 'Casimir Funk names vitamins'], ['1932', 'Vitamin C is isolated'], ['1990', 'Nutrition labels become common']] },
  '04': { title: 'Practice results', unit: ' points', noun: 'score', stages: ['Week 1', 'Week 2', 'Week 3'], series: ['Class A', 'Class B'], a: [52, 61, 74], b: [48, 55, 63], parts: [['Algebra', 40], ['Geometry', 30], ['Statistics', 20], ['Other', 10]], events: [['1637', 'Descartes links algebra and geometry'], ['1687', 'Newton publishes the Principia'], ['1900', 'Hilbert lists 23 problems']] },
  '05': { title: 'Energy use', unit: ' kWh', noun: 'electricity', stages: ['Morning', 'Afternoon', 'Evening'], series: ['Before', 'After'], a: [3, 2, 6], b: [2, 2, 4], parts: [['Heating', 45], ['Lighting', 15], ['Appliances', 30], ['Other', 10]], events: [['1882', 'First electric power station opens'], ['1913', 'Home refrigerators appear'], ['1950', 'Washing machines become common']] },
  '06': { title: 'Temperature test', unit: ' degrees', noun: 'temperature', stages: ['Start', 'Middle', 'End'], series: ['Sample A', 'Sample B'], a: [20, 45, 80], b: [20, 35, 60], parts: [['Nitrogen', 78], ['Oxygen', 21], ['Argon', 1], ['Other', 1]], events: [['1665', 'Hooke observes cells'], ['1859', 'Darwin publishes On the Origin of Species'], ['1953', 'The structure of DNA is described']] },
  '07': { title: 'Machine output', unit: ' units', noun: 'output', stages: ['Hour 1', 'Hour 2', 'Hour 3'], series: ['Line 1', 'Line 2'], a: [120, 240, 360], b: [100, 190, 300], parts: [['Cutting', 30], ['Assembly', 40], ['Testing', 20], ['Packing', 10]], events: [['1769', 'Watt patents a steam engine design'], ['1913', 'Ford introduces the moving assembly line'], ['1969', 'The first programmable controller is built']] },
  '08': { title: 'Requests per second', unit: ' req/s', noun: 'traffic', stages: ['Minute 1', 'Minute 2', 'Minute 3'], series: ['Server A', 'Server B'], a: [120, 480, 960], b: [100, 300, 600], parts: [['API', 40], ['Web', 30], ['Cache', 20], ['Other', 10]], events: [['1969', 'ARPANET sends its first message'], ['1991', 'The first web page goes online'], ['2006', 'Cloud computing services launch']] },
  '11': { title: 'Population', unit: ' thousand', noun: 'population', stages: ['1800', '1850', '1900'], series: ['City', 'Region'], a: [100, 250, 640], b: [400, 520, 800], parts: [['Farming', 60], ['Trade', 20], ['Craft', 15], ['Other', 5]], events: [['1440', 'Gutenberg develops movable type'], ['1455', 'The 42-line Bible is printed'], ['1500', 'Presses operate across Europe']] },
  '12': { title: 'Annual rainfall', unit: ' mm', noun: 'rainfall', stages: ['Spring', 'Summer', 'Autumn'], series: ['North', 'South'], a: [180, 90, 210], b: [120, 40, 140], parts: [['Forest', 40], ['Farmland', 30], ['Desert', 20], ['Water', 10]], events: [['1569', 'Mercator publishes his world map'], ['1859', 'The Suez Canal begins construction'], ['1972', 'Satellite imaging maps the whole Earth']] },
  '13': { title: 'Training load', unit: ' minutes', noun: 'training time', stages: ['Week 1', 'Week 2', 'Week 3'], series: ['Plan A', 'Plan B'], a: [90, 120, 150], b: [60, 90, 100], parts: [['Strength', 40], ['Cardio', 30], ['Mobility', 20], ['Rest', 10]], events: [['1896', 'The first modern Olympic Games'], ['1968', 'Aerobics is popularised'], ['1980', 'Heart rate monitors reach consumers']] },
  '14': { title: 'Sleep hours', unit: ' hours', noun: 'sleep', stages: ['Week 1', 'Week 2', 'Week 3'], series: ['Before', 'After'], a: [5, 6, 7], b: [5, 5, 6], parts: [['Deep sleep', 20], ['Light sleep', 50], ['REM', 25], ['Awake', 5]], events: [['1879', 'Wundt opens a psychology laboratory'], ['1953', 'REM sleep is described'], ['1990', 'Cognitive therapy spreads widely']] },
  '15': { title: 'Cases processed', unit: ' cases', noun: 'cases', stages: ['Q1', 'Q2', 'Q3'], series: ['Court A', 'Court B'], a: [200, 260, 310], b: [150, 190, 230], parts: [['Civil', 45], ['Criminal', 30], ['Family', 15], ['Other', 10]], events: [['1215', 'Magna Carta is sealed'], ['1791', 'The US Bill of Rights is ratified'], ['1948', 'The Universal Declaration of Human Rights']] },
  '16': { title: 'Cooking time', unit: ' minutes', noun: 'cooking time', stages: ['Prep', 'Cook', 'Rest'], series: ['Oven', 'Pan'], a: [10, 35, 10], b: [10, 15, 5], parts: [['Vegetables', 40], ['Grain', 30], ['Protein', 20], ['Sauce', 10]], events: [['1795', 'Nicolas Appert develops canning'], ['1947', 'The microwave oven is patented'], ['1970', 'Non-stick pans become common']] },
  '17': { title: 'Crop yield', unit: ' tonnes', noun: 'yield', stages: ['Year 1', 'Year 2', 'Year 3'], series: ['Field A', 'Field B'], a: [3, 4, 5], b: [2, 3, 3], parts: [['Wheat', 40], ['Maize', 30], ['Beans', 20], ['Fallow', 10]], events: [['1701', 'Jethro Tull invents the seed drill'], ['1840', 'Fertiliser use begins at scale'], ['1960', 'High-yield crops spread worldwide']] },
  '18': { title: 'Weekly visitors', unit: ' visits', noun: 'visits', stages: ['Week 1', 'Week 2', 'Week 3'], series: ['Campaign', 'Organic'], a: [800, 1200, 2100], b: [600, 650, 700], parts: [['Search', 40], ['Social', 30], ['Email', 20], ['Direct', 10]], events: [['1994', 'The first banner advertisement appears'], ['1998', 'Search advertising begins'], ['2004', 'Social networks grow quickly']] },
  '19': { title: 'Stars collected', unit: ' stars', noun: 'stars', stages: ['Monday', 'Tuesday', 'Wednesday'], series: ['Team Red', 'Team Blue'], a: [2, 5, 9], b: [3, 4, 6], parts: [['Reading', 40], ['Maths', 30], ['Art', 20], ['Music', 10]], events: [['1865', 'Alice in Wonderland is published'], ['1937', 'Snow White reaches cinemas'], ['1969', 'Sesame Street starts']] },
  '20': { title: 'Archive records', unit: ' records', noun: 'records', stages: ['1920', '1950', '1980'], series: ['Letters', 'Photographs'], a: [120, 340, 560], b: [40, 180, 420], parts: [['Letters', 45], ['Photographs', 30], ['Maps', 15], ['Other', 10]], events: [['1925', 'The first newsreel archive opens'], ['1948', 'Public records law is passed'], ['1990', 'Archives begin to be digitised']] }
};

/** Data and narration for a scene type in a themed (not money) domain. */
function themed(kind, th) {
  const total = th.a.reduce((x, y) => x + y, 0), up = (th.a[2] / th.a[0]).toFixed(1);
  const f = {
    counter: () => ({ type: 'counter', title: th.title, subtitle: 'Sample data', assumption: 'Made-up numbers for a demonstration.', unit: th.unit, items: th.stages.map((label, i) => ({ label, value: th.a[i] })) }),
    growth: () => ({ type: 'growth', title: th.title, subtitle: 'Sample data', names: th.series, unit: th.unit, items: th.stages.map((label, i) => ({ label, value: th.a[i], plain: th.b[i] })), assumption: 'Made-up numbers for a demonstration.' }),
    line: () => ({ type: 'line', title: th.title, subtitle: 'Sample data', unit: th.unit.trim(), xLabel: '', labels: th.stages, series: [{ name: th.series[0], values: th.a }, { name: th.series[1], values: th.b }], assumption: 'Made-up numbers for a demonstration.' }),
    area: () => ({ type: 'area', title: th.title, labels: th.stages, series: [{ name: th.series[0], values: th.a }] }),
    bars: () => ({ type: 'bars', title: th.title, labels: th.stages, series: [{ name: th.series[0], values: th.a }, { name: th.series[1], values: th.b }] }),
    donut: () => ({ type: 'donut', title: 'Share of the whole', centre: '100%', items: th.parts.map(([label, value]) => ({ label, value })) }),
    table: () => ({ type: 'table', title: th.title, columns: ['Stage', th.series[0], th.series[1]], rows: th.stages.map((label, i) => [label, String(th.a[i]), String(th.b[i])]), highlight: 2 }),
    split: () => ({ type: 'split', title: `${th.series[0]} and ${th.series[1]}`, left: { title: th.series[0], items: [{ label: th.stages[0], value: th.a[0] }, { label: th.stages[2], value: th.a[2] }] }, right: { title: th.series[1], items: [{ label: th.stages[0], value: th.b[0] }, { label: th.stages[2], value: th.b[2] }] }, unit: th.unit.trim() }),
    timeline: () => ({ type: 'timeline', title: 'Key dates', scale: 'proportional', items: th.events.map(([year, text], i) => ({ label: `${year} ${text}`, icon: ['book', 'flask', 'building'][i] })) }),
    source: () => ({ type: 'source', title: 'What we know', cards: [{ kind: 'source', title: `${th.events[0][1]}.`, source: 'Sample reference list', year: Number(th.events[0][0]) }, { kind: 'evidence', title: `${th.title} rises from ${th.a[0]} to ${th.a[2]}.`, source: 'Sample data' }] }),
    dashboard: () => ({ type: 'dashboard', title: th.title, kpis: [{ label: th.title, value: String(th.a[2]) }, { label: 'Change', value: `x${up}` }, { label: 'Total', value: String(total) }], labels: th.stages, values: th.a }),
    moneyflow: null, waterfall: null, flow: null, cycle: null, compare: null
  }[kind];
  return f ? f() : null;
}
const themedSay = (kind, th) => ({
  counter: `${th.title} goes from ${th.a[0]} at ${th.stages[0]} to ${th.a[2]} at ${th.stages[2]}.`,
  growth: `Both groups rise, but ${th.series[0]} reaches ${th.a[2]} while ${th.series[1]} reaches ${th.b[2]}.`,
  line: `The two lines show how ${th.noun} changes from one stage to the next.`,
  area: `The shaded area shows ${th.noun} building up across the stages.`,
  bars: `Each bar compares the two groups at one stage.`,
  donut: `The ring shows how the whole divides into ${th.parts.length} parts, with ${th.parts[0][0]} the largest.`,
  table: `The table lists the same figures, so each value can be read exactly.`,
  split: `Side by side, ${th.series[0]} and ${th.series[1]} start close and then move apart.`,
  timeline: `Three dates mark the story, from ${th.events[0][0]} to ${th.events[2][0]}.`,
  source: `The first card names a source, and the second is sample data from this demonstration.`,
  dashboard: `This snapshot puts the latest value, the change and the total in one place.`
}[kind]);

const MOODS_BY_POSITION = ['neutral', 'curious', 'default', 'default', 'default', 'default', 'default', 'default'];

function hex(colour) {
  return [1, 3, 5].map(i => parseInt(colour.slice(i, i + 2), 16));
}

/** A soft placeholder picture in the template's palette. Deliberately plain: it is not an SDXL image. */
function picture(design, seed) {
  const png = new PNG({ width: 384, height: 672 });
  const a = hex(design.bgTop), b = hex(design.surface), c = hex(design.primary);
  for (let y = 0; y < png.height; y++) {
    for (let x = 0; x < png.width; x++) {
      const i = (y * png.width + x) * 4, t = y / png.height;
      const ring = Math.hypot(x - 96 - seed * 60, y - 250) < 90 + seed * 12;
      for (let k = 0; k < 3; k++) png.data[i + k] = Math.round(ring ? c[k] * 0.55 + b[k] * 0.45 : a[k] * (1 - t) + b[k] * t);
      png.data[i + 3] = 255;
    }
  }
  return PNG.sync.write(png).toString('base64');
}

/** The scene types a template should show: its required ones, then preferred ones, at most four. */
const themeOf = template => THEMES[template.id.slice(0, 2)] || null;
const MONEY = ['02', '09', '10'];

function scenesFor(template) {
  const th = themeOf(template);
  const usable = [...new Set([...template.requires, ...template.sceneTypes.preferred])].filter(type => DATA[type] && (!th || themed(type, th) || ['equation', 'plot', 'code', 'array', 'network', 'title', 'flow', 'cycle', 'compare', 'map', 'anatomy', 'exploded', 'cutaway', 'pose'].includes(type)));
  return usable.slice(0, 4);
}

function bundleFor(template, grades) {
  const kinds = scenesFor(template);
  const design = template.design;
  const mood = (i, fallback) => {
    const wanted = MOODS_BY_POSITION[i] === 'default' ? template.look.defaultMood : MOODS_BY_POSITION[i];
    const name = template.look.allowedMoods.includes(wanted) ? wanted : fallback;
    return { mood: name, shot: 'medium', space: 'lower', grade: grades[template.id][name] };
  };
  const talking = template.characters === 'required';
  const narrator = talking ? 'Mia' : 'Narrator';
  const cast = talking
    ? [{ name: 'Mia', voice: 'female', voiceName: 'af_heart', hat: 'none', coat: 'blue' }, { name: 'Ben', voice: 'male', hat: 'cap', coat: 'yellow' }]
    : [{ name: narrator, voice: 'female', voiceName: 'af_heart', hat: 'none', coat: 'blue' }];
  const beats = [];
  // Characters talk in front of the picture; a narrator-only template shows the picture alone.
  const insert = (line, i) => beats.push(talking
    ? { speaker: i % 2 ? 'Ben' : 'Mia', line, scene: 'a calm illustrated background', image: `bg${i % 3}.png`, look: mood(i, template.look.defaultMood) }
    : { speaker: narrator, line, scene: 'a calm illustrated background', image: `bg${i % 3}.png`, kind: 'insert', narrated: true, look: mood(i, template.look.defaultMood) });
  const topic = template.name.en;
  insert(`This is a short explainer in the ${topic} style.`, 0);
  insert('The picture sets the mood, and the figures are drawn exactly from the data.', 1);
  kinds.forEach((kind, k) => {
    const th = themeOf(template), data = th && themed(kind, th) ? themed(kind, th) : DATA[kind](template);
    beats.push({ speaker: talking ? 'Mia' : narrator, line: th && themed(kind, th) ? themedSay(kind, th) : SAY[kind], scene: 'data scene', image: 'bg0.png', kind: 'diagram', narrated: true, diagram: data, look: mood(2 + k, template.look.defaultMood) });
    if (k === 1) insert('Notice how each step follows from the one before it.', 3 + k);
  });
  insert('That is the whole idea, in a few clear steps.', 7);
  insert(themeOf(template) ? 'These numbers are made up for a demonstration.' : 'These figures are a hypothetical example, not advice.', 8);
  return {
    stories: [{
      topic, title: topic, long: false, ambience: 'indoor',
      template: { id: template.id, version: template.version, narration: template.narrationMode, design, mood: true, quality: 'balanced', intensity: 'normal' },
      cast,
      beats
    }],
    files: { 'bg0.png': picture(design, 0), 'bg1.png': picture(design, 1), 'bg2.png': picture(design, 2) }
  };
}

module.exports = { ROOT, REGISTRY, FINANCE, DATA, SAY, THEMES, themed, themeOf, scenesFor, bundleFor };
