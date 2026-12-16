(function (root) {
  'use strict';

  function unpack(bytes, mime) {
    if (bytes.length > 12 * 1024 * 1024) throw new Error('Use pre-rendered Blender PNG poses for large models');
    const binary = mime === 'model/gltf-binary';
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let json = bytes;
    if (binary) {
      if (bytes.length < 20 || view.getUint32(0, true) !== 0x46546c67 ||
        view.getUint32(4, true) !== 2 || view.getUint32(8, true) !== bytes.length ||
        view.getUint32(16, true) !== 0x4e4f534a) throw new Error('Invalid GLB header');
      const end = 20 + view.getUint32(12, true);
      if (end > bytes.length || (end !== bytes.length && (end + 8 > bytes.length ||
        view.getUint32(end + 4, true) !== 0x004e4942 || end + 8 + view.getUint32(end, true) !== bytes.length))) {
        throw new Error('Invalid GLB chunks');
      }
      json = bytes.subarray(20, end);
    }
    const text = new TextDecoder('utf-8', { fatal: true }).decode(json);
    const model = JSON.parse(text);
    if (model?.asset?.version !== '2.0' || !Array.isArray(model.scenes) || !Array.isArray(model.meshes) ||
      [...(model.extensionsUsed || []),...(model.extensionsRequired || [])].some(key=>key!=='KHR_materials_unlit') || model.images?.length) {
      throw new Error('Choose an untextured glTF 2.0 model or pre-rendered PNG poses');
    }
    const sections = { accessors: 1800, bufferViews: 1800, buffers: 8, meshes: 200, materials: 100, nodes: 240, scenes: 12, animations: 16, skins: 8 };
    for (const [key, limit] of Object.entries(sections)) {
      if (model[key] !== undefined && (!Array.isArray(model[key]) || model[key].length > limit)) throw new Error('Model complexity exceeds limits');
    }
    const todo = [model];
    let properties = 0;
    while (todo.length) {
      const value = todo.pop();
      for (const [key, child] of Object.entries(value)) {
        if (++properties > 65000 || ['__proto__', 'constructor', 'prototype'].includes(key)) throw new Error('Unsupported model structure');
        if (key === 'extensions' && (!child || typeof child!=='object' ||
            Object.entries(child).some(([name, value])=>name!=='KHR_materials_unlit' ||
              !value || typeof value!=='object' || Array.isArray(value) || Object.keys(value).length))) {
          throw new Error('Unsupported model extension');
        }
        if (key === 'uri' && (binary || typeof child !== 'string' || !/^data:application\/(?:octet-stream|gltf-buffer);base64,[A-Za-z0-9+/]+={0,2}$/.test(child))) {
          throw new Error('Model must include embedded buffers');
        }
        if (child && typeof child === 'object') todo.push(child);
      }
    }
    const nodes = model.nodes || [];
    const incoming = new Set();
    const indexes = values => Array.isArray(values) && values.length <= nodes.length &&
      values.every(index => Number.isInteger(index) && index >= 0 && index < nodes.length);
    for (const node of nodes) {
      const children = node.children || [];
      if (!indexes(children)) throw new Error('Invalid model hierarchy');
      for (const child of children) {
        if (incoming.has(child)) throw new Error('Invalid model hierarchy');
        incoming.add(child);
      }
    }
    const seen = new Set();
    function traverse(index, depth) {
      if (depth > 32 || seen.has(index)) throw new Error('Invalid model hierarchy');
      seen.add(index);
      for (const child of nodes[index].children || []) traverse(child, depth + 1);
    }
    nodes.forEach((node, index) => { if (!incoming.has(index)) traverse(index, 0); });
    if (seen.size !== nodes.length || model.scenes.some(scene => !indexes(scene.nodes || []) ||
      new Set(scene.nodes || []).size !== (scene.nodes || []).length || scene.nodes?.some(index => incoming.has(index)))) {
      throw new Error('Invalid model hierarchy');
    }
    for (const skin of model.skins || []) {
      if (!indexes(skin.joints) || !skin.joints.length || skin.joints.length > 64 ||
          new Set(skin.joints).size !== skin.joints.length) throw new Error('Unsupported skin joints');
    }
    for (const animation of model.animations || []) {
      const {channels,samplers} = animation;
      if (!Array.isArray(channels) || !Array.isArray(samplers) || channels.length > 96 || samplers.length > 96 ||
          !channels.every(({sampler,target})=>Number.isInteger(sampler) && sampler>=0 && sampler<samplers.length &&
            indexes([target?.node]) && ['translation','rotation','scale'].includes(target.path)) ||
          !samplers.every(({input,output,interpolation})=>[input,output].every(i=>Number.isInteger(i) &&
            i>=0 && i<(model.accessors?.length ?? 0)) && [undefined,'LINEAR','STEP','CUBICSPLINE'].includes(interpolation))) {
        throw new Error('Unsupported animation tracks');
      }
    }
    let scalars = 0;
    const accessorWidths = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
    for (const accessor of model.accessors || []) {
      const width = accessorWidths[accessor.type];
      if (!width || !Number.isSafeInteger(accessor.count) || accessor.count < 0 || accessor.sparse ||
        (scalars += accessor.count * width) > 2500000) throw new Error('Model geometry exceeds limits');
    }
    if (model.meshes.some(mesh => !Array.isArray(mesh.primitives) || mesh.primitives.length > 24 || mesh.primitives.some(p => p.targets))) {
      throw new Error('Unsupported mesh structure');
    }
    return binary ? bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) : text;
  }

  const stages = Object.freeze({
    studio:{ camera:[1,.58,1.18], ambient:.8, key:1.5, fill:.6 },
    frontal:{ camera:[0,.18,1.65], ambient:1, key:1.3, fill:.45 },
    rim:{ camera:[-1.25,.38,1.15], ambient:.34, key:.8, fill:1.7 },
    orbit:{ camera:[.85,.58,1.3], ambient:.65, key:1.6, fill:.8, orbit:1.36 },
    push:{ camera:[.55,.44,1.76], ambient:.8, key:1.5, fill:.6, push:.23 }
  });
  const lighting = Object.freeze({
    softbox:{ ambient:1.1, key:1.25, fill:.85, fillColor:0xffebd0 },
    lowkey:{ ambient:.22, key:1.65, fill:.42, fillColor:0xaccbfa },
    cel:{ ambient:.92, key:1.38, fill:.58, fillColor:0xd9f99d, cel:true }
  });
  const validStage = id => Object.hasOwn(stages,id);
  const validLighting = id => Object.hasOwn(lighting,id);
  let motionContexts = 0;

  const validRoughness = value => Number.isFinite(value) && value >= 0 && value <= 1;

  const validAction = value => Number.isInteger(value) && value >= 0 && value < 16;

  function validMaterialOverrides(edits) {
    return Array.isArray(edits) && edits.length<=100 && new Set(edits.map(item=>item?.index)).size===edits.length &&
      edits.every(item=>item && Object.keys(item).every(key=>['index','color','roughness'].includes(key)) &&
        Number.isInteger(item.index) && item.index>=0 && item.index<100 &&
        (item.color!==undefined || item.roughness!==undefined) &&
        (item.color===undefined || (typeof item.color==='string' && /^#[0-9a-f]{6}$/i.test(item.color))) &&
        (item.roughness===undefined || validRoughness(item.roughness)));
  }

  function validModelScene(scene) {
    if (!scene || Array.isArray(scene) || typeof scene!=='object' ||
        !Object.keys(scene).every(key=>['lighting','camera','actionMode','pitch'].includes(key))) return false;
    const {lighting,camera,actionMode,pitch} = scene;
    if (lighting!==undefined &&
        (!lighting || Array.isArray(lighting) || typeof lighting!=='object' ||
          !Object.entries(lighting).every(([key,value])=>['ambient','key','fill'].includes(key) &&
            Number.isFinite(value) && value>=0 && value<=4))) return false;
    if (camera!==undefined &&
        (!Array.isArray(camera) || camera.length<2 || camera.length>12 ||
          !camera.every((point,index)=>point && Object.keys(point).length===4 &&
            [point.position,point.yaw,point.elevation,point.distance].every(Number.isFinite) &&
            point.position>=0 && point.position<=100 && (!index || point.position>camera[index-1].position) &&
            Math.abs(point.yaw)<=180 && Math.abs(point.elevation)<=70 && point.distance>=.75 && point.distance<=3))) return false;
    if (actionMode!==undefined && !['play','hold-start','hold-end'].includes(actionMode)) return false;
    if (pitch!==undefined && (!Number.isFinite(pitch) || Math.abs(pitch)>180)) return false;
    return true;
  }

  function authoredCamera(track,progress,extent) {
    const right = track.findIndex(point=>point.position>=progress*100);
    const end = track[right<0 ? track.length-1 : right];
    const start = right>0 ? track[right-1] : end;
    const fraction = right>0 ? (progress*100-start.position)/(end.position-start.position) : 0;
    const read = key => start[key]+(end[key]-start[key])*fraction;
    const yaw = read('yaw')*Math.PI/180;
    const elevation = read('elevation')*Math.PI/180;
    const distance = extent*read('distance');
    return [Math.sin(yaw)*Math.cos(elevation)*distance,Math.sin(elevation)*distance,
      Math.cos(yaw)*Math.cos(elevation)*distance];
  }

  function paintCelFallback(canvas, accent = '#38bdf8') {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { width: w, height: h } = canvas;
    ctx.clearRect(0, 0, w, h);
    const bg = ctx.createRadialGradient(w * .5, h * .45, w * .05, w * .5, h * .5, w * .52);
    bg.addColorStop(0, 'rgba(56,189,248,0.22)');
    bg.addColorStop(1, 'rgba(15,23,42,0.0)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w * .5, h * .52);
    ctx.fillStyle = accent;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(4, w * .012);
    ctx.beginPath();
    ctx.ellipse(0, 0, w * .22, h * .28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(-w * .06, -h * .08, w * .09, h * .12, -.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  async function load(bytes, mime, stage = 'studio', light, roughness, action, materialOverrides = [], modelScene = {}) {
    if (!validModelScene(modelScene)) throw new Error('Unsupported model scene');
    if (!validMaterialOverrides(materialOverrides)) throw new Error('Unsupported material overrides');
    if (!validStage(stage) || (light!==undefined && !validLighting(light))) throw new Error('Unsupported model stage');
    if (roughness!==undefined && !validRoughness(roughness)) throw new Error('Unsupported material roughness');
    const settings = stages[stage];
    const lights = {...(light===undefined ? settings : lighting[light]),...modelScene.lighting};
    const isPoseHold = modelScene.actionMode === 'hold-start' || modelScene.actionMode === 'hold-end';
    const dynamic = Boolean(settings.orbit || settings.push || modelScene.camera || (action!==undefined && !isPoseHold));
    if (action!==undefined && !validAction(action)) throw new Error('Unsupported model action');
    if (dynamic && motionContexts>=6) throw new Error('The motion renderer has reached its context limit.');
    const source = unpack(bytes, mime);
    const three = root.THREE;
    if (!three?.GLTFLoader) throw new Error('3D renderer unavailable. Import pre-rendered PNG poses.');
    const adapter = new root.ThreeSceneAdapter({ width: 768, height: 768 });
    if (!adapter.renderer || adapter.contextState !== 'active') throw new Error('WebGL unavailable. Import pre-rendered PNG poses.');
    if (dynamic) motionContexts++;
    let retained = false;
    let released = false;
    let celGradient = null;
    const dispose = () => {
      if (released) return;
      released = true;
      if (dynamic) motionContexts--;
      celGradient?.dispose();
      adapter.characterGroup?.traverse(item => {
        item.skeleton?.dispose();
        item.geometry?.dispose();
        if (Array.isArray(item.material)) item.material.forEach(material => material.dispose());
        else item.material?.dispose();
      });
      adapter.renderer.dispose();
      adapter.renderer.forceContextLoss();
    };
    const urls = new Map();
    const manager = new three.LoadingManager();
    manager.setURLModifier(url => {
      if (!urls.has(url)) {
        const base64 = url.split(',')[1];
        if (!base64 || !/^data:application\/(?:octet-stream|gltf-buffer);base64,/.test(url)) throw new Error('External model resource');
        const decoded = atob(base64);
        const bytes = Uint8Array.from(decoded, char => char.charCodeAt(0));
        urls.set(url, URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' })));
      }
      return urls.get(url);
    });
    try {
      const record = await adapter.loadGltfFromArrayBuffer(source, 'media-poster', manager);
      adapter.mixer?.stopAllAction();
      let animation;
      if (action!==undefined) {
        const clip = adapter.animationClips?.[action];
        if (!clip || !Number.isFinite(clip.duration) || clip.duration<=0 || clip.duration>300) {
          throw new Error('Model action unavailable');
        }
        animation = adapter.mixer.clipAction(clip);
        animation.setLoop(three.LoopOnce,1);
        animation.clampWhenFinished = true;
        animation.play();
      }
      if (lights.cel && three.MeshToonMaterial && three.DataTexture) {
        const ramp = new Uint8Array([72, 72, 72, 255, 168, 168, 168, 255, 255, 255, 255, 255]);
        celGradient = new three.DataTexture(ramp, 3, 1);
        celGradient.minFilter = three.NearestFilter;
        celGradient.magFilter = three.NearestFilter;
        celGradient.needsUpdate = true;
        adapter.characterGroup.traverse(item => {
          if (!item.isMesh) return;
          const swap = mat => {
            if (!mat) return mat;
            const toon = new three.MeshToonMaterial({
              color: mat.color ? mat.color.clone() : new three.Color(0x94a3b8),
              gradientMap: celGradient
            });
            toon.name = mat.name;
            mat.dispose?.();
            return toon;
          };
          item.material = Array.isArray(item.material) ? item.material.map(swap) : swap(item.material);
        });
      }
      const materials = new Set();
      adapter.characterGroup.traverse(item=>{
        if (!item.isMesh) return;
        for (const material of Array.isArray(item.material) ? item.material : [item.material]) {
          if (material) materials.add(material);
        }
      });
      const ordered = Array.from(materials);
      const materialOptions = ordered.slice(0,100).map((material,index)=>({
        index,name:material.name,color:material.color ? '#'+material.color.getHexString() : undefined,
        roughness:Number.isFinite(material.roughness) ? material.roughness : undefined
      }));
      if (roughness!==undefined) {
        for (const material of ordered) if (Number.isFinite(material.roughness)) material.roughness = roughness;
      }
      for (const edit of materialOverrides) {
        const material = ordered[edit.index];
        if (!material || (edit.color!==undefined && !material.color) ||
            (edit.roughness!==undefined && !Number.isFinite(material.roughness))) {
          throw new Error('Selected material property unavailable');
        }
        if (edit.color!==undefined) material.color.set(edit.color);
        if (edit.roughness!==undefined) material.roughness = edit.roughness;
      }

      const bounds = new three.Box3().setFromObject(adapter.characterGroup);
      const center = bounds.getCenter(new three.Vector3());
      const extent = bounds.getSize(new three.Vector3()).length();
      if (!Number.isFinite(extent) || extent <= 0) throw new Error('Model has no usable geometry');
      adapter.characterGroup.position.sub(center);
      if (Number.isFinite(modelScene.pitch) && modelScene.pitch !== 0) {
        adapter.characterGroup.rotation.x = (modelScene.pitch * Math.PI) / 180;
      }
      adapter.camera.near = extent / 100;
      adapter.camera.far = extent * 10;
      adapter.camera.position.set(...(modelScene.camera ? authoredCamera(modelScene.camera,0,extent) : settings.camera.map(axis=>extent*axis)));
      const ambient = adapter.scene.children.find(item=>item.isAmbientLight);
      const [key,fill] = adapter.scene.children.filter(item=>item.isDirectionalLight);
      ambient.intensity = lights.ambient;
      key.intensity = lights.key;
      fill.intensity = lights.fill;
      if (lights.fillColor) fill.color.setHex(lights.fillColor);
      adapter.camera.lookAt(0, 0, 0);
      adapter.camera.updateProjectionMatrix();
      const canvas = document.createElement('canvas');
      canvas.width = 768;
      canvas.height = 768;
      const ctx = canvas.getContext('2d');
      let contextLost = false;
      adapter.canvas?.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        contextLost = true;
        adapter.handleContextLost();
        paintCelFallback(canvas, materialOptions[0]?.color || '#38bdf8');
      });
      adapter.canvas?.addEventListener('webglcontextrestored', () => {
        contextLost = false;
        adapter.handleContextRestored();
      });
      const paint = () => {
        if (contextLost || adapter.renderer.getContext().isContextLost()) {
          paintCelFallback(canvas, materialOptions[0]?.color || '#38bdf8');
          return;
        }
        adapter.renderer.render(adapter.scene,adapter.camera);
        ctx.clearRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(adapter.canvas,0,0);
      };
      if (animation && modelScene.actionMode === 'hold-end') {
        animation.reset().play();
        adapter.mixer.setTime(animation.getClip().duration);
      }
      paint();
      if (!dynamic) {
        const bitmap = await createImageBitmap(canvas);
        return {bitmap,actions:record.animations,materials:materialOptions,close:()=>bitmap.close()};
      }
      let lastProgress;
      let lastTime;
      const seek = (seconds,{reducedMotionPreview=false,duration=15}={}) => {
        if (released) return;
        if (contextLost || adapter.renderer.getContext().isContextLost()) {
          paintCelFallback(canvas, materialOptions[0]?.color || '#38bdf8');
          return;
        }
        const progress = reducedMotionPreview ? 0 : Math.max(0,Math.min(1,seconds/Math.max(duration,1/30)));
        const poseHold = modelScene.actionMode;
        const time = animation
          ? (poseHold === 'hold-end' ? animation.getClip().duration
            : poseHold === 'hold-start' || reducedMotionPreview ? 0
            : Math.max(0,Math.min(seconds,animation.getClip().duration)))
          : 0;
        if (progress===lastProgress && time===lastTime) return;
        lastProgress = progress;
        lastTime = time;
        if (animation) {
          animation.reset().play();
          adapter.mixer.setTime(time);
        }
        const eased = (1-Math.cos(Math.PI*progress))/2;
        const angle = Math.atan2(settings.camera[0],settings.camera[2])+eased*(settings.orbit ?? 0);
        const distance = extent*(1-eased*(settings.push ?? 0));
        const radius = Math.hypot(settings.camera[0],settings.camera[2])*distance;
        const camera = modelScene.camera ? authoredCamera(modelScene.camera,progress,extent) :
          [Math.sin(angle)*radius,settings.camera[1]*distance,Math.cos(angle)*radius];
        adapter.camera.position.set(...camera);
        adapter.camera.lookAt(0,0,0);
        paint();
      };
      retained = true;
      return {bitmap:canvas,seek,actions:record.animations,materials:materialOptions,close:dispose,modelMotion:true};
    } finally {
      for (const url of urls.values()) URL.revokeObjectURL(url);
      if (!retained) dispose();
    }
  }

  root.StudioModelPoster = { load,validStage,validLighting,validRoughness,validAction,validMaterialOverrides,validModelScene };
})(window);
