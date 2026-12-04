(function (root) {
  'use strict';
  const types = /^(?:image\/(?:png|jpeg|webp|svg\+xml)|video\/(?:mp4|webm)|model\/gltf-(?:binary|json))$/;
  const svgNamespace = 'http://www.w3.org/2000/svg';
  const tags = new Set(('svg g path rect circle ellipse line polyline polygon title desc ' +
    'defs linearGradient radialGradient stop clipPath mask').split(' '));
  const attributes = new Set(('viewBox width height x y x1 x2 y1 y2 cx cy r rx ry d points fill fill-opacity fill-rule ' +
    'stroke stroke-width stroke-opacity stroke-linecap stroke-linejoin stroke-dasharray opacity transform preserveAspectRatio ' +
    'fx fy fr offset stop-color stop-opacity gradientUnits gradientTransform spreadMethod clip-rule clipPathUnits ' +
    'maskUnits maskContentUnits mask-type').split(' '));
  const gradients = new Set(['linearGradient', 'radialGradient']);
  const definitionTags = new Set([...gradients, 'clipPath', 'mask']);
  const resourceAttributes = new Map([
    ['fill', gradients], ['stroke', gradients], ['clip-path', new Set(['clipPath'])], ['mask', new Set(['mask'])]
  ]);
  const resourceId = /^[a-z_][\w.-]{0,127}$/i;
  const fragmentReference = /^url\(\s*#([a-z_][\w.-]{0,127})\s*\)$/i;

  function validateSVGTree(nodes, element) {
    const definitions = new Map();
    const definitionContents = new Set();
    const references = [];
    for (const node of nodes) {
      const tag = node.localName;
      const parent = node.parentElement;
      if (node.namespaceURI !== svgNamespace || !tags.has(tag)) throw new Error('Unsupported SVG element');
      const insideDefinitions = definitionContents.has(parent);
      if (tag === 'defs' && (insideDefinitions || parent?.localName !== 'svg') ||
        definitionTags.has(tag) && parent?.localName !== 'defs' ||
        tag === 'stop' && !gradients.has(parent?.localName)) {
        throw new Error('Unsupported SVG definition structure');
      }
      if (tag === 'defs' || insideDefinitions) definitionContents.add(node);
      if (definitionTags.has(tag) && !node.hasAttribute('id')) throw new Error('SVG definition requires an ID');
      for (const attr of node.attributes) {
        if (tag === 'svg' && attr.name === 'xmlns' && attr.value === svgNamespace) continue;
        if (attr.namespaceURI) throw new Error('Unsupported SVG attribute');
        if (attr.name === 'id') {
          if (!definitionTags.has(tag) || !resourceId.test(attr.value) || definitions.has(attr.value)) {
            throw new Error('Invalid or duplicate SVG definition ID');
          }
          definitions.set(attr.value, tag);
          continue;
        }
        if (attr.name === 'clip-path' || attr.name === 'mask' || /url\s*\(/i.test(attr.value)) {
          const allowed = resourceAttributes.get(attr.name);
          if (allowed && attr.value === 'none') continue;
          const [, id] = fragmentReference.exec(attr.value) || [];
          if (insideDefinitions || !allowed || !id) throw new Error('Unsupported SVG reference');
          references.push({ id, allowed });
          continue;
        }
        if (!attributes.has(attr.name) || !/^[\da-z\s+#.,%()\-]*$/i.test(attr.value)) {
          throw new Error('Unsupported SVG attribute');
        }
      }
    }
    if (references.some(({ id, allowed }) => !allowed.has(definitions.get(id)))) {
      throw new Error('Unresolved or incompatible SVG reference');
    }
    if (element.ownerDocument.createTreeWalker(element.ownerDocument, NodeFilter.SHOW_PROCESSING_INSTRUCTION).nextNode()) {
      throw new Error('Unsupported SVG processing instruction');
    }
  }

  function svgBlob(bytes) {
    if (bytes.length > 1024 * 1024) throw new Error('SVG is too large');
    const source = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    if (/<!DOCTYPE|<!ENTITY/i.test(source)) throw new Error('Unsupported SVG declaration');
    const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
    const element = doc.documentElement;
    const nodes = [element, ...element.querySelectorAll('*')];
    if (element.localName !== 'svg' || nodes.length > 2000) throw new Error('Unsupported SVG');
    validateSVGTree(nodes, element);
    const dimensions = ['width', 'height'].map(key => {
      const value = element.getAttribute(key);
      return /^\d+(?:\.\d+)?(?:px)?$/.test(value || '') ? parseFloat(value) : 0;
    });
    const viewBox = element.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
    if (viewBox && (viewBox.length !== 4 || !viewBox.every(Number.isFinite) || viewBox[2] <= 0 || viewBox[3] <= 0)) {
      throw new Error('Invalid SVG viewBox');
    }
    const natural = dimensions.every(Boolean) ? dimensions : viewBox?.slice(2);
    if (natural?.length !== 2 || natural.some(value => !Number.isFinite(value) || value <= 0 || value > 4096)) throw new Error('SVG dimensions exceed limits');
    if (!element.hasAttribute('viewBox')) {
      element.setAttribute('viewBox', `0 0 ${natural[0]} ${natural[1]}`);
    }
    element.setAttribute('width', String(natural[0]));
    element.setAttribute('height', String(natural[1]));
    const clean = new XMLSerializer().serializeToString(element);
    return { blob: new Blob([clean], { type: 'image/svg+xml' }), width: natural[0], height: natural[1] };
  }

  async function svgSource(bytes) {
    const { blob, width, height } = svgBlob(bytes);
    const url = URL.createObjectURL(blob);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      return { image, width, height };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function svgImage(bytes) {
    const { image } = await svgSource(bytes);
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext('2d').drawImage(image, 0, 0);
    return createImageBitmap(canvas);
  }

  function mediaEvent(video, event, start, signal) {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => finish(new Error('Media decode timed out')), 8000);
      const ready = () => finish();
      const aborted = () => finish(new DOMException('Media closed', 'AbortError'));
      const failed = () => finish(new Error('Unsupported video codec'));
      function finish(error) {
        clearTimeout(timeout);
        signal?.removeEventListener('abort', aborted);
        video.removeEventListener(event, ready);
        video.removeEventListener('error', failed);
        if (error) reject(error);
        else resolve();
      }
      video.addEventListener(event, ready, { once: true });
      video.addEventListener('error', failed, { once: true });
      if (signal?.aborted) return aborted();
      signal?.addEventListener('abort', aborted, { once: true });
      try { start(); } catch (error) { finish(error); }
    });
  }

  async function videoSource(bytes, mime) {
    const mp4 = String.fromCharCode(...bytes.subarray(4, 8)) === 'ftyp';
    const webm = [26, 69, 223, 163].every((byte, index) => bytes[index] === byte);
    if ((mime === 'video/mp4' && !mp4) || (mime === 'video/webm' && !webm)) throw new Error('Invalid video signature');
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    const lifetime = new AbortController();
    const close = () => {
      lifetime.abort();
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
    };
    try {
      await mediaEvent(video, 'loadeddata', () => { video.src = url; });
      if (!Number.isFinite(video.duration) || video.duration <= 0 || !video.videoWidth ||
        video.videoWidth * video.videoHeight > 8294400) throw new Error('Video dimensions or duration exceed limits');
    } catch (error) {
      close();
      throw error;
    }
    let queue = Promise.resolve();
    const pending = new Map();
    const frame = document.createElement('canvas');
    frame.width = video.videoWidth;
    frame.height = video.videoHeight;
    const ctx = frame.getContext('2d');
    ctx.drawImage(video, 0, 0);
    let position = 0;
    const duration = video.duration;
    const target = seconds => Math.min(Math.max(0, duration - .001), seconds);
    return {
      frame, close, duration,
      ready: seconds => !lifetime.signal.aborted && target(seconds) === position,
      seek(seconds) {
        const time = target(seconds);
        if (pending.has(time)) return pending.get(time);
        if (!pending.size && time === position) return null;
        const task = queue.then(async () => {
          if (time === position) return;
          if (Math.abs(video.currentTime - time) > 1e-6) {
            await mediaEvent(video, 'seeked', () => { video.currentTime = time; }, lifetime.signal);
            // Give the browser a presentation turn before capturing the decoded seek result.
            await new Promise(resolve => {
              const timer = setTimeout(() => { cancelAnimationFrame(present); resolve(); }, 32);
              const present = requestAnimationFrame(() => { clearTimeout(timer); resolve(); });
            });
          }
          if (lifetime.signal.aborted) return;
          const bitmap = await createImageBitmap(video);
          try {
            ctx.drawImage(bitmap, 0, 0);
            position = time;
          } finally {
            bitmap.close();
          }
        });
        const settled = task.finally(() => pending.delete(time));
        pending.set(time, settled);
        queue = settled.catch(() => {});
        return settled;
      }
    };
  }

  function fileType(file) {
    if (/\.glb$/i.test(file.name)) return 'model/gltf-binary';
    if (/\.gltf$/i.test(file.name)) return 'model/gltf-json';
    return file.type;
  }

  root.StudioLocalMedia = { types, fileType, svgImage, svgSource, videoSource };
})(window);
