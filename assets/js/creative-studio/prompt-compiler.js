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
   * Builds a clean VisualRecipe brief & narration lines from a natural-language prompt.
   */
  buildBriefFromPrompt(prompt, options = {}) {
    const cleanText = String(prompt || '')
      .replace(/<\s*[!/?a-z][^>]*>/gi, ' ')
      .replace(/(?:https?|file|blob|data|javascript|vbscript):\/\/\S+/gi, '')
      .replace(/[\u0000-\u001f\u007f]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleanText) throw new Error('Prompt must be a non-empty string');

    const locale = ['en', 'es', 'da'].includes(options.locale) ? options.locale : 'en';
    const rawClauses = cleanText
      .split(/[.!?;,]+|\band\b|\bthen\b/i)
      .map(s => s.trim())
      .filter(s => s.length >= 6 && s.length <= 140);

    const defaultsByLocale = {
      en: {
        audience: 'Online viewers',
        purpose: 'Deliver a clear visual story built directly from your prompt',
        fallbacks: ['Introduce the core idea clearly', 'Show the key visual transformation', 'Explain why the outcome matters', 'Finish with a memorable call to action']
      },
      es: {
        audience: 'Audiencia digital',
        purpose: 'Contar una historia visual clara directamente desde tu idea',
        fallbacks: ['Presenta la idea principal con claridad', 'Muestra la transformación visual clave', 'Explica por qué importa el resultado', 'Cierra con una llamada a la acción clara']
      },
      da: {
        audience: 'Online seere',
        purpose: 'Fortæl en klar visuel historie direkte ud fra din prompt',
        fallbacks: ['Præsenter hovedideen tydeligt', 'Vis den centrale visuelle forvandling', 'Forklar hvorfor resultatet er vigtigt', 'Afslut med en tydelig opfordring']
      }
    }[locale];

    const firstClause = (rawClauses[0] || cleanText).trim();
    const topic = Array.from(firstClause).slice(0, 72).join('').trim() || 'AI Video Story';
    const purpose = defaultsByLocale.purpose.slice(0, 144);
    const audience = (options.audience || defaultsByLocale.audience).slice(0, 96);
    const facts = [...rawClauses.slice(0, 5), ...defaultsByLocale.fallbacks]
      .filter((item, idx, arr) => arr.indexOf(item) === idx)
      .slice(0, 4)
      .map(line => Array.from(line).slice(0, 140).join('').trim());

    const intent = /\b(compare|versus|vs\b|difference|better)\b/i.test(cleanText) ? 'launch'
      : /\b(history|timeline|day \d|year \d|evolv)\b/i.test(cleanText) ? 'history'
      : /\b(revenue|metric|chart|percent|data|report)\b/i.test(cleanText) ? 'launch'
      : /\b(how|explain|step|guide|learn|tutorial|why)\b/i.test(cleanText) ? 'education'
      : 'launch';

    return {
      topic,
      purpose,
      audience,
      facts: facts.join('\n'),
      intent,
      locale,
      aspect: options.aspect || '9:16',
      styleId: options.styleId || 'editorial',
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
