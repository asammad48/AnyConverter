'use strict';
/**
 * Visual identity data merged into the template registry by build-template-registry.js:
 * design tokens (browser), look (SDXL + grading), per-template image style, capability needs, moods and profiles.
 */
const d = (mode, bgTop, bgBottom, surface, ink, muted, primary, secondary, accent, serifTitles = false) =>
  ({ mode, bgTop, bgBottom, surface, ink, muted, primary, secondary, accent, serifTitles, radius: 28 });

const DESIGN = {
  medical: d('light', '#f4f9fc', '#e3eef5', '#ffffff', '#12344d', '#5d7a8f', '#1f8fbf', '#2fb5a3', '#e5484d'),
  finance: d('dark', '#0e2238', '#08131f', '#142f4a', '#f3f7fb', '#9db4cc', '#37c5a0', '#6f9bff', '#f4b740'),
  nutrition: d('light', '#fffaf0', '#fdf0d5', '#ffffff', '#2d3a1f', '#6b7a55', '#5fa02f', '#f08a24', '#d62839'),
  school: d('dark', '#17382b', '#0f261d', '#1f4a38', '#f6f4ea', '#b5c9b8', '#8fd694', '#7cc4ff', '#ffd166', true),
  home: d('light', '#fbf6ef', '#f1e6d6', '#fffdf8', '#4a3728', '#8a7560', '#7fa36b', '#d9925b', '#c8553d'),
  science: d('dark', '#0d1230', '#080b1f', '#161d47', '#eef2ff', '#a0abd6', '#7bdff2', '#b79cff', '#f7b267'),
  engineering: d('dark', '#1c2733', '#121a23', '#26364a', '#eaf0f6', '#9fb1c4', '#ff9f1c', '#4cc9f0', '#ffd23f'),
  'computer-science': d('dark', '#0d1117', '#090c10', '#161b22', '#e6edf3', '#8b949e', '#3fb950', '#58a6ff', '#d29922'),
  business: d('light', '#f5f7fa', '#e6ebf2', '#ffffff', '#14213d', '#5b6b85', '#1f6feb', '#14213d', '#fca311'),
  economics: d('light', '#faf7f2', '#eee6d8', '#ffffff', '#1a2238', '#66697a', '#c44536', '#3d5a80', '#ee6c4d', true),
  history: d('light', '#f2e8d0', '#e0cfa5', '#fbf5e4', '#3d2c1e', '#7a6548', '#8c3b2a', '#4a6a5a', '#bb3e03', true),
  geography: d('dark', '#0b3c49', '#072a33', '#11505f', '#f1faee', '#a8d0d6', '#7ae0c3', '#5bc0eb', '#f4a261'),
  fitness: d('dark', '#14181f', '#0b0e13', '#1f262f', '#f5f7fa', '#9aa6b2', '#00c2b8', '#4dabf7', '#ff6b35'),
  psychology: d('dark', '#2e2a4f', '#211e3b', '#3b3668', '#f8f0ff', '#c6bde6', '#ffb4a2', '#9bd1ff', '#ffd166'),
  law: d('light', '#f4f2ee', '#e4dfd5', '#ffffff', '#1f2a44', '#6a6f80', '#1f3a5f', '#8a6f4d', '#a23b3b', true),
  cooking: d('light', '#fff4e6', '#ffe0b8', '#fffaf3', '#4a1c0f', '#8c5a44', '#6a994e', '#e07a1f', '#c1121f'),
  agriculture: d('dark', '#22381f', '#162615', '#2f4b2b', '#f6f3dc', '#bcc9a0', '#a7c957', '#7ec8e3', '#f2cc8f'),
  marketing: d('dark', '#1b1b3a', '#12122b', '#26264f', '#ffffff', '#b7b7e0', '#ff4d6d', '#4cc9f0', '#ffd60a'),
  children: d('light', '#fff7d6', '#ffe6a0', '#ffffff', '#3b2f6b', '#7a6fb0', '#ff6b9d', '#4dc3ff', '#ff9f1c'),
  documentary: d('dark', '#161412', '#0c0b0a', '#25211d', '#f3ece0', '#b3a794', '#d8a657', '#7d9eb2', '#e85d04', true)
};

