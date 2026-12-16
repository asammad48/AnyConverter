'use strict';
/**
 * Dev-time generator (not part of the site): expands the compact domain packs below into
 * assets/js/creative-studio/toon/templates.json. Run: node scripts/build-template-registry.js
 * Every template inherits its domain's defaults and overrides what makes it different.
 */
const fs = require('fs');
const path = require('path');

const V = require('./template-visuals.js');
require('../assets/js/creative-studio/toon/geo.js');
const GEO = globalThis.StudioToonGeo;
const VERSION = 2;
const BASE_NEG = 'text, letters, numbers, words, watermark, signature, logo, blurry, distorted perspective, duplicate parts, extra limbs, deformed hands';
const SCENES = ['character', 'insert', 'flow', 'cycle', 'compare', 'growth', 'counter', 'line', 'area', 'bars', 'donut', 'waterfall', 'table', 'dashboard', 'moneyflow', 'split', 'timeline', 'source', 'equation', 'plot', 'code', 'array', 'network', 'title', 'map', 'anatomy', 'exploded', 'cutaway', 'pose'];

// t: [letter, slug, en, es, da, descEn, descEs, descDa, overrides]
const DOMAINS = [
  { n: 1, id: 'medical', en: 'Medical & Healthcare', es: 'Medicina y salud', da: 'Medicin og sundhed', critical: 'medical',
    rules: ['no-personal-diagnosis', 'no-dose-or-treatment-advice', 'no-invented-statistics', 'educational-disclaimer'],
    palette: ['#0b3c5d', '#d9eaf4', '#e5484d'], type: 'clean sans, calm weights', narrator: 'calm educational narrator', chars: 'none',
    sdxl: 'anatomically appropriate conceptual illustration, clean clinical environment, one relevant organ or structure, empty space for browser labels',
    negExtra: 'gore, invented labels, misleading anatomy, extra organs',
    t: [
      ['a', 'inside-human-body', 'Inside the Human Body', 'Dentro del cuerpo humano', 'Inde i menneskekroppen', 'Organs and body systems, from body to organ to cell.', 'Órganos y sistemas, del cuerpo al órgano y a la célula.', 'Organer og kropssystemer, fra krop til organ til celle.',
        { arc: ['question about the body', 'the organ', 'its parts', 'the process step by step', 'summary of the function'], preferred: ['flow', 'cycle', 'insert'], camera: 'zoom body to organ to cell' }],
      ['b', 'disease-mechanism', 'Disease Mechanism Explained', 'Mecanismo de una enfermedad', 'Sygdomsmekanisme forklaret', 'Normal function, the change, the mechanism and its consequences.', 'Función normal, el cambio, el mecanismo y sus consecuencias.', 'Normal funktion, ændringen, mekanismen og følgerne.',
        { arc: ['normal function', 'abnormal change', 'underlying mechanism', 'possible consequences', 'educational summary'], preferred: ['compare', 'flow', 'insert'], camera: 'split healthy versus affected' }],
      ['c', 'procedure-diagnostic', 'Medical Procedure and Diagnostic Explainer', 'Procedimiento y diagnóstico médico', 'Medicinsk procedure og diagnostik', 'Purpose, anatomy, procedure overview and the limits of a result.', 'Propósito, anatomía, procedimiento y límites del resultado.', 'Formål, anatomi, procedureoverblik og resultatets begrænsninger.',
        { arc: ['purpose', 'relevant anatomy', 'procedure overview', 'what a result may explain', 'limitations'], preferred: ['flow', 'compare', 'insert'], camera: 'steady with body-region highlight', rules: ['validated-anatomy-only'] }]
    ] },
  { n: 2, id: 'finance', en: 'Finance & Investment', es: 'Finanzas e inversión', da: 'Finans og investering', critical: 'financial',
    rules: ['figures-from-code', 'no-guaranteed-returns', 'hypothetical-vs-historical', 'jurisdiction-for-tax', 'arithmetic-verified'],
    palette: ['#0f2a43', '#f2b327', '#2ecc71'], type: 'bold numerals, strong hierarchy', narrator: 'single confident narrator', chars: 'none',
    sdxl: 'original clean financial illustration, professional composition, clear objects, controlled colours, large empty space for browser-rendered numbers',
    negExtra: 'fake banknote text, readable currency numbers, charts, graphs',
    t: [
      ['a', 'financial-motion-graphics', 'Financial Motion Graphics', 'Gráficos financieros animados', 'Finansiel motion graphics', 'Character-free counters, growing charts and a worked example.', 'Contadores, gráficos que crecen y un ejemplo resuelto, sin personajes.', 'Tællere, voksende diagrammer og et gennemregnet eksempel uden figurer.',
        { arc: ['financial question', 'concept', 'worked numerical example', 'visual comparison', 'practical implication', 'summary'], preferred: ['counter', 'growth', 'line', 'donut'], camera: 'slow push-in on numbers' }],
      ['b', 'financial-story-comparison', 'Financial Story and Comparison', 'Historia y comparación financiera', 'Finansiel historie og sammenligning', 'Two parallel scenarios with consistent balances.', 'Dos escenarios paralelos con saldos coherentes.', 'To parallelle scenarier med ensartede saldi.',
        { chars: 'optional', narrator: 'narrator with occasional characters', arc: ['decision', 'scenario A', 'scenario B', 'balances compared', 'lesson'], preferred: ['compare', 'growth', 'timeline', 'character'], camera: 'split-screen' }],
      ['c', 'financial-dashboard', 'Financial Dashboard and Analysis', 'Panel y análisis financiero', 'Finansielt dashboard og analyse', 'Charts and tables drawn by code from exact figures.', 'Gráficos y tablas dibujados por código con cifras exactas.', 'Diagrammer og tabeller tegnet af kode ud fra præcise tal.',
        { arc: ['question', 'definitions', 'figures on a dashboard', 'scenario comparison', 'risks and limits'], preferred: ['growth', 'line', 'donut', 'counter', 'compare'], camera: 'static dashboard with highlight pans' }]
    ] },
  { n: 3, id: 'nutrition', en: 'Nutrition & Diet', es: 'Nutrición y dieta', da: 'Ernæring og kost', critical: 'medical',
    rules: ['nutrient-values-from-source', 'no-personal-diet-prescription', 'no-exaggerated-health-claims', 'units-checked'],
    palette: ['#2f6f3e', '#fff4d6', '#f08a24'], type: 'rounded friendly sans', narrator: 'friendly educational narrator', chars: 'optional',
    sdxl: 'original flat food illustration, appetising colours, single clear food on a plain table, empty space for browser labels',
    negExtra: 'nutrition label text, brand packaging, unhealthy exaggeration',
    t: [
      ['a', 'food-nutrient-breakdown', 'Food and Nutrient Breakdown', 'Desglose de alimentos y nutrientes', 'Fødevarer og næringsstoffer', 'Calories, macros and vitamins with animated counters.', 'Calorías, macronutrientes y vitaminas con contadores animados.', 'Kalorier, makronæringsstoffer og vitaminer med animerede tællere.',
        { arc: ['the food', 'what it contains', 'portion', 'what each nutrient does', 'summary'], preferred: ['counter', 'donut', 'insert'], camera: 'close-up to card' }],
      ['b', 'journey-through-body', 'Journey Through the Body', 'Viaje por el cuerpo', 'Rejse gennem kroppen', 'From the plate through digestion to energy.', 'Del plato a la digestión y la energía.', 'Fra tallerkenen gennem fordøjelsen til energi.',
        { arc: ['food enters', 'digestion', 'absorption', 'transport', 'use as energy'], preferred: ['flow', 'cycle', 'insert'], camera: 'follow the food along the path' }],
      ['c', 'food-comparison-balanced', 'Food Comparison and Balanced Eating', 'Comparación de alimentos y equilibrio', 'Fødevaresammenligning og balance', 'Side-by-side foods per 100 grams and plate balance.', 'Alimentos lado a lado por 100 gramos y equilibrio del plato.', 'Fødevarer side om side pr. 100 gram og tallerkenbalance.',
        { arc: ['comparison question', 'food one', 'food two', 'per-100-gram numbers', 'balanced plate'], preferred: ['compare', 'donut', 'growth'], camera: 'split-screen' }]
    ] },
  { n: 4, id: 'school', en: 'School & Academic Education', es: 'Educación escolar y académica', da: 'Skole og uddannelse', critical: 'math',
    rules: ['every-calculation-verified', 'formulas-from-code', 'definitions-before-use'],
    palette: ['#1d3b2f', '#f4f1de', '#ffd166'], type: 'chalk hand style, clear sizes', narrator: 'teacher-style narrator', chars: 'optional',
    sdxl: 'original blackboard classroom scene, empty board, warm light, wide empty space for browser-drawn writing',
    negExtra: 'writing on the board, formulas, equations, symbols',
    t: [
      ['a', 'blackboard-classroom', 'Animated Blackboard Classroom', 'Pizarra animada', 'Animeret tavleundervisning', 'Progressive writing, keywords and a summary card.', 'Escritura progresiva, palabras clave y tarjeta resumen.', 'Gradvis skrivning, nøgleord og opsummeringskort.',
        { arc: ['topic', 'definition', 'example', 'common mistake', 'summary'], preferred: ['flow', 'compare', 'character'], camera: 'board-wide with highlight' }],
      ['b', 'mathematics-visualizer', 'Mathematics Visualizer', 'Visualizador de matemáticas', 'Matematikvisualisering', 'Equations and step-by-step solutions drawn by code.', 'Ecuaciones y soluciones paso a paso dibujadas por código.', 'Ligninger og trin-for-trin-løsninger tegnet af kode.',
        { chars: 'none', arc: ['problem', 'method', 'steps', 'check the answer', 'summary'], preferred: ['equation', 'line', 'flow'], camera: 'static with step highlight' }],
      ['c', 'scientific-classroom', 'Scientific Classroom and Experiments', 'Aula de ciencias y experimentos', 'Naturfagsklasse og eksperimenter', 'Apparatus, forces and a conceptual experiment sequence.', 'Aparatos, fuerzas y una secuencia experimental conceptual.', 'Apparater, kræfter og en konceptuel eksperimentsekvens.',
        { arc: ['question', 'apparatus', 'what happens', 'why', 'summary'], preferred: ['flow', 'cycle', 'insert', 'compare'], camera: 'steady with arrows', rules: ['conceptual-not-footage'] }]
    ] },
  { n: 5, id: 'home', en: 'Home & Lifestyle', es: 'Hogar y estilo de vida', da: 'Hjem og livsstil', critical: 'safety',
    rules: ['no-hazardous-repair-steps', 'consistent-room-geometry'],
    palette: ['#5b4636', '#f6efe6', '#7fb069'], type: 'warm rounded sans', narrator: 'friendly narrator', chars: 'optional',
    sdxl: 'original flat interior illustration, same room layout, tidy composition, empty space for labels',
    negExtra: 'brand names, readable labels, clutter',
    t: [
      ['a', 'before-after-transformation', 'Before and After Transformation', 'Transformación antes y después', 'Før og efter', 'Same room, before and after.', 'La misma habitación, antes y después.', 'Samme rum, før og efter.',
        { arc: ['the problem room', 'plan', 'changes', 'the result', 'tips'], preferred: ['compare', 'flow', 'insert'], camera: 'locked frame, wipe between states' }],
      ['b', 'home-process-maintenance', 'Home Process and Maintenance', 'Procesos y mantenimiento del hogar', 'Hjemmeprocesser og vedligehold', 'Cleaning and upkeep as clear steps.', 'Limpieza y mantenimiento en pasos claros.', 'Rengøring og vedligehold i klare trin.',
        { arc: ['the task', 'tools', 'steps', 'result', 'upkeep'], preferred: ['flow', 'insert', 'cycle'], camera: 'close on each step' }],
      ['c', 'how-things-work-home', 'How Things Work at Home', 'Cómo funcionan las cosas en casa', 'Sådan virker ting derhjemme', 'Simple cutaways with energy and water flow.', 'Cortes simples con flujo de energía y agua.', 'Enkle snit med energi- og vandstrøm.',
        { arc: ['what it does', 'main parts', 'the cycle', 'efficiency', 'summary'], preferred: ['cycle', 'flow', 'insert'], camera: 'cutaway reveal', chars: 'none', rules: ['no-electrical-gas-structural-repair'] }]
    ] },
  { n: 6, id: 'science', en: 'Science & Research', es: 'Ciencia e investigación', da: 'Videnskab og forskning', critical: 'scientific',
    rules: ['established-vs-hypothesis', 'models-vs-measurements', 'figures-from-source'],
    palette: ['#10172a', '#7bdff2', '#f7b267'], type: 'clean sans, thin lines', narrator: 'measured narrator', chars: 'none',
    sdxl: 'original scientific illustration, clear single subject, controlled lighting, empty space for browser labels',
    negExtra: 'fake equations, invented diagrams',
    t: [
      ['a', 'micro-to-macro', 'Micro-to-Macro Science', 'Ciencia de lo micro a lo macro', 'Fra mikro til makro', 'Progressive scale changes.', 'Cambios de escala progresivos.', 'Gradvise skalaskift.',
        { arc: ['everyday scale', 'zoom in', 'smaller structure', 'smallest scale', 'zoom back out'], preferred: ['insert', 'flow', 'timeline'], camera: 'continuous scale zoom' }],
      ['b', 'scientific-mechanism', 'Scientific Mechanism Animation', 'Animación de un mecanismo científico', 'Videnskabelig mekanisme', 'Cause and effect with vectors and particles.', 'Causa y efecto con vectores y partículas.', 'Årsag og virkning med vektorer og partikler.',
        { arc: ['phenomenon', 'ingredients', 'cause', 'effect', 'summary'], preferred: ['flow', 'cycle', 'line', 'compare'], camera: 'steady with arrows' }],
      ['c', 'discovery-documentary', 'Scientific Discovery Documentary', 'Documental de descubrimiento científico', 'Videnskabelig opdagelsesdokumentar', 'Question, evidence, significance and limits.', 'Pregunta, evidencia, importancia y límites.', 'Spørgsmål, evidens, betydning og begrænsninger.',
        { arc: ['question', 'context', 'discovery', 'evidence', 'significance', 'limitations'], preferred: ['timeline', 'line', 'insert', 'compare'], camera: 'slow cinematic pans', narrator: 'documentary narrator' }]
    ] },
  { n: 7, id: 'engineering', en: 'Engineering & Technology', es: 'Ingeniería y tecnología', da: 'Ingeniørvidenskab og teknologi', critical: 'engineering',
    rules: ['components-named-consistently', 'no-generated-technical-claims', 'layered-2d-not-3d'],
    palette: ['#1b263b', '#e0e1dd', '#ff9f1c'], type: 'technical sans, label caps', narrator: 'clear technical narrator', chars: 'none',
    sdxl: 'original technical illustration, clearly separated components, consistent side perspective, plain background, empty space for labels',
    negExtra: 'invented part labels, duplicate components, brand logos',
    t: [
      ['a', 'technical-cutaway', 'Technical Cutaway', 'Corte técnico', 'Teknisk snit', 'Exterior, cross-section and internal flow.', 'Exterior, sección y flujo interno.', 'Ydre, tværsnit og indre strøm.',
        { arc: ['what it is', 'exterior', 'cross-section', 'internal flow', 'summary'], preferred: ['insert', 'flow', 'cycle'], camera: 'push into the cutaway' }],
      ['b', 'exploded-assembly', 'Exploded View and Assembly', 'Vista explosionada y montaje', 'Eksplosionstegning og samling', 'Layered 2D parts separating and assembling.', 'Piezas 2D en capas que se separan y montan.', 'Lagdelte 2D-dele, der adskilles og samles.',
        { arc: ['assembled', 'parts separate', 'each part', 'assembly order', 'summary'], preferred: ['flow', 'insert', 'compare'], camera: 'locked with part highlight' }],
      ['c', 'process-system-flow', 'Engineering Process and System Flow', 'Proceso de ingeniería y flujo del sistema', 'Ingeniørproces og systemflow', 'Inputs, equipment, outputs and flows.', 'Entradas, equipos, salidas y flujos.', 'Input, udstyr, output og strømme.',
        { arc: ['purpose', 'inputs', 'stages', 'outputs', 'summary'], preferred: ['flow', 'cycle', 'line', 'counter'], camera: 'left-to-right follow' }]
    ] },
  { n: 8, id: 'computer-science', en: 'Computer Science & AI', es: 'Informática e IA', da: 'Datalogi og AI', critical: 'technical',
    rules: ['code-outputs-verified', 'ai-not-oversimplified-as-exact'],
    palette: ['#0d1117', '#58a6ff', '#3fb950'], type: 'monospace for code, sans for titles', narrator: 'clear narrator', chars: 'none',
    sdxl: 'original minimal tech illustration, dark clean background, simple devices, empty space for browser-drawn code and labels',
    negExtra: 'readable code, screen text, logos',
    t: [
      ['a', 'system-architecture', 'Animated System Architecture', 'Arquitectura de sistemas animada', 'Animeret systemarkitektur', 'Requests travelling through components.', 'Peticiones que recorren los componentes.', 'Forespørgsler gennem komponenter.',
        { arc: ['the problem', 'components', 'one request travels', 'what can go wrong', 'summary'], preferred: ['flow', 'cycle', 'compare'], camera: 'left-to-right follow' }],
      ['b', 'code-algorithm', 'Code and Algorithm Explainer', 'Explicador de código y algoritmos', 'Kode- og algoritmeforklaring', 'Highlighted lines and variable values.', 'Líneas resaltadas y valores de variables.', 'Fremhævede linjer og variabelværdier.',
        { arc: ['problem', 'idea', 'code walk-through', 'trace with values', 'cost and summary'], preferred: ['equation', 'flow', 'compare'], camera: 'static with line highlight' }],
      ['c', 'ai-visualizer', 'Artificial Intelligence Visualizer', 'Visualizador de inteligencia artificial', 'AI-visualisering', 'Layers, training and loss curves, simplified honestly.', 'Capas, entrenamiento y curvas de pérdida, simplificado con honestidad.', 'Lag, træning og tabskurver, forenklet ærligt.',
        { arc: ['task', 'inputs and outputs', 'layers', 'learning', 'limits of the picture'], preferred: ['flow', 'line', 'cycle'], camera: 'steady with highlight' }]
    ] },
  { n: 9, id: 'business', en: 'Business & Entrepreneurship', es: 'Negocios y emprendimiento', da: 'Business og iværksætteri', critical: 'general',
    rules: ['no-invented-company-results', 'illustrative-numbers-labelled'],
    palette: ['#14213d', '#fca311', '#e5e5e5'], type: 'confident sans', narrator: 'concise narrator', chars: 'optional',
    sdxl: 'original flat business illustration, simple office or market, clean composition, empty space for labels',
    negExtra: 'company logos, readable signs',
    t: [
      ['a', 'business-case-study', 'Business Case Study', 'Caso de estudio empresarial', 'Virksomhedscase', 'Context, problem, model, decisions, lessons.', 'Contexto, problema, modelo, decisiones y lecciones.', 'Kontekst, problem, model, beslutninger og læring.',
        { arc: ['company context', 'problem', 'business model', 'decisions', 'results', 'lessons'], preferred: ['timeline', 'compare', 'flow'], camera: 'timeline pan', rules: ['source-cards-required'] }],
      ['b', 'business-model-visualization', 'Business Model Visualization', 'Visualización de modelo de negocio', 'Forretningsmodel visualiseret', 'Customers, value and revenue flows.', 'Clientes, valor y flujos de ingresos.', 'Kunder, værdi og indtægtsstrømme.',
        { arc: ['customer', 'value', 'revenue', 'costs', 'summary'], preferred: ['flow', 'cycle', 'donut'], camera: 'steady with highlight' }],
      ['c', 'operations-management', 'Operations and Management', 'Operaciones y gestión', 'Drift og ledelse', 'Processes, supply chains and bottlenecks.', 'Procesos, cadenas de suministro y cuellos de botella.', 'Processer, forsyningskæder og flaskehalse.',
        { arc: ['goal', 'process', 'bottleneck', 'improvement', 'metrics'], preferred: ['flow', 'cycle', 'counter'], camera: 'left-to-right follow' }]
    ] },
  { n: 10, id: 'economics', en: 'Economics', es: 'Economía', da: 'Økonomi', critical: 'financial',
    rules: ['dated-sourced-or-hypothetical', 'models-vs-measured', 'figures-from-code'],
    palette: ['#1a2238', '#9daaf2', '#ff6a3d'], type: 'editorial sans', narrator: 'measured narrator', chars: 'none',
    sdxl: 'original editorial economic illustration, simple symbolic objects, empty space for browser charts',
    negExtra: 'chart text, readable numbers, flags with text',
    t: [
      ['a', 'macro-data-explainer', 'Macroeconomic Data Explainer', 'Explicador de datos macroeconómicos', 'Makroøkonomiske data forklaret', 'Dated, sourced figures or clearly hypothetical ones.', 'Cifras fechadas y con fuente, o claramente hipotéticas.', 'Daterede tal med kilde, eller tydeligt hypotetiske.',
        { arc: ['question', 'indicator defined', 'data over time', 'comparison', 'what it does not show'], preferred: ['line', 'growth', 'counter', 'compare'], camera: 'chart reveal' }],
      ['b', 'economic-mechanism', 'Economic Mechanism', 'Mecanismo económico', 'Økonomisk mekanisme', 'Cause-and-effect chains and money flows.', 'Cadenas de causa y efecto y flujos de dinero.', 'Årsagskæder og pengestrømme.',
        { arc: ['question', 'actors', 'cause', 'effects', 'summary'], preferred: ['flow', 'cycle', 'line', 'compare'], camera: 'steady with highlight' }],
      ['c', 'global-economy-trade', 'Global Economy and Trade', 'Economía global y comercio', 'Global økonomi og handel', 'Trade flows and country comparisons.', 'Flujos comerciales y comparaciones entre países.', 'Handelsstrømme og landesammenligninger.',
        { arc: ['question', 'who trades', 'what moves', 'effects', 'model vs measured'], preferred: ['flow', 'compare', 'growth'], camera: 'map-style pan' }]
    ] },
  { n: 11, id: 'history', en: 'History & Civilization', es: 'Historia y civilización', da: 'Historie og civilisation', critical: 'history',
    rules: ['dates-verified-from-source', 'no-fabricated-quotes', 'label-reconstructions', 'no-invented-borders'],
    palette: ['#3d2c1e', '#e9d8a6', '#bb3e03'], type: 'serif headings', narrator: 'documentary narrator', chars: 'none',
    sdxl: 'original period-consistent illustration, painterly flat style, controlled lighting, empty space for browser labels',
    negExtra: 'modern objects, invented inscriptions, maps with text',
    t: [
      ['a', 'historical-timeline', 'Animated Historical Timeline', 'Línea de tiempo histórica animada', 'Animeret historisk tidslinje', 'Dates and events appearing in order.', 'Fechas y eventos en orden.', 'Datoer og begivenheder i rækkefølge.',
        { arc: ['why it matters', 'background', 'events in order', 'turning point', 'legacy'], preferred: ['timeline', 'insert', 'compare'], camera: 'timeline pan' }],
      ['b', 'civilization-maps', 'Civilization and Historical Maps', 'Civilizaciones y mapas históricos', 'Civilisationer og historiske kort', 'Verified places and routes, never invented borders.', 'Lugares y rutas verificados, nunca fronteras inventadas.', 'Verificerede steder og ruter, aldrig opfundne grænser.',
        { arc: ['region', 'cities', 'routes', 'change over time', 'legacy'], preferred: ['flow', 'timeline', 'insert'], camera: 'map zoom' }],
      ['c', 'historical-story', 'Historical Story and Reconstruction', 'Historia y reconstrucción', 'Historisk fortælling og rekonstruktion', 'Labelled reconstructions of a period.', 'Reconstrucciones etiquetadas de una época.', 'Mærkede rekonstruktioner af en periode.',
        { chars: 'optional', arc: ['scene', 'people and place', 'event', 'consequence', 'what is known'], preferred: ['insert', 'timeline', 'character'], camera: 'cinematic slow pans' }]
    ] },
  { n: 12, id: 'geography', en: 'Geography & Travel', es: 'Geografía y viajes', da: 'Geografi og rejser', critical: 'general',
    rules: ['place-facts-from-source', 'generated-images-not-photos'],
    palette: ['#0b525b', '#f1faee', '#e76f51'], type: 'friendly sans', narrator: 'curious narrator', chars: 'none',
    sdxl: 'original illustrated landscape, clear terrain layers, plain sky, empty space for browser labels',
    negExtra: 'map labels, place names, flags',
    t: [
      ['a', 'map-explainer', 'Animated Map Explainer', 'Mapa animado', 'Animeret kortforklaring', 'Highlighted places and routes.', 'Lugares y rutas resaltados.', 'Fremhævede steder og ruter.',
        { arc: ['where', 'places', 'routes', 'distances', 'summary'], preferred: ['flow', 'compare', 'counter'], camera: 'map zoom' }],
      ['b', 'natural-geography', 'Natural Geography', 'Geografía natural', 'Naturgeografi', 'Terrain, climate and water.', 'Relieve, clima y agua.', 'Terræn, klima og vand.',
        { arc: ['feature', 'layers', 'process', 'result', 'summary'], preferred: ['cycle', 'flow', 'insert', 'line'], camera: 'cross-section reveal' }],
      ['c', 'travel-documentary', 'Travel and Destination Documentary', 'Documental de viajes y destinos', 'Rejse- og destinationsdokumentar', 'Illustrated journeys, labelled as illustrations.', 'Viajes ilustrados, etiquetados como ilustraciones.', 'Illustrerede rejser, mærket som illustrationer.',
        { arc: ['arrival', 'landscape', 'culture', 'route', 'closing'], preferred: ['insert', 'timeline', 'flow'], camera: 'slow cinematic pans' }]
    ] },
  { n: 13, id: 'fitness', en: 'Fitness & Exercise', es: 'Fitness y ejercicio', da: 'Fitness og motion', critical: 'medical',
    rules: ['no-personal-prescription', 'no-unsafe-technique', 'no-guaranteed-outcomes', 'no-fake-exercise-demo'],
    palette: ['#222831', '#00adb5', '#ff5722'], type: 'bold condensed sans', narrator: 'energetic narrator', chars: 'optional',
    sdxl: 'original flat silhouette illustration, neutral body outline, plain studio background, empty space for labels',
    negExtra: 'bodybuilder exaggeration, nudity, readable text',
    t: [
      ['a', 'muscle-anatomy', 'Muscle Anatomy', 'Anatomía muscular', 'Muskelanatomi', 'Highlighted muscle groups and joints.', 'Grupos musculares y articulaciones resaltados.', 'Fremhævede muskelgrupper og led.',
        { arc: ['movement', 'muscles', 'joints', 'how they work together', 'summary'], preferred: ['insert', 'flow', 'compare'], camera: 'body-region highlight' }],
      ['b', 'exercise-mechanics', 'Movement and Exercise Mechanics', 'Mecánica del movimiento y ejercicio', 'Bevægelse og øvelsesmekanik', 'Phases, joint angles and arrows, never a fake demo.', 'Fases, ángulos y flechas, nunca una demostración falsa.', 'Faser, ledvinkler og pile, aldrig en falsk demo.',
        { arc: ['movement', 'phases', 'joints', 'muscles', 'summary'], preferred: ['flow', 'cycle', 'compare'], camera: 'steady with arrows' }],
      ['c', 'fitness-concepts', 'Fitness Concept Explainer', 'Explicador de conceptos de fitness', 'Fitnesskoncepter forklaret', 'Principles with timelines and comparisons.', 'Principios con líneas de tiempo y comparaciones.', 'Principper med tidslinjer og sammenligninger.',
        { arc: ['question', 'principle', 'example', 'comparison', 'limits'], preferred: ['line', 'compare', 'timeline', 'counter'], camera: 'chart reveal' }]
    ] },
  { n: 14, id: 'psychology', en: 'Psychology & Human Behaviour', es: 'Psicología y comportamiento', da: 'Psykologi og adfærd', critical: 'general',
    rules: ['evidence-vs-illustration', 'no-individual-diagnosis', 'models-not-universal'],
    palette: ['#3a2e5f', '#f4d6cc', '#ffb703'], type: 'soft rounded sans', narrator: 'warm narrator', chars: 'optional',
    sdxl: 'original soft flat illustration, everyday setting, expressive but simple scene, empty space for thought bubbles',
    negExtra: 'clinical imagery, readable text',
    t: [
      ['a', 'behavioural-story', 'Behavioural Story', 'Historia de comportamiento', 'Adfærdshistorie', 'A situation, a decision, its consequence.', 'Una situación, una decisión y su consecuencia.', 'En situation, en beslutning og dens konsekvens.',
        { chars: 'required', arc: ['situation', 'decision', 'consequence', 'alternative', 'takeaway'], preferred: ['character', 'compare', 'flow'], camera: 'character-driven' }],
      ['b', 'psychology-concept', 'Psychological Concept Visualization', 'Visualización de un concepto psicológico', 'Psykologisk begreb visualiseret', 'Thought bubbles, models and decision trees.', 'Burbujas de pensamiento, modelos y árboles de decisión.', 'Tankebobler, modeller og beslutningstræer.',
        { arc: ['question', 'concept', 'illustration', 'evidence', 'limits'], preferred: ['flow', 'compare', 'cycle'], camera: 'steady with highlight' }],
      ['c', 'habit-process', 'Habit and Behavioural Process', 'Hábito y proceso conductual', 'Vane og adfærdsproces', 'Habit loops, triggers and rewards.', 'Bucles de hábito, desencadenantes y recompensas.', 'Vanesløjfer, triggere og belønninger.',
        { arc: ['everyday example', 'trigger', 'action', 'reward', 'changing it'], preferred: ['cycle', 'timeline', 'compare'], camera: 'loop follow' }]
    ] },
  { n: 15, id: 'law', en: 'Law & Government', es: 'Derecho y gobierno', da: 'Jura og forvaltning', critical: 'legal',
    rules: ['jurisdiction-and-date-required', 'no-invented-laws-or-deadlines', 'not-legal-advice'],
    palette: ['#1f2a44', '#c9ada7', '#d4a373'], type: 'serif headings, calm', narrator: 'neutral narrator', chars: 'none',
    sdxl: 'original neutral flat illustration, symbolic scales or building silhouette, empty space for labels',
    negExtra: 'real seals, real officials, readable documents',
    t: [
      ['a', 'legal-concept', 'Legal Concept Explained', 'Concepto jurídico explicado', 'Juridisk begreb forklaret', 'A concept with a conceptual example.', 'Un concepto con un ejemplo conceptual.', 'Et begreb med et konceptuelt eksempel.',
        { arc: ['question', 'definition', 'example', 'rights and responsibilities', 'general-education note'], preferred: ['compare', 'flow', 'insert'], camera: 'steady' }],
      ['b', 'government-structure', 'Government and Institutional Structure', 'Estructura de gobierno e instituciones', 'Regerings- og institutionsstruktur', 'Hierarchies and branches.', 'Jerarquías y poderes.', 'Hierarkier og magtgrene.',
        { arc: ['why it exists', 'branches', 'relationships', 'checks', 'summary'], preferred: ['flow', 'cycle', 'compare'], camera: 'top-down reveal' }],
      ['c', 'legal-process', 'Legal and Administrative Process', 'Proceso legal y administrativo', 'Juridisk og administrativ proces', 'Stages of a procedure in one jurisdiction.', 'Etapas de un procedimiento en una jurisdicción.', 'Faser i en procedure i én jurisdiktion.',
        { arc: ['jurisdiction and date', 'start', 'stages', 'outcomes', 'general-education note'], preferred: ['flow', 'timeline', 'compare'], camera: 'left-to-right follow' }]
    ] },
  { n: 16, id: 'cooking', en: 'Cooking & Food', es: 'Cocina y alimentos', da: 'Madlavning og mad', critical: 'safety',
    rules: ['quantities-consistent', 'food-safety-temperatures-checked', 'units-checked'],
    palette: ['#6a040f', '#ffecd1', '#faa307'], type: 'friendly rounded sans', narrator: 'warm narrator', chars: 'optional',
    sdxl: 'original flat food illustration, bright kitchen counter, single clear ingredient or tool, empty space for labels',
    negExtra: 'brand packaging, readable labels',
    t: [
      ['a', 'animated-recipe', 'Animated Recipe', 'Receta animada', 'Animeret opskrift', 'Ingredients, measures and steps in order.', 'Ingredientes, medidas y pasos en orden.', 'Ingredienser, mål og trin i rækkefølge.',
        { arc: ['the dish', 'ingredients', 'steps', 'finish', 'serving'], preferred: ['flow', 'insert', 'counter'], camera: 'close on each step' }],
      ['b', 'food-science', 'Food Science', 'Ciencia de los alimentos', 'Madvidenskab', 'What heat does to food.', 'Qué hace el calor con los alimentos.', 'Hvad varme gør ved mad.',
        { chars: 'none', arc: ['observation', 'ingredients', 'what changes', 'why', 'summary'], preferred: ['flow', 'cycle', 'compare', 'line'], camera: 'steady with arrows' }],
      ['c', 'kitchen-technique', 'Kitchen Technique', 'Técnica de cocina', 'Køkkenteknik', 'A technique in clear steps with before and after.', 'Una técnica en pasos claros con antes y después.', 'En teknik i klare trin med før og efter.',
        { arc: ['why', 'tools', 'steps', 'before and after', 'safety'], preferred: ['flow', 'compare', 'insert'], camera: 'close on each step' }]
    ] },
  { n: 17, id: 'agriculture', en: 'Agriculture & Environment', es: 'Agricultura y medio ambiente', da: 'Landbrug og miljø', critical: 'scientific',
    rules: ['models-vs-measured', 'no-chemical-instructions'],
    palette: ['#283618', '#fefae0', '#dda15e'], type: 'earthy sans', narrator: 'calm narrator', chars: 'none',
    sdxl: 'original flat farm or nature illustration, clear soil and sky layers, empty space for labels',
    negExtra: 'brand machinery logos, readable signs',
    t: [
      ['a', 'plant-growth', 'Farming and Plant Growth', 'Cultivo y crecimiento de plantas', 'Landbrug og plantevækst', 'Seed to crop.', 'De la semilla a la cosecha.', 'Fra frø til afgrøde.',
        { arc: ['seed', 'roots', 'growth', 'harvest', 'summary'], preferred: ['cycle', 'timeline', 'insert'], camera: 'time-lapse follow' }],
      ['b', 'agricultural-systems', 'Agricultural Systems', 'Sistemas agrícolas', 'Landbrugssystemer', 'Irrigation, soil and workflows.', 'Riego, suelo y flujos de trabajo.', 'Vanding, jord og arbejdsgange.',
        { arc: ['goal', 'system parts', 'flow of water', 'result', 'summary'], preferred: ['flow', 'insert', 'compare'], camera: 'cross-section reveal' }],
      ['c', 'environmental-process', 'Environmental Process', 'Proceso ambiental', 'Miljøproces', 'Water and carbon cycles.', 'Ciclos del agua y del carbono.', 'Vand- og kulstofkredsløb.',
        { arc: ['question', 'stores', 'flows', 'balance', 'summary'], preferred: ['cycle', 'flow', 'line', 'donut'], camera: 'loop follow' }]
    ] },
  { n: 18, id: 'marketing', en: 'Marketing & Advertising', es: 'Marketing y publicidad', da: 'Marketing og reklame', critical: 'claims',
    rules: ['no-fabricated-testimonials-or-stats', 'only-supplied-features', 'no-invented-ui'],
    palette: ['#2b2d42', '#ef233c', '#edf2f4'], type: 'bold geometric sans', narrator: 'concise energetic narrator', chars: 'none',
    sdxl: 'original flat product-style illustration, clean background, simple generic device shapes, empty space for browser text',
    negExtra: 'real brand logos, readable UI text, fake reviews',
    t: [
      ['a', 'product-explainer', 'Product Explainer', 'Explicador de producto', 'Produktforklaring', 'Problem, product, features, benefits.', 'Problema, producto, funciones y beneficios.', 'Problem, produkt, funktioner og fordele.',
        { arc: ['problem', 'product', 'how it works', 'benefits', 'call to action'], preferred: ['flow', 'compare', 'counter'], camera: 'product reveal' }],
      ['b', 'software-explainer', 'Software and Service Explainer', 'Explicador de software y servicios', 'Software- og tjenesteforklaring', 'User journey with supplied features only.', 'Recorrido del usuario solo con funciones aportadas.', 'Brugerrejse kun med oplyste funktioner.',
        { arc: ['problem', 'journey', 'features', 'benefit', 'call to action'], preferred: ['flow', 'cycle', 'compare'], camera: 'step follow' }],
      ['c', 'brand-story', 'Short Brand Story', 'Historia breve de marca', 'Kort brandhistorie', 'Animated typography and a call to action.', 'Tipografía animada y una llamada a la acción.', 'Animeret typografi og en opfordring.',
        { arc: ['hook', 'situation', 'idea', 'proof from supplied facts', 'call to action'], preferred: ['counter', 'compare', 'flow'], camera: 'kinetic type' }]
    ] },
  { n: 19, id: 'children', en: 'Children & Storytelling', es: 'Infancia y cuentos', da: 'Børn og fortælling', critical: 'general',
    rules: ['age-appropriate', 'clear-learning-goal', 'consistent-characters'],
    palette: ['#264653', '#e9c46a', '#f4a261'], type: 'large rounded friendly', narrator: 'expressive character dialogue', chars: 'required',
    sdxl: 'original storybook illustration, bright friendly colours, soft shapes, wide empty foreground',
    negExtra: 'scary imagery, readable text',
    t: [
      ['a', 'cartoon-dialogue', 'Educational Cartoon Dialogue', 'Diálogo educativo en dibujos', 'Pædagogisk tegnefilmsdialog', 'The original three-character cartoon.', 'El dibujo animado original de tres personajes.', 'Den oprindelige tegnefilm med tre figurer.',
        { arc: ['hook', 'question', 'explanation', 'example', 'takeaway'], preferred: ['character', 'insert', 'flow'], camera: 'standard shots' }],
      ['b', 'illustrated-storybook', 'Illustrated Storybook', 'Cuento ilustrado', 'Illustreret billedbog', 'Page-like scenes and gentle animation.', 'Escenas como páginas y animación suave.', 'Sidelignende scener og blid animation.',
        { chars: 'optional', narrator: 'storyteller narrator', arc: ['once upon', 'problem', 'attempts', 'solution', 'moral'], preferred: ['insert', 'character'], camera: 'page-turn pans' }],
      ['c', 'curiosity-discovery', 'Curiosity and Discovery', 'Curiosidad y descubrimiento', 'Nysgerrighed og opdagelse', 'A question, an exploration and a simple answer.', 'Una pregunta, una exploración y una respuesta sencilla.', 'Et spørgsmål, en udforskning og et enkelt svar.',
        { arc: ['question', 'exploration', 'discovery', 'simple explanation', 'takeaway'], preferred: ['character', 'cycle', 'insert', 'flow'], camera: 'playful zoom' }]
    ] },
  { n: 20, id: 'documentary', en: 'Documentary & Biography', es: 'Documental y biografía', da: 'Dokumentar og biografi', critical: 'history',
    rules: ['dates-verified-from-source', 'no-fabricated-quotes', 'no-fake-archival-evidence', 'label-reconstructions'],
    palette: ['#1b1b1e', '#d8c3a5', '#e85d04'], type: 'elegant serif titles', narrator: 'documentary narrator', chars: 'none',
    sdxl: 'original cinematic illustration, period-consistent materials, controlled lighting, empty space for browser captions',
    negExtra: 'fake archival stamps, invented documents, readable text',
    t: [
      ['a', 'cinematic-biography', 'Cinematic Biography', 'Biografía cinematográfica', 'Filmisk biografi', 'Milestones, achievements and legacy.', 'Hitos, logros y legado.', 'Milepæle, resultater og eftermæle.',
        { arc: ['why they matter', 'early context', 'milestones', 'achievements', 'legacy'], preferred: ['timeline', 'insert', 'counter'], camera: 'slow cinematic pans' }],
      ['b', 'historical-scientific-documentary', 'Historical and Scientific Documentary', 'Documental histórico y científico', 'Historisk og videnskabelig dokumentar', 'Context, evidence and diagrams.', 'Contexto, evidencia y diagramas.', 'Kontekst, evidens og diagrammer.',
        { arc: ['setting', 'question', 'evidence', 'explanation', 'significance'], preferred: ['timeline', 'insert', 'flow', 'line'], camera: 'slow cinematic pans' }],
      ['c', 'evidence-mini-documentary', 'Evidence-Based Mini Documentary', 'Minidocumental basado en evidencias', 'Evidensbaseret minidokumentar', 'A central question and the evidence for competing explanations.', 'Una pregunta central y la evidencia de explicaciones rivales.', 'Et centralt spørgsmål og evidensen for rivaliserende forklaringer.',
        { arc: ['question', 'context', 'evidence', 'competing explanations', 'conclusion'], preferred: ['compare', 'timeline', 'line', 'insert'], camera: 'steady with source cards', rules: ['source-cards-required'] }]
    ] }
];

