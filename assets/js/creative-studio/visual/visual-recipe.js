(function (root) {
  'use strict';

  const sizes = Object.freeze({ '16:9':[1280,720], '9:16':[720,1280], '1:1':[960,960] });
  const fullSizes = Object.freeze({ '16:9':[1920,1080], '9:16':[1080,1920], '1:1':[1080,1080] });
  const capability = Object.freeze({
    introduction:['hero'], context:['before','comparison','hero'],
    explanation:['process','steps','diagram'], comparison:['comparison','before'],
    timeline:['timeline','steps'], data:['statistic'], mechanism:['diagram','process'],
    network:['diagram'], hierarchy:['diagram'], demonstration:['product','feature'],
    narrative:['reveal','before'], conclusion:['cta','hero'], spotlight:['spotlight']
  });
  for (const options of Object.values(capability)) Object.freeze(options);
  const plans = {
    launch:['introduction','context','explanation','demonstration','comparison','conclusion'],
    education:['introduction','context','mechanism','explanation','comparison','conclusion'],
    business:['introduction','context','comparison','data','explanation','conclusion'],
    technology:['introduction','context','network','mechanism','demonstration','conclusion'],
    operations:['introduction','context','explanation','hierarchy','comparison','conclusion'],
    history:['introduction','context','timeline','narrative','timeline','conclusion']
  };
  const locales = ['en','es','da'];
  const limits = Object.freeze({ bytes:131072, nodes:12000, depth:14, shots:24, frames:18000 });
  const forbiddenKeys = new Set(['__proto__','prototype','constructor']);
  const unsafeText = /<\s*[!/?a-z]|(?:javascript|vbscript|data|file|blob|https?):\s*|\/\//i;
  const idPattern = /^[a-z][a-z0-9-]{0,35}$/;
  const hashPattern = /^sha256:[0-9a-f]{64}$/;
  const validStyle = value => typeof value === 'string' && Object.hasOwn(root.StudioShotRegistry.directions,value);
  const has = (record,key) => typeof key === 'string' && Object.hasOwn(record,key);
  const object = value => value && typeof value === 'object' &&
    [Object.prototype,null].includes(Object.getPrototypeOf(value));
  const integer = (value,min,max) => Number.isInteger(value) && value >= min && value <= max;
  const copy = value => JSON.parse(JSON.stringify(value));
  const text = (value,max) => typeof value === 'string' && value.trim().length && Array.from(value).length <= max;
  const fail = (code, path, expected, shotId) => {
    const error = new Error(`${code} · ${path} · ${expected}`);
    Object.assign(error,{ code,path,expected,shotId });
    throw error;
  };

  function shape(value, allowed, required, path, shotId) {
    if (!object(value)) fail('OBJECT_REQUIRED',path,'object',shotId);
    for (const key of Object.keys(value)) {
      if (!allowed.includes(key)) fail('UNKNOWN_FIELD',`${path}.${key}`,'documented field',shotId);
    }
    for (const key of required) {
      if (!Object.hasOwn(value,key)) fail('REQUIRED_FIELD',`${path}.${key}`,'required value',shotId);
    }
  }

  function checkTree(value) {
    const seen = new WeakSet();
    let count = 0;
    function visit(node,path,depth) {
      if (++count > limits.nodes || depth > limits.depth) fail('COMPLEXITY_LIMIT',path,'smaller or shallower JSON');
      if (typeof node === 'string') {
        // Provenance URL is a display-only HTTPS field. It is never fetched.
        const citation = /^shots\.\d+\.payload\.chart\.source\.url$/.test(path);
        if ((unsafeText.test(node) && !(citation && /^https:\/\/[a-z0-9.-]+(?:\/[^\s<>"']*)?$/i.test(node))) ||
            /[\u0000-\u0008\u000b-\u001f\u007f]/.test(node)) fail('UNSAFE_TEXT',path,'plain text or an HTTPS chart citation');
        return;
      }
      if (typeof node === 'number') {
        if (!Number.isFinite(node) || Math.abs(node) > 1e15) fail('INVALID_NUMBER',path,'finite number in range');
        return;
      }
      if (node === null || typeof node === 'boolean') return;
      if (!object(node) && !Array.isArray(node)) fail('INVALID_VALUE',path,'JSON value');
      if (seen.has(node)) fail('RECURSIVE_VALUE',path,'JSON tree without shared or cyclic references');
      seen.add(node);
      if (Array.isArray(node) && Object.keys(node).length !== node.length) {
        fail('INVALID_VALUE',path,'dense JSON array without extra properties');
      }
      for (const [key, item] of Object.entries(node)) {
        const child = path ? `${path}.${key}` : key;
        if (forbiddenKeys.has(key)) fail('UNSAFE_KEY',child,'ordinary JSON field name');
        visit(item,child,depth + 1);
      }
    }
    visit(value,'',0);
    if (new TextEncoder().encode(JSON.stringify(value)).length > limits.bytes) fail('SIZE_LIMIT','$','at most 128 KiB');
  }

  function brandPalette(brand) {
    shape(brand,['background','accent','logoAssetId','font'],['background','accent'],'brand');
    if (brand.logoAssetId!==undefined && (typeof brand.logoAssetId!=='string' || !hashPattern.test(brand.logoAssetId))) {
      fail('INVALID_LOGO_ASSET','brand.logoAssetId','local SHA-256 asset reference');
    }
    if (brand.font!==undefined && !['sans','display','serif'].includes(brand.font)) {
      fail('INVALID_BRAND_FONT','brand.font','registered local font family');
    }
    for (const key of ['background','accent']) {
      if (typeof brand[key]!=='string' || !/^#[0-9a-f]{6}$/i.test(brand[key])) {
        fail('INVALID_BRAND_COLOR','brand.'+key,'six-digit hex color');
      }
    }
    const rgb = color => [1,3,5].map(offset=>Number.parseInt(color.slice(offset,offset+2),16));
    const hex = values => '#'+values.map(value=>Math.round(value).toString(16).padStart(2,'0')).join('');
    const mix = (from,to,amount) => from.map((value,index)=>value+(to[index]-value)*amount);
    const luminance = values => values.map(value=>{
      const scaled = Math.round(value)/255;
      return scaled<=.04045 ? scaled/12.92 : ((scaled+.055)/1.055)**2.4;
    }).reduce((sum,value,index)=>sum+value*[.2126,.7152,.0722][index],0);
    const contrast = (a,b) => {
      const [high,low] = [luminance(a),luminance(b)].sort((x,y)=>y-x);
      return (high+.05)/(low+.05);
    };
    const background = rgb(brand.background);
    const dark = [0,0,0], light = [255,255,255];
    const ink = contrast(background,dark) >= contrast(background,light) ? dark : light;
    const base = ink===dark ? light : dark;
    const surface = mix(background,base,.09);
    const shade = mix(background,base,.18);
    let accent = rgb(brand.accent);
    for (let step=0;step<20 && [background,surface,shade].some(color=>contrast(color,accent)<4.5);step++) {
      accent = mix(accent,ink,.2);
    }
    return {background:hex(background),surface:hex(surface),shade:hex(shade),ink:hex(ink),
      accent:hex(accent),muted:hex(ink)};
  }

  const continuityFields = Object.freeze({character:64,role:80,appearance:96,voice:80,pose:80,costume:80,prop:96,position:96});
  const storyBeats = Object.freeze(['hook','setup','tension','escalation','development','reversal','payoff','recap']);
  const lookDirections = Object.freeze(['left','right','forward']);

  const draftShotTitles = Object.freeze(['New shot','Nueva toma','Ny scene']);
  const maxContinuityCharacters = 8;
  const continuityRecords = value => Array.isArray(value) ? value : value ? [value] : [];
  const continuityKey = value => value.trim().normalize('NFC').replace(/\s+/g,' ').toLowerCase();

  function captionPhraseOffsets(text,phrase) {
    if (!text || !phrase) return [];
    const offsets = [];
    for (let index=text.indexOf(phrase);index>=0;index=text.indexOf(phrase,index+phrase.length)) offsets.push(index);
    return offsets;
  }

  function captionEmphasisMatches(item,caption) {
    const matches = captionPhraseOffsets(caption?.text,item.text);
    return item.occurrence===undefined ? matches.length===1 : integer(item.occurrence,1,matches.length);
  }

  function validateContinuity(value,path,id,slots) {
    shape(value,[...Object.keys(continuityFields),'look','sceneSecond','assetSlot','intentional'],['character'],path,id);
    for (const [field,max] of Object.entries(continuityFields)) {
      if (has(value,field) && (!text(value[field],max) || !value[field].trim())) {
        fail('INVALID_CHARACTER_CONTINUITY',path+'.'+field,`plain text up to ${max} characters`,id);
      }
    }
    if ((has(value,'look') && !lookDirections.includes(value.look)) ||
        (has(value,'sceneSecond') && !integer(value.sceneSecond,0,86400)) ||
        (has(value,'assetSlot') && !slots.includes(value.assetSlot)) ||
        (has(value,'intentional') && typeof value.intentional!=='boolean')) {
      fail('INVALID_CHARACTER_CONTINUITY',path,'known asset slot, direction, story time and intentional-change flag',id);
    }
  }

  function validate(recipe) {
    checkTree(recipe);
    const required = ['schemaVersion','plannerVersion','seed','intent','topic','purpose','audience','locale','aspect','styleId','durationFrames','shots'];
    shape(recipe,[...required,'audio','chapters','brand','resolution'],required,'$');
    if (recipe.brand !== undefined) brandPalette(recipe.brand);
    if (recipe.schemaVersion !== 1 || recipe.plannerVersion !== 1) fail('UNSUPPORTED_VERSION','$','schemaVersion and plannerVersion 1');
    if (!integer(recipe.seed,0,2147483647)) fail('INVALID_SEED','seed','nonnegative 31-bit integer');
    for (const [key,max] of [['topic',120],['purpose',144],['audience',96]]) {
      if (!text(recipe[key],max)) fail('INVALID_BRIEF',key,`1–${max} characters`);
    }
    if (recipe.resolution!==undefined && recipe.resolution!=='full-hd') {
      fail('UNSUPPORTED_OPTION','resolution','full-hd or omitted for standard');
    }
    if (!has(plans,recipe.intent) || !has(sizes,recipe.aspect) || !locales.includes(recipe.locale) || !validStyle(recipe.styleId)) {
      fail('UNSUPPORTED_OPTION','$','registered domain, aspect, locale and style');
    }
    if (!Array.isArray(recipe.shots) || !integer(recipe.shots.length,1,limits.shots)) fail('SHOT_LIMIT','shots','1–24 shots');
    const ids = new Set();
    let duration = 0;
    let previousOverlap = 0;
    recipe.shots.forEach((shot,index) => {
      const path = `shots.${index}`;
      const fields = ['id','purpose','componentId','payload','durationFrames','transitionOut','assetRefs','alternative'];
      shape(shot,fields,fields,path);
      const { id, purpose, componentId, payload, transitionOut, assetRefs } = shot;
      if (typeof id !== 'string' || !idPattern.test(id) || ids.has(id)) fail('INVALID_ID',path+'.id','unique lowercase shot identifier',id);
      ids.add(id);
      if (!has(capability,purpose) || !capability[purpose].includes(componentId)) {
        fail('UNSUPPORTED_COMPONENT',path+'.componentId','component supported for the shot purpose',id);
      }
      if (!integer(shot.durationFrames,30,limits.frames) || !integer(shot.alternative,0,999)) {
        fail('INVALID_TIMING',path,'30–18,000 frames and alternative 0–999',id);
      }
      shape(transitionOut,['type','overlap'],['type','overlap'],path+'.transitionOut',id);
      const { type, overlap } = transitionOut;
      if (!['cut','fade'].includes(type) || !integer(overlap,type === 'cut' ? 0 : 2,type === 'cut' ? 0 : 30) ||
          overlap + previousOverlap >= shot.durationFrames || (overlap && (!recipe.shots[index+1] || overlap >= recipe.shots[index+1].durationFrames))) {
        fail('INVALID_TRANSITION',path+'.transitionOut','cut with zero overlap, or 2–30 nonconflicting fade frames',id);
      }
      duration += shot.durationFrames - overlap;
      previousOverlap = overlap;
      shape(payload,['content','styleId','diagram','chart','sceneActions','motionWindow','captionStyle','captionSegments','captionEmphasis','captionWindow','storyBeat','continuityNote','characterContinuity','variants','beatClipId','icon'],['content'],path+'.payload',id);
      if (payload.icon !== undefined && (componentId !== 'spotlight' || typeof payload.icon !== 'string' || !/^[a-z0-9-]{1,60}$/.test(payload.icon) ||
          (root.StudioProceduralCatalog && !root.StudioProceduralCatalog.get(payload.icon)))) {
        fail('INVALID_ICON',path+'.payload.icon','a built-in icon on a spotlight shot',id);
      }
      if (payload.styleId !== undefined && !validStyle(payload.styleId)) fail('UNKNOWN_STYLE',path+'.payload.styleId','registered style',id);
      const entry = root.StudioShotRegistry.get(componentId);
      shape(payload.content,Object.keys(entry.defaults),Object.keys(entry.defaults),path+'.payload.content',id);
      for (const [key,value] of Object.entries(payload.content)) {
        if (typeof value !== 'string' || root.StudioShotRegistry.clean(value,root.StudioShotRegistry.limit(key)) !== value) {
          fail('INVALID_COPY',path+'.payload.content.'+key,`normalized text up to ${root.StudioShotRegistry.limit(key)} characters`,id);
        }
      }
      if (!text(payload.content.title,120)) fail('INVALID_COPY',path+'.payload.content.title','nonempty title',id);
      if (payload.motionWindow !== undefined) {
        const { motionWindow } = payload;
        const motionPath = path+'.payload.motionWindow';
        shape(motionWindow,['offset','duration'],['offset','duration'],motionPath,id);
        if (!integer(motionWindow.duration,30,limits.frames) ||
            !integer(motionWindow.offset,0,motionWindow.duration-shot.durationFrames)) {
          fail('INVALID_MOTION_WINDOW',motionPath,'shot range within the original animation',id);
        }
      }
      if (payload.captionStyle !== undefined &&
          (!has(entry.defaults,'caption') || !['panel','outline','pattern'].includes(payload.captionStyle))) {
        fail('INVALID_CAPTION_STYLE',path+'.payload.captionStyle','supported caption appearance',id);
      }
      if (payload.storyBeat !== undefined && !storyBeats.includes(payload.storyBeat)) {
        fail('INVALID_STORY_BEAT',path+'.payload.storyBeat','supported narrative beat',id);
      }
      if (payload.continuityNote !== undefined && !text(payload.continuityNote,160)) {
        fail('INVALID_CONTINUITY_NOTE',path+'.payload.continuityNote','plain text up to 160 characters',id);
      }
      if (payload.characterContinuity !== undefined) {
        const statePath = path+'.payload.characterContinuity';
        const records = continuityRecords(payload.characterContinuity);
        if (!records.length || records.length>maxContinuityCharacters) {
          fail('INVALID_CHARACTER_CONTINUITY',statePath,'one to eight character records',id);
        }
        const names = new Set();
        const slots = entry.assetSlots.map(slot=>slot.id);
        records.forEach((record,i)=>{
          const recordPath = Array.isArray(payload.characterContinuity) ? statePath+'.'+i : statePath;
          validateContinuity(record,recordPath,id,slots);
          const key = continuityKey(record.character);
          if (names.has(key)) fail('INVALID_CHARACTER_CONTINUITY',recordPath+'.character','unique character name per shot',id);
          names.add(key);
        });
      }
      if (payload.captionSegments !== undefined) {
        const segmentPath = path+'.payload.captionSegments';
        const segments = payload.captionSegments;
        if (!has(entry.defaults,'caption') || !Array.isArray(segments) || !segments.length || segments.length>24) {
          fail('INVALID_CAPTION_SEGMENTS',segmentPath,'one to 24 captions on a supported shot',id);
        }
        let previousEnd = 0;
        for (const segment of segments) {
          shape(segment,['startFrame','endFrame','text'],['startFrame','endFrame','text'],segmentPath,id);
          const limit = root.StudioShotRegistry.limit('caption');
          if (!integer(segment.startFrame,previousEnd,shot.durationFrames-1) ||
              !integer(segment.endFrame,segment.startFrame+1,shot.durationFrames) ||
              !text(segment.text,limit) || root.StudioShotRegistry.clean(segment.text,limit)!==segment.text) {
            fail('INVALID_CAPTION_SEGMENTS',segmentPath,'ordered non-overlapping captions within the shot',id);
          }
          previousEnd = segment.endFrame;
        }
      }
      if (payload.captionWindow !== undefined) {
        const window = payload.captionWindow;
        shape(window,['startFrame','endFrame'],['startFrame','endFrame'],path+'.payload.captionWindow',id);
        if (!has(entry.defaults,'caption') || !integer(window.startFrame,0,shot.durationFrames-1) ||
            !integer(window.endFrame,window.startFrame+1,shot.durationFrames)) {
          fail('INVALID_CAPTION_WINDOW',path+'.payload.captionWindow','caption range within the shot',id);
        }
      }
      if (payload.captionEmphasis !== undefined) {
        const emphasisPath = path+'.payload.captionEmphasis';
        const emphasis = payload.captionEmphasis;
        const segments = payload.captionSegments ?? [{
          text:payload.content.caption,...(payload.captionWindow ?? {startFrame:0,endFrame:shot.durationFrames})
        }];
        if (!has(entry.defaults,'caption') || !Array.isArray(emphasis) || !emphasis.length || emphasis.length>48) {
          fail('INVALID_CAPTION_EMPHASIS',emphasisPath,'one to 48 timed caption highlights',id);
        }
        let previousEnd = 0;
        for (const item of emphasis) {
          shape(item,['startFrame','endFrame','text','style','occurrence'],['startFrame','endFrame','text'],emphasisPath,id);
          const caption = segments.find(segment=>segment.startFrame<=item.startFrame && segment.endFrame>=item.endFrame);
          if (!integer(item.startFrame,previousEnd,shot.durationFrames-1) ||
              !integer(item.endFrame,item.startFrame+1,shot.durationFrames) || !text(item.text,48) ||
              !captionEmphasisMatches(item,caption) ||
              (item.style!==undefined && !['underline','bold','highlight'].includes(item.style))) {
            fail('INVALID_CAPTION_EMPHASIS',emphasisPath,'ordered highlight ranges and a valid occurrence in the active caption',id);
          }
          previousEnd = item.endFrame;
        }
      }
      if (payload.variants !== undefined) {
        shape(payload.variants,Object.keys(sizes),[],path+'.payload.variants',id);
        for (const [aspect,variant] of Object.entries(payload.variants)) {
          const variantPath = path+'.payload.variants.'+aspect;
          shape(variant,['titleOffset','captionOffset','focalX','focalY','focalTrack'],[],variantPath,id);
          if (variant.focalTrack !== undefined) {
            const track = variant.focalTrack;
            const trackPath = variantPath+'.focalTrack';
            if (!entry.assetSlots.length || !Array.isArray(track) || track.length<2 || track.length>12) {
              fail('INVALID_FOCAL_TRACK',trackPath,'two to 12 focus points for a media shot',id);
            }
            let previousFrame = -1;
            for (const point of track) {
              shape(point,['frame','x','y'],['frame','x','y'],trackPath,id);
              if (!integer(point.frame,previousFrame+1,(payload.motionWindow?.duration ?? shot.durationFrames)-1) ||
                  ![point.x,point.y].every(value=>Number.isFinite(value) && value>=0 && value<=1)) {
                fail('INVALID_FOCAL_TRACK',trackPath,'increasing source frames and normalized focus positions',id);
              }
              previousFrame = point.frame;
            }
          }
          for (const [key,value] of Object.entries(variant)) {
            if (key==='focalTrack') continue;
            const offset = key.endsWith('Offset');
            if (!Number.isFinite(value) || value < (offset ? -10 : 0) || value > (offset ? 10 : 1)) {
              fail('INVALID_VARIANT',variantPath+'.'+key,'a value within the layout adjustment range',id);
            }
          }
        }
      }
      const complex = ['diagram','chart','sceneActions'].filter(key => Object.hasOwn(payload,key));
      if (complex.length > 1 || (payload.diagram && componentId !== 'diagram') ||
          (payload.chart && componentId !== 'statistic') || (payload.sceneActions && componentId !== 'reveal')) {
        fail('INCOMPATIBLE_PAYLOAD',path+'.payload','one payload compatible with the component',id);
      }
      // Data compositions get their values only from explicit native chart data.
      if (componentId === 'statistic' && !payload.chart && payload.content.value) {
        fail('UNVERIFIED_DATA',path+'.payload.chart','explicit native chart observations',id);
      }
      const slots = entry.assetSlots.map(slot => slot.id);
      shape(assetRefs,slots,[],path+'.assetRefs',id);
      for (const [slot,asset] of Object.entries(assetRefs)) {
        if (typeof asset !== 'string' || !hashPattern.test(asset)) fail('INVALID_ASSET',path+'.assetRefs.'+slot,'local sha256 asset ID',id);
      }
      try {
        root.StudioShotRegistry.create({ intent:componentId, content:payload.content, direction:payload.styleId ?? recipe.styleId,
          aspect:recipe.aspect, durationFrames:payload.motionWindow?.duration ?? shot.durationFrames, assets:assetRefs,
          diagram:payload.diagram, chart:payload.chart, sceneActions:payload.sceneActions });
      } catch {
        fail('INVALID_NATIVE_PAYLOAD',path+'.payload','valid native diagram, chart or scene-action parameters',id);
      }
    });
    if (duration !== recipe.durationFrames || !integer(duration,30,limits.frames)) {
      fail('INVALID_FRAME_BOUNDARIES','durationFrames',`scheduled total of ${duration} frames within the limit`);
    }
    if (recipe.audio !== undefined) validateAudio(recipe.audio,duration);
    let start = 0;
    for (const shot of recipe.shots) {
      const id = shot.payload.beatClipId;
      if (id!==undefined) {
        const clip = recipe.audio?.clips.find(item=>item.id===id);
        const frame = clip ? Math.ceil(clip.startSample/1600) : -1;
        const motion = shot.payload.motionWindow;
        const sourceStart = start-(motion?.offset ?? 0);
        const sourceEnd = sourceStart+(motion?.duration ?? shot.durationFrames);
        if (!clip || frame<sourceStart || frame>=sourceEnd) {
          fail('INVALID_BEAT_LINK','shots.payload.beatClipId','audio clip start inside the original motion range',shot.id);
        }
      }
      start += shot.durationFrames-shot.transitionOut.overlap;
    }
    if (recipe.chapters !== undefined) {
      if (!Array.isArray(recipe.chapters) || recipe.chapters.length > 12) {
        fail('INVALID_CHAPTERS','chapters','up to 12 chapter headings');
      }
      const anchors = new Set();
      for (const chapter of recipe.chapters) {
        shape(chapter,['shotId','title'],['shotId','title'],'chapters');
        if (!ids.has(chapter.shotId) || anchors.has(chapter.shotId) || !text(chapter.title,96)) {
          fail('INVALID_CHAPTER','chapters','one nonempty heading per existing shot');
        }
        anchors.add(chapter.shotId);
      }
    }
    return copy(recipe);
  }

  function validateAudio(audio, frames) {
    shape(audio,['version','clips'],['version','clips'],'audio');
    if (audio.version !== 1 || !Array.isArray(audio.clips) || audio.clips.length > 4) {
      fail('UNSUPPORTED_AUDIO','audio','version 1 and up to four local PCM WAV clips');
    }
    const ids = new Set();
    let total = 0;
    for (const clip of audio.clips) {
      const fields = ['id','assetId','startSample','trimSample','durationSamples','volume','fadeInSamples','fadeOutSamples'];
      shape(clip,[...fields,'role','ducking'],fields,'audio.clips');
      if ((clip.role!==undefined && !['narration','music','effect'].includes(clip.role)) ||
        (clip.ducking!==undefined && (clip.role!=='music' || !Number.isFinite(clip.ducking) || clip.ducking<0 || clip.ducking>1))) {
        fail('INVALID_AUDIO_MIX','audio.clips','a supported role and music ducking between 0 and 1');
      }
      if (!idPattern.test(clip.id) || typeof clip.id !== 'string' || ids.has(clip.id) ||
          typeof clip.assetId !== 'string' || !hashPattern.test(clip.assetId)) {
        fail('INVALID_AUDIO_REFERENCE','audio.clips','unique clip ID and local SHA-256 asset reference');
      }
      ids.add(clip.id);
      const {startSample,trimSample,durationSamples,fadeInSamples,fadeOutSamples,volume} = clip;
      total += durationSamples;
      if (!integer(startSample,0,frames*1600) || !integer(durationSamples,1,2880000) ||
          !integer(trimSample,0,2880000-durationSamples) || startSample+durationSamples > frames*1600 ||
          !integer(fadeInSamples,0,durationSamples) || !integer(fadeOutSamples,0,durationSamples-fadeInSamples) ||
          typeof volume !== 'number' || volume < 0 || volume > 1 || total > 2880000) {
        fail('INVALID_AUDIO_TIMING','audio.clips','bounded valid start, trim, duration, gain and fades at 48 kHz');
      }
    }
  }

  function readWav(bytes) {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength > 5764096) {
      fail('INVALID_AUDIO_WAV','audio','bounded 16-bit mono 48 kHz PCM WAV');
    }
    const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    const word=(offset,tag)=>offset+4<=view.byteLength && [...tag].every((letter,index)=>view.getUint8(offset+index)===letter.charCodeAt(0));
    const uint16=offset=>view.getUint16(offset,true);
    const uint32=offset=>view.getUint32(offset,true);
    let start, length, format;
    if (word(0,'RIFF') && word(8,'WAVE') && uint32(4)+8===view.byteLength) {
      for (let offset=12;offset+8<=view.byteLength;) {
        const size=uint32(offset+4);
        const data=offset+8;
        if (size>view.byteLength-data) break;
        if (word(offset,'fmt ') && size>=16) format=[uint16(data),uint16(data+2),uint32(data+4),uint16(data+14),uint16(data+12)];
        if (word(offset,'data')) { start=data; length=size; }
        offset=data+size+(size%2);
      }
    }
    if (!format || format.join(',')!=='1,1,48000,16,2' || !integer(length,2,5760000) || length%2) {
      fail('INVALID_AUDIO_WAV','audio','16-bit mono 48 kHz PCM WAV');
    }
    return { view,start,samples:length/2 };
  }

  function wavPeaks(bytes, clip) {
    const { view,start,samples } = readWav(bytes);
    const { trimSample,durationSamples,volume,fadeInSamples,fadeOutSamples } = clip;
    if (trimSample+durationSamples>samples) {
      fail('INVALID_AUDIO_WAV','audio','PCM WAV covering the requested trim');
    }
    const peaks = new Float32Array(Math.min(durationSamples,96));
    for (let index=0;index<durationSamples;index++) {
      const fadeIn = fadeInSamples ? index/fadeInSamples : 1;
      const remaining = durationSamples-1-index;
      const fadeOut = fadeOutSamples ? remaining/fadeOutSamples : 1;
      const sample = Math.abs(view.getInt16(start+2*(trimSample+index),true))/32768;
      const bin = Math.floor(index*peaks.length/durationSamples);
      peaks[bin] = Math.max(peaks[bin],sample*volume*Math.min(1,fadeIn,fadeOut));
    }
    return peaks;
  }

  function restoreAudio(project, blobs) {
    const clips=(project.audioClips || []).filter(clip=>clip.assetId!==undefined);
    if (clips.length) {
      validateAudio({version:1,clips:clips.map(({clipId,assetId,startSample,trimSample,durationSamples,volume,fadeInSamples,fadeOutSamples,role,ducking})=>
        ({id:clipId,assetId,startSample,trimSample,durationSamples,volume,fadeInSamples,fadeOutSamples,
          ...(role!==undefined ? {role} : {}),...(ducking!==undefined ? {ducking} : {})}))},project.totalFrames);
    }
    for (const clip of clips) {
      const asset = project.assets?.find(item=>item.id===clip.assetId);
      const bytes = blobs.get(clip.assetId);
      if (!asset || asset.mimeType!=='audio/wav' || !bytes || bytes.byteLength>5764096 ||
          root.StudioAssetRegistry?.rightsStatus(asset.rights)!=='recorded') {
        fail('NEEDS_AUDIO_ASSET','audio','embedded local PCM WAV with recorded rights');
      }
      const { view,start,samples } = readWav(bytes);
      const end=clip.trimSample+clip.durationSamples;
      if (end > samples) {
        fail('INVALID_AUDIO_WAV','audio','16-bit mono 48 kHz PCM WAV covering the requested trim');
      }
      clip.pcmData=Float32Array.from({length:clip.durationSamples},(_,index)=>
        view.getInt16(start+2*(clip.trimSample+index),true)/32768);
    }
  }

  function parse(source) {
    if (typeof source !== 'string' || new TextEncoder().encode(source).length > limits.bytes) fail('SIZE_LIMIT','$','JSON up to 128 KiB');
    let recipe;
    try { recipe = JSON.parse(source); } catch (error) { fail('INVALID_JSON','$',error.message); }
    return validate(recipe);
  }

  function buildPayload(componentId,title,caption,items,aspect,existing) {
    const entry = root.StudioShotRegistry.get(componentId);
    const content = Object.fromEntries(Object.keys(entry.defaults).map(key => [key,'']));
    for (const [key,value] of Object.entries({ title,caption,item0:items[0],item1:items[1],item2:items[2],
      label0:items[0],label1:items[1],action:caption })) {
      if (has(content,key) && value) content[key] = root.StudioShotRegistry.clean(value,root.StudioShotRegistry.limit(key));
    }
    const payload = { content };
    if (componentId === 'diagram' && items.length >= 2) {
      const nodes = items.slice(0,5).map((label,index) => ({ id:`step-${index+1}`,label:label.slice(0,96) }));
      payload.diagram = { version:1,type:'process',direction:aspect==='16:9'?'horizontal':'vertical',nodes,
        edges:nodes.slice(1).map((node,index) => ({id:`edge-${index+1}`,from:nodes[index].id,to:node.id,route:'auto'})) };
    }
    if (existing?.styleId) payload.styleId = existing.styleId;
    if (existing?.beatClipId) payload.beatClipId = existing.beatClipId;
    if (existing?.motionWindow) payload.motionWindow = copy(existing.motionWindow);
    if (existing?.storyBeat) payload.storyBeat = existing.storyBeat;
    if (existing?.continuityNote) payload.continuityNote = existing.continuityNote;
    if (existing?.characterContinuity) {
      payload.characterContinuity = copy(existing.characterContinuity);
      for (const record of continuityRecords(payload.characterContinuity)) {
        if (!entry.assetSlots.some(slot=>slot.id===record.assetSlot)) delete record.assetSlot;
      }
    }
    if (existing?.variants) {
      payload.variants = copy(existing.variants);
      if (!entry.assetSlots.length) {
        for (const variant of Object.values(payload.variants)) delete variant.focalTrack;
      }
    }
    if (existing?.captionStyle && has(content,'caption')) payload.captionStyle = existing.captionStyle;
    if (existing?.captionSegments && has(content,'caption')) payload.captionSegments = copy(existing.captionSegments);
    if (existing?.captionEmphasis && has(content,'caption') &&
        (existing.captionSegments || existing.content.caption===content.caption)) payload.captionEmphasis = copy(existing.captionEmphasis);
    if (existing?.captionWindow && has(content,'caption')) payload.captionWindow = copy(existing.captionWindow);
    return payload;
  }

  function networkModel(facts,aspect,type) {
    const labels = new Map();
    const seen = new Set();
    const edges = [];
    for (const line of facts) {
      const pair = line.split(/\s*->\s*/);
      if (pair.length !== 2 || pair[0] === pair[1] || pair.some(label=>!text(label,96))) continue;
      const key = JSON.stringify(pair);
      if (seen.has(key)) continue;
      seen.add(key);
      for (const label of pair) if (!labels.has(label)) labels.set(label,`node-${labels.size+1}`);
      edges.push({id:`edge-${edges.length+1}`,from:labels.get(pair[0]),to:labels.get(pair[1]),route:'auto'});
    }
    if (!edges.length) return null;
    return {version:1,type,direction:aspect==='16:9'?'horizontal':'vertical',
      nodes:[...labels].map(([label,id])=>({id,label})),edges};
  }

  function suppliedChart(facts,title,locale) {
    const rows = facts.flatMap(line=>{
      const found = observation.exec(line);
      return found ? [[found[1].trim(),Number(found[2])]] : [];
    });
    if (rows.length < 2) return null;
    const values = rows.map(row=>row[1]);
    const language = locales.indexOf(locale);
    const labels = ['Supplied values','Valores aportados','Angivne værdier'];
    return {version:1,type:'bar',title,units:['Units','Unidades','Enheder'][language],
      categories:rows.map(row=>row[0]),series:[{id:'supplied',label:labels[language],values,pattern:'solid'}],
      range:{min:Math.min(0,...values),max:Math.max(1,...values)},source:{label:labels[language],classification:'illustrative'}};
  }

  const observation = /^([^:]{1,48}):\s*(-?\d+(?:\.\d+)?)$/;
  const datedEvent = /^(?:1[0-9]{3}|2[0-9]{3})(?:-\d{2}-\d{2})?\s*[:–]\s*\D/;
  const markers = {
    en: { before:/^before\s*:/i, after:/^after\s*:/i, cause:/^cause\s*:/i, effect:/^effect\s*:/i },
    es: { before:/^antes\s*:/i, after:/^después\s*:/i, cause:/^causa\s*:/i, effect:/^efecto\s*:/i },
    da: { before:/^før\s*:/i, after:/^efter\s*:/i, cause:/^årsag\s*:/i, effect:/^virkning\s*:/i }
  };
  function resolvePlan(brief, facts) {
    if (brief.intent !== 'auto') return {intent:brief.intent,roles:plans[brief.intent],reason:'selected-structure'};
    const labels = markers[brief.locale];
    const includes = pattern => facts.some(line => pattern.test(line));
    const options = [];
    if (facts.filter(line=>observation.test(line)).length >= 2) options.push(['business','numeric-observations']);
    if (facts.filter(line=>datedEvent.test(line)).length >= 2) options.push(['history','dated-events']);
    if (networkModel(facts,brief.aspect,'concept-map')) options.push(['technology','explicit-relationships']);
    if (includes(labels.before) && includes(labels.after)) options.push(['launch','before-and-after',
      ['introduction','context','comparison','explanation','comparison','conclusion']]);
    if (includes(labels.cause) && includes(labels.effect)) options.push(['education','cause-and-effect']);
    if (options.length !== 1) fail(options.length?'AMBIGUOUS_STRUCTURE':'UNRECOGNIZED_STRUCTURE','facts',
      'select a narrative structure or use one supported pattern (observations, dates, relationships, before/after, or cause/effect)');
    const [intent,reason,roles = plans[intent]] = options[0];
    return {intent,reason,roles};
  }

  function normalizeBrief(brief) {
    const { intent, locale, aspect, styleId, seed = 0, seconds = 45 } = brief;
    if ((intent !== 'auto' && !has(plans,intent)) || !has(sizes,aspect) || !locales.includes(locale) || !validStyle(styleId) ||
        !integer(seed,0,2147483647) || !integer(seconds,6,600)) fail('INVALID_BRIEF','$','valid options and 6–600 seconds');
    const normalized = key => String(brief[key] ?? '').normalize('NFC').trim();
    const topic = normalized('topic'), purpose = normalized('purpose'), audience = normalized('audience');
    const facts = normalized('facts').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    if (facts.length < 3 || facts.length > 12 || facts.some(line => !text(line,144))) fail('INSUFFICIENT_INFORMATION','facts','3–12 lines of supplied facts or actions, up to 144 characters per line');
    return {intent,locale,aspect,styleId,seed,seconds,topic,purpose,audience,facts};
  }

  function explain(brief) {
    const normalized = normalizeBrief(brief);
    return {normalized,...resolvePlan(normalized,normalized.facts)};
  }

  function generate(brief) {
    const {normalized,intent,reason,roles} = explain(brief);
    const {locale,aspect,styleId,seed,seconds,topic,purpose,audience,facts} = normalized;
    const durationFrames = seconds * 30;
    const contextIndex = roles.indexOf('context');
    const contextUsesComparison = contextIndex >= 0 &&
      capability.context[(seed+contextIndex)%capability.context.length] === 'comparison';
    const shots = roles.map((role,index) => {
      const options = capability[role];
      let componentId = options[(seed+index)%options.length];
      if (reason === 'cause-and-effect' && role === 'mechanism') componentId = 'diagram';
      if (role === 'comparison') {
        if (reason === 'before-and-after') componentId = 'comparison';
        else if (componentId === 'comparison' && contextUsesComparison) componentId = 'before';
      }
      const start = Math.max(0,index-1) % facts.length;
      let items = facts.slice(start).concat(facts.slice(0,start)).slice(0,3);
      if (intent === 'education' && ['mechanism','explanation'].includes(role)) {
        items = facts.slice(0,3);
      }
      if (reason === 'before-and-after' && role === 'comparison') {
        items = [facts.find(line=>markers[locale].before.test(line)),facts.find(line=>markers[locale].after.test(line))];
      }
      if (reason === 'cause-and-effect' && role === 'mechanism') {
        items = [facts.find(line=>markers[locale].cause.test(line)),facts.find(line=>markers[locale].effect.test(line))];
      }
      const title = index === 0 || role === 'data' ? topic : index === 5 ? purpose : items[0];
      const caption = index === 0 ? purpose : index === 5 ? facts.at(-1) : items[1];
      const payload = buildPayload(componentId,title,caption,items,aspect);
      if (role === 'network' || role === 'hierarchy') {
        const diagram = networkModel(facts,aspect,role==='network'?'concept-map':'branch');
        if (diagram) payload.diagram = diagram;
        else delete payload.diagram;
      }
      if (role === 'data') {
        const chart = suppliedChart(facts,payload.content.title,locale);
        if (chart) payload.chart = chart;
      }
      return { id:`shot-${index+1}`,purpose:role,componentId,payload,
        durationFrames:Math.floor(durationFrames / 6) + Number(index < durationFrames % 6),
        transitionOut:{type:'cut',overlap:0},assetRefs:{},alternative:0 };
    });
    return validate({schemaVersion:1,plannerVersion:1,seed,intent,topic,purpose,audience,locale,aspect,styleId,durationFrames,shots});
  }

  function changeComponent(shot,componentId,aspect) {
    const content = shot.payload.content;
    const items = [content.item0,content.item1,content.item2,content.title,content.caption].filter(Boolean);
    return { ...shot, componentId, assetRefs:{}, payload:buildPayload(componentId,content.title,content.caption,items,aspect,shot.payload) };
  }

  function regenerate(recipe,id) {
    const next = validate(recipe);
    const shot = next.shots.find(item => item.id === id);
    if (!shot) fail('UNKNOWN_SHOT','id','existing shot ID');
    const alternatives = capability[shot.purpose];
    const component = alternatives[(alternatives.indexOf(shot.componentId)+1)%alternatives.length];
    const index = next.shots.indexOf(shot);
    const candidate = component === shot.componentId || Object.keys(shot.assetRefs).length || shot.payload.chart ||
      shot.payload.diagram || shot.payload.sceneActions ? shot : changeComponent(shot,component,next.aspect);
    const styles = Object.keys(root.StudioShotRegistry.directions);
    const currentStyle = shot.payload.styleId ?? next.styleId;
    next.shots[index] = { ...candidate, alternative:(shot.alternative+1)%1000,
      payload:{...candidate.payload,styleId:styles[(styles.indexOf(currentStyle)+1)%styles.length]} };
    return validate(next);
  }

  function compile(recipe, resources = new Map()) {
    const value = validate(recipe);
    const assets = new Map();
    const warnings = [];
    const [width,height] = (value.resolution==='full-hd' ? fullSizes : sizes)[value.aspect];
    const palette = value.brand ? brandPalette(value.brand) : {};
    const logoId = value.brand?.logoAssetId;
    if (logoId) {
      const logo = resources.get(logoId);
      if (logo?.id!==logoId || logo.mimeType!=='image/png' ||
        root.StudioAssetRegistry?.rightsStatus(logo.rights)!=='recorded') {
        fail('NEEDS_LOGO_ASSET','brand.logoAssetId','local PNG logo with recorded publishing rights');
      }
      assets.set(logo.id,logo);
    }
    let start = 0;
    const shots = value.shots.map(shot => {
      const { id, purpose, componentId, payload, durationFrames, assetRefs } = shot;
      const { content, diagram, chart, sceneActions } = payload;
      const clip = value.audio?.clips.find(item=>item.id===payload.beatClipId);
      const beat = clip ? Math.ceil(clip.startSample/1600)-start : undefined;
      start += shot.durationFrames-shot.transitionOut.overlap;
      const bound = {};
      for (const [slot,assetId] of Object.entries(assetRefs)) {
        const asset = resources.get(assetId);
        if (!asset || asset.id !== assetId || !/^(?:image\/(?:png|jpeg|webp|svg\+xml)|video\/(?:mp4|webm))$/.test(asset.mimeType) ||
            root.StudioAssetRegistry?.rightsStatus(asset.rights) !== 'recorded') {
          warnings.push({id,code:'NEEDS_ASSET',slot,assetId});
        } else {
          bound[slot] = assetId;
          assets.set(assetId,asset);
        }
      }
      if (draftShotTitles.some(title=>continuityKey(title)===continuityKey(content.title))) {
        warnings.push({id,code:'NEEDS_SHOT_TITLE'});
      }
      const entry = root.StudioShotRegistry.get(componentId);
      const expectsItems = Object.keys(entry.defaults).some(key=>key.startsWith('item'));
      if (expectsItems && !diagram && !chart && !sceneActions && !Object.keys(bound).length &&
          !Object.entries(content).some(([field,value])=>field.startsWith('item') && value.trim()) &&
          !content.caption?.trim() && !payload.captionSegments?.length &&
          !['network','hierarchy'].includes(purpose)) {
        warnings.push({id,code:'NEEDS_SHOT_BODY'});
      }
      if (componentId === 'product' && !bound.visual) warnings.push({id,code:'NEEDS_SCREENSHOT'});
      if (componentId === 'statistic' && !chart) warnings.push({id,code:'NEEDS_OBSERVATIONS'});
      if (['network','hierarchy'].includes(purpose) && !diagram) warnings.push({id,code:'NEEDS_RELATIONSHIPS'});
      const gallery = root.StudioShotRegistry.create({ intent:componentId, content, aspect:value.aspect,durationFrames:payload.motionWindow?.duration ?? durationFrames,
        direction:payload.styleId??value.styleId, palette, diagram, chart, sceneActions, assets:bound });
      const icon = payload.icon && !bound.visual ? root.StudioProceduralCatalog?.get(payload.icon) : null;
      if (icon) gallery.children.find(node=>node.id==='visual').visual =
        { id:icon.id,version:icon.version,...(icon.parameter ? { count:icon.parameter[3] } : {}) };
      return {id,purpose,title:content.title,headline:content.title,subhead:content.caption||'',durationFrames,
        artDirection:'shot-gallery',customData:{ gallery,
          ...(value.brand ? {brandPalette:true} : {}),
          ...(value.brand?.font ? {brandFont:value.brand.font} : {}),
          ...(payload.motionWindow ? {motionWindow:copy(payload.motionWindow)} : {}),
          ...(beat!==undefined ? {titleBeatFrame:beat} : {}),
          ...(payload.variants?.[value.aspect] ? {aspectLayout:copy(payload.variants[value.aspect])} : {}),
          ...(payload.storyBeat ? {storyBeat:payload.storyBeat} : {}),
          ...(payload.continuityNote ? {continuityNote:payload.continuityNote} : {}),
          ...(payload.characterContinuity ? {characterContinuity:copy(payload.characterContinuity)} : {}),
          ...(payload.captionStyle ? {captionStyle:payload.captionStyle} : {}),
          ...(payload.captionEmphasis ? {captionEmphasis:copy(payload.captionEmphasis)} : {}),
          ...(payload.captionSegments ? {captionSegments:copy(payload.captionSegments)} : {}),
          ...(payload.captionWindow ? {captionWindow:copy(payload.captionWindow)} : {}) }};
    });
    const audioClips=(value.audio?.clips || []).map(({id,...clip})=>{
      const asset=resources.get(clip.assetId);
      if (asset?.id!==clip.assetId || asset.mimeType!=='audio/wav' ||
          root.StudioAssetRegistry?.rightsStatus(asset.rights)!=='recorded') {
        fail('NEEDS_AUDIO_ASSET','audio','load the local PCM WAV from an editable archive with recorded rights');
      }
      assets.set(asset.id,asset);
      return {clipId:id,...clip};
    });
    const transitions = value.shots.flatMap((shot,index) => shot.transitionOut.overlap ? [{
      from:shot.id,to:value.shots[index+1].id,type:'fade',overlap:shot.transitionOut.overlap,duration:shot.transitionOut.overlap
    }] : []);
    const project = {schemaVersion:'1.0.0',projectId:'visual-recipe-project',revisionId:'visual-recipe-v1',kind:'cinematic',
      title:value.topic,locale:value.locale,visualDirection:'shot-gallery',fps:30,shots,transitions,audioClips,assets:[...assets.values()],
      scenes:[{id:'scene-01',name:value.topic,startFrame:0,durationFrames:value.durationFrames,layers:[]}],
      canvas:{width,height,fpsNumerator:30,fpsDenominator:1,background:shots[0].customData.gallery.palette.background},
      visualRecipe:{original:value,draftOnly:warnings.length>0},
      ...(logoId ? {brandLogoAssetId:logoId} : {}) };
    root.StudioTransitionEngine.schedule(project);
    return { project,warnings };
  }

  function fromProject(project) {
    const recipe = validate(project.visualRecipe?.original);
    const originals = new Map(recipe.shots.map(shot=>[shot.id,shot]));
    if (originals.size !== project.shots?.length) fail('INCOMPATIBLE_TIMELINE','shots','original set of recipe shot IDs');
    const matchesCanvas = ([, [width,height]])=>width===project.canvas.width && height===project.canvas.height;
    const fullAspect = Object.entries(fullSizes).find(matchesCanvas)?.[0];
    const aspect = fullAspect ?? Object.entries(sizes).find(matchesCanvas)?.[0];
    if (!aspect || project.fps !== 30) fail('INCOMPATIBLE_TIMELINE','canvas','supported format at 30 fps');
    recipe.aspect = aspect;
    if (fullAspect) recipe.resolution = 'full-hd';
    else delete recipe.resolution;
    recipe.topic = project.title;
    recipe.shots = project.shots.map((shot,index)=>{
      const original = originals.get(shot.id);
      const gallery = root.StudioShotRegistry.read(shot.customData?.gallery);
      if (!original || !gallery) fail('INCOMPATIBLE_TIMELINE',`shots.${index}`,'editable recipe shot with native composition');
      const next = project.shots[index+1];
      const joins = project.transitions.filter(item=>item.from===shot.id);
      const join = joins[0];
      if (joins.length > 1 || (join && (join.to!==next?.id || !['cut','fade'].includes(join.type) ||
          join.pre || join.post || join.clearText || join.ease || (join.duration && join.duration!==join.overlap)))) {
        fail('INCOMPATIBLE_TIMELINE',`shots.${index}.transitionOut`,'plain cut or fade to the next shot',shot.id);
      }
      const payload = { content:Object.fromEntries(gallery.children.filter(node=>node.type==='text').map(node=>[node.id,node.value])) };
      for (const key of ['diagram','chart','sceneActions']) if (gallery[key]) payload[key]=copy(gallery[key]);
      const iconNode = gallery.intent==='spotlight' ? gallery.children.find(node=>node.id==='visual' && node.visual?.id) : null;
      if (iconNode) payload.icon = iconNode.visual.id;
      if (shot.customData.motionWindow) payload.motionWindow = copy(shot.customData.motionWindow);
      if (shot.customData.storyBeat) payload.storyBeat = shot.customData.storyBeat;
      if (shot.customData.continuityNote) payload.continuityNote = shot.customData.continuityNote;
      if (shot.customData.characterContinuity) payload.characterContinuity = copy(shot.customData.characterContinuity);
      if (shot.customData.captionStyle) payload.captionStyle = shot.customData.captionStyle;
      if (shot.customData.captionEmphasis) payload.captionEmphasis = copy(shot.customData.captionEmphasis);
      if (shot.customData.captionSegments) payload.captionSegments = copy(shot.customData.captionSegments);
      if (shot.customData.captionWindow) payload.captionWindow = copy(shot.customData.captionWindow);
      if (original.payload.variants) payload.variants = copy(original.payload.variants);
      if (original.payload.beatClipId) payload.beatClipId = original.payload.beatClipId;
      if (gallery.direction && (gallery.direction!==recipe.styleId || original.payload.styleId !== undefined)) {
        payload.styleId = gallery.direction;
      }
      const assetRefs = Object.fromEntries(gallery.children.filter(node=>node.type==='media'&&node.assetId).map(node=>[node.id,node.assetId]));
      if (shot.customData.motion || shot.customData.typography ||
          gallery.children.some(node=>node.fill || node.treatment || node.atlas || (node.visual && node!==iconNode) || node.modelStage || node.modelLight || node.modelRoughness!==undefined || node.modelAction!==undefined || node.modelMaterialOverrides || node.modelScene || node.sourceStartFrame ||
            (node.type==='media'&&(node.x || node.y || node.scale!==1)))) {
        fail('INCOMPATIBLE_TIMELINE',`shots.${index}.payload`,'save advanced native edits in the editable archive',shot.id);
      }
      return { ...original,componentId:gallery.intent,durationFrames:shot.durationFrames,payload,assetRefs,
        transitionOut:join?.type==='fade'?{type:'fade',overlap:join.overlap}:{type:'cut',overlap:0} };
    });
    recipe.durationFrames = recipe.shots.reduce((sum,shot)=>sum+shot.durationFrames-shot.transitionOut.overlap,0);
    if (project.audioClips?.length) {
      if (project.audioClips.some(clip=>!clip.assetId || clip.shotId || clip.theme)) {
        fail('INCOMPATIBLE_TIMELINE','audio','use the editable archive for unsupported native audio configurations');
      }
      recipe.audio={version:1,clips:project.audioClips.map(({clipId,assetId,startSample,trimSample,durationSamples,volume,fadeInSamples,fadeOutSamples,role,ducking})=>
        ({id:clipId,assetId,startSample,trimSample,durationSamples,volume,fadeInSamples,fadeOutSamples,
          ...(role!==undefined ? {role} : {}),...(ducking!==undefined ? {ducking} : {})}))};
    } else delete recipe.audio;
    return validate(recipe);
  }

  root.StudioVisualRecipe = { captionPhraseOffsets,captionEmphasisMatches,draftShotTitles,continuityFields,continuityRecords,continuityKey,maxContinuityCharacters,sizes,fullSizes,capability,limits,intents:Object.keys(plans),parse,validate,generate,explain,compile,restoreAudio,wavSamples:bytes=>readWav(bytes).samples,wavPeaks,regenerate,changeComponent,fromProject,brandPalette };
  if (typeof module !== 'undefined') module.exports = root.StudioVisualRecipe;
})(typeof window === 'undefined' ? globalThis : window);
