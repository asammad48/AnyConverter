(function (root) {
  'use strict';

  const roles = ['idle', 'talk', 'react'];
  const cells = new WeakMap();

  function valid(atlas) {
    if (atlas === undefined) return true;
    if (!atlas || Object.keys(atlas).some(key => !['columns', 'rows', 'poses'].includes(key))) return false;
    const { columns, rows, poses } = atlas;
    return [columns, rows].every(n => Number.isInteger(n) && n >= 1 && n <= 8) &&
      Array.isArray(poses) && poses.length === columns * rows && poses.length <= 32 &&
      poses.every(pose => pose && Object.keys(pose).every(key => ['name', 'role', 'x', 'y', 'cell'].includes(key)) &&
        typeof pose.name === 'string' && pose.name.length <= 60 && roles.includes(pose.role) &&
        [pose.x, pose.y].every(n => Number.isFinite(n) && n >= 0 && n <= 1) &&
        Number.isInteger(pose.cell) && pose.cell >= 0 && pose.cell < poses.length) &&
      new Set(poses.map(pose => pose.cell)).size === poses.length;
  }

  function grid(columns, rows) {
    return { columns, rows, poses: Array.from({ length: columns * rows }, (_, cell) => ({
      cell, name: '', role: 'idle', x: .5, y: .5
    })) };
  }

  function cell(atlas, pose, source) {
    const width = Math.floor(source.width / atlas.columns);
    const height = Math.floor(source.height / atlas.rows);
    return [pose.cell % atlas.columns * width, Math.floor(pose.cell / atlas.columns) * height, width, height];
  }

  function resolve(ctx, atlas, source, role, progress) {
    if (!atlas || !valid(atlas)) return { source };
    let eligible = atlas.poses.filter(pose => pose.role === role);
    if (!eligible.length) eligible = atlas.poses.filter(pose => pose.role === 'idle');
    if (!eligible.length) eligible = atlas.poses;
    const pose = eligible[Math.floor(Math.max(0, Math.min(.9999, progress)) * eligible.length)];
    const [x, y, width, height] = cell(atlas, pose, source);
    if (!width || !height) return { source };
    if (!cells.has(source)) cells.set(source, new Map());
    const cache = cells.get(source);
    const key = [atlas.columns, atlas.rows, pose.cell].join(':');
    if (!cache.has(key)) {
      if (cache.size >= 32) cache.delete(cache.keys().next().value);
      const canvas = ctx.canvas.ownerDocument?.createElement('canvas') || new OffscreenCanvas(width, height);
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d').drawImage(source, x, y, width, height, 0, 0, width, height);
      cache.set(key, canvas);
    }
    return { source: cache.get(key), pivot: [pose.x, pose.y] };
  }

  function silhouette(canvas, atlas, pose, source) {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const [x, y, width, height] = cell(atlas, pose, source);
    if (!width || !height) return false;
    ctx.drawImage(source, x, y, width, height, 0, 0, canvas.width, canvas.height);
    const hasTransparency = ctx.getImageData(0, 0, canvas.width, canvas.height).data.some((value, i) => i % 4 === 3 && value < 255);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#609586';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    return hasTransparency;
  }

  root.StudioPoseAtlas = { cell, grid, resolve, roles, silhouette, valid };
})(window);