const g = (brightness, contrast, saturation, temperature = 0, vignette = 0) => ({ brightness, contrast, saturation, temperature, vignette });
/** Lighting, colour and mood limits per domain. protect: colours that carry meaning, so grading stays near neutral. */
const LOOK = {
  medical: { illustrationStyle: 'clean clinical illustration', lighting: 'bright neutral even light', colorTemperature: 'neutral', saturation: 'natural', contrast: 'medium', realism: 'stylized-accurate', composition: 'one clear anatomical subject, generous overlay space', allowedMoods: ['neutral', 'calm', 'serious', 'reflective', 'hopeful'], defaultMood: 'neutral', profile: 'high', protect: true, grading: g(1, 1, 1) },
  finance: { illustrationStyle: 'premium editorial financial illustration', lighting: 'soft directional studio lighting', colorTemperature: 'neutral', saturation: 'controlled', contrast: 'medium', realism: 'stylized', composition: 'clear focal subject with space for browser figures', allowedMoods: ['neutral', 'confident', 'concerned', 'hopeful', 'serious', 'curious'], defaultMood: 'neutral', profile: 'balanced', protect: true, grading: g(1, 1.02, 0.98) },
  nutrition: { illustrationStyle: 'fresh food infographic illustration', lighting: 'natural bright daylight', colorTemperature: 'warm', saturation: 'fresh', contrast: 'medium', realism: 'stylized', composition: 'ingredients arranged clearly with empty space', allowedMoods: ['happy', 'curious', 'neutral', 'calm', 'energetic'], defaultMood: 'happy', profile: 'balanced', protect: true, grading: g(1.02, 1, 1) },
  school: { illustrationStyle: 'educational classroom illustration', lighting: 'balanced even light', colorTemperature: 'neutral', saturation: 'readable', contrast: 'medium', realism: 'stylized', composition: 'uncluttered with clear space for board writing', allowedMoods: ['curious', 'neutral', 'happy', 'determined', 'calm'], defaultMood: 'curious', profile: 'balanced', protect: false, grading: g(1, 1, 1) },
  home: { illustrationStyle: 'warm interior illustration', lighting: 'warm soft daylight with gentle shadows', colorTemperature: 'warm', saturation: 'soft', contrast: 'low', realism: 'stylized', composition: 'consistent room layout, wide view', allowedMoods: ['calm', 'happy', 'hopeful', 'neutral', 'curious'], defaultMood: 'calm', profile: 'balanced', protect: false, grading: g(1.02, 0.98, 1, 6) },
  science: { illustrationStyle: 'scientific illustration', lighting: 'controlled lighting suited to the scale', colorTemperature: 'cool', saturation: 'controlled', contrast: 'medium', realism: 'stylized-accurate', composition: 'one subject, clear scale cues', allowedMoods: ['curious', 'neutral', 'awe', 'serious', 'determined'], defaultMood: 'curious', profile: 'high', protect: false, grading: g(1, 1.03, 1, -4) },
  engineering: { illustrationStyle: 'technical illustration', lighting: 'crisp even industrial lighting', colorTemperature: 'cool', saturation: 'restrained', contrast: 'high', realism: 'precise', composition: 'consistent side perspective, separated components', allowedMoods: ['serious', 'neutral', 'curious', 'determined'], defaultMood: 'serious', profile: 'high', protect: true, grading: g(1, 1.04, 0.96, -3) },
  'computer-science': { illustrationStyle: 'modern technical diagram illustration', lighting: 'clean digital lighting with restrained glow', colorTemperature: 'cool', saturation: 'restrained', contrast: 'medium', realism: 'stylized', composition: 'simple devices, plain background', allowedMoods: ['curious', 'neutral', 'confident', 'serious'], defaultMood: 'neutral', profile: 'balanced', protect: false, grading: g(1, 1.02, 0.98, -3) },
  business: { illustrationStyle: 'editorial business illustration', lighting: 'professional soft editorial lighting', colorTemperature: 'neutral', saturation: 'controlled', contrast: 'medium', realism: 'stylized', composition: 'workplace scene, clear subject', allowedMoods: ['confident', 'neutral', 'concerned', 'hopeful', 'serious'], defaultMood: 'confident', profile: 'balanced', protect: true, grading: g(1, 1, 0.98) },
  economics: { illustrationStyle: 'data-driven editorial illustration', lighting: 'neutral flat editorial lighting', colorTemperature: 'neutral', saturation: 'muted', contrast: 'medium', realism: 'stylized', composition: 'symbolic institutions and markets, space for charts', allowedMoods: ['neutral', 'serious', 'curious', 'concerned'], defaultMood: 'neutral', profile: 'balanced', protect: true, grading: g(1, 1, 0.94) },
  history: { illustrationStyle: 'illustrated historical reconstruction', lighting: 'period-appropriate contextual light', colorTemperature: 'warm', saturation: 'muted', contrast: 'medium', realism: 'painterly', composition: 'wide establishing view, period-consistent objects', allowedMoods: ['reflective', 'solemn', 'tense', 'hopeful', 'neutral', 'curious'], defaultMood: 'reflective', profile: 'high', protect: false, grading: g(0.98, 1.04, 0.92, 8, 0.12) },
  geography: { illustrationStyle: 'atmospheric landscape illustration', lighting: 'natural atmospheric light', colorTemperature: 'neutral', saturation: 'natural', contrast: 'medium', realism: 'stylized', composition: 'clear terrain layers, wide view', allowedMoods: ['curious', 'awe', 'calm', 'neutral'], defaultMood: 'curious', profile: 'balanced', protect: false, grading: g(1, 1, 1.02) },
  fitness: { illustrationStyle: 'neutral anatomical silhouette illustration', lighting: 'bright controlled studio lighting', colorTemperature: 'neutral', saturation: 'controlled', contrast: 'medium', realism: 'stylized-accurate', composition: 'single figure outline, plain background', allowedMoods: ['energetic', 'determined', 'neutral', 'calm'], defaultMood: 'determined', profile: 'balanced', protect: true, grading: g(1, 1.03, 1) },
  psychology: { illustrationStyle: 'human-centred conceptual illustration', lighting: 'soft emotionally appropriate light', colorTemperature: 'warm', saturation: 'soft', contrast: 'low', realism: 'stylized', composition: 'everyday situation, expressive simple figures', allowedMoods: ['reflective', 'concerned', 'calm', 'hopeful', 'sad', 'neutral'], defaultMood: 'reflective', profile: 'balanced', protect: false, grading: g(1, 0.98, 0.96, 4, 0.1) },
  law: { illustrationStyle: 'institutional document illustration', lighting: 'formal balanced lighting', colorTemperature: 'neutral', saturation: 'muted', contrast: 'medium', realism: 'stylized', composition: 'symbolic and formal, plain background', allowedMoods: ['neutral', 'serious', 'reflective'], defaultMood: 'neutral', profile: 'balanced', protect: true, grading: g(1, 1, 0.94) },
  cooking: { illustrationStyle: 'appetising kitchen illustration', lighting: 'warm appetising light', colorTemperature: 'warm', saturation: 'rich', contrast: 'medium', realism: 'stylized', composition: 'ingredients and utensils, clean counter', allowedMoods: ['happy', 'energetic', 'calm', 'curious', 'celebratory'], defaultMood: 'happy', profile: 'balanced', protect: true, grading: g(1.02, 1, 1.02, 5) },
  agriculture: { illustrationStyle: 'nature and farm illustration', lighting: 'natural environmental light', colorTemperature: 'neutral', saturation: 'natural', contrast: 'medium', realism: 'stylized', composition: 'soil, plants and sky in clear layers', allowedMoods: ['calm', 'curious', 'hopeful', 'neutral'], defaultMood: 'calm', profile: 'balanced', protect: true, grading: g(1, 1, 1) },
  marketing: { illustrationStyle: 'product-focused commercial illustration', lighting: 'commercial product lighting', colorTemperature: 'neutral', saturation: 'vibrant', contrast: 'high', realism: 'stylized', composition: 'hero product, clean background, space for text', allowedMoods: ['energetic', 'confident', 'happy', 'neutral', 'celebratory'], defaultMood: 'confident', profile: 'high', protect: false, grading: g(1.02, 1.05, 1.04) },
  children: { illustrationStyle: 'original expressive storybook illustration', lighting: 'bright warm soft light', colorTemperature: 'warm', saturation: 'playful', contrast: 'low', realism: 'cartoon', composition: 'friendly characters, wide empty foreground', allowedMoods: ['happy', 'curious', 'sad', 'celebratory', 'calm', 'hopeful', 'energetic'], defaultMood: 'happy', profile: 'balanced', protect: false, grading: g(1.03, 0.98, 1.06, 4) },
  documentary: { illustrationStyle: 'cinematic editorial illustration', lighting: 'contextual cinematic lighting', colorTemperature: 'neutral', saturation: 'muted', contrast: 'medium-high', realism: 'painterly', composition: 'cinematic medium or wide shot, space for captions', allowedMoods: ['reflective', 'solemn', 'tense', 'hopeful', 'celebratory', 'neutral', 'sad', 'determined'], defaultMood: 'reflective', profile: 'high', protect: false, grading: g(0.98, 1.06, 0.9, 0, 0.18) }
};

