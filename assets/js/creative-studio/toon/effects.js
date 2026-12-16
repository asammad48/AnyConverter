/**
 * Glows, engine smoke and brake sparks. Particle positions are computed from the
 * time alone, so a frame looks the same however it is reached.
 */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const EFFECTS = ['sparks', 'shake'];

  function glow(THREE, color, size) {
    const map = root.StudioToonWorlds.canvasTexture(THREE, 128, 128, g => {
      const gradient = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gradient.addColorStop(0, 'rgba(255,255,255,1)');
      gradient.addColorStop(0.2, 'rgba(255,255,255,0.55)');
      gradient.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gradient;
      g.fillRect(0, 0, 128, 128);
    });
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false
    }));
    sprite.scale.set(size, size, 1);
    return sprite;
  }

  function smoke(THREE) {
    const group = new THREE.Group();
    const random = root.StudioToonWorlds.seeded(31);
    // A soft-edged cartoon puff, lit from above.
    const map = root.StudioToonWorlds.canvasTexture(THREE, 256, 256, g => {
      for (const [x, y, r] of [[128, 140, 84], [78, 150, 52], [180, 146, 56], [108, 92, 52], [164, 100, 48]]) {
        const gradient = g.createRadialGradient(x - r * 0.25, y - r * 0.35, r * 0.1, x, y, r);
        gradient.addColorStop(0, 'rgba(255,255,255,1)');
        gradient.addColorStop(0.78, 'rgba(214,204,230,0.95)');
        gradient.addColorStop(1, 'rgba(190,178,214,0)');
        g.fillStyle = gradient;
        g.beginPath();
        g.arc(x, y, r, 0, TAU);
        g.fill();
      }
    });
    const puffs = Array.from({ length: 26 }, (_, i) => {
      const mesh = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
      mesh.userData = { offset: i / 26, drift: random() * 2 - 1, turn: random() * TAU };
      group.add(mesh);
      return mesh;
    });
    return {
      group,
      /** from: chimney position; speed: train speed in m/s, which makes the plume trail. */
      update(time, from, speed) {
        for (const puff of puffs) {
          const { offset, drift, turn } = puff.userData;
          const age = (time * 0.62 + offset) % 1;
          const size = 0.22 + age * 0.85;
          puff.position.set(
            from.x + drift * age * 1.3 + Math.sin(turn + age * 5) * 0.2,
            from.y + 0.2 + age * 3.4,
            from.z - age * (0.6 + speed * 0.32)
          );
          puff.scale.setScalar(size * 2.4);
          puff.material.rotation = turn + age;
          puff.material.opacity = Math.min(1, age * 7) * (1 - age) * 0.8;
        }
      }
    };
  }

  function sparks(THREE) {
    const count = 240;
    const random = root.StudioToonWorlds.seeded(93);
    const seeds = Array.from({ length: count }, () => [random(), random(), random(), random()]);
    const streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.022, 0.022, 1),
      new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }), count);
    streaks.frustumCulled = false;
    const colors = [0xffe27a, 0xffb03a, 0xff7a24, 0xfff6c8].map(hex => new THREE.Color(hex));
    seeds.forEach((seed, i) => streaks.setColorAt(i, colors[i % colors.length]));
    const dummy = new THREE.Object3D();
    return {
      group: streaks,
      /** wheels: world positions where wheels touch the rail. */
      update(time, wheels) {
        seeds.forEach(([a, b, c, d], i) => {
          const wheel = wheels[i % wheels.length];
          const life = 0.2 + a * 0.32;
          const age = (time + d * life) % life;
          const side = wheel.x < 0 ? -1 : 1;
          const vx = side * (0.4 + b * 2.8), vy = 0.8 + c * 3.4, vz = 1 + a * 5;
          const y = wheel.y + vy * age - 7 * age * age;
          dummy.position.set(wheel.x + vx * age, Math.max(0.3, y), wheel.z + vz * age);
          dummy.lookAt(dummy.position.x + vx, dummy.position.y + vy - 14 * age, dummy.position.z + vz);
          dummy.scale.set(1, 1, 0.07 + (1 - age / life) * 0.2);
          dummy.updateMatrix();
          streaks.setMatrixAt(i, dummy.matrix);
        });
        streaks.instanceMatrix.needsUpdate = true;
      }
    };
  }

  root.StudioToonEffects = { EFFECTS, glow, smoke, sparks };
})(globalThis);
