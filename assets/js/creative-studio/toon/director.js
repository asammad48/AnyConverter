/**
 * Turns a story script and its spoken lines into frames. renderFrame(n) depends
 * only on n, the story and the audio, so preview and export are identical.
 */
(function (root) {
  'use strict';

  const FPS = 30;
  const RATE = 48000;
  const WIDTH = 1080;
  const HEIGHT = 1920;
  const PIXELS_PER_METRE = 560;
  const LEAD = 0.2;
  const TAIL = 0.7;
  const GAP = 0.3;
  const MIN_GAP = 0.08;
  const MIN_SECONDS = 4;
  const MAX_SECONDS = 60;

  const LIGHT = {
    golden: { sky: 0xcfe6ff, ground: 0x8a9c4a, fill: 1.35, sun: 0xffe2ac, power: 2.7, fog: 0xcfe0ee, actor: 0xffffff, lamp: 0.35 },
    dusk: { sky: 0xb7a2ff, ground: 0x8a5a52, fill: 1.25, sun: 0xff9a56, power: 2.8, fog: 0xc9748f, actor: 0xffe9de, lamp: 1 }
  };

  function validate(story) {
    const { ACTIONS } = root.StudioToonRig;
    const { EXPRESSIONS } = root.StudioToonCharacter;
    const { PLACES, FRAMINGS, TRAINS, problem } = root.StudioToonShots;
    const need = (value, list, what) => {
      if (!list.includes(value)) throw new Error(`This story needs the ${what} "${value}", which does not exist. Available: ${list.join(', ')}`);
    };
    if (!story?.beats?.length) throw new Error('The story has no beats');
    story.beats.forEach((beat, i) => {
      if (!beat.line?.trim()) throw new Error('Every beat needs a spoken line');
      need(beat.world, Object.keys(root.StudioToonWorlds.worlds), 'world');
      need(beat.place, Object.keys(PLACES), 'place');
      need(beat.mood, Object.keys(LIGHT), 'mood');
      need(beat.framing, Object.keys(FRAMINGS), 'framing');
      need(beat.camera, root.StudioToonCamera.MOVES, 'camera move');
      need(beat.train, Object.keys(TRAINS), 'train');
      for (const actor of beat.actors) {
        need(actor.id, ['mabel'], 'character');
        need(actor.action, ACTIONS, 'action');
        need(actor.expression, EXPRESSIONS, 'expression');
        need(actor.prop, ['lantern', 'none'], 'prop');
      }
      for (const effect of beat.effects || []) need(effect, root.StudioToonEffects.EFFECTS, 'effect');
      const reason = problem(beat);
      if (reason) throw new Error(`Line ${i + 1}: ${reason}`);
    });
  }

  /**
   * Cuts the silence the voice model leaves around a line, keeping the soft start
   * and end of words, then evens out loudness and fades the edges.
   */
  function trim(samples) {
    let a = 0, b = samples.length;
    while (a < b && Math.abs(samples[a]) < 0.004) a++;
    while (b > a && Math.abs(samples[b - 1]) < 0.004) b--;
    const out = samples.slice(Math.max(0, a - 3840), Math.min(samples.length, b + 7200));

    let sum = 0, loud = 0, peak = 0;
    for (const value of out) {
      if (Math.abs(value) > 0.01) { sum += value * value; loud++; }
      peak = Math.max(peak, Math.abs(value));
    }
    const gain = loud ? Math.min(0.12 / Math.sqrt(sum / loud), 0.9 / peak, 4) : 1;
    const fade = Math.min(480, out.length >> 1);
    for (let i = 0; i < out.length; i++) out[i] *= gain * Math.min(1, i / fade, (out.length - 1 - i) / fade);
    return out;
  }

  /**
   * Places the spoken lines on a timeline as long as the narration needs, up to
   * 60 seconds, and builds the audio track.
   */
  function timeline(story, voices, limit = MAX_SECONDS) {
    const lines = voices.map(trim);
    const spoken = lines.reduce((sum, line) => sum + line.length / RATE, 0);
    const pauses = Math.max(1, lines.length - 1);
    let gap = GAP;
    if (LEAD + TAIL + spoken + gap * pauses > limit) gap = (limit - LEAD - TAIL - spoken) / pauses;
    if (gap < MIN_GAP) {
      const words = story.beats.reduce((sum, beat) => sum + beat.line.trim().split(/\s+/).length, 0);
      const over = LEAD + TAIL + spoken + MIN_GAP * pauses - limit;
      throw new Error(`The narration lasts ${spoken.toFixed(1)} s, which does not fit in ${limit} s. Remove about ${Math.ceil(over * words / spoken) + 1} words.`);
    }
    const seconds = Math.min(limit, Math.max(MIN_SECONDS, LEAD + TAIL + spoken + gap * (lines.length - 1)));
    const frames = Math.ceil(seconds * FPS - 1e-6);
    const audio = new Float32Array(frames * RATE / FPS);
    let at = LEAD;
    const beats = story.beats.map((beat, i) => {
      const samples = lines[i];
      const offset = Math.round(at * RATE);
      audio.set(samples.subarray(0, Math.max(0, audio.length - offset)), offset);
      const words = root.StudioToonCaptions.wordTimes(beat.line, samples)
        .map(word => ({ ...word, start: word.start + at, end: word.end + at }));
      const speech = { from: at, to: at + samples.length / RATE };
      at = speech.to + gap;
      return { ...beat, speech, words, captions: root.StudioToonCaptions.group(words) };
    });
    beats.forEach((beat, i) => {
      // Cut just before the next line begins.
      beat.from = i ? beats[i - 1].to : 0;
      beat.to = i === beats.length - 1 ? frames : Math.round((beats[i + 1].speech.from - Math.min(0.1, gap / 2)) * FPS);
    });
    return { frames, seconds: frames / FPS, audio, beats, gap, spoken };
  }

  function createFilm(story, voices, { width = WIDTH, height = HEIGHT } = {}) {
    const THREE = root.THREE;
    if (!THREE) throw new Error('Three.js is not loaded');
    validate(story);
    let cut = timeline(story, voices);
    let shots = cut.beats.map(beat => root.StudioToonShots.build(beat));
    const Worlds = root.StudioToonWorlds, Character = root.StudioToonCharacter;

    const canvas = document.createElement('canvas');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xffffff, 48, 260);
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 600);
    const skies = Object.fromEntries(Object.keys(LIGHT).map(mood => [mood, Worlds.skyTexture(THREE, mood)]));
    const dome = new THREE.Mesh(new THREE.SphereGeometry(320, 48, 24),
      new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false }));
    scene.add(dome);

    const hemisphere = new THREE.HemisphereLight(0xffffff, 0x444444, 1.2);
    const sun = new THREE.DirectionalLight(0xffffff, 2.5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 90 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    scene.add(hemisphere, sun, sun.target);

    scene.add(Worlds.worlds.railway(THREE));
    const train = Worlds.buildTrain(THREE);
    scene.add(train.group);

    // The character is drawn flat and stood up in the world, turned to the camera.
    const sheet = document.createElement('canvas');
    sheet.width = Character.WIDTH;
    sheet.height = Character.HEIGHT;
    const sheetContext = sheet.getContext('2d');
    const art = new THREE.CanvasTexture(sheet);
    art.colorSpace = THREE.SRGBColorSpace;
    art.anisotropy = 8;
    const plane = new THREE.PlaneGeometry(Character.WIDTH / PIXELS_PER_METRE, Character.HEIGHT / PIXELS_PER_METRE);
    plane.translate((Character.WIDTH / 2 - Character.ORIGIN.x) / PIXELS_PER_METRE, (Character.ORIGIN.y - Character.HEIGHT / 2) / PIXELS_PER_METRE, 0);
    const actor = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: art, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide }));
    actor.castShadow = true;
    actor.customDepthMaterial = new THREE.MeshDepthMaterial({ map: art, alphaTest: 0.5, side: THREE.DoubleSide });
    scene.add(actor);

    const contact = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), new THREE.MeshBasicMaterial({
      map: Worlds.canvasTexture(THREE, 128, 128, g => {
        const gradient = g.createRadialGradient(64, 64, 6, 64, 64, 62);
        gradient.addColorStop(0, 'rgba(20,8,20,0.6)');
        gradient.addColorStop(1, 'rgba(20,8,20,0)');
        g.fillStyle = gradient;
        g.fillRect(0, 0, 128, 128);
      }), transparent: true, depthWrite: false
    }));
    contact.rotation.x = -Math.PI / 2;
    scene.add(contact);

    const Effects = root.StudioToonEffects;
    const lampGlow = Effects.glow(THREE, 0xffb63d, 1.5);
    const lampLight = new THREE.PointLight(0xffb040, 6, 7, 1.6);
    const headGlow = Effects.glow(THREE, 0xffe6a0, 2.4);
    const headLight = new THREE.PointLight(0xffe0a0, 14, 12, 1.5);
    const smoke = Effects.smoke(THREE), sparks = Effects.sparks(THREE);
    scene.add(lampGlow, lampLight, headGlow, headLight, smoke.group, sparks.group);

    const output = document.createElement('canvas');
    output.width = width;
    output.height = height;
    const context = output.getContext('2d');
    const vignette = context.createRadialGradient(width / 2, height * 0.45, height * 0.28, width / 2, height * 0.5, height * 0.68);
    vignette.addColorStop(0, 'rgba(30,10,40,0)');
    vignette.addColorStop(1, 'rgba(30,10,40,0.34)');


    function renderFrame(frame) {
      const { frames, beats } = cut;
      const index = Math.min(frames - 1, Math.max(0, Math.floor(frame)));
      let number = beats.findIndex(item => index < item.to);
      if (number < 0) number = beats.length - 1;
      const beat = beats[number], shot = shots[number];
      const time = index / FPS;
      const duration = (beat.to - beat.from) / FPS;
      const local = (index - beat.from) / FPS;
      const progress = local / duration;
      const light = LIGHT[beat.mood];
      const cast = beat.actors[0];

      const place = shot.actor(progress, duration);
      const trainZ = shot.train(progress, duration);
      const hasTrain = trainZ !== null;
      const speed = hasTrain ? Math.max(0, (shot.train(Math.min(1, progress + 0.02), duration) - trainZ) / (0.02 * duration)) : 0;
      train.group.visible = hasTrain;
      if (hasTrain) {
        train.group.position.z = trainZ;
        for (const wheel of train.wheels) wheel.rotation.x = trainZ / wheel.userData.radius;
      }

      const framing = root.StudioToonCamera.frame(beat.camera, shot.from, shot.to, progress,
        shot.follow === 'train' ? [0, 0, trainZ] : shot.follow === 'actor' ? [0, 0, place.z - shot.home] : [0, 0, 0]);
      const shake = (beat.effects || []).includes('shake') ? 0.09 * (1 - progress * 0.7) : 0;
      camera.position.set(framing.pos[0] + Math.sin(time * 71) * shake, framing.pos[1] + Math.sin(time * 53) * shake, framing.pos[2]);
      camera.up.set(0, 1, 0);
      camera.lookAt(framing.look[0], framing.look[1] + Math.sin(time * 89) * shake * 0.6, framing.look[2]);
      camera.rotateZ(framing.roll);
      camera.fov = framing.fov;
      camera.updateProjectionMatrix();

      dome.material.map = skies[beat.mood];
      dome.position.copy(camera.position);
      scene.fog.color.setHex(light.fog);
      hemisphere.color.setHex(light.sky);
      hemisphere.groundColor.setHex(light.ground);
      hemisphere.intensity = light.fill;
      sun.color.setHex(light.sun);
      sun.intensity = light.power;
      // Low sun from behind the viewer's left for long shadows.
      const toViewer = Math.atan2(framing.pos[0] - framing.look[0], framing.pos[2] - framing.look[2]) - 0.75;
      sun.target.position.set(place.x, 0, place.z - 3);
      sun.position.set(place.x + Math.sin(toViewer) * 24, 17, place.z - 3 + Math.cos(toViewer) * 24);

      actor.visible = contact.visible = Boolean(cast);
      let lamp = null, yaw = 0, pose = null;
      if (cast) {
        pose = root.StudioToonRig.pose(cast.action, local);
        if (cast.prop !== 'lantern') pose.lantern = null;
        // A runner faces the way they travel across the screen.
        const heading = Math.sign(shot.actor(1, duration).z - shot.actor(0, duration).z);
        const facing = cast.action === 'run' && heading * (framing.pos[0] - place.x) > 0 ? -1 : 1;
        Character.draw(sheetContext, { pose, expression: cast.expression, time, look: Math.sin(time * 1.3) * 3, facing });
        art.needsUpdate = true;
        yaw = Math.atan2(camera.position.x - place.x, camera.position.z - place.z);
        // A small pop on each cut keeps the character lively.
        const pop = 1 + 0.07 * Math.max(0, 1 - local / 0.18);
        actor.position.set(place.x, place.y, place.z);
        actor.rotation.y = yaw;
        actor.scale.set(2 - pop, pop, 1);
        actor.material.color.setHex(light.actor);
        contact.position.set(place.x, place.y + 0.012, place.z);
        lamp = Character.lanternPoint(pose, facing);
      }

      lampGlow.visible = Boolean(lamp);
      const flicker = 1 + Math.sin(time * 23) * 0.06 + Math.sin(time * 37) * 0.04;
      if (lamp) {
        const lx = (lamp.x - Character.ORIGIN.x) / PIXELS_PER_METRE, ly = (Character.ORIGIN.y - lamp.y) / PIXELS_PER_METRE;
        lampGlow.position.set(place.x + Math.cos(yaw) * lx + Math.sin(yaw) * 0.06, place.y + ly, place.z - Math.sin(yaw) * lx + Math.cos(yaw) * 0.06);
        lampLight.position.copy(lampGlow.position).add({ x: Math.sin(yaw) * 0.3, y: 0, z: Math.cos(yaw) * 0.3 });
        lampGlow.material.opacity = 0.75 * light.lamp * flicker;
        lampGlow.scale.setScalar(cast.action === 'swing' ? 2.1 : 1.3);
      }
      // Intensity, not visibility: changing the light count would recompile shaders.
      lampLight.intensity = lamp ? 7 * light.lamp * flicker : 0;

      const near = hasTrain && trainZ > -85;
      headGlow.visible = smoke.group.visible = near;
      headLight.intensity = near ? 14 : 0;
      if (near) {
        headGlow.position.set(0, 2.96, trainZ + 0.05);
        headGlow.scale.setScalar(trainZ < -30 ? 3.8 : 2);
        headLight.position.set(0, 2.9, trainZ + 0.7);
        smoke.update(time, { x: 0, y: 3.7, z: trainZ - 0.75 }, speed);
      }
      sparks.group.visible = hasTrain && (beat.effects || []).includes('sparks') && progress < 0.92;
      if (sparks.group.visible) sparks.update(local, [-1, 1].flatMap(side => [-2.15, -3.55].map(z => ({ x: side * Worlds.RAIL, y: Worlds.RAIL_TOP + 0.03, z: trainZ + z }))));

      renderer.render(scene, camera);
      context.drawImage(canvas, 0, 0);
      context.fillStyle = vignette;
      context.fillRect(0, 0, width, height);
      const caption = beat.captions.find(c => time >= c.start && time < c.end);
      if (caption) root.StudioToonCaptions.draw(context, caption, time, width, height);
      return output;
    }

    function getAudioSamples(left, right, start, count) {
      for (let i = 0; i < count; i++) left[i] = right[i] = cut.audio[start + i] || 0;
    }

    /** Re-cuts the film after a change of script or staging; the world is reused. */
    function update(nextStory, nextVoices) {
      validate(nextStory);
      cut = timeline(nextStory, nextVoices);
      shots = cut.beats.map(beat => root.StudioToonShots.build(beat));
    }

    function dispose() {
      renderer.dispose();
      renderer.forceContextLoss();
    }

    const gl = renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      width, height, fps: FPS,
      get frames() { return cut.frames; },
      get seconds() { return cut.seconds; },
      get audio() { return cut.audio; },
      get beats() { return cut.beats; },
      get gap() { return cut.gap; },
      get spoken() { return cut.spoken; },
      device: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      renderFrame, getAudioSamples, update, dispose
    };
  }

  root.StudioToonDirector = { createFilm, validate, timeline, FPS, WIDTH, HEIGHT, MAX_SECONDS };
})(globalThis);