/** Image style per template: the three templates in a domain differ because their visual job differs. */
const STYLE = {
  '01A': 'clean clinical anatomical illustration, one organ centred on a pale neutral background, smooth shading, clear silhouette',
  '01B': 'medical conceptual illustration contrasting a healthy structure with an affected one, calm clinical palette, even light',
  '01C': 'modern clinical environment illustration, medical equipment and a stylised patient outline, clean and reassuring',
  '02A': 'premium editorial illustration of abstract financial objects, coins and notes on a plain studio surface, subtle metallic reflections',
  '02B': 'illustrated everyday people in a modest home setting facing a money decision, warm natural light, parallel-scenario friendly composition',
  '02C': 'restrained minimal background, soft gradient office desk surface with almost no objects, nothing competing with data',
  '03A': 'fresh single ingredient on a bright table, appetising natural daylight, tidy food illustration',
  '03B': 'stylised digestive-journey illustration, food particles and soft organ shapes in warm tones, directional composition',
  '03C': 'two foods side by side on matching plates, even bright light, clean comparison layout',
  '04A': 'empty classroom blackboard scene, warm chalk-dust light, wide open board area',
  '04B': 'plain graph-paper desk with pencil and ruler, calm focused light, large empty centre',
  '04C': 'school laboratory bench with simple apparatus, bright even light, clear separated objects',
  '05A': 'consistent room interior seen from one fixed viewpoint, warm daylight, soft shadows',
  '05B': 'household objects and cleaning tools on a tidy surface, bright practical light',
  '05C': 'simplified household appliance cutaway illustration, calm neutral light, clean line separation',
  '06A': 'scientific illustration of one structure at a single scale, deep background, controlled lighting',
  '06B': 'physical process illustration with clear moving parts and space for arrows, crisp even light',
  '06C': 'scientific history scene with period instruments on a desk, soft reflective light',
  '07A': 'technical cutaway illustration of one machine, side view, crisp industrial lighting',
  '07B': 'technical illustration of separated mechanical parts laid out with clear spacing, plain background',
  '07C': 'industrial plant overview illustration, clear stages left to right, crisp light',
  '08A': 'minimal tech illustration of simple servers and devices on a dark gradient, restrained glow',
  '08B': 'minimal dark desk with a laptop silhouette and no readable screen, soft rim light',
  '08C': 'abstract layered network illustration of nodes and connections, restrained glow, dark background',
  '09A': 'editorial illustration of a real-world workplace scene, professional soft light, muted colours',
  '09B': 'editorial illustration of customers, products and money moving between simple icons-like objects, clean light',
  '09C': 'warehouse or process-floor illustration, clear lanes, bright even industrial light',
  '10A': 'neutral editorial backdrop of a city skyline with empty space for charts, muted tones',
  '10B': 'symbolic marketplace illustration with simple stalls and goods, neutral editorial light',
  '10C': 'cargo port and container ships illustration, wide view, atmospheric neutral light',
  '11A': 'period-appropriate establishing illustration of a historical workshop, warm low light, painterly',
  '11B': 'illustrated ancient city and trade route scene, warm light, wide view, no map text',
  '11C': 'painterly reconstruction of a historical scene with period clothing and architecture, soft light',
  '12A': 'plain atmospheric globe-like backdrop with empty space for a map overlay, calm light',
  '12B': 'layered natural terrain illustration, mountains rivers and sky in clear bands, natural light',
  '12C': 'illustrated landscape of a destination in golden light, wide cinematic composition',
  '13A': 'neutral figure outline on a plain studio background, bright controlled light',
  '13B': 'simple neutral figure silhouette in a plain gym space, bright controlled light, clear limb separation',
  '13C': 'minimal training environment illustration, bright studio light, open space for charts',
  '14A': 'illustrated everyday situation with simple expressive figures, soft emotionally appropriate light',
  '14B': 'soft conceptual illustration of a thinking figure and abstract shapes, gentle light',
  '14C': 'simple daily-routine scene at home, soft warm light, clear objects for a habit loop',
  '15A': 'symbolic scales and documents on a desk, formal balanced light, muted tones',
  '15B': 'neutral government building silhouette illustration, formal light, plain sky',
  '15C': 'office counter and forms illustration, formal even light, orderly composition',
  '16A': 'bright kitchen counter with ingredients laid out, warm appetising light',
  '16B': 'close illustration of food being heated, steam and texture visible, warm light',
  '16C': 'cutting board with knife and vegetables, clear before and after states, warm bright light',
  '17A': 'seed, soil and roots cross-section illustration, natural light, clear layers',
  '17B': 'farm field with irrigation lines, wide natural light, clear structure',
  '17C': 'landscape showing water and air movement, soft natural light, wide view',
  '18A': 'hero product on a clean seamless background, commercial lighting, space for text',
  '18B': 'generic device shapes with blank screens on a clean background, soft commercial light',
  '18C': 'bold brand-colour abstract scene with a simple metaphor object, vibrant commercial light',
  '19A': 'bright classroom or home setting for cartoon characters, wide empty foreground, soft warm light',
  '19B': 'original storybook page illustration, gentle colours, whimsical but calm',
  '19C': 'playful colourful discovery scene with a curious setting, bright light, simple shapes',
  '20A': 'cinematic period interior, one subject in medium shot, soft directional window light',
  '20B': 'cinematic wide establishing illustration with research instruments, atmospheric light',
  '20C': 'cinematic desk of papers and instruments, neutral editorial light, empty space for source cards'
};