function narrationMode(narrator, chars) {
  if (chars === 'required') return 'dialogue';
  if (/occasional/.test(narrator)) return 'narrator-with-characters';
  return 'narrator';
}

const templates = [];
for (const d of DOMAINS) {
  for (const [letter, slug, en, es, da, dEn, dEs, dDa, o] of d.t) {
    // Every template is a painted cartoon with characters who talk; the genre changes the world, the arc and the scenes.
    const chars = 'required';
    const narrator = o.narrator || d.narrator;
    const preferred = o.preferred;
    const allowed = [...new Set([...preferred, 'insert', ...(chars === 'none' ? [] : ['character'])])];
    const dataOnly = preferred.every(p => !['character', 'insert'].includes(p));
    templates.push({
      id: `${String(d.n).padStart(2, '0')}${letter.toUpperCase()}-${slug}`,
      version: VERSION, domain: d.id, domainNumber: d.n,
      name: { en, es, da }, description: { en: dEn, es: dEs, da: dDa },
      criticalDomain: d.critical,
      narrative: { arc: o.arc, instructions: `Follow this arc in order: ${o.arc.join(' -> ')}. One idea per line; no line repeats an earlier line.` },
      reasoning: `Work out the facts, the order of ideas and every number for a "${en}" video before writing. Separate what the source gives, what you derive by calculation, and what is unknown.`,
      writing: `Write a lively conversation between the cartoon characters, explaining the topic to each other in the manner of a ${narrator}. One asks, another explains.`,
      editing: ['remove repeated and near-repeated lines', 'remove unsupported numbers', 'keep terminology constant', 'keep one name per character'],
      visualDirection: `Each line must show its concept: prefer ${preferred.join(', ')} scenes. Camera: ${o.camera}.`,
      sdxl: { style: d.sdxl, negative: `${BASE_NEG}, ${d.negExtra}`, reuseBackgrounds: true },
      sceneTypes: { allowed, preferred },
      rendering: { deterministic: true, primitives: preferred.filter(p => !['character', 'insert'].includes(p)) },
      characters: chars, narrationMode: narrationMode(narrator, chars), narrator,
      animation: { camera: o.camera, reveals: 'progressive', transitions: 'cut or dissolve only where the topic changes' },
      typography: d.type, palette: d.palette, background: 'SDXL cartoon painting behind every line; charts sit on a translucent panel over it',
      captions: { style: 'bottom-safe, two lines maximum' }, audio: 'Kokoro English voice; ambience only if the topic has one',
      validation: [...new Set([...d.rules, ...(o.rules || []), 'no-repeated-lines', 'no-contradiction', 'figures-match-source'])],
      aspectRatios: ['9:16'], durations: ['short', '2', '3', '4'],
      resources: { sdxl: dataOnly ? 'data scenes need no image' : 'standard', extraModels: 'none' },
      status: 'unverified'
    });
    const key = `${String(d.n).padStart(2, '0')}${letter.toUpperCase()}`, t = templates[templates.length - 1];
    t.design = V.DESIGN[d.id];
    t.look = { ...V.LOOK[d.id], templateStyle: V.STYLE[key], world: V.WORLDS[d.id] };
    t.sdxl.style = `${V.STYLE[key]}, ${V.LOOK[d.id].lighting}`;
    t.requires = V.REQUIRES[key] || [];
    const wants = [...t.requires, ...(V.ADD[key] || [])].filter(x => V.IMPLEMENTED.includes(x));
    t.sceneTypes.preferred = [...new Set([...wants, ...t.sceneTypes.preferred])];
    t.sceneTypes.allowed = [...new Set([...t.sceneTypes.allowed, ...t.sceneTypes.preferred])];
    const missing = t.requires.filter(r => !V.IMPLEMENTED.includes(r));
    t.blockedBy = missing;
    // implemented: every required primitive exists. blocked: it would otherwise fall back to generic pictures.
    t.status = missing.length ? 'blocked' : 'implemented';
    t.unreviewed = t.requires.some(r => V.UNREVIEWED.includes(r));
  }
}
const out = {
  schema: 2, version: VERSION, scenes: SCENES, moods: V.MOODS, libraries: V.LIBRARIES, gazetteer: { countries: GEO.countries.map(c => c.name), places: GEO.places.map(p => p.name) }, profiles: V.PROFILES, limits: V.LIMITS, gradeBounds: V.GRADE_BOUNDS, protectBounds: V.PROTECT_BOUNDS, implemented: V.IMPLEMENTED,
  domains: DOMAINS.map(d => ({ id: d.id, number: d.n, name: { en: d.en, es: d.es, da: d.da }, critical: d.critical })),
  templates
};
const target = path.join(__dirname, '..', 'assets', 'js', 'creative-studio', 'toon', 'templates.json');
fs.writeFileSync(target, JSON.stringify(out, null, 1) + '\n');
process.stdout.write(`${templates.length} templates, ${DOMAINS.length} domains\n`);
