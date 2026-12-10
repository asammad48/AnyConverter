/**
 * AnyConverter Creative Studio — AI Natural-Language Prompt Compiler
 * Compiles free-form creative prompts into structured, shot-by-shot production plans with budget bounds.
 */

(function (root) {
  'use strict';

class PromptCompiler {
  constructor(options = {}) {
    this.maxShotDurationSeconds = options.maxShotDurationSeconds || 5; // Standard 5s clip cap per AI model
  }

  /**
   * Compiles free-form user instruction into a structured production plan
   * @param {string} prompt - Raw user instruction
   * @param {Object} options - { durationSeconds, style, locale }
   * @returns {{ plan: Object, summary: string }}
   */
  compilePrompt(prompt, options = {}) {
    if (!prompt || typeof prompt !== 'string') {
      throw new Error('Prompt must be a non-empty string');
    }

    const durationSeconds = options.durationSeconds || 300; // Default 5 minutes
    const style = options.style || '3d-animation';
    const locale = options.locale || 'en';

    // Extract character names if mentioned (e.g., "Sara and Leo", "two characters", etc.)
    const characters = this._extractCharacters(prompt);

    // Calculate shot breakdown based on model clip limits
    const aiFootageSeconds = options.aiShareRatio !== undefined ? Math.round(durationSeconds * options.aiShareRatio) : 120; // 120s AI, rest native
    const nativeSeconds = durationSeconds - aiFootageSeconds;
    const requiredAiShots = Math.ceil(aiFootageSeconds / this.maxShotDurationSeconds);

    const scenes = [];
    const totalScenes = Math.max(3, Math.ceil(durationSeconds / 20)); // Approx 15-20s per scene
    const sceneDuration = Math.floor(durationSeconds / totalScenes);

    for (let i = 1; i <= totalScenes; i++) {
      const isAiShot = i % 2 === 0;
      scenes.push({
        id: `s-${String(i).padStart(3, '0')}`,
        title: `Scene ${i}: ${this._deriveSceneTitle(prompt, i)}`,
        durationSeconds: sceneDuration,
        productionType: isAiShot ? 'ai-shot' : 'native-vector',
        charactersInScene: characters.map(c => c.id),
        visualPrompt: `Style: ${style}. Setting: apartment. Action: narrative beat ${i}. Characters: ${characters.map(c => c.name).join(', ')}.`,
        status: 'planned'
      });
    }

    const plan = {
      goal: 'episodic-video',
      productionMode: 'hybrid',
      durationSeconds,
      style,
      locale,
      characters,
      scenes,
      assetsNeeded: [
        'character-reference-anchors',
        'background-environment-plates',
        'voiceover-narration'
      ],
      approval: {
        providerId: null,
        knownBudget: null,
        status: 'AWAITING_USER_APPROVAL',
        estimatedAiShots: scenes.filter(s => s.productionType === 'ai-shot').length,
        nativeScenesCount: scenes.filter(s => s.productionType === 'native-vector').length
      }
    };

    return {
      plan,
      summary: `Compiled ${durationSeconds}s project into ${totalScenes} scenes (${plan.approval.estimatedAiShots} AI shots, ${plan.approval.nativeScenesCount} native scenes). Zero spend until approved.`
    };
  }

  _extractCharacters(prompt) {
    const chars = [];
    if (/sara/i.test(prompt)) chars.push({ id: 'char-sara', name: 'Sara', referenceRequired: true });
    if (/leo|john|alex|david/i.test(prompt)) {
      const name = (prompt.match(/leo|john|alex|david/i) || ['Leo'])[0];
      chars.push({ id: `char-${name.toLowerCase()}`, name, referenceRequired: true });
    }
    if (chars.length === 0) {
      chars.push({ id: 'char-protagonist-01', name: 'Protagonist', referenceRequired: true });
    }
    return chars;
  }

  _deriveSceneTitle(prompt, sceneIndex) {
    const titles = [
      'Establishing Setting', 'Character Introduction', 'Inciting Incident',
      'Rising Tension', 'Dramatic Confrontation', 'Climactic Reveal', 'Resolution'
    ];
    return titles[(sceneIndex - 1) % titles.length];
  }

  /**
   * Splits a prompt into on-screen scene lines. Every line is the user's own wording:
   * no filler is invented and nothing is cut in the middle of a word.
   */
  sceneLines(prompt) {
    const cleaned = String(prompt || '')
      .replace(/<\s*[!/?a-z][^>]*>/gi, ' ')
      .replace(/(?:https?|file|blob|data|javascript|vbscript):\/\/\S+/gi, '')
      // The recipe validator rejects URL-like text, so neutralise those sequences.
      .replace(/\b(javascript|vbscript|data|file|blob|https?):/gi, '$1 -')
      .replace(/\/{2,}|</g, ' ')
      .replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ');
    const wordCount = text => text.split(/\s+/).filter(Boolean).length;
    const lines = [];
    for (const sentence of cleaned.split(/(?<=[.!?;])\s+|\n+/)) {
      const text = sentence.replace(/\s+/g, ' ').trim().replace(/[.!?;,:\s]+$/, '');
      if (!text) continue;
      let parts = [text];
      if (text.length > 90) {
        const clauses = text.split(/,\s+/).map(part => part.replace(/^(?:and|then|y|og)\s+/i, ''));
        // Short fragments mean the commas belong to a list, which must stay together.
        if (clauses.every(part => wordCount(part) >= 3)) parts = clauses;
      }
      for (const part of parts) {
        lines.push(...this.splitLong(part));
      }
    }
    if (lines.length) lines[0] = this.stripInstruction(lines[0]) || lines[0];
    return [...new Set(lines.map(line => line.charAt(0).toUpperCase() + line.slice(1)))];
  }

  /** Splits a sentence too long for one scene, preferring a joining word near the middle. */
  splitLong(text) {
    if (text.length <= 144) return text ? [text] : [];
    const joints = [...text.matchAll(/ (?=(?:when|because|so|while|where|which|and|but|cuando|porque|mientras|y|når|fordi|mens|og) )/gi)]
      .map(match => match.index).filter(index => index >= 30 && text.length - index >= 30);
    const middle = text.length / 2;
    const at = joints.sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle))[0]
      ?? (text.lastIndexOf(' ', Math.floor(middle)) > 0 ? text.lastIndexOf(' ', Math.floor(middle)) : 144);
    return [...this.splitLong(text.slice(0, at).trim()), ...this.splitLong(text.slice(at).trim())];
  }

  /** Removes the request wording ("Create a video about …") so it is not shown on screen. */
  stripInstruction(line) {
    return line
      .replace(/^(?:please\s+)?(?:create|make|generate|produce|build)(?:\s+me)?\s+(?:a|an)?\s*(?:short\s+)?video\s+(?:about|on|of|showing|explaining|that\s+explains)\s+/i, '')
      .replace(/^(?:please\s+)?(?:create|make|generate|produce|build)(?:\s+me)?\s+(.+?)\s+video$/i, '$1')
      .replace(/^(?:please\s+)?(?:explain|show)\s+(?=how\b|why\b|what\b)/i, '')
      .replace(/^(?:please\s+)?explain\s+/i, '')
      .replace(/^(?:explica|muestra)\s+(?=cómo\b|por qué\b|qué\b)/i, '')
      .replace(/^(?:forklar|vis)\s+(?=hvordan\b|hvorfor\b|hvad\b)/i, '')
      .trim();
  }

  /** Headline for one scene; long lines get a short headline plus the full sentence as caption. */
  headline(line) {
    if (line.length <= 120) return { title: line, caption: '' };
    const words = [];
    for (const word of line.split(' ')) {
      if ([...words, word].join(' ').length > 60) break;
      words.push(word);
    }
    const weak = /^(?:a|an|the|and|or|of|to|at|in|on|with|for|by|from|their|its|is|are|y|de|la|el|en|con|para|og|i|på|med|til|af)$/i;
    while (words.length > 3 && weak.test(words.at(-1))) words.pop();
    return { title: words.join(' ').replace(/[,;:]$/, '') + '…', caption: line };
  }

  /** Picks a catalog icon that matches the scene text, or none when nothing fits. */
  iconFor(line, used) {
    const rules = [
      ['battery', /batter|batería|batteri/i],
      ['solar-panel', /\bsolar panel|photovolta|solpanel|solcelle|rooftop/i],
      ['shield', /\bprotect|\bsafe|\bsecur|\bdefen|\bbackup|\bproteg|\bsegur|\bbeskyt|\bsikker/i],
      ['water', /\bwater|\bleaks?\b|\bagua\b|grifo|\bfugas?\b|\bvand\b/i],
      ['plant', /\bplants?\b|garden|\bplantas?\b|jard[ií]n|\bplante|\bhave\b/i],
      ['repair', /repair|\bfix(?:es|ing)?\b|\brepar/i],
      ['savings', /\bbills?\b|\bcosts?\b|\bprice|\bmoney|\bbudget|invoice|factura|dinero|regning|penge/i],
      ['sunlight', /\bsun\b|sunlight|midday|clean energy|\bsolar|\bsol\b|mediodía|middag/i],
      ['home-energy', /\bhomes?\b|\bhouse|blackout|hogar|\bcasa\b|\bhjem|\bhus\b/i],
      ['lock', /password|\block\b|privacy|encrypt|contraseña|adgangskode/i],
      ['energy-flow', /\benergy|electric|\bpower|\bcharg|energía|\benergi/i],
      ['power-grid', /\bgrid\b|elnet|red eléctrica|neighbou?rhoods|barrios|kvarterer/i],
      ['columns', /\bgrow|\bscal(?:e|ing)|increase|\bdata\b|metric|\breport|percent|\bcrec|\bdatos|vækst/i],
      ['organization', /\bteams?\b|organi[sz]ation|hierarchy|equipo|\bhold\b/i],
      ['network', /\bconnect|\bnetwork|\bshar(?:e|ing)|\bonline\b|netværk/i],
      ['book', /\blearn|\bread(?:ing)?\b|\bstud|school|\bbooks?\b|aprend|lectura|\blæs|skole/i],
      ['workflow', /\bsteps?\b|workflow|\bpasos?\b|\btrin\b/i],
      ['calendar', /\bdays?\b|\bweek|\bmonth|\byears?\b|schedule|\bplan\b|saturday|sunday|\bsemana|\bdag\b|\buge\b/i],
      ['timer', /\btime\b|\bfast\b|minute|\bhour|quick|tiempo|rápid|hurtig/i],
      ['location', /\bplace|\bmap\b|travel|caf[eé]\b|lugar|\bsted\b/i]
    ];
    return rules.find(([id, pattern]) => !used.has(id) && pattern.test(line))?.[0];
  }

  /** Turns a brief into a scene-per-sentence VisualRecipe (Full HD, soft cross-fades). */
  buildPromptRecipe(brief, options = {}) {
    const catalog = options.catalog || root.StudioProceduralCatalog;
    const requested = Number(brief.seconds) || 30;
    const all = brief.scenes?.length ? brief.scenes
      : [...new Set([brief.topic, ...String(brief.facts || '').split('\n')].map(line => String(line || '').trim()).filter(Boolean))];
    const lines = all.slice(0, Math.max(1, Math.min(8, Math.floor(requested / 4))));
    // Imported footage needs one scene per clip, so a line may stay on screen across clips.
    const count = Math.max(lines.length, Math.min(8, options.minScenes || 0));
    // A scene held longer than eight seconds feels frozen, so short prompts give shorter videos.
    const seconds = options.keepDuration ? requested : Math.max(6, Math.min(requested, count * 8));
    const durationFrames = seconds * 30;
    const overlap = count > 1 ? 12 : 0;
    const scheduled = durationFrames + overlap * (count - 1);
    const used = new Set();
    const two = number => String(number).padStart(2, '0');
    const shots = Array.from({ length: count }, (_, index) => {
      const part = Math.floor(index * lines.length / count);
      const line = lines[part];
      const { title, caption } = this.headline(Array.from(line).slice(0, 144).join(''));
      const content = { eyebrow: lines.length > 1 ? `${two(part + 1)} / ${two(lines.length)}` : '', title, caption };
      let icon = this.iconFor(line, used);
      if (icon && catalog && !catalog.get(icon)) icon = undefined;
      if (icon) used.add(icon);
      const last = index === count - 1;
      return {
        id: `shot-${index + 1}`, purpose: 'spotlight', componentId: 'spotlight',
        payload: { content, ...(icon ? { icon } : {}) },
        durationFrames: Math.floor(scheduled / count) + Number(index < scheduled % count),
        transitionOut: last || !overlap ? { type: 'cut', overlap: 0 } : { type: 'fade', overlap },
        assetRefs: {}, alternative: 0
      };
    });
    const clip = (value, max) => Array.from(String(value || '')).slice(0, max).join('').trim();
    return {
      schemaVersion: 1, plannerVersion: 1, seed: 0, intent: brief.intent || 'education',
      topic: clip(brief.topic || lines[0], 120), purpose: clip(brief.purpose || lines.at(-1), 144),
      audience: clip(brief.audience || 'Online viewers', 96), locale: brief.locale || 'en',
      aspect: brief.aspect || '16:9', styleId: brief.styleId || 'product', resolution: 'full-hd',
      durationFrames, shots
    };
  }

  /**
   * Builds a clean VisualRecipe brief from a natural-language prompt.
   */
  buildBriefFromPrompt(prompt, options = {}) {
    const scenes = this.sceneLines(prompt);
    if (!scenes.length) throw new Error('Prompt must be a non-empty string');
    const locale = ['en', 'es', 'da'].includes(options.locale) ? options.locale : 'en';
    const audience = { en: 'Online viewers', es: 'Audiencia digital', da: 'Online seere' }[locale];
    const cleanText = scenes.join('. ');
    const intent = /\b(compare|versus|vs\b|difference|better)\b/i.test(cleanText) ? 'launch'
      : /\b(history|timeline|day \d|year \d|evolv)\b/i.test(cleanText) ? 'history'
      : /\b(revenue|metric|chart|percent|data|report)\b/i.test(cleanText) ? 'launch'
      : /\b(how|explain|step|guide|learn|tutorial|why)\b/i.test(String(prompt)) ? 'education'
      : 'launch';
    const clip = (value, max) => Array.from(value).slice(0, max).join('').trim();

    return {
      topic: clip(scenes[0], 120),
      purpose: clip(scenes.at(-1), 144),
      audience: clip(options.audience || audience, 96),
      facts: (scenes.length > 1 ? scenes.slice(1) : scenes).join('\n'),
      scenes,
      intent,
      locale,
      aspect: options.aspect || '9:16',
      styleId: options.styleId || 'product',
      seconds: Number(options.seconds) || 30
    };
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PromptCompiler };
}
root.CreativeStudio = root.CreativeStudio || {};
root.CreativeStudio.PromptCompiler = PromptCompiler;
})(typeof globalThis !== 'undefined' ? globalThis : window);