/** Primitives a template cannot work without. Missing ones block the template instead of letting it fall back to generic pictures. */
const REQUIRES = {
  '01A': ['anatomy'], '01B': ['anatomy'], '01C': ['anatomy'], '02A': ['counter', 'growth'], '02B': ['split', 'growth'], '02C': ['dashboard', 'waterfall', 'table'],
  '03A': ['counter', 'donut'], '03B': ['anatomy'], '03C': ['donut', 'split'], '04A': ['equation'], '04B': ['equation', 'plot'],
  '05A': ['split'], '07A': ['cutaway'], '07B': ['exploded'], '08A': ['network'], '08B': ['code', 'array'], '09A': ['source', 'timeline'],
  '10A': ['line'], '10C': ['map'], '11A': ['timeline'], '11B': ['map'], '12A': ['map'], '12C': ['map'], '13A': ['anatomy'], '13B': ['pose'],
  '20A': ['timeline'], '20C': ['source']
};
/** Extra scene types a template may use beyond its required ones. Each is a drawn, validated primitive. */
const ADD = {
  '02A': ['table'], '02B': ['table'], '02C': ['waterfall', 'table', 'dashboard', 'area', 'bars', 'moneyflow'],
  '03A': ['table'], '03C': ['table', 'bars'], '04A': ['title'], '04B': ['plot', 'table'], '04C': ['table'], '06B': ['plot', 'line'], '06C': ['timeline', 'source'],
  '08A': ['code'], '08B': ['array', 'code'], '08C': ['network', 'line'], '09A': ['table', 'bars'], '09B': ['moneyflow', 'bars'], '09C': ['network', 'table'],
  '10A': ['area', 'bars', 'line', 'table'], '10B': ['bars', 'line'], '11A': ['source'], '11C': ['source'], '14B': ['source'],
  '15A': ['source'], '15B': ['source', 'timeline'], '15C': ['source', 'table'], '17B': ['line', 'bars'], '18B': ['bars', 'line'], '18C': ['title'],
  '20A': ['source'], '20B': ['source', 'timeline'], '20C': ['source', 'timeline']
};
const IMPLEMENTED = ['counter', 'growth', 'line', 'area', 'bars', 'donut', 'waterfall', 'table', 'dashboard', 'moneyflow', 'split', 'timeline', 'source', 'equation', 'plot', 'code', 'array', 'network', 'title', 'flow', 'cycle', 'compare', 'map', 'anatomy', 'exploded', 'cutaway', 'pose'];

