/**
 * A film made of one painted background per line, with one to three cartoon
 * characters in front. renderFrame(n) depends only on n, the story, the pictures
 * and the audio.
 */
(function (root) {
  'use strict';

  const WIDTH = 1080;
  const HEIGHT = 1920;
  const FPS = 30;
  const COATS = {
    yellow: '#f2b327', blue: '#3f7fd0', red: '#cf4440', green: '#3f9a62', purple: '#8a5bb8', white: '#f1ede4'
  };
  const HATS = ['cap', 'explorer', 'chef', 'rain', 'none'];
  // What tells the characters apart besides hat and coat.
  const HAIR = [{ hair: '#a4482a', ink: '#ffffff' }, { hair: '#2f2330', ink: '#ffe36e' }, { hair: '#e0a33c', ink: '#9fe8ff' }];
  const VOICES = { female: ['af_heart', 'bf_emma', 'af_bella'], male: ['am_michael', 'bm_george', 'am_puck'] };

  /** Where a lone character stands, shot by shot. size: scale. x: across the frame. feet: ground line. */
  const SOLO = [
    { size: 0.8, x: 0.5, feet: 0.92 },
    { size: 0.66, x: 0.3, feet: 0.9 },
    { size: 1.4, x: 0.52, feet: 1.2, close: true },
    { size: 0.68, x: 0.7, feet: 0.91 }
  ];
  const GROUPS = {
    1: { size: 0.85, xs: [0.5] },
    2: { size: 0.7, xs: [0.28, 0.72] },
    3: { size: 0.54, xs: [0.21, 0.5, 0.79] }
  };
  /** How many are on screen, picture by picture. */
  const COUNTS = [3, 2, 'close', 3, 1, 2];
  // Only the speaker's own excitement counts, not any line that mentions love.
  const JOY = /\b(i(['’]d| would| will)?( really| still| so)* love|can['’]?t wait|cannot wait|i am coming back|hooray|yay)\b/i;
  const GREETING = /^(hi|hello|hey|bye|goodbye)\b/i;
  const SERIOUS = /\b(died?|dead|death|killed|war|disease|danger(ous)?|slaves?|disaster)\b/i;

  const FACES = ['calm', 'happy', 'curious', 'shocked', 'determined'];
  const GESTURES = ['idle', 'point', 'run', 'wave', 'think', 'cheer', 'shrug'];

  const lerp = (a, b, k) => a + (b - a) * k;

  function castOf(story) {
    const cast = story.cast?.length ? story.cast.slice(0, 3) : [{ name: '', hat: story.hat, coat: story.coat }];
    const used = { female: 0, male: 0 };
    return cast.map((member, i) => {
      // The script says whose voice suits each name; without that the second voice is a man's.
      const kind = VOICES[member.voice] ? member.voice : i === 1 ? 'male' : 'female';
      return {
        ...HAIR[i],
        // A named voice is kept only while it suits the chosen gender.
        voice: VOICES[kind].includes(member.voiceName) ? member.voiceName : VOICES[kind][used[kind]++],
        short: kind === 'male',
        // A child is drawn smaller than the adults beside them.
        scale: member.child ? 0.78 : 1,
        glasses: Boolean(member.glasses),
        moustache: Boolean(member.moustache),
        name: member.name,
        coat: COATS[member.coat] || Object.values(COATS)[i],
        hat: HATS.includes(member.hat) ? member.hat : 'cap'
      };
    });
  }

  const speakerOf = (story, beat) => Math.max(0, (story.cast || []).slice(0, 3).findIndex(m => m.name === beat.speaker));
  const voiceFor = (story, beat) => castOf(story)[speakerOf(story, beat)].voice;

  /**
   * The face and gesture for each line. A script whose writer chose them (ai)
   * keeps that choice; otherwise, and where the choice is missing or cheerful
   * about something grave, they follow from what kind of line it is.
   */
  function direct(beats, ai = false) {
    const used = {};
    return beats.map(beat => {
      const line = String(beat.line || '').trim().replace(/["'\u2019\u201d]+$/, '');
      const [expression, moves] =
        GREETING.test(line) ? ['happy', ['wave']]
        : SERIOUS.test(line) ? [line.endsWith('?') ? 'curious' : 'calm', ['idle', 'think']]
        : JOY.test(line) && !line.endsWith('?') ? ['happy', ['cheer']]
        : line.endsWith('?') ? ['curious', ['think', 'idle']]
        : line.endsWith('!') ? ['shocked', ['point']]
        : ['happy', ['point', 'idle']];
      const key = `${beat.speaker || ''} ${moves.join()}`;
      const turn = used[key] = (used[key] ?? -1) + 1;
      // Running is kept for a lone character, who has room to do it.
      const ruled = { expression, action: beat.action === 'run' && !beat.speaker ? 'run' : moves[turn % moves.length] };
      if (!ai) return ruled;
      const grave = SERIOUS.test(line);
      const face = FACES.includes(beat.expression) && !(grave && beat.expression === 'happy');
      // Running needs room, so it is left to a character on its own.
      const gesture = GESTURES.includes(beat.action) && !(grave && ['cheer', 'wave'].includes(beat.action))
        && !(beat.action === 'run' && beat.speaker);
      return { expression: face ? beat.expression : ruled.expression, action: gesture ? beat.action : ruled.action };
    });
  }

  /** A line that shows only a picture or a diagram, with nobody in front. */
  const bare = beat => beat.kind === 'insert' || (beat.kind === 'diagram' && root.StudioToonOverlays?.usable(beat.diagram));

  /**
   * Loads every picture a story uses. address(name) gives where a file is.
   * A missing object or step picture is left out; a missing background is an error.
   */
  async function load(story, address) {
    const picture = async name => {
      const image = new Image();
      image.src = address(name);
      await image.decode();
      return image;
    };
    const optional = name => (name ? picture(name).catch(() => null) : null);
    const images = await Promise.all(story.beats.map(beat => picture(beat.image)));
    const extras = await Promise.all(story.beats.map(async beat => ({
      items: await Promise.all((beat.diagram?.items || []).map(item => optional(item.image))),
      prop: await optional(beat.prop?.image)
    })));
    return { images, extras };
  }

  /** Timed captions in the SRT format that video sites accept. */
  function srt(beats) {
    const stamp = seconds => new Date(Math.round(seconds * 1000)).toISOString().slice(11, 23).replace('.', ',');
    return beats.flatMap(beat => beat.captions)
      .map((c, i) => `${i + 1}\n${stamp(c.start)} --> ${stamp(c.end)}\n${c.text}\n`).join('\n');
  }

  /**
   * Who is on screen for each line. The number changes every "span" lines, or when
   * a shared picture does, and the speaker is always there.
   * beats: [{ image }], speakers: cast index per line.
   */
  function presence(beats, speakers, members, span = 1) {
    const out = [];
    for (let from = 0, block = 0; from < beats.length; block++) {
      let to = from + 1;
      while (to < beats.length && (to - from < span || (beats[to].image && beats[to].image === beats[from].image))) to++;
      const kind = members > 1 ? COUNTS[block % COUNTS.length] : 1;
      const talkers = [...new Set(speakers.slice(from, to))];
      const count = kind === 'close' ? 1 : Math.min(kind, members);
      const others = Array.from({ length: members }, (_, i) => (talkers[0] + i) % members).filter(i => !talkers.includes(i));
      const group = [...talkers, ...others].slice(0, count).sort((a, b) => a - b);
      for (let i = from; i < to; i++) {
        const who = bare(beats[i]) ? [] : count === 1 ? [speakers[i]] : group;
        out.push({ who, close: members > 1 && kind === 'close' && !beats[i].prop, from });
      }
      from = to;
    }
    return out;
  }

  /**
   * Moving from one side to the standing place, at the speed the stride covers.
   * Returns { x, moving } at "time" seconds after setting off.
   */
  function travel(from, to, speed, time) {
    const needed = Math.abs(to - from) / speed;
    return time >= needed ? { x: to, moving: false } : { x: from + (to - from) * Math.max(0, time) / needed, moving: true };
  }

  /** Mouth shape from how often the speech wave crosses zero around a frame. */
  function mouthShape(audio, frame) {
    const from = Math.floor(frame / FPS * 48000), to = Math.min(audio.length, from + 1600);
    let crossings = 0;
    for (let i = from + 1; i < to; i++) if ((audio[i] >= 0) !== (audio[i - 1] >= 0)) crossings++;
    const rate = crossings / Math.max(1, to - from);
    return rate > 0.12 ? 'wide' : rate < 0.035 ? 'round' : 'open';
  }

  /** Loudness of the speech around a frame, 0 to 1, to move the mouth. */
  function loudness(audio, frame) {
    const from = Math.floor(frame / FPS * 48000), to = Math.min(audio.length, from + 1600);
    let sum = 0;
    for (let i = from; i < to; i++) sum += audio[i] * audio[i];
    return Math.min(1, Math.sqrt(sum / Math.max(1, to - from)) * 9);
  }

  /** images: one loaded picture per beat; voices: one per beat. */
  function createPictureFilm(story, voices, images, extras = []) {
    const Character = root.StudioToonCharacter, Rig = root.StudioToonRig, Captions = root.StudioToonCaptions;
    if (images.length !== story.beats.length || images.some(image => !image)) {
      throw new Error('Every line needs its background picture');
    }
    const cut = root.StudioToonDirector.timeline(story, voices, story.long ? 300 : undefined);
    const cast = castOf(story);
    const speakers = cut.beats.map(beat => speakerOf(story, beat));
    // In a story that stays in one place for many lines, the shared picture must not
    // keep the same people on screen throughout.
    const shots = story.steady ? story.beats.map(beat => ({ ...beat, image: undefined })) : story.beats;
    const present = presence(shots, speakers, cast.length, story.long ? 2 : 1);
    const moves = direct(cut.beats, story.acting === 'ai');
    // Captions are short phrases, which read more easily than single words.
    const acted = cut.beats.map((beat, i) => ({
      ...beat, expression: moves[i].expression, captions: Captions.group(beat.words, 14, 4)
    }));
    const sound = root.StudioToonSound.produce(cut.audio, acted, FPS, { music: story.music !== false, ambience: story.ambience });
    const props = extras.map(extra => (extra?.prop ? root.StudioToonOverlays.cutout(extra.prop) : null));

    const output = document.createElement('canvas');
    output.width = WIDTH;
    output.height = HEIGHT;
    const context = output.getContext('2d');
    const sheet = document.createElement('canvas');
    sheet.width = Character.WIDTH;
    sheet.height = Character.HEIGHT;
    const sheetContext = sheet.getContext('2d');

    /** Where the picture sits: a slow push or pan, alternating between lines. */
    function view(image, index, progress) {
      const move = index % 4;
      // An insert moves in closer, to look at its subject.
      const zoom = story.beats[index].kind === 'insert' ? lerp(1.05, 1.3, progress)
        : move === 1 ? lerp(1.14, 1.07, progress) : lerp(1.06, 1.13, progress);
      const scale = Math.max(WIDTH / image.width, HEIGHT / image.height) * zoom;
      const pan = move === 2 ? lerp(0.35, 0.65, progress) : move === 3 ? lerp(0.65, 0.35, progress) : 0.5;
      return { scale, x: (WIDTH - image.width * scale) * pan, y: (HEIGHT - image.height * scale) * 0.5 };
    }

    /** Where each character on screen stands for a line. */
    function staging(number) {
      const { who, close } = present[number];
      if (!who.length) return [];
      if (cast.length === 1) {
        // A close-up has no room for an object on the ground.
        const spot = SOLO[number % SOLO.length];
        return [{ who: 0, ...(props[number] && spot.close ? SOLO[0] : spot) }];
      }
      if (close) return [{ who: who[0], size: 1.35, x: 0.5, feet: 1.18, close: true }];
      const group = GROUPS[who.length];
      return who.map((member, i) => ({
        who: member, x: group.xs[i], feet: 0.92, size: group.size * (member === speakers[number] ? 1.07 : 1)
      }));
    }

    function drawCharacter(place, number, time, local, frame) {
      const member = cast[place.who];
      const talking = place.who === speakers[number];
      const beat = acted[number];
      const size = place.size * (place.close ? 1 : member.scale);
      let x = WIDTH * place.x;
      let action = talking ? moves[number].action : 'idle';
      let facing = place.x > 0.55 ? -1 : 1;
      let clock = local + place.who * 0.7;

      // Whoever was not there a moment ago walks on, but only to join somebody who
      // was, so the screen is never empty. With three, the middle one does not walk,
      // so nobody walks through anybody. A lone character may also run in.
      const first = present[number].from;
      const before = first ? present[first - 1].who : [speakers[0]];
      const arriving = !before.includes(place.who) && present[number].who.some(who => before.includes(who));
      const since = (frame - cut.beats[first].from) / FPS - 0.1;
      const side = place.x > 0.55 ? 1 : -1;
      const entry = side > 0 ? WIDTH + 320 * size : -320 * size;
      let journey = null;
      if (!place.close && arriving && !(present[number].who.length === 3 && place.x > 0.4 && place.x < 0.6)) {
        const walk = travel(entry, x, Rig.SPEEDS.walk * size, since);
        if (walk.moving) journey = { ...walk, gait: 'walk', time: since };
        else if (action === 'run' && cast.length === 1) {
          const run = travel(entry, x, Rig.SPEEDS.run * size, local);
          if (run.moving) journey = { ...run, gait: 'run', time: local };
        }
      }
      if (journey) {
        x = journey.x;
        action = journey.gait;
        facing = -side;
        clock = Math.max(0, journey.time);
      } else if (action === 'run' || action === 'walk') {
        action = 'idle';
      }

      const y = HEIGHT * place.feet;
      const shadow = context.createRadialGradient(0, 0, 10, 0, 0, 210);
      shadow.addColorStop(0, 'rgba(15,8,25,0.5)');
      shadow.addColorStop(1, 'rgba(15,8,25,0)');
      context.save();
      context.translate(x, y);
      context.scale(size, size * 0.28);
      context.fillStyle = shadow;
      context.fillRect(-220, -220, 440, 440);
      context.restore();

      const held = talking && !journey && props[number];
      if (held) {
        action = 'pickup';
        clock = Math.max(0, local - 0.25);
      }
      // Wide gestures would be cut off by the frame in a close-up.
      if (place.close && !['idle', 'think'].includes(action)) action = 'idle';
      const pose = Rig.pose(action, clock);
      pose.lantern = null;
      // Listeners turn their eyes towards the speaker.
      const look = talking ? Math.sin(time * 1.3) * 3 : 8;
      Character.draw(sheetContext, {
        pose, facing, look: look * facing, time: time + place.who * 1.3,
        // Listeners look interested, and sober when the subject is.
        expression: talking ? beat.expression : beat.expression === 'calm' ? 'calm' : 'happy',
        costume: member, talk: talking ? loudness(cut.audio, frame) : 0, shape: mouthShape(cut.audio, frame)
      });
      context.drawImage(sheet, x - Character.ORIGIN.x * size, y - Character.ORIGIN.y * size,
        Character.WIDTH * size, Character.HEIGHT * size);

      if (held) {
        // On the ground until the hand reaches it, then carried by the hand.
        const taken = clock >= 0.6;
        const centre = taken ? { x: pose.handR.x, y: pose.handR.y - 100 } : { x: 250, y: -150 };
        const fit = 310 * size / Math.max(held.width, held.height);
        const px = x + facing * centre.x * size, py = y + centre.y * size;
        context.drawImage(held, px - held.width * fit / 2, py - held.height * fit / 2, held.width * fit, held.height * fit);
        if (taken) {
          // The fingers go in front of what they hold.
          context.beginPath();
          context.arc(x + facing * pose.handR.x * size, y + pose.handR.y * size, 33 * size, 0, Math.PI * 2);
          context.fillStyle = '#fffdf8';
          context.fill();
          context.lineWidth = 16 * size;
          context.strokeStyle = '#2a1c22';
          context.stroke();
        }
      }
    }

    /** The line's grade, eased from the previous line's over the first part of the cut so exposure never jumps. */
    function gradeAt(number, local) {
      const Look = root.StudioToonLook;
      const own = Look.clean(acted[number].look?.grade);
      if (number === 0 || !acted[number - 1].look?.grade) return own;
      const k = Math.min(1, local / 0.5);
      return k >= 1 ? own : Look.mix(Look.clean(acted[number - 1].look.grade), own, k * k * (3 - 2 * k));
    }

    function renderFrame(frame) {
      const index = Math.min(cut.frames - 1, Math.max(0, Math.floor(frame)));
      let number = cut.beats.findIndex(beat => index < beat.to);
      if (number < 0) number = cut.beats.length - 1;
      const beat = acted[number];
      const time = index / FPS;
      const local = (index - beat.from) / FPS;
      const progress = (index - beat.from) / Math.max(1, beat.to - beat.from);
      const shake = beat.expression === 'shocked' ? Math.sin(time * 71) * 9 * Math.max(0, 1 - local / 0.5) : 0;

      const image = images[number];
      const now = view(image, number, progress), middle = view(image, number, 0.5);
      context.save();
      context.translate(shake, shake * 0.6);
      context.drawImage(image, now.x, now.y, image.width * now.scale, image.height * now.scale);
      // The characters move with the picture, so their feet stay on the same ground.
      const grow = now.scale / middle.scale;
      context.translate(now.x - middle.x * grow, now.y - middle.y * grow);
      context.scale(grow, grow);
      const places = staging(number);
      // Whoever is speaking is drawn last, in front.
      places.sort((a, b) => (a.who === speakers[number]) - (b.who === speakers[number]));
      for (const place of places) drawCharacter(place, number, time, local, index);
      context.restore();
      // The atmosphere is applied to the picture and the characters only; charts and captions keep their own colours.
      if (root.StudioToonLook && story.template?.mood !== false) root.StudioToonLook.apply(context, gradeAt(number, local), WIDTH, HEIGHT);

      const diagram = beat.kind === 'diagram' && bare(beat);
      if (diagram) {
        const drawn = { ...beat.diagram, ...(story.template?.design && !beat.diagram.design && { design: story.template.design }), ...(story.template && { backdrop: true }), ...(!beat.diagram.lang && { lang: story.lang || String(root.document?.documentElement?.lang || 'en').slice(0, 2) }) };
        root.StudioToonOverlays.draw(context, drawn, extras[number]?.items || [], progress, time, WIDTH, HEIGHT);
      }

      const caption = beat.captions.find(c => time >= c.start && time < c.end);
      const height = diagram ? 0.92 : beat.kind === 'insert' ? 0.8 : places.some(place => place.close) ? 0.28 : 0.36;
      if (caption) Captions.draw(context, caption, time, WIDTH, HEIGHT, height, cast[speakers[number]].ink);
      return output;
    }

    function getAudioSamples(left, right, start, count) {
      for (let i = 0; i < count; i++) {
        left[i] = sound.left[start + i] || 0;
        right[i] = sound.right[start + i] || 0;
      }
    }

    return {
      width: WIDTH, height: HEIGHT, fps: FPS, frames: cut.frames, seconds: cut.seconds,
      audio: sound.left, stems: sound.stems, beats: acted, renderFrame, getAudioSamples
    };
  }

  root.StudioToonPictureFilm = { createPictureFilm, load, srt, direct, presence, travel, voiceFor, castOf };
})(globalThis);
