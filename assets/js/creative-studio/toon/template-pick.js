/**
 * Recommends a domain template for a topic from plain keywords. It never guesses: with no
 * clear match it recommends nothing, and the original cartoon is used.
 */
(function (root) {
  'use strict';

  // Template number prefix -> words that point to it. A topic scores one point per word found.
  const WORDS = {
    '01A': ['heart', 'lung', 'kidney', 'brain', 'liver', 'organ', 'blood', 'circulation', 'respiration', 'nervous', 'anatomy', 'cell'],
    '01B': ['disease', 'infection', 'inflammation', 'diabetes', 'asthma', 'cancer', 'virus', 'bacteria', 'chronic', 'allergy'],
    '01C': ['mri', 'scan', 'x-ray', 'ct scan', 'ultrasound', 'blood test', 'insulin', 'vaccine', 'medication', 'diagnostic', 'procedure'],
    '02A': ['compound interest', 'inflation', 'savings', 'interest', 'banking', 'investing', 'investment', 'money'],
    '02B': ['saving vs', 'renting', 'buying', 'debt', 'spending', 'budget', 'versus', 'rent or buy'],
    '02C': ['revenue', 'profit', 'cash flow', 'balance sheet', 'mortgage', 'valuation', 'portfolio', 'financial statement'],
    '03A': ['calories', 'protein', 'carbohydrate', 'fat', 'vitamin', 'mineral', 'nutrient', 'macros'],
    '03B': ['digestion', 'absorption', 'metabolism', 'gut', 'fibre', 'fiber', 'stomach', 'intestine'],
    '03C': ['per 100', 'food groups', 'balanced', 'meal plan', 'healthy eating', 'compare foods'],
    '04A': ['lesson', 'definition', 'grammar', 'exam', 'syllabus', 'school'],
    '04B': ['equation', 'algebra', 'geometry', 'trigonometry', 'calculus', 'quadratic', 'pythagorean', 'theorem', 'statistics', 'derivative'],
    '04C': ['experiment', 'electromagnetic', 'induction', 'chemistry', 'physics lab', 'apparatus', 'circuit'],
    '05A': ['declutter', 'organize', 'organise', 'bedroom', 'room', 'interior', 'makeover', 'storage'],
    '05B': ['cleaning', 'gardening', 'maintenance', 'laundry', 'stain', 'mold', 'mould'],
    '05C': ['refrigerator', 'fridge', 'water filter', 'heating', 'ventilation', 'air conditioner', 'household energy', 'boiler'],
    '06A': ['atom', 'molecule', 'cells', 'planet', 'galaxy', 'scale of the universe', 'nano'],
    '06B': ['force', 'energy', 'reaction', 'gravity', 'orbit', 'photosynthesis', 'magnetism', 'friction', 'why the sky'],
    '06C': ['discovery', 'discovered', 'hypothesis', 'scientist', 'experiment history', 'theory of'],
    '07A': ['engine', 'turbine', 'pump', 'jet', 'cutaway', 'gearbox', 'compressor', 'aircraft'],
    '07B': ['assembly', 'exploded', 'components of', 'parts of', 'manufacturing a', 'circuit board'],
    '07C': ['refinery', 'power plant', 'process flow', 'civil engineering', 'petroleum', 'production line', 'desalination', 'bridge'],
    '08A': ['api', 'server', 'network', 'cloud', 'database', 'load balancer', 'architecture', 'rest', 'dns', 'http'],
    '08B': ['binary search', 'algorithm', 'sorting', 'recursion', 'data structure', 'code', 'python', 'programming', 'hash table'],
    '08C': ['neural network', 'machine learning', 'deep learning', 'transformer', 'llm', 'gradient descent', 'training data', 'ai model'],
    '09A': ['case study', 'company', 'startup story', 'turnaround'],
    '09B': ['business model', 'subscription', 'saas', 'marketplace', 'e-commerce', 'revenue streams', 'freemium'],
    '09C': ['supply chain', 'warehouse', 'logistics', 'operations', 'economies of scale', 'bottleneck', 'org chart'],
    '10A': ['gdp', 'unemployment', 'inflation rate', 'economic growth', 'recession'],
    '10B': ['supply and demand', 'interest rate', 'central bank', 'monetary policy', 'fiscal policy', 'why inflation'],
    '10C': ['trade', 'imports', 'exports', 'tariff', 'global economy', 'exchange rate', 'commodity'],
    '11A': ['timeline', 'history of', 'revolution', 'printing press', 'rise of', 'fall of'],
    '11B': ['empire', 'civilization', 'civilisation', 'silk road', 'ancient', 'dynasty'],
    '11C': ['reconstruction', 'battle', 'medieval', 'pharaoh', 'ancient rome'],
    '12A': ['airline routes', 'countries', 'borders', 'capital', 'distance between', 'map'],
    '12B': ['mountain', 'river', 'climate', 'ocean', 'volcano', 'earthquake', 'himalaya', 'glacier', 'monsoon', 'desert'],
    '12C': ['travel', 'destination', 'city guide', 'tourism', 'visit'],
    '13A': ['muscle', 'muscles', 'squat', 'biceps', 'quadriceps', 'glutes', 'joint'],
    '13B': ['deadlift', 'push-up', 'posture', 'exercise form', 'range of motion'],
    '13C': ['progressive overload', 'strength', 'endurance', 'recovery', 'training', 'cardio', 'hypertrophy'],
    '14A': ['story about', 'everyday situation', 'friendship', 'peer pressure'],
    '14B': ['cognitive', 'confirmation bias', 'bias', 'mental model', 'memory', 'emotion', 'perception'],
    '14C': ['habit', 'procrastinate', 'procrastination', 'motivation', 'routine', 'addiction loop'],
    '15A': ['contract', 'rights', 'liability', 'civil and criminal', 'copyright', 'tort'],
    '15B': ['separation of powers', 'parliament', 'congress', 'constitution', 'government branches', 'judiciary'],
    '15C': ['bill becomes law', 'legislative', 'visa', 'application process', 'court process', 'appeal'],
    '16A': ['recipe', 'how to cook', 'how to make', 'salad', 'soup', 'curry', 'pasta'],
    '16B': ['bread rises', 'caramelization', 'maillard', 'fermentation', 'emulsion', 'why does'],
    '16C': ['knife skills', 'sauteing', 'braising', 'kitchen technique', 'how to chop', 'kneading'],
    '17A': ['seed', 'germinate', 'germination', 'crop', 'plant growth', 'roots', 'farming', 'soil'],
    '17B': ['irrigation', 'drip', 'tractor', 'greenhouse', 'hydroponic', 'farm machinery'],
    '17C': ['water cycle', 'carbon cycle', 'ecosystem', 'climate change', 'food web', 'recycling', 'pollution'],
    '18A': ['product', 'gadget', 'launch', 'feature'],
    '18B': ['app', 'software', 'website', 'saas product', 'file conversion', 'tracking application', 'tool'],
    '18C': ['brand', 'slogan', 'promote', 'advert', 'campaign', 'productivity tool'],
    '19A': ['kids', 'children', 'why is', 'for kids'],
    '19B': ['once upon', 'fable', 'honesty', 'bedtime', 'moral', 'fairy tale'],
    '19C': ['moon changes', 'how plants grow', 'rainbow', 'why do', 'curious'],
    '20A': ['biography', 'life of', 'life and', 'born in', 'marie curie', 'einstein', 'inventor'],
    '20B': ['history of aviation', 'history of computing', 'documentary', 'exploration', 'expedition'],
    '20C': ['evidence', 'mystery', 'did', 'myth', 'theories', 'investigation']
  };

  /**
   * Returns { id, score } for the best template, or null. A tie or a single weak hit
   * (shorter than 4 letters) is not trusted.
   */
  function recommend(registry, text) {
    const haystack = ` ${String(text || '').toLowerCase().replace(/[^a-z0-9 -]+/g, ' ')} `;
    let best = null, tied = false;
    for (const template of registry.templates) {
      const words = WORDS[template.id.slice(0, 3)] || [];
      let score = 0;
      for (const word of words) if (haystack.includes(word.length < 4 ? ` ${word} ` : word)) score += word.includes(' ') ? 2 : 1;
      if (!score) continue;
      if (!best || score > best.score) { best = { id: template.id, score }; tied = false; } else if (score === best.score) tied = true;
    }
    return best && !tied ? best : null;
  }

  root.StudioToonTemplatePick = { WORDS, recommend };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.StudioToonTemplatePick;
})(globalThis);
