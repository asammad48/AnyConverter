/**
 * Builds the Python that generates GPU clips. Shared by the downloadable notebook (browser)
 * and the Kaggle Worker (bundled by wrangler), so both produce the same package.
 */
(function (factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else globalThis.StudioGpuScript = factory();
}(function () {
  'use strict';

  // Exact model revisions, so a later upload upstream cannot silently change the output.
  const MODELS = {
    image: { id: 'stabilityai/sdxl-turbo', revision: '71153311d3dbb46851df1931d3ca6e939de83304' },
    video: { id: 'stabilityai/stable-video-diffusion-img2vid-xt', revision: '9e43909513c6714f1bc78bcb44d96e733cd242aa' },
    check: { id: 'openai/clip-vit-base-patch32', revision: '3d74acf9a28c67741b2f4f2ea7635f0aaf6f0268' }
  };
  const PACKAGES = ['diffusers==0.31.0', 'transformers==4.46.3', 'accelerate==1.1.1', 'imageio-ffmpeg==0.5.1'];
  const CAMERA = ['wide establishing shot', 'detailed close-up', 'medium shot', 'low angle shot', 'over the shoulder shot', 'overhead view'];
  const LIGHTING = {
    explain: 'soft even daylight', product: 'studio rim lighting', corporate: 'bright office daylight',
    playful: 'warm colourful light', cinematic: 'golden hour cinematic lighting', editorial: 'soft window light'
  };

  const clean = value => String(value || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();

  /** Adds camera and lighting direction. The shared characters and setting lead, so they are never cut off. */
  function direct(line, index, { continuity = '', styleId = '' } = {}) {
    return [clean(continuity).slice(0, 140), clean(line), CAMERA[index % CAMERA.length],
      LIGHTING[styleId] || 'cinematic lighting', 'sharp focus, detailed'].filter(Boolean).join(', ').slice(0, 320);
  }

  function parts({ prompt, scenes, lines, width = 1024, height = 576, fps = 12, numFrames = 25, seed = 1000,
    sharedSeed = false, videoModel, outDir = 'ac_outputs' }) {
    const models = { ...MODELS, ...(videoModel && videoModel !== MODELS.video.id ? { video: { id: videoModel, revision: 'main' } } : {}) };
    // JSON strings and arrays are valid Python literals, so user text can never become code.
    const params = [
      `OUT_DIR = ${JSON.stringify('./' + outDir)}`,
      `PROMPT = ${JSON.stringify(prompt)}`,
      `SCENES = ${JSON.stringify(scenes)}`,
      `LINES = ${JSON.stringify(lines || scenes)}`,
      `WIDTH, HEIGHT, FPS, FRAMES = ${width}, ${height}, ${fps}, ${numFrames}`,
      `SEED, SHARED_SEED = ${seed}, ${sharedSeed ? 'True' : 'False'}`,
      `MODELS = ${JSON.stringify(models)}`
    ];
    const run = [
      'import os, json, hashlib, shutil, subprocess, time',
      'import numpy as np',
      'import torch, imageio_ffmpeg',
      'from diffusers import AutoPipelineForText2Image, StableVideoDiffusionPipeline',
      'from diffusers.utils import export_to_video',
      'from transformers import CLIPModel, CLIPProcessor',
      '',
      '# Fail early, before any large download, when the machine cannot run the models.',
      'if not torch.cuda.is_available():',
      '    raise RuntimeError("A GPU accelerator must be enabled")',
      'GPU_NAME = torch.cuda.get_device_name(0)',
      'VRAM_GB = torch.cuda.get_device_properties(0).total_memory / 1024 ** 3',
      'if VRAM_GB < 14:',
      '    raise RuntimeError("These models need a GPU with at least 14 GB, found %.1f GB" % VRAM_GB)',
      'if shutil.disk_usage(".").free < 15 * 1024 ** 3:',
      '    raise RuntimeError("At least 15 GB of free disk space is needed for the models")',
      'os.makedirs(OUT_DIR, exist_ok=True)',
      '',
      'def pretrained(cls, role, **extra):',
      '    return cls.from_pretrained(MODELS[role]["id"], revision=MODELS[role]["revision"], **extra)',
      '',
      'def sha(path):',
      '    with open(path, "rb") as handle:',
      '        return hashlib.sha256(handle.read()).hexdigest()',
      '',
      '# A finished scene is kept when the cell is run again after a failure.',
      'def finished(n):',
      '    try:',
      '        with open(os.path.join(OUT_DIR, "scene_%03d.json" % n)) as handle:',
      '            record = json.load(handle)',
      '        if record["prompt"] == SCENES[n - 1] and record["sha256"] == sha(os.path.join(OUT_DIR, record["name"])) and not record["fallback"]:',
      '            return record',
      '    except (OSError, ValueError, KeyError):',
      '        return None',
      '',
      'done = {n: finished(n) for n in range(1, len(SCENES) + 1)}',
      'todo = [n for n in done if done[n] is None]',
      'keyframes = {}',
      'if todo:',
      '    t2i = pretrained(AutoPipelineForText2Image, "image", torch_dtype=torch.float16, variant="fp16").to("cuda")',
      '    clip = pretrained(CLIPModel, "check").to("cuda")',
      '    processor = pretrained(CLIPProcessor, "check")',
      '    # Draw up to three candidates per scene and keep the one that best matches its sentence.',
      '    for n in todo:',
      '        best = None',
      '        for attempt in range(3):',
      '            seed = SEED + 100 * attempt + (0 if SHARED_SEED else n)',
      '            gen = torch.Generator("cuda").manual_seed(seed)',
      '            image = t2i(prompt=SCENES[n - 1], width=WIDTH, height=HEIGHT, num_inference_steps=4, guidance_scale=0.0, generator=gen).images[0]',
      '            inputs = processor(text=[LINES[n - 1]], images=image, return_tensors="pt", padding=True, truncation=True).to("cuda")',
      '            with torch.no_grad():',
      '                out = clip(**inputs)',
      '            relevance = float(torch.nn.functional.cosine_similarity(out.image_embeds, out.text_embeds)[0])',
      '            blank = float(np.asarray(image.convert("L")).std()) < 12',
      '            candidate = (not blank, relevance, image, seed)',
      '            if best is None or candidate[:2] > best[:2]:',
      '                best = candidate',
      '            if not blank and relevance >= 0.2:',
      '                break',
      '        keyframes[n] = best + (attempt + 1,)',
      '    del t2i, clip',
      '    torch.cuda.empty_cache()',
      '    svd = pretrained(StableVideoDiffusionPipeline, "video", torch_dtype=torch.float16, variant="fp16")',
      '    svd.enable_model_cpu_offload()',
      '',
      'for n in todo:',
      '    usable, relevance, image, image_seed, attempts = keyframes[n]',
      '    motion_seed, motion, fallback = SEED + 5000 + n, 0.0, False',
      '    try:',
      '        for strength in (110, 160):',
      '            gen = torch.Generator("cpu").manual_seed(motion_seed)',
      '            frames = svd(image, width=WIDTH, height=HEIGHT, num_frames=FRAMES, fps=7, motion_bucket_id=strength, noise_aug_strength=0.02, decode_chunk_size=4, generator=gen).frames[0]',
      '            steps = [np.abs(np.asarray(a, dtype=float) - np.asarray(b, dtype=float)).mean() for a, b in zip(frames, frames[1:])]',
      '            motion = float(sum(steps) / max(1, len(steps)))',
      '            if motion >= 0.5:',
      '                break',
      '        name, kind, seconds = "shot_%03d.mp4" % n, "video/mp4", round(FRAMES / FPS, 2)',
      '        mp4 = os.path.join(OUT_DIR, name)',
      '        export_to_video(frames, mp4, fps=FPS)',
      '        webm = os.path.join(OUT_DIR, "shot_%03d.webm" % n)',
      '        r = subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error", "-i", mp4, "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "30", "-pix_fmt", "yuv420p", webm])',
      '        if r.returncode == 0 and os.path.exists(webm) and os.path.getsize(webm) > 0:',
      '            os.remove(mp4)',
      '            name, kind = "shot_%03d.webm" % n, "video/webm"',
      '    except Exception as exc:',
      '        print("Animation failed for scene", n, "- keeping the still image:", type(exc).__name__)',
      '        name, kind, seconds, fallback, motion_seed = "shot_%03d.png" % n, "image/png", 5, True, None',
      '        image.save(os.path.join(OUT_DIR, name))',
      '    path = os.path.join(OUT_DIR, name)',
      '    passed = bool(usable and relevance >= 0.2 and (fallback or motion >= 0.5))',
      '    done[n] = {"name": name, "type": kind, "duration_seconds": seconds, "scene": n, "scene_id": "shot-%d" % n,',
      '               "prompt": SCENES[n - 1], "image_seed": image_seed, "motion_seed": motion_seed, "width": WIDTH, "height": HEIGHT,',
      '               "bytes": os.path.getsize(path), "sha256": sha(path), "fallback": fallback,',
      '               "quality": {"relevance": round(relevance, 3), "motion": round(motion, 3), "attempts": attempts, "passed": passed}}',
      '    with open(os.path.join(OUT_DIR, "scene_%03d.json" % n), "w") as handle:',
      '        json.dump(done[n], handle)',
      '',
      'manifest = {',
      '    "anyconverter_spec_version": "1.3.0",',
      '    "project_id": hashlib.sha256(json.dumps([PROMPT, SCENES]).encode("utf-8")).hexdigest()[:16],',
      '    "model_id": MODELS["image"]["id"] + "+" + MODELS["video"]["id"],',
      '    "models": MODELS,',
      '    "gpu": {"name": GPU_NAME, "vram_gb": round(VRAM_GB, 1)},',
      '    "prompt": PROMPT,',
      '    "prompt_hash": hashlib.sha256(PROMPT.encode("utf-8")).hexdigest()[:16],',
      '    "scenes": SCENES, "seed": SEED, "fps": FPS, "frames": FRAMES,',
      '    "files": [done[n] for n in sorted(done)],',
      '    "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())',
      '}',
      'with open(os.path.join(OUT_DIR, "manifest.json"), "w") as handle:',
      '    json.dump(manifest, handle, indent=2)'
    ];
    return { packages: PACKAGES, params, run };
  }

  return { MODELS, PACKAGES, direct, parts };
}));