const MOODS = {
  neutral: { lighting: 'balanced light', colour: 'natural colours', composition: 'clear focal point', grade: { brightness: 1, contrast: 1, saturation: 1, temperature: 0, vignette: 0 } },
  curious: { lighting: 'soft directional light', colour: 'moderately saturated colours', composition: 'reveal or close-up framing', grade: { brightness: 1.02, contrast: 1.02, saturation: 1.04, temperature: 0, vignette: 0 } },
  happy: { lighting: 'bright warm light', colour: 'moderately vibrant colours', composition: 'open composition', grade: { brightness: 1.06, contrast: 1, saturation: 1.08, temperature: 6, vignette: 0 } },
  hopeful: { lighting: 'warm natural light', colour: 'gentle golden tones', composition: 'open perspective', grade: { brightness: 1.05, contrast: 1, saturation: 1.02, temperature: 9, vignette: 0 } },
  confident: { lighting: 'clean bright light', colour: 'balanced colours', composition: 'stable strong composition', grade: { brightness: 1.03, contrast: 1.04, saturation: 1.02, temperature: 2, vignette: 0 } },
  calm: { lighting: 'soft even light', colour: 'gentle colours', composition: 'stable open composition', grade: { brightness: 1.01, contrast: 0.98, saturation: 0.97, temperature: 2, vignette: 0 } },
  concerned: { lighting: 'soft slightly dim light', colour: 'restrained cooler colours', composition: 'quiet stable framing', grade: { brightness: 0.96, contrast: 1.02, saturation: 0.9, temperature: -6, vignette: 0.12 } },
  serious: { lighting: 'controlled light', colour: 'restrained saturation', composition: 'stable composition', grade: { brightness: 0.98, contrast: 1.04, saturation: 0.92, temperature: -2, vignette: 0.06 } },
  sad: { lighting: 'soft subdued light', colour: 'moderately muted colours', composition: 'reflective framing', grade: { brightness: 0.93, contrast: 0.98, saturation: 0.82, temperature: -8, vignette: 0.16 } },
  reflective: { lighting: 'soft atmospheric light', colour: 'muted warm-neutral colours', composition: 'deliberate framing', grade: { brightness: 0.97, contrast: 1, saturation: 0.9, temperature: 4, vignette: 0.12 } },
  tense: { lighting: 'directional light', colour: 'controlled contrast', composition: 'focused composition', grade: { brightness: 0.94, contrast: 1.1, saturation: 0.9, temperature: -4, vignette: 0.2 } },
  determined: { lighting: 'focused directional light', colour: 'balanced contrast', composition: 'strong subject focus', grade: { brightness: 1.01, contrast: 1.07, saturation: 1, temperature: 3, vignette: 0.08 } },
  energetic: { lighting: 'bright dynamic light', colour: 'controlled vibrant colours', composition: 'dynamic composition', grade: { brightness: 1.05, contrast: 1.06, saturation: 1.1, temperature: 3, vignette: 0 } },
  celebratory: { lighting: 'bright welcoming light', colour: 'rich controlled colours', composition: 'expansive framing', grade: { brightness: 1.07, contrast: 1.03, saturation: 1.08, temperature: 6, vignette: 0 } },
  solemn: { lighting: 'restrained soft light', colour: 'muted natural colours', composition: 'respectful composition', grade: { brightness: 0.94, contrast: 1.02, saturation: 0.84, temperature: 0, vignette: 0.18 } },
  awe: { lighting: 'dramatic wide light', colour: 'rich deep colours', composition: 'wide expansive framing', grade: { brightness: 1, contrast: 1.06, saturation: 1.04, temperature: -2, vignette: 0.1 } },
  suspenseful: { lighting: 'low directional light', colour: 'cool controlled contrast', composition: 'tight focused framing', grade: { brightness: 0.91, contrast: 1.12, saturation: 0.88, temperature: -7, vignette: 0.24 } }
};

