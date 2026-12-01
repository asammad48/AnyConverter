(function (root) {
  'use strict';

  function fit(sourceWidth, sourceHeight, box, mode, focalX = .5, focalY = .5, zoom = 1) {
    const cover = mode === 'cover';
    const scale = (cover ? Math.max : Math.min)(box.width / sourceWidth, box.height / sourceHeight) * zoom;
    const width = sourceWidth * scale;
    const height = sourceHeight * scale;
    const offset = (room, size, focal) => {
      if (size <= room) return (room - size) / 2;
      return Math.max(room - size, Math.min(0, room / 2 - size * focal));
    };
    return {
      x: box.x + offset(box.width, width, focalX),
      y: box.y + offset(box.height, height, focalY),
      width, height, scale
    };
  }

  root.StudioFocalCrop = { fit };
  if (typeof module !== 'undefined') module.exports = root.StudioFocalCrop;
})(typeof window === 'undefined' ? globalThis : window);
