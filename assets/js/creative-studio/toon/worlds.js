/**
 * Railway cutting built from Three.js primitives. Everything is placed with a
 * seeded generator, so the same world appears on every run.
 * Units are metres. The line runs along z; the broken bridge is at +z and the
 * train arrives from -z.
 */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const GORGE = { from: 24, to: 42, depth: 22 };
  const RAIL = 0.82;
  const RAIL_TOP = 0.42;

  function seeded(seed) {
    return function () {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function canvasTexture(THREE, width, height, paint) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    paint(canvas.getContext('2d'), width, height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  }

  const tiled = (THREE, texture, x, y) => {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(x, y);
    return texture;
  };

  function speckle(g, w, h, random, colors, count, size) {
    for (let i = 0; i < count; i++) {
      g.fillStyle = colors[Math.floor(random() * colors.length)];
      g.beginPath();
      g.ellipse(random() * w, random() * h, size * (0.4 + random()), size * (0.3 + random() * 0.6), random() * 3, 0, TAU);
      g.fill();
    }
  }

  function woodTexture(THREE, random, base, dark, light) {
    return canvasTexture(THREE, 512, 128, (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        g.strokeStyle = random() > 0.5 ? dark : light;
        g.lineWidth = 1 + random() * 3;
        const y = random() * h;
        g.beginPath();
        g.moveTo(0, y);
        g.bezierCurveTo(w * 0.3, y + random() * 14 - 7, w * 0.6, y + random() * 14 - 7, w, y + random() * 8 - 4);
        g.stroke();
      }
      for (let i = 0; i < 4; i++) {
        g.fillStyle = dark;
        g.beginPath();
        g.ellipse(random() * w, random() * h, 5 + random() * 9, 3 + random() * 4, 0, 0, TAU);
        g.fill();
      }
    });
  }

  const SKIES = {
    golden: { stops: ['#1f5fc4', '#4f97e6', '#a9d4f5', '#ffe3ae'], cloud: '255,252,244', shade: '176,190,226' },
    dusk: { stops: ['#25235e', '#5b3f92', '#d4608a', '#ffab5e'], cloud: '255,188,170', shade: '112,74,140' }
  };

  function skyTexture(THREE, mood) {
    const sky = SKIES[mood];
    const random = seeded(7);
    return canvasTexture(THREE, 2048, 1024, (g, w, h) => {
      const gradient = g.createLinearGradient(0, 0, 0, h * 0.5);
      sky.stops.forEach((color, i) => gradient.addColorStop(i / (sky.stops.length - 1), color));
      g.fillStyle = gradient;
      g.fillRect(0, 0, w, h);
      for (let n = 0; n < 46; n++) {
        const x = random() * w, y = h * (0.2 + random() * 0.24), size = 26 + random() * 66;
        for (const wrap of [-w, 0, w]) {
        g.save();
        g.translate(wrap, 0);
        for (const [color, dy, alpha] of [[sky.shade, size * 0.18, 0.55], [sky.cloud, 0, 0.85]]) {
          for (let i = 0; i < 14; i++) {
            const px = x + (i - 7) * size * 0.34, py = y + dy - Math.sin(i / 13 * Math.PI) * size * 0.5 * (0.5 + ((i * 7 + n) % 5) / 8);
            const r = size * (0.28 + Math.sin(i / 13 * Math.PI) * 0.34);
            const soft = g.createRadialGradient(px, py, r * 0.2, px, py, r);
            soft.addColorStop(0, `rgba(${color},${alpha})`);
            soft.addColorStop(1, `rgba(${color},0)`);
            g.fillStyle = soft;
            g.beginPath();
            g.arc(px, py, r, 0, TAU);
            g.fill();
          }
        }
        g.restore();
        }
      }
    });
  }

  function buildRailway(THREE) {
    const random = seeded(1207);
    const between = (a, b) => a + random() * (b - a);
    const group = new THREE.Group();
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();

    const material = (color, options = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.86, metalness: 0, ...options });
    function add(geometry, mat, x, y, z, parent = group) {
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }
    const box = (w, h, d, mat, x, y, z, parent) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
    const cylinder = (top, bottom, height, mat, x, y, z, parent, segments = 20) =>
      add(new THREE.CylinderGeometry(top, bottom, height, segments), mat, x, y, z, parent);

    function instances(geometry, mat, count, place, shadows = true) {
      const mesh = new THREE.InstancedMesh(geometry, mat, count);
      for (let i = 0; i < count; i++) {
        dummy.position.set(0, 0, 0);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        const color = place(i, dummy);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        if (color) mesh.setColorAt(i, tint.set(color));
      }
      mesh.castShadow = shadows;
      mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    }

    const pick = list => list[Math.floor(random() * list.length)];
    const land = [[-120, GORGE.from], [GORGE.to, 140]];
    /** A z position that is not inside the gorge. */
    const dryZ = (a, b) => {
      let z = between(a, b);
      if (z > GORGE.from - 0.5 && z < GORGE.to + 0.5) z -= GORGE.to - GORGE.from + 1;
      return z;
    };

    // Ground, split around the gorge.
    const grassMap = canvasTexture(THREE, 512, 512, (g, w, h) => {
      g.fillStyle = '#5fa83a';
      g.fillRect(0, 0, w, h);
      speckle(g, w, h, random, ['#4c9130', '#6fbb43', '#82c94c', '#55a035', '#9ccf55'], 2600, 6);
    });
    for (const [from, to] of land) {
      const length = to - from;
      const mesh = add(new THREE.PlaneGeometry(260, length), material(0xffffff, {
        map: tiled(THREE, grassMap.clone(), 40, length / 6.5)
      }), 0, 0, (from + to) / 2);
      mesh.rotation.x = -Math.PI / 2;
      mesh.castShadow = false;
    }

    // Gorge walls, river and the broken bridge.
    const strata = canvasTexture(THREE, 256, 512, (g, w, h) => {
      const bands = ['#c96a3c', '#a94f33', '#dd8a4a', '#8d3f35', '#e6a260', '#b45c37'];
      for (let y = 0, i = 0; y < h; i++) {
        const height = 18 + random() * 44;
        g.fillStyle = bands[i % bands.length];
        g.fillRect(0, y, w, height + 1);
        y += height;
      }
      speckle(g, w, h, random, ['rgba(70,25,20,0.25)', 'rgba(255,210,150,0.2)'], 700, 5);
    });
    const cliff = material(0xffffff, { map: tiled(THREE, strata, 30, 1), side: THREE.DoubleSide });
    for (const [z, turn] of [[GORGE.from, 0], [GORGE.to, Math.PI]]) {
      const wall = add(new THREE.PlaneGeometry(260, GORGE.depth), cliff, 0, -GORGE.depth / 2, z);
      wall.rotation.y = turn;
    }
    const river = add(new THREE.PlaneGeometry(260, GORGE.to - GORGE.from), material(0x2f9fc4, { roughness: 0.25 }),
      0, -GORGE.depth, (GORGE.from + GORGE.to) / 2);
    river.rotation.x = -Math.PI / 2;
    const boulder = new THREE.DodecahedronGeometry(1, 0);
    instances(boulder, material(0xffffff, { flatShading: true }), 90, (i, o) => {
      const edge = i % 2 ? GORGE.from : GORGE.to;
      const s = between(0.6, 2.4);
      o.position.set(between(-26, 26), i < 50 ? between(-GORGE.depth, -3) : -GORGE.depth, edge + (i % 2 ? 0.4 : -0.4));
      o.scale.set(s, s * between(0.6, 1.4), s * 0.8);
      o.rotation.set(random() * 3, random() * 3, random() * 3);
      return pick(['#b45c37', '#c96a3c', '#8d3f35']);
    });

    const timber = material(0xffffff, { map: woodTexture(THREE, random, '#7d4a2c', '#5d3320', '#996040') });
    const steel = material(0x8a8f9c, { metalness: 0.65, roughness: 0.34 });
    const rust = material(0x7c4530, { metalness: 0.35, roughness: 0.55 });
    const strut = (x1, y1, z1, x2, y2, z2, thick) => {
      const a = new THREE.Vector3(x1, y1, z1), b = new THREE.Vector3(x2, y2, z2);
      const mesh = box(thick, thick, a.distanceTo(b), timber, (x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
      mesh.lookAt(b);
      return mesh;
    };
    for (const [near, dir] of [[GORGE.from, 1], [GORGE.to, -1]]) {
      for (const step of [1.2, 4.4]) {
        const z = near + dir * step;
        for (const x of [-1.5, 1.5]) strut(x, -GORGE.depth, z, x * 0.8, -0.1, z, 0.34);
        for (let y = -18; y < -1; y += 5) strut(-1.6, y, z, 1.6, y + 4, z, 0.18);
      }
      // Splintered deck and bent rails hanging over the drop.
      for (const x of [-1.3, 1.3]) strut(x, -0.05, near, x, -0.35, near + dir * 5.2, 0.3);
      for (const x of [-RAIL, RAIL]) {
        strut(x, RAIL_TOP - 0.07, near, x, 0.1, near + dir * 3, 0.01);
        const bent = box(0.09, 0.14, 4.4, rust, x + between(-0.25, 0.25), -0.75, near + dir * 4.4);
        bent.rotation.x = dir * (0.36 + random() * 0.3);
      }
    }
    for (let i = 0; i < 12; i++) {
      const plank = box(between(1.2, 2.6), 0.13, 0.3, timber, between(-3, 3), between(-14, -1.5), between(GORGE.from + 2, GORGE.to - 2));
      plank.rotation.set(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1);
    }

    // Track: ballast bed, pebbles, sleepers and rails.
    const bedMap = canvasTexture(THREE, 256, 256, (g, w, h) => {
      g.fillStyle = '#9b7f6c';
      g.fillRect(0, 0, w, h);
      speckle(g, w, h, random, ['#c4ab94', '#7e6355', '#d9c3a8', '#8f6f5f'], 900, 5);
    });
    for (const [from, to] of land) {
      // Sloped shoulders, so the bed blends into the grass.
      const profile = new THREE.Shape([[-2.45, 0], [2.45, 0], [1.7, 0.2], [-1.7, 0.2]].map(([x, y]) => new THREE.Vector2(x, y)));
      add(new THREE.ExtrudeGeometry(profile, { depth: to - from, bevelEnabled: false }),
        material(0xffffff, { map: tiled(THREE, bedMap.clone(), 0.5, 0.5) }), 0, 0, from);
    }
    const pebble = new THREE.IcosahedronGeometry(1, 0);
    instances(pebble, material(0xffffff, { flatShading: true }), 9000, (i, o) => {
      const s = between(0.035, 0.085);
      const x = between(-2.4, 2.4);
      o.position.set(x, Math.min(0.2, (2.45 - Math.abs(x)) * 0.27), i < 6000 ? dryZ(-34, GORGE.from) : dryZ(-120, 100));
      o.scale.set(s, s * 0.68, s);
      o.rotation.set(random() * 3, random() * 3, random() * 3);
      return pick(['#c9ae95', '#a98975', '#dcc6aa', '#8e7466', '#b7886a', '#e8d5bc']);
    });
    const sleeper = new THREE.BoxGeometry(2.65, 0.15, 0.34);
    const spike = new THREE.CylinderGeometry(0.035, 0.035, 0.06, 6);
    const sleepers = [];
    for (let z = -119; z < 130; z += 0.68) if (z < GORGE.from || z > GORGE.to) sleepers.push(z);
    instances(sleeper, timber, sleepers.length, (i, o) => {
      o.position.set(between(-0.04, 0.04), 0.245, sleepers[i]);
      o.rotation.y = between(-0.025, 0.025);
      return pick(['#ffffff', '#e8dcd4', '#cdbbb0', '#fff0e0']);
    });
    instances(spike, rust, sleepers.length * 4, (i, o) => {
      o.position.set((i % 2 ? 1 : -1) * RAIL + (i % 4 < 2 ? -0.11 : 0.11), 0.345, sleepers[Math.floor(i / 4)]);
    }, false);
    for (const [from, to] of land) {
      for (const x of [-RAIL, RAIL]) {
        box(0.17, 0.035, to - from, rust, x, 0.337, (from + to) / 2);
        box(0.05, 0.07, to - from, rust, x, 0.37, (from + to) / 2);
        box(0.1, 0.045, to - from, steel, x, RAIL_TOP - 0.022, (from + to) / 2);
      }
    }

    // Grass tufts and flowers.
    const blade = new THREE.ConeGeometry(0.026, 1, 3);
    blade.translate(0, 0.5, 0);
    instances(blade, material(0xffffff, { emissive: 0x16300a }), 52000, (i, o) => {
      const side = random() > 0.5 ? 1 : -1;
      const near = i < 36000;
      const x = side * (near ? between(2.3, 9) : between(9, 34));
      const clump = i % 7;
      o.position.set(x + Math.sin(clump * 2.4) * 0.11, 0, near ? dryZ(-26, GORGE.from) : dryZ(-80, 80));
      o.rotation.set(between(-0.45, 0.45), random() * 3, between(-0.45, 0.45));
      o.scale.set(1, between(0.12, 0.34), 1);
      return pick(['#78c442', '#94d94e', '#5dab38', '#a9dd55', '#68b83d']);
    }, false);
    const bloom = new THREE.IcosahedronGeometry(0.055, 0);
    const stem = new THREE.CylinderGeometry(0.008, 0.008, 1, 3);
    const flowers = [];
    for (let i = 0; i < 520; i++) {
      flowers.push({ x: (random() > 0.5 ? 1 : -1) * between(2.5, 11), z: dryZ(-30, 22), h: between(0.2, 0.46), c: pick(['#ffdf3f', '#ff7aa8', '#ffffff', '#b78cff', '#ff8a3d']) });
    }
    instances(stem, material(0x4c9130), flowers.length, (i, o) => {
      o.position.set(flowers[i].x, flowers[i].h / 2, flowers[i].z);
      o.scale.y = flowers[i].h;
    }, false);
    instances(bloom, material(0xffffff, { emissive: 0x333333 }), flowers.length, (i, o) => {
      o.position.set(flowers[i].x, flowers[i].h, flowers[i].z);
      o.scale.y = 0.55;
      return flowers[i].c;
    });

    // Trees: stacked pines beyond the fence, never on the line.
    const trunks = [];
    for (let i = 0; i < 170; i++) {
      const side = i % 2 ? 1 : -1;
      trunks.push({ x: side * between(8.5, 42), z: dryZ(-110, 100), h: between(3.2, 7.5), c: pick(['#2f7d4a', '#3c9150', '#256a46', '#4ba055']) });
    }
    instances(new THREE.CylinderGeometry(0.12, 0.2, 1, 7), material(0x6b4130), trunks.length, (i, o) => {
      o.position.set(trunks[i].x, trunks[i].h * 0.18, trunks[i].z);
      o.scale.y = trunks[i].h * 0.36;
    });
    for (let tier = 0; tier < 3; tier++) {
      instances(new THREE.ConeGeometry(1, 1, 9), material(0xffffff, { flatShading: true }), trunks.length, (i, o) => {
        const t = trunks[i];
        o.position.set(t.x, t.h * (0.42 + tier * 0.22), t.z);
        o.scale.set(t.h * (0.27 - tier * 0.058), t.h * 0.38, t.h * (0.27 - tier * 0.058));
        o.rotation.y = i;
        return t.c;
      });
    }
    const leafy = [];
    for (let i = 0; i < 34; i++) leafy.push({ x: (i % 2 ? 1 : -1) * between(7.2, 15), z: dryZ(-70, 60), h: between(2.6, 4.4), c: pick(['#6bb83f', '#8cc73c', '#4f9f45', '#d99a32']) });
    instances(new THREE.CylinderGeometry(0.13, 0.22, 1, 7), material(0x7a4a34), leafy.length, (i, o) => {
      o.position.set(leafy[i].x, leafy[i].h * 0.32, leafy[i].z);
      o.scale.y = leafy[i].h * 0.64;
    });
    const clumps = [[0, 0.86, 0, 0.34], [-0.25, 0.7, 0.05, 0.24], [0.26, 0.72, -0.04, 0.26], [0.03, 0.68, 0.24, 0.23], [0.02, 1.08, 0.02, 0.22]];
    instances(new THREE.IcosahedronGeometry(1, 2), material(0xffffff), leafy.length * clumps.length, (i, o) => {
      const tree = leafy[Math.floor(i / clumps.length)], [dx, dy, dz, r] = clumps[i % clumps.length];
      o.position.set(tree.x + dx * tree.h, dy * tree.h, tree.z + dz * tree.h);
      o.scale.setScalar(r * tree.h);
      return tree.c;
    });
    instances(boulder, material(0xffffff, { flatShading: true }), 140, (i, o) => {
      const s = between(0.12, 0.55);
      o.position.set((i % 2 ? 1 : -1) * between(2.7, 16), s * 0.3, dryZ(-60, 60));
      o.scale.set(s, s * 0.65, s);
      o.rotation.set(random(), random() * 3, random());
      return pick(['#a8978c', '#8f7d74', '#bda996']);
    });

    // Layered mesas on the horizon.
    const mesaMap = tiled(THREE, strata.clone(), 3, 1);
    for (let i = 0; i < 46; i++) {
      const angle = i / 46 * TAU + random() * 0.1, distance = between(150, 190);
      const height = between(12, 34), radius = between(11, 24);
      const x = Math.sin(angle) * distance, z = Math.cos(angle) * distance;
      const rock = material(pick([0xffffff, 0xf0dcd0, 0xffe8c8]), { map: mesaMap });
      cylinder(radius * 0.72, radius, height, rock, x, height / 2 - 1, z, group, 11);
      cylinder(radius * 0.74, radius * 0.74, height * 0.05, material(0xf0b878), x, height - 1, z, group, 11);
      cylinder(radius * 0.5, radius * 0.66, height * 0.28, rock, x, height * 1.14 - 1, z, group, 11);
    }

    // Fence on both sides of the cutting.
    const posts = [];
    for (let z = -60; z < 64; z += 2.4) if (z < GORGE.from - 0.4 || z > GORGE.to + 0.4) posts.push(z);
    instances(new THREE.BoxGeometry(0.13, 0.95, 0.13), timber, posts.length * 2, (i, o) => {
      o.position.set(i % 2 ? 6.4 : -6.4, 0.47, posts[Math.floor(i / 2)]);
      o.rotation.z = between(-0.07, 0.07);
    });
    for (const [from, to] of [[-60, GORGE.from - 0.5], [GORGE.to + 0.5, 64]]) {
      for (const x of [-6.4, 6.4]) for (const y of [0.52, 0.82]) box(0.05, 0.07, to - from, timber, x, y, (from + to) / 2);
    }

    // Telegraph poles with sagging wires.
    const wire = new THREE.LineBasicMaterial({ color: 0x3a2b33 });
    for (let z = -80; z <= 20; z += 13) {
      cylinder(0.1, 0.15, 5.6, timber, 7.4, 2.8, z, group, 8);
      box(1.5, 0.12, 0.12, timber, 7.4, 5.3, z);
      for (const dx of [-0.6, 0.6]) {
        cylinder(0.05, 0.05, 0.16, material(0x59d3c8, { roughness: 0.2 }), 7.4 + dx, 5.45, z, group, 8);
        if (z + 13 > 20) continue;
        const points = [];
        for (let s = 0; s <= 10; s++) points.push(new THREE.Vector3(7.4 + dx, 5.5 - Math.sin(s / 10 * Math.PI) * 0.5, z + s * 1.3));
        group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), wire));
      }
    }

    // Signal hut with a lettered name board.
    const hut = new THREE.Group();
    hut.position.set(-4.55, 0, -4.2);
    hut.rotation.y = 0.55;
    group.add(hut);
    const boards = material(0xffffff, { map: tiled(THREE, woodTexture(THREE, random, '#d8553f', '#b23c2e', '#ee7358'), 1, 3) });
    const cream = material(0xffedc4);
    const slate = material(0x35506e, { flatShading: true });
    box(2.9, 0.3, 2.5, material(0x8d7a70), 0, 0.15, 0, hut);
    box(2.6, 2.5, 2.2, boards, 0, 1.55, 0, hut);
    for (const x of [-1.31, 1.31]) for (const z of [-1.11, 1.11]) box(0.14, 2.5, 0.14, cream, x, 1.55, z, hut);
    for (const side of [-1, 1]) {
      const roof = box(1.72, 0.14, 2.8, slate, side * 0.72, 3.18, 0, hut);
      roof.rotation.z = -side * 0.55;
      const gable = add(new THREE.CylinderGeometry(0, 1.3, 0.9, 4), boards, 0, 3.1, 0, hut);
      gable.rotation.y = Math.PI / 4;
      gable.scale.set(1.35, 1, 1.1);
    }
    cylinder(0.14, 0.14, 0.9, material(0x4a3b42), 0.7, 3.6, -0.5, hut, 10);
    const glass = material(0xffd98a, { emissive: 0xffb84d, emissiveIntensity: 0.75 });
    box(0.8, 1.5, 0.08, material(0x2f6d62), -0.55, 1.05, 1.13, hut);
    box(0.08, 0.08, 0.1, steel, -0.28, 1.05, 1.19, hut);
    box(0.86, 0.82, 0.06, cream, 0.62, 1.75, 1.12, hut);
    box(0.7, 0.66, 0.08, glass, 0.62, 1.75, 1.13, hut);
    box(0.05, 0.66, 0.1, cream, 0.62, 1.75, 1.14, hut);
    box(0.7, 0.05, 0.1, cream, 0.62, 1.75, 1.14, hut);
    const sign = canvasTexture(THREE, 1024, 288, (g, w, h) => {
      g.fillStyle = '#1f4d7a';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#fbe7b0';
      g.lineWidth = 18;
      g.strokeRect(24, 24, w - 48, h - 48);
      g.fillStyle = '#fff4d6';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = '900 124px "Arial Black", Arial, sans-serif';
      g.fillText('PINE CUTTING', w / 2, h / 2 + 6, w - 110);
    });
    box(2.35, 0.66, 0.08, material(0xffffff, { map: sign }), 0, 2.58, 1.2, hut);
    for (const [x, z, s] of [[1.75, 0.8, 0.62], [1.9, 1.5, 0.45], [-1.8, 0.9, 0.5]]) {
      box(s, s, s, timber, x, s / 2, z, hut).rotation.y = x;
    }
    for (const [x, z] of [[-1.9, 0.1], [1.7, -0.2]]) {
      cylinder(0.3, 0.3, 0.8, material(0x3f7f6a), x, 0.4, z, hut, 14);
      for (const y of [0.18, 0.62]) cylinder(0.32, 0.32, 0.07, rust, x, y, z, hut, 14);
    }

    // Lamp post and signal mast beside the line.
    const iron = material(0x2c2a3a, { metalness: 0.4, roughness: 0.5 });
    cylinder(0.07, 0.11, 3.5, iron, -2.9, 1.75, -9, group, 10);
    box(0.34, 0.45, 0.34, glass, -2.9, 3.7, -9);
    cylinder(0.02, 0.32, 0.26, iron, -2.9, 4.05, -9, group, 4);
    const SIGNAL = -17;
    cylinder(0.09, 0.12, 5, iron, 2.75, 2.5, SIGNAL, group, 10);
    for (let y = 0.5; y < 4.4; y += 0.36) box(0.42, 0.05, 0.05, iron, 2.75, y, SIGNAL + 0.16);
    box(0.55, 1.15, 0.3, iron, 2.75, 5.25, SIGNAL);
    const lampRed = material(0xff4436, { emissive: 0xff2214, emissiveIntensity: 1.1 });
    const lampOff = material(0x1f4a35);
    for (const [y, mat] of [[5.52, lampRed], [5.0, lampOff]]) {
      add(new THREE.SphereGeometry(0.18, 18, 12), mat, 2.75, y, SIGNAL + 0.17);
      cylinder(0.22, 0.22, 0.22, iron, 2.75, y + 0.06, SIGNAL + 0.23, group, 16).rotation.x = Math.PI / 2;
    }
    const arm = box(1.5, 0.28, 0.08, material(0xe23d34), 3.5, 4.35, SIGNAL);
    box(0.16, 0.29, 0.1, cream, 0.35, 0, 0, arm);

    return group;
  }

  function buildTrain(THREE) {
    const train = new THREE.Group();
    const material = (color, options = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.25, ...options });
    const red = material(0xc3302c), navy = material(0x24304f), black = material(0x191722), brass = material(0xf2b94a, { metalness: 0.7, roughness: 0.28 });
    const steel = material(0x9ba2b0, { metalness: 0.75, roughness: 0.3 });
    const glass = material(0xffdd96, { emissive: 0xffbd55, emissiveIntensity: 0.9 });
    const add = (geometry, mat, x, y, z) => {
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = mesh.receiveShadow = true;
      train.add(mesh);
      return mesh;
    };
    const box = (w, h, d, mat, x, y, z) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
    const round = (r1, r2, length, mat, x, y, z, along = 'z', segments = 28) => {
      const mesh = add(new THREE.CylinderGeometry(r1, r2, length, segments), mat, x, y, z);
      if (along === 'z') mesh.rotation.x = Math.PI / 2;
      if (along === 'x') mesh.rotation.z = Math.PI / 2;
      return mesh;
    };
    // The front of the engine is at z = 0 and it extends back towards -z.
    box(1.9, 0.28, 6.4, black, 0, 1.12, -3.2);
    round(0.86, 0.86, 3.7, navy, 0, 2.02, -2.35);
    round(0.93, 0.93, 0.55, black, 0, 2.02, -0.55);
    round(0.74, 0.74, 0.08, material(0x1b1a26, { roughness: 0.7, metalness: 0.1 }), 0, 2.02, -0.25);
    for (const y of [1.72, 2.32]) box(1.05, 0.07, 0.05, steel, -0.1, y, -0.19);
    add(new THREE.TorusGeometry(0.17, 0.028, 8, 24), brass, 0, 2.02, -0.15);
    for (let i = 0; i < 3; i++) box(0.34, 0.035, 0.035, brass, 0, 2.02, -0.15).rotation.z = i * Math.PI / 3;
    const plate = canvasTexture(THREE, 256, 128, g => {
      g.fillStyle = '#8f1f1c';
      g.fillRect(0, 0, 256, 128);
      g.strokeStyle = '#ffd76a';
      g.lineWidth = 12;
      g.strokeRect(10, 10, 236, 108);
      g.fillStyle = '#fff4d6';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = '900 78px "Arial Black", Arial, sans-serif';
      g.fillText('No.7', 128, 68);
    });
    box(0.5, 0.25, 0.04, material(0xffffff, { map: plate }), 0, 1.58, -0.16);
    for (const z of [-1.15, -2.3, -3.45]) round(0.89, 0.89, 0.1, brass, 0, 2.02, z);
    const ring = add(new THREE.TorusGeometry(0.74, 0.055, 10, 40), brass, 0, 2.02, -0.2);
    ring.castShadow = false;
    round(0.3, 0.2, 0.85, black, 0, 3.18, -0.75, 'y');
    round(0.4, 0.34, 0.2, brass, 0, 3.64, -0.75, 'y');
    add(new THREE.SphereGeometry(0.36, 20, 14), brass, 0, 2.86, -2.2);
    box(2.35, 2.05, 1.9, red, 0, 2.3, -5.1);
    box(2.65, 0.18, 2.2, black, 0, 3.42, -5.1);
    for (const x of [-0.86, 0.86]) {
      box(0.5, 0.62, 0.08, brass, x, 2.74, -4.14);
      box(0.4, 0.52, 0.1, glass, x, 2.74, -4.12);
    }
    // Headlight.
    round(0.27, 0.27, 0.3, brass, 0, 2.96, -0.35);
    round(0.21, 0.21, 0.06, material(0xfff3c0, { emissive: 0xffe28a, emissiveIntensity: 1.4 }), 0, 2.96, -0.18);
    // Buffer beam, buffers and cow-catcher.
    box(2.3, 0.34, 0.24, red, 0, 1.12, 0.05);
    for (const x of [-0.84, 0.84]) {
      round(0.09, 0.09, 0.3, steel, x, 1.12, 0.3);
      round(0.2, 0.2, 0.08, steel, x, 1.12, 0.47);
    }
    for (let i = -5; i <= 5; i++) {
      const bar = box(0.09, 0.09, 1.05, red, i * 0.2, 0.74, 0.28 - Math.abs(i) * 0.075);
      bar.rotation.x = 0.62;
    }
    box(2.15, 0.09, 0.12, red, 0, 0.47, 0.5).rotation.x = 0.2;
    const wheels = [];
    for (const x of [-RAIL, RAIL]) {
      for (const [z, radius] of [[-0.8, 0.36], [-2.15, 0.58], [-3.55, 0.58], [-5.2, 0.46]]) {
        const wheel = new THREE.Group();
        wheel.position.set(x, RAIL_TOP + radius, z);
        const tyre = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.06, 0.07, 10, 30), steel);
        tyre.rotation.y = Math.PI / 2;
        wheel.add(tyre);
        for (let s = 0; s < 4; s++) {
          const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.07, radius * 1.8, 0.07), red);
          spoke.rotation.x = s * Math.PI / 4;
          wheel.add(spoke);
        }
        wheel.userData.radius = radius;
        wheels.push(wheel);
        train.add(wheel);
      }
      box(0.09, 0.12, 1.5, steel, x * 1.14, RAIL_TOP + 0.5, -2.85);
    }
    // One coach behind the engine.
    box(2.3, 1.9, 6.5, material(0x2f7f78), 0, 2.15, -10.1);
    box(2.45, 0.22, 6.8, navy, 0, 3.2, -10.1);
    for (const x of [-1.16, 1.16]) for (let z = -12.4; z <= -7.8; z += 1.15) box(0.06, 0.7, 0.72, glass, x, 2.45, z);
    for (const x of [-RAIL, RAIL]) for (const z of [-8, -9.2, -11, -12.2]) round(0.4, 0.4, 0.14, black, x, 0.82, z, 'x');
    return { group: train, wheels };
  }

  root.StudioToonWorlds = {
    GORGE, RAIL, RAIL_TOP, SKIES, seeded, canvasTexture, skyTexture,
    worlds: { railway: buildRailway },
    buildTrain
  };
})(globalThis);