/** Quality profiles. balanced equals the previous fixed settings (20 steps, 6.5, 768x1344). Others are unbenchmarked candidates. */
const PROFILES = {
  draft: { steps: 12, guidance: 5.5, width: 512, height: 896, benchmarked: false },
  balanced: { steps: 20, guidance: 6.5, width: 768, height: 1344, benchmarked: true },
  high: { steps: 28, guidance: 6.5, width: 832, height: 1472, benchmarked: false }
};
/** Hard bounds any profile (or user setting) is clamped to. */
const LIMITS = { steps: [8, 40], guidance: [4, 9], width: [512, 896], height: [896, 1536] };
/** How far grading may move per control, and the tighter limit for domains whose colours carry meaning. */
const GRADE_BOUNDS = { brightness: [0.85, 1.15], contrast: [0.85, 1.2], saturation: [0.7, 1.25], temperature: [-12, 12], vignette: [0, 0.3] };
const PROTECT_BOUNDS = { brightness: [0.95, 1.05], contrast: [0.95, 1.08], saturation: [0.93, 1.05], temperature: [-4, 4], vignette: [0, 0.1] };

/**
 * Libraries a scene may name. The browser's diagrams.js must offer exactly these (checked by a test); a scene that
 * names anything else is dropped, so a model can never supply coordinates, paths or labels.
 */
