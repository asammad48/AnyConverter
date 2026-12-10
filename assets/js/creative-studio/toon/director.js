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
  const TRACK = 0.32;
  const LEAD = 0.2;
  const TAIL = 0.7;

  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = k => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);

  const view = (pos, look, fov, roll = 0) => ({ pos, look, fov, roll });

  /**
   * Staging for each named shot. p is progress through the beat (0 to 1) and
   * d its length in seconds. train is the z of the engine's front.
   */
  const SHOTS = {
    meet: {
      actor: () => ({ x: -1.5, y: 0, z: -0.4 }),
      from: view([0.2, 1.9, 7], [-2.25, 1.55, -1.4], 47), to: view([-0.4, 1.55, 5], [-2.05, 1.45, -0.6], 46),
      train: () => -75
    },
    line: {
      actor: () => ({ x: 1.9, y: 0, z: 0.6 }),
      from: view([4.6, 1.4, 5.6], [0.5, 1.7, -2], 48, 0.025), to: view([3.3, 1.4, 6.6], [0.7, 1.7, -1.4], 48, 0.025),
      train: p => lerp(-24, 9, p)
    },
    gorge: {
      actor: () => ({ x: -0.6, y: TRACK, z: 18.4 }),
      from: view([1.7, 4.3, 10.2], [-0.2, 0.9, 25], 52, -0.04), to: view([0.5, 3.1, 13.4], [-0.35, 1, 26], 50, -0.04),
      train: () => -90
    },
    face: {
      actor: () => ({ x: 0, y: TRACK, z: 2 }),
      from: view([0.7, 1.75, 7.4], [0, 1.75, 2], 40), to: view([0.12, 1.72, 4.9], [0, 1.82, 2], 40, -0.05),
      train: (p, d) => -58 + p * d * 3
    },
    run: {
      actor: p => ({ x: 0, y: TRACK, z: lerp(15, 1, p) }), follow: 'actor',
      from: view([5.4, 1.25, 1.4], [0, 1.35, -0.4], 42, -0.05), to: view([4.5, 0.85, -1.6], [0, 1.4, -0.3], 42, -0.05),
      train: () => -80
    },
    swing: {
      actor: () => ({ x: 0, y: TRACK, z: 0 }),
      from: view([-1.2, 0.75, 7.6], [0.15, 1.9, -1], 48, 0.05), to: view([-0.55, 0.65, 5.2], [0.15, 1.85, -1], 48, 0.05),
      train: p => lerp(-38, -15, p)
    },
    // An insert on the driving wheels; the camera rides with the engine.
    brake: {
      actor: () => ({ x: 0, y: TRACK, z: 0 }), follow: 'train',
      from: view([4.3, 0.85, 1.4], [0.5, 1.45, -2.2], 50, -0.12), to: view([3.4, 0.7, 0.4], [0.6, 1.15, -2.4], 50, -0.07),
      train: p => lerp(-13, -2.1, ease(p * 1.04))
    },
    stopped: {
      actor: () => ({ x: 0, y: TRACK, z: 0 }),
      from: view([3.9, 0.62, 5], [-0.15, 1.9, -0.8], 50, 0.045), to: view([2.2, 0.62, 5.7], [-0.1, 1.9, -0.8], 50, 0.045),
      train: () => -1.25
    },
    end: {
      actor: () => ({ x: 0.1, y: TRACK, z: 0.8 }),
      from: view([-0.7, 1.4, 7], [0, 1.65, 0], 43), to: view([-0.15, 1.65, 4.2], [0.05, 1.78, 0.8], 40, 0.03),
      train: () => -1.9
    }
  };

  const LIGHT = {
    golden: { sky: 0xcfe6ff, ground: 0x8a9c4a, fill: 1.35, sun: 0xffe2ac, power: 2.7, fog: 0xcfe0ee, actor: 0xffffff, lamp: 0.35 },
    dusk: { sky: 0xb7a2ff, ground: 0x8a5a52, fill: 1.25, sun: 0xff9a56, power: 2.8, fog: 0xc9748f, actor: 0xffe9de, lamp: 1 }
  };

  function validate(story) {
    const { ACTIONS } = root.StudioToonRig;
    const { EXPRESSIONS } = root.StudioToonCharacter;
    const need = (value, list, what) => {
      if (!list.includes(value)) throw new Error(`This story needs the ${what} "${value}", which does not exist. Available: ${list.join(', ')}`);
    };
    if (!story?.beats?.length) throw new Error('The story has no beats');
    for (const beat of story.beats) {
      if (!beat.line?.trim()) throw new Error('Every beat needs a spoken line');
      need(beat.world, Object.keys(root.StudioToonWorlds.worlds), 'world');
      need(beat.mood, Object.keys(LIGHT), 'mood');
      need(beat.camera, root.StudioToonCamera.MOVES, 'camera move');
      need(beat.shot, Object.keys(SHOTS), 'shot');
      for (const actor of beat.actors) {
        need(actor.id, ['mabel'], 'character');
        need(actor.action, ACTIONS, 'action');
        need(actor.expression, EXPRESSIONS, 'expression');
      }
      for (const effect of beat.effects || []) need(effect, root.StudioToonEffects.EFFECTS, 'effect');
    }
  }

  /** Cuts the silence the voice model leaves before and after a line. */
  function trim(samples) {
    let a = 0, b = samples.length;
    while (a < b && Math.abs(samples[a]) < 0.008) a++;
    while (b > a && Math.abs(samples[b - 1]) < 0.008) b--;
    return samples.slice(Math.max(0, a - 960), Math.min(samples.length, b + 2400));
  }

  /** Places the spoken lines on a fixed-length timeline and builds the audio track. */
  function timeline(story, voices) {
    const lines = voices.map(trim);
    const spoken = lines.reduce((sum, line) => sum + line.length / RATE, 0);
    const gap = (story.seconds - LEAD - TAIL - spoken) / Math.max(1, lines.length - 1);
    if (gap < 0.02) {
      throw new Error(`The narration lasts ${spoken.toFixed(1)} s, which does not fit in ${story.seconds} s. Shorten the script.`);
    }
    const frames = Math.round(story.seconds * FPS);
    const audio = new Float32Array(story.seconds * RATE);
    let at = LEAD;
    const beats = story.beats.map((beat, i) => {
      const samples = lines[i];
      audio.set(samples, Math.round(at * RATE));
      const words = root.StudioToonCaptions.wordTimes(beat.line, samples)
        .map(word => ({ ...word, start: word.start + at, end: word.end + at }));
      const speech = { from: at, to: at + samples.length / RATE };
      at = speech.to + gap;
      return { ...beat, speech, captions: root.StudioToonCaptions.group(words) };
    });
    beats.forEach((beat, i) => {
      // Cut just before the next line begins.
      beat.from = i ? beats[i - 1].to : 0;
      beat.to = i === beats.length - 1 ? frames : Math.round((beats[i + 1].speech.from - Math.min(0.1, gap / 2)) * FPS);
    });
    return { frames, audio, beats, gap, spoken };
  }

  function createFilm(story, voices, { width = WIDTH, height = HEIGHT } = {}) {
    const THREE = root.THREE;
    if (!THREE) throw new Error('Three.js is not loaded');
    validate(story);
    const { beats, frames, audio, gap, spoken } = timeline(story, voices);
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

    const beatAt = frame => beats.find(beat => frame < beat.to) || beats[beats.length - 1];

    function renderFrame(frame) {
      const index = Math.min(frames - 1, Math.max(0, Math.floor(frame)));
      const beat = beatAt(index);
      const time = index / FPS;
      const duration = (beat.to - beat.from) / FPS;
      const local = (index - beat.from) / FPS;
      const progress = local / duration;
      const shot = SHOTS[beat.shot];
      const light = LIGHT[beat.mood];
      const cast = beat.actors[0];

      const place = shot.actor(progress, duration);
      const trainZ = shot.train(progress, duration);
      const speed = Math.max(0, (shot.train(Math.min(1, progress + 0.02), duration) - trainZ) / (0.02 * duration));
      train.group.position.z = trainZ;
      for (const wheel of train.wheels) wheel.rotation.x = trainZ / wheel.userData.radius;

      const framing = root.StudioToonCamera.frame(beat.camera, shot.from, shot.to, progress,
        shot.follow ? [0, 0, shot.follow === 'train' ? trainZ : place.z] : [0, 0, 0]);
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

      const pose = root.StudioToonRig.pose(cast.action, local);
      Character.draw(sheetContext, {
        pose, expression: cast.expression, time,
        look: Math.sin(time * 1.3) * 3
      });
      art.needsUpdate = true;
      const yaw = Math.atan2(camera.position.x - place.x, camera.position.z - place.z);
      // A small pop on each cut keeps the character lively.
      const pop = 1 + 0.07 * Math.max(0, 1 - local / 0.18);
      actor.position.set(place.x, place.y, place.z);
      actor.rotation.y = yaw;
      actor.scale.set(2 - pop, pop, 1);
      actor.material.color.setHex(light.actor);
      contact.position.set(place.x, place.y + 0.012, place.z);

      const lamp = Character.lanternPoint(pose);
      const lx = (lamp.x - Character.ORIGIN.x) / PIXELS_PER_METRE, ly = (Character.ORIGIN.y - lamp.y) / PIXELS_PER_METRE;
      lampGlow.position.set(place.x + Math.cos(yaw) * lx + Math.sin(yaw) * 0.06, place.y + ly, place.z - Math.sin(yaw) * lx + Math.cos(yaw) * 0.06);
      lampLight.position.copy(lampGlow.position).add({ x: Math.sin(yaw) * 0.3, y: 0, z: Math.cos(yaw) * 0.3 });
      const flicker = 1 + Math.sin(time * 23) * 0.06 + Math.sin(time * 37) * 0.04;
      lampGlow.material.opacity = 0.75 * light.lamp * flicker;
      lampGlow.scale.setScalar(cast.action === 'swing' ? 2.1 : 1.3);
      lampLight.intensity = 7 * light.lamp * flicker;

      headGlow.position.set(0, 2.96, trainZ + 0.05);
      headGlow.scale.setScalar(trainZ < -30 ? 3.8 : 2);
      headGlow.visible = headLight.visible = trainZ > -85;
      headLight.position.set(0, 2.9, trainZ + 0.7);
      smoke.group.visible = trainZ > -85;
      smoke.update(time, { x: 0, y: 3.7, z: trainZ - 0.75 }, speed);
      sparks.group.visible = (beat.effects || []).includes('sparks') && progress < 0.92;
      sparks.update(local, [-1, 1].flatMap(side => [-2.15, -3.55].map(z => ({ x: side * Worlds.RAIL, y: Worlds.RAIL_TOP + 0.03, z: trainZ + z }))));

      renderer.render(scene, camera);
      context.drawImage(canvas, 0, 0);
      context.fillStyle = vignette;
      context.fillRect(0, 0, width, height);
      const caption = beat.captions.find(c => time >= c.start && time < c.end);
      if (caption) root.StudioToonCaptions.draw(context, caption, time, width, height);
      return output;
    }

    function getAudioSamples(left, right, start, count) {
      for (let i = 0; i < count; i++) left[i] = right[i] = audio[start + i] || 0;
    }

    const gl = renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      width, height, fps: FPS, frames, seconds: story.seconds, audio, beats, gap, spoken,
      device: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      renderFrame, getAudioSamples
    };
  }

  root.StudioToonDirector = { createFilm, validate, timeline, SHOTS, FPS, WIDTH, HEIGHT };
})(globalThis);
