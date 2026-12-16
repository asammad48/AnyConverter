/**
 * Turns a pasted script into beats with a staging choice for each, and lists
 * everything the script mentions that cannot be drawn. Rules only: the same
 * script always gives the same plan.
 */
(function (root) {
  'use strict';

  const MAX_SECONDS = 60;
  const WORDS_PER_SECOND = 2.6;
  const MAX_BEAT_WORDS = 13;

  const countWords = text => (text.match(/\S+/g) || []).length;

  /* ---------------------------------------------------------------- beats */

  function sentences(script) {
    const guarded = script.replace(/\b(Mr|Mrs|Ms|Dr|St)\./g, '$1\u0001');
    return guarded.split(/\n+/)
      .flatMap(block => block.split(/(?<=[.!?…]["”’)]?)\s+/))
      .map(part => part.replace(/\u0001/g, '.').replace(/\s+/g, ' ').trim())
      .filter(part => /[A-Za-z0-9]/.test(part));
  }

  /** Cuts a long sentence at the natural break nearest its middle. */
  function shorten(sentence) {
    const words = sentence.split(' ');
    if (words.length <= MAX_BEAT_WORDS) return [sentence];
    const middle = words.length / 2;
    const nearest = test => {
      let best = 0;
      for (let i = 3; i <= words.length - 3; i++) {
        if (test(i) && (!best || Math.abs(i - middle) < Math.abs(best - middle))) best = i;
      }
      return best;
    };
    const at = nearest(i => /[,;:—–]$/.test(words[i - 1]))
      || nearest(i => /^(and|but|so|because|when|while|until|then|as|who|which)$/i.test(words[i]))
      || Math.round(middle);
    return [...shorten(words.slice(0, at).join(' ')), ...shorten(words.slice(at).join(' '))];
  }

  function split(script) {
    const parts = sentences(script).flatMap(shorten);
    const beats = [];
    for (const part of parts) {
      const last = beats[beats.length - 1];
      // Very short sentences share a shot with the one before them.
      if (last && countWords(last) < 4 && countWords(last) + countWords(part) <= MAX_BEAT_WORDS) {
        beats[beats.length - 1] = `${last} ${part}`;
      } else {
        beats.push(part);
      }
    }
    return beats;
  }

  /* ---------------------------------------------------------------- length */

  const estimateSeconds = script => countWords(script) / WORDS_PER_SECOND + split(script).length * 0.4 + 0.9;

  /** Returns a message when the script cannot be used, otherwise null. */
  function check(script) {
    const words = countWords(script);
    if (!words) return 'Type or paste a script first.';
    const letters = script.match(/\p{L}/gu) || [];
    const latin = script.match(/\p{Script=Latin}/gu) || [];
    if (!letters.length) return 'The script has no words to speak.';
    if (latin.length < letters.length * 0.8) return 'The voice speaks English only. Paste an English script.';
    if (words < 3) return 'The script is too short. Write at least one full sentence.';
    const seconds = estimateSeconds(script);
    if (seconds > MAX_SECONDS * 1.12) {
      const over = Math.ceil((seconds - MAX_SECONDS) * WORDS_PER_SECOND);
      return `The script would last about ${Math.round(seconds)} s; the limit is ${MAX_SECONDS} s. Remove about ${over} words.`;
    }
    return null;
  }

  /* ---------------------------------------------------------------- choices */

  const has = (line, pattern) => new RegExp(`\\b(?:${pattern})\\b`, 'i').test(line);

  const PLACE_RULES = [
    ['bridge', 'bridge|gorge|cliff|ravine|canyon|river|edge|chasm|drop'],
    ['track', 'tracks?|rails?|sleepers?|on the line|down the line|crossing'],
    ['hut', 'hut|cabin|box|post|job|keeper|door|home|house|station'],
    ['lineside', 'field|fields|meadow|grass|flowers?|hill|valley|countryside|fence|beside']
  ];

  const TRAIN_RULES = [
    ['braking', 'brakes?|braking|screech\\w*|screamed|sparks?|skidd\\w*'],
    ['stopped', 'stopped|halted|stood still|came to a stop'],
    ['passing', 'thunder\\w*|roar\\w* (?:past|by)|rush\\w* (?:past|by)|passed|passing|went by|rattled'],
    ['far', 'whistl\\w*|horn|distance|far (?:off|away)|faint'],
    ['approaching', 'train|trains|engine|locomotive|coming|approach\\w*|carriages?']
  ];

  const ACTION_RULES = [
    ['run', 'run|runs|ran|running|rush(?:es|ed|ing)?|hurr(?:y|ies|ied|ying)|sprint\\w*|race[sd]?|chased?|fled|flee'],
    ['swing', 'swing|swings|swung|swinging|wave|waves|waved|waving|signal(?:s|led|ed)? to|lifted|raised|held (?:it )?(?:high|up)|flag(?:s|ged)? down'],
    ['point', 'point|points|pointed|pointing|look(?:s|ed)? (?:at|up|down|out)|saw (?:the|a|an)|over there|noticed|showed?|behold']
  ];

  const SHOCKED = 'gone|suddenly|crash\\w*|broken|broke|fell|collapsed?|afraid|scared|terrif\\w*|gasp\\w*|horror|froze|danger\\w*|oh no|screamed|disaster|too late|vanished|missing|no way';
  const DETERMINED = 'must|had to|decided|grabbed|ran|hard|would not|refused|never give|fought|tried|brave\\w*|quickly|determined|promised';

  const FALLBACK_FRAMINGS = ['wide', 'medium', 'close', 'low', 'medium', 'side'];

  function staging(lines) {
    const all = lines.join(' ');
    const lantern = has(all, 'lanterns?|lamps?|signals?|torch|candle');
    let place = 'hut', train = 'none', mood = has(all, 'night|tonight|evening|dusk|dark\\w*|midnight|sunset') ? 'dusk' : 'golden';
    let previous = null, placed = false;
    const railway = has(all, 'trains?|engines?|locomotives?|railway|rails|carriages?');

    return lines.map((line, i) => {
      const named = PLACE_RULES.find(([, words]) => has(line, words))?.[0];
      if (named) place = named;
      // A script that names no place moves along the line every two shots.
      else if (!placed && !railway) place = ['hut', 'lineside', 'track'][Math.floor(i / 2) % 3];
      placed = placed || Boolean(named);
      if (has(line, 'morning|noon|afternoon|sunny|daytime|dawn')) mood = 'golden';
      if (has(line, 'night|tonight|evening|dusk|dark\\w*|midnight|sunset')) mood = 'dusk';

      // Horns, brakes and "stopped" only mean the train in a story that has one.
      const mentioned = railway ? TRAIN_RULES.find(([, words]) => has(line, words))?.[0] : undefined;
      if (railway && has(line, 'missed (?:the )?(?:\\w+ )?train|no train|train (?:had |has )?(?:gone|left)')) {
        train = 'none';
      } else if (mentioned) {
        // A train already stopped stays stopped until it is said to move again.
        train = train === 'stopped' && mentioned === 'approaching' && !has(line, 'coming|approach\\w*') ? 'stopped' : mentioned;
      } else if (train === 'braking') {
        train = 'stopped';
      } else if (train === 'passing') {
        train = 'none';
      }

      const action = ACTION_RULES.find(([, words]) => has(line, words))?.[0] || 'idle';
      const expression = has(line, SHOCKED) || /!$/.test(line) ? 'shocked' : has(line, DETERMINED) ? 'determined' : 'calm';

      // A train that cannot be shown here moves the shot to a place where it can.
      const trainSpoken = Boolean(mentioned) && train !== 'none';
      let here = place;
      if (!root.StudioToonShots.PLACES[here].trains.includes(train)) {
        if (!trainSpoken) train = 'none';
        else here = place = here === 'bridge' ? 'track' : 'lineside';
      }
      // The line is seen best from the meadow, so an unplaced train line is staged there.
      if (mentioned && !named && here === 'hut' && train !== 'none') here = 'lineside';

      let framing;
      if (train === 'braking') framing = 'wheels';
      else if (action === 'run') framing = 'side';
      else if (action === 'swing') framing = 'low';
      else if (here === 'bridge') framing = 'high';
      else if (train === 'passing') framing = 'medium';
      else if (expression === 'shocked') framing = 'close';
      else if (i === 0) framing = 'wide';
      else if (i === lines.length - 1) framing = 'close';
      else framing = FALLBACK_FRAMINGS[i % FALLBACK_FRAMINGS.length];
      // A train that is on its way has to be seen, which a side view cannot do.
      if (framing === 'side' && action !== 'run' && (train === 'approaching' || train === 'far')) framing = 'wide';
      if (framing === previous) framing = ['medium', 'wide', 'close', 'low'].find(f => f !== previous);
      previous = framing;

      const effects = [];
      if (train === 'braking') effects.push('sparks', 'shake');
      else if (has(line, 'crash\\w*|shook|shake\\w*|thunder\\w*|explo\\w*|earthquake|collapsed?')) effects.push('shake');

      return {
        line,
        world: 'railway',
        place: here,
        mood,
        framing,
        camera: action === 'run' || framing === 'wheels' || train === 'passing' || i % 3 === 1 ? 'track' : 'push-in',
        train,
        actors: [{ id: 'mabel', action, expression, prop: lantern ? 'lantern' : 'none' }],
        effects
      };
    });
  }

  /* --------------------------------------------------------------- missing */

  const keepPicture = { id: 'keep', label: 'Leave it out (voice only)' };
  const useMabel = { id: 'mabel', label: 'Show Mabel instead', patch: { actor: 'mabel' } };
  const useScenery = { id: 'scenery', label: 'Show scenery only', patch: { actor: 'none', framing: 'scenery' } };
  const atPlace = id => ({ id: `place-${id}`, label: `Show the ${root.StudioToonShots.PLACES[id].label.toLowerCase()}`, patch: { place: id } });
  const doing = (id, label) => ({ id: `action-${id}`, label, patch: { action: id } });
  const showTrain = { id: 'train', label: 'Show the train', patch: { train: 'approaching' } };
  const showLantern = { id: 'lantern', label: 'Use the lantern', patch: { prop: 'lantern' } };

  const ACTION_CHOICES = () => [
    doing('idle', 'Mabel stands'), doing('run', 'Mabel runs'),
    doing('point', 'Mabel points'), doing('swing', 'Mabel waves her arm')
  ];

  /** [concept, pattern, closest choice id] */
  const LEXICON = {
    place: [
      ['kitchen', 'kitchens?', 'hut'], ['house', 'house|houses|home', 'hut'], ['room', 'bedroom|bathroom|living room|room|rooms', 'hut'],
      ['office', 'offices?', 'hut'], ['school', 'schools?|classroom|college|university', 'hut'], ['shop', 'shops?|stores?|market|mall|bakery', 'hut'],
      ['restaurant', 'restaurant|cafe|café|diner', 'hut'], ['hospital', 'hospital|clinic', 'hut'], ['workshop', 'workshop|factory|garage|lab|laboratory', 'hut'],
      ['building', 'castle|palace|tower|church|mosque|temple|museum|library|bank|hotel|stadium|prison|tombs?|pyramids?', 'hut'],
      ['station', 'station|platform', 'hut'],
      ['city', 'city|cities|town|village|street|streets', 'lineside'], ['road', 'road|roads|highway', 'track'],
      ['forest', 'forest|jungle|woods', 'lineside'], ['desert', 'desert|dunes?', 'lineside'], ['farm', 'farm|barn|garden|park|yard', 'lineside'],
      ['mountain', 'mountains?|volcano|cave', 'bridge'], ['sea', 'sea|ocean|beach|lake|island|pond|underwater', 'bridge'],
      ['space', 'space|moon|mars|planet|galaxy|stars', 'lineside'], ['airport', 'airport|runway', 'lineside']
    ],
    character: [
      ['man', 'man|men|boy|boys|guy|gentleman|he|him|his', 'mabel'],
      ['family', 'mother|father|mom|mum|dad|brother|sister|son|daughter|grandma|grandpa|grandmother|grandfather|wife|husband|baby|family', 'mabel'],
      ['person', 'friend|friends|stranger|neighbou?r|people|crowd|everyone|passengers?|villagers?|children|child|kids?', 'scenery'],
      ['job', 'driver|doctor|nurse|teacher|student|farmer|police\\w*|officer|soldier|king|queen|prince|princess|boss|chef|scientist|thief|robber|pilot|captain|worker', 'mabel'],
      ['animal', 'dogs?|puppy|cats?|kitten|birds?|horses?|cows?|sheep|goats?|lions?|tigers?|bears?|wolf|wolves|fox|rabbits?|fish|snakes?|elephants?|monkeys?|mouse|mice|animals?', 'scenery'],
      ['creature', 'robot|alien|monster|dragon|ghost|giant|witch|wizard', 'scenery']
    ],
    vehicle: [
      ['road vehicle', 'car|cars|bus|truck|lorry|van|taxi|motorbike|motorcycle|bicycle|bike', 'train'],
      ['boat', 'boat|ship|ferry|submarine', 'keep'], ['aircraft', 'plane|airplane|aeroplane|helicopter|rocket|spaceship|balloon', 'keep']
    ],
    prop: [
      ['light', 'torch|candle|flashlight', 'lantern'],
      ['device', 'phone|radio|computer|laptop|television|tv|camera|robot arm|screen', 'keep'],
      ['furniture', 'table|chair|desk|bed|sofa|window|ladder|stairs', 'keep'],
      ['object', 'book|letter|map|key|keys|money|coins?|gold|treasure|ring|box of \\w+|bag|suitcase|umbrella|clock|bell|flag|rope|hammer|sword|gun|knife|ball|gift|crown|mirror', 'keep'],
      ['food', 'food|bread|cake|pizza|apple|coffee|tea|water bottle|soup', 'keep']
    ],
    action: [
      ['walk', 'walk|walks|walked|walking|stroll\\w*|marched', 'action-run'],
      ['sit', 'sit|sits|sat|sitting|lay|lying|sleep|sleeps|slept|sleeping|kneel\\w*|knelt', 'action-idle'],
      ['jump', 'jump\\w*|leap\\w*|dance[sd]?|dancing|climb\\w*|swim\\w*|swam', 'action-swing'],
      ['hands', 'cook\\w*|eat|eats|ate|eating|drink\\w*|drank|write|writes|wrote|writing|reads|reading|dig|digs|dug|throws?|threw|build\\w*|built|fix|fixed|repair\\w*|paint\\w*|cut|cuts|sawed|open\\w*|carr(?:y|ies|ied)|push\\w*|pull\\w*|hug\\w*|kiss\\w*|fight\\w*|drive|drives|drove|driving', 'action-idle'],
      ['feeling', 'cry|cries|cried|crying|laugh\\w*|smile[sd]?|wept', 'action-idle']
    ],
    weather: [
      ['weather', 'rain\\w*|snow\\w*|storm\\w*|lightning|fog\\w*|mist|wind|windy|flood\\w*', 'keep'],
      ['fire', 'fire|flames?|smoke|explosion|exploded', 'keep']
    ]
  };

  const KIND_LABEL = {
    place: 'place', character: 'character', vehicle: 'vehicle', prop: 'prop',
    action: 'action', weather: 'effect', name: 'name'
  };

  function choicesFor(kind, concept, closest) {
    const places = ['hut', 'lineside', 'track', 'bridge'];
    let list;
    if (kind === 'place') list = places.map(atPlace);
    else if (kind === 'character' || kind === 'name') list = [useMabel, useScenery];
    else if (kind === 'vehicle') list = closest === 'train' ? [showTrain] : [];
    else if (kind === 'prop') list = closest === 'lantern' ? [showLantern] : [];
    else if (kind === 'action') list = ACTION_CHOICES();
    else list = [];
    list = [...list, keepPicture];
    const wanted = kind === 'place' ? `place-${closest}` : closest;
    const first = list.find(choice => choice.id === wanted) || keepPicture;
    // The closest match is listed first and labelled, but never preselected.
    return [{ ...first, closest: true }, ...list.filter(choice => choice.id !== first.id)];
  }

  // Capitalised words that are not the name of a person or place.
  const NOT_NAMES = /^(I|I'm|I've|I'll|I'd|Mabel|No|And|But|So|Then|The|A|An|She|He|It|They|We|You|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December|OK|English)$/;

  // A sentence that opens "Omar walked…" or "Sara is…" is naming someone.
  const OPENING_NAME = /(?:^|[.!?]\s+)([A-Z][a-z]{2,})(?:'s)?(?=\s+(?:is|was|has|had|said|says|ran|went|saw|knew|took|got|came|stood|sat|woke|lived|[a-z]{3,}ed)\b)/g;
  const OPENERS = /^(The|This|That|These|Those|Then|There|They|Their|Mabel|She|Her|Hers|His|Its|Our|Your|One|Two|Three|Every|Each|All|Some|Nobody|Somebody|Someone|Nothing|Something|Everything|And|But|Yet|Now|Soon|Later|Suddenly|Finally|Still|Even|Only|Just|Not|Never|Always|Tonight|Today|Tomorrow|Yesterday|When|While|What|Who|How|Why|Where|After|Before|Outside|Inside|Another|Time|Night|Morning|Evening|Day|Smoke|Steam|Silence|Darkness|Light|Rain|Snow|Wind|Metal|Wood|Water|Train|Engine|Lamp|Lantern|Bridge|Track|Rail)$/;

  function missing(lines) {
    const found = new Map();
    const note = (kind, concept, word, closest, beat) => {
      const key = `${kind}:${concept}`;
      if (!found.has(key)) {
        found.set(key, { key, kind, label: KIND_LABEL[kind], words: [], beats: [], choices: choicesFor(kind, concept, closest) });
      }
      const item = found.get(key);
      if (!item.words.includes(word.toLowerCase())) item.words.push(word.toLowerCase());
      if (!item.beats.includes(beat)) item.beats.push(beat);
    };

    lines.forEach((line, beat) => {
      const known = new Set();
      for (const [kind, entries] of Object.entries(LEXICON)) {
        for (const [concept, pattern, closest] of entries) {
          for (const match of line.matchAll(new RegExp(`(?<![\\w'’])(?:${pattern})(?![\\w])`, 'gi'))) {
            known.add(match[0].toLowerCase());
            // "No phone" and "without a map" ask for the thing not to be there.
            if (/\b(no|without|not a|never)\s+(an?\s+|the\s+)?$/i.test(line.slice(0, match.index))) continue;
            note(kind, concept, match[0], closest, beat);
          }
        }
      }
      // A capital letter in mid-sentence usually marks a person or place.
      const middle = [...line.matchAll(/(?<=[a-z,;]\s)([A-Z][a-z]+)/g)].map(match => match[1]);
      // Plural openers ("Brakes screamed") are things, not names.
      const opening = [...line.matchAll(OPENING_NAME)].map(match => match[1]).filter(word => !OPENERS.test(word) && !word.endsWith('s'));
      for (const word of [...opening, ...middle]) {
        if (!NOT_NAMES.test(word) && !known.has(word.toLowerCase())) note('name', word, word, 'mabel', beat);
      }
    });
    return [...found.values()];
  }

  /* ---------------------------------------------------------------- result */

  function plan(script) {
    const error = check(script);
    if (error) throw new Error(error);
    const lines = split(script);
    return { beats: staging(lines), missing: missing(lines) };
  }

  /** Returns the beats with the user's answers about missing things applied. */
  function apply(beats, items, answers) {
    const { PLACES, FRAMINGS } = root.StudioToonShots;
    const out = beats.map(beat => ({ ...beat, effects: [...beat.effects], actors: beat.actors.map(a => ({ ...a })) }));
    for (const item of items) {
      const patch = item.choices.find(choice => choice.id === answers[item.key])?.patch;
      if (!patch) continue;
      for (const index of item.beats) {
        const beat = out[index];
        if (patch.place) beat.place = patch.place;
        if (patch.train) beat.train = patch.train;
        if (patch.framing) beat.framing = patch.framing;
        if (patch.actor === 'none') beat.actors = [];
        if (patch.actor === 'mabel' && !beat.actors.length) beat.actors = [{ id: 'mabel', action: 'idle', expression: 'calm', prop: 'none' }];
        if (patch.action && beat.actors[0]) beat.actors[0].action = patch.action;
        if (patch.prop && beat.actors[0]) beat.actors[0].prop = patch.prop;
        if (!PLACES[beat.place].trains.includes(beat.train)) beat.train = 'none';
        if (FRAMINGS[beat.framing].train && beat.train === 'none') beat.framing = 'medium';
      }
    }
    return out;
  }

  root.StudioToonPlanner = { MAX_SECONDS, split, check, estimateSeconds, plan, apply };
})(globalThis);