const LIBRARIES = {
  organs: ['brain', 'lungs', 'heart', 'liver', 'stomach', 'kidneys', 'small-intestine', 'large-intestine', 'bladder'],
  flows: ['digestion', 'circulation', 'breathing'],
  assemblies: { piston: ['spark-plug', 'head', 'walls', 'piston', 'rod', 'crank'], gears: ['housing', 'input-gear', 'output-gear', 'input-shaft', 'output-shaft'] },
  poses: ['stand', 'squat', 'reach', 'plank', 'push-up-low'],
  joints: ['head', 'neck', 'shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle', 'toe']
};
/** Templates whose drawings are simplified schematics that no qualified person has reviewed. Shown to the user. */
const UNREVIEWED = ['anatomy', 'pose'];

/** The places each genre's cartoon is painted in. Every template is characters talking in one of these. */
const WORLDS = {
  medical: 'friendly clinic rooms, a doctor office, a pharmacy, a park path for healthy habits, teal and soft white',
  finance: 'a bank hall, a small town high street, a home desk with coin jars, green and gold',
  nutrition: 'a sunny kitchen, a farmers market with fruit stalls, a family dining table, fresh green and orange',
  school: 'a classroom with a blackboard, a school library, a science corner, warm wood and chalk green',
  home: 'a tidy kitchen, a garage workbench, a laundry room, a backyard shed, warm beige and blue',
  science: 'a bright laboratory, an observatory, a field station outdoors, cool blue and violet',
  engineering: 'a workshop with machines, a factory floor, a bridge site, steel blue and safety yellow',
  'computer-science': 'a cozy programmer office, a server room, a maker space, deep indigo and cyan',
  business: 'a startup office, a small shop, a meeting room with a city view, navy and coral',
  economics: 'a market square, a harbour with cargo, a city street with shops, teal and amber',
  history: 'the period place the line is about, old streets, courtyards, archives, sepia and terracotta',
  geography: 'wide landscapes, rivers, coastlines, mountain villages, earth green and sky blue',
  fitness: 'a bright gym, a running track, a park at morning, energetic orange and navy',
  psychology: 'a calm living room, a quiet cafe, a park bench, soft lavender and peach',
  law: 'a courthouse hall, a law library, a town hall steps, burgundy and warm stone',
  cooking: 'a home kitchen with pans and herbs, a bakery, a bistro kitchen, tomato red and cream',
  agriculture: 'crop fields, a greenhouse, a barnyard, an orchard, leaf green and soil brown',
  marketing: 'a creative studio, a shopping street, a cafe with laptops, magenta and yellow',
  children: 'a playful bedroom, a playground, a picture book meadow, candy pastel colours',
  documentary: 'the real place the story happened in, painted cinematically, dusk blue and amber'
};

module.exports = { WORLDS, LIBRARIES, UNREVIEWED, ADD, DESIGN, LOOK, STYLE, REQUIRES, IMPLEMENTED, MOODS, PROFILES, LIMITS, GRADE_BOUNDS, PROTECT_BOUNDS };
