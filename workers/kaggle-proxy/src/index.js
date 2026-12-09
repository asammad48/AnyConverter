/**
 * AnyConverter Creative Studio — Stateless Kaggle GPU Proxy Worker
 *
 * Bridges static AnyConverter browser requests cleanly to Kaggle REST API
 * (`kernels/push` -> `kernels/status` -> `kernels/output`) without exposing
 * server-held Kaggle credentials in client JavaScript.
 */

const ALLOWED_ORIGINS = [
  /^https:\/\/(?:www\.)?anyconverter\.io$/i,
  /^https:\/\/[a-z0-9-]+\.anyconverter\.pages\.dev$/i,
  /^http:\/\/localhost(?::\d+)?$/i,
  /^http:\/\/127\.0\.0\.1(?::\d+)?$/i
];

function corsHeaders(request) {
  const origin = request.headers.get('Origin') || '';
  const allowed = ALLOWED_ORIGINS.some(rx => rx.test(origin)) ? origin : 'https://anyconverter.io';
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Studio-Pin, X-Kaggle-Username, X-Kaggle-Key',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  };
}

function jsonResponse(data, status, request) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...corsHeaders(request)
    }
  });
}

function sanitizePrompt(raw) {
  return String(raw || '')
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/["\\`]/g, "'")
    .trim()
    .slice(0, 1200);
}

function buildKagglePythonScript(prompt, options = {}) {
  const width = options.aspect === '9:16' ? 576 : options.aspect === '1:1' ? 768 : 1024;
  const height = options.aspect === '9:16' ? 1024 : options.aspect === '1:1' ? 768 : 576;
  const fps = 14;
  const numFrames = Math.max(14, Math.min(25, Number(options.numFrames) || 25));
  const safePrompt = sanitizePrompt(prompt) || 'Cinematic sunlit educational scene, clear framing';

  return [
    'import os, json, hashlib, shutil, time, subprocess, sys',
    'subprocess.check_call([sys.executable, "-m", "pip", "install", "-q", "diffusers==0.31.0", "transformers==4.46.3", "accelerate==1.1.1", "imageio-ffmpeg==0.5.1"])',
    'import torch',
    'from diffusers import AutoPipelineForText2Image, StableVideoDiffusionPipeline',
    'from diffusers.utils import export_to_video',
    'if not torch.cuda.is_available():',
    '    raise RuntimeError("Kaggle GPU accelerator must be enabled")',
    'OUT_DIR = "./ac_outputs"',
    'os.makedirs(OUT_DIR, exist_ok=True)',
    `PROMPT = ${JSON.stringify(safePrompt)}`,
    't2i = AutoPipelineForText2Image.from_pretrained("stabilityai/sdxl-turbo", torch_dtype=torch.float16, variant="fp16").to("cuda")',
    `keyframe = t2i(prompt=PROMPT, width=${width}, height=${height}, num_inference_steps=4, guidance_scale=0.0).images[0]`,
    'keyframe_path = os.path.join(OUT_DIR, "shot_001.png")',
    'keyframe.save(keyframe_path)',
    'del t2i',
    'torch.cuda.empty_cache()',
    'svd = StableVideoDiffusionPipeline.from_pretrained("stabilityai/stable-video-diffusion-img2vid-xt", torch_dtype=torch.float16, variant="fp16")',
    'svd.enable_model_cpu_offload()',
    `frames = svd(keyframe.resize((${width === 576 ? 576 : 1024}, ${height === 1024 ? 1024 : 576})), decode_chunk_size=8, num_frames=${numFrames}).frames[0]`,
    'vid_name = "shot_001.mp4"',
    'vid_path = os.path.join(OUT_DIR, vid_name)',
    `export_to_video(frames, vid_path, fps=${fps})`,
    'manifest = {',
    '  "anyconverter_spec_version": "1.0.0",',
    '  "model_id": "stabilityai/sdxl-turbo+stable-video-diffusion-img2vid-xt",',
    '  "prompt": PROMPT,',
    '  "prompt_hash": hashlib.sha256(PROMPT.encode("utf-8")).hexdigest()[:16],',
    `  "fps": ${fps},`,
    `  "frames": ${numFrames},`,
    `  "files": [{"name": vid_name, "type": "video/mp4", "duration_seconds": round(${numFrames} / ${fps}, 2)}]`,
    '}',
    'with open(os.path.join(OUT_DIR, "manifest.json"), "w") as f:',
    '    json.dump(manifest, f, indent=2)',
    'shutil.make_archive("anyconverter_ai_shot_package", "zip", OUT_DIR)',
    'print("AnyConverter package ready: anyconverter_ai_shot_package.zip")'
  ].join('\n');
}

function resolveAuth(request, env) {
  if (env.STUDIO_ACCESS_PIN) {
    const suppliedPin = request.headers.get('X-Studio-Pin') || '';
    if (suppliedPin !== env.STUDIO_ACCESS_PIN) {
      return { error: 'Unauthorized: invalid or missing Studio access PIN', status: 401 };
    }
  }
  const headerUser = (request.headers.get('X-Kaggle-Username') || '').trim();
  const headerKey = (request.headers.get('X-Kaggle-Key') || '').trim();
  const userName = headerUser || (env.KAGGLE_USERNAME || '').trim();
  const key = headerKey || (env.KAGGLE_KEY || '').trim();
  if (!userName || !key || !/^[a-z0-9][a-z0-9_-]{1,60}$/i.test(userName)) {
    return { error: 'Kaggle credentials missing. Set Worker secrets or pass Kaggle username/key.', status: 401 };
  }
  const basic = btoa(`${userName}:${key}`);
  return { userName, authHeader: `Basic ${basic}` };
}

function parseSlug(slugParam, fallbackUser) {
  const clean = String(slugParam || '').trim();
  if (!clean) return null;
  if (clean.includes('/')) {
    const [owner, name] = clean.split('/');
    if (!/^[a-z0-9_-]{2,64}$/i.test(owner) || !/^[a-z0-9-]{2,80}$/i.test(name)) return null;
    return { owner, kernelSlug: name, slug: `${owner}/${name}` };
  }
  if (!/^[a-z0-9-]{2,80}$/i.test(clean) || !fallbackUser) return null;
  return { owner: fallbackUser, kernelSlug: clean, slug: `${fallbackUser}/${clean}` };
}

export async function handleRequest(request, env = {}) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders(request) });
  }

  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const apiBase = (env.KAGGLE_API_BASE || 'https://www.kaggle.com/api/v1').replace(/\/+$/, '');
  const fetchFn = env.FETCHER || fetch;

  if (request.method === 'GET' && path === '/health') {
    return jsonResponse({
      ok: true,
      service: 'anyconverter-kaggle-proxy',
      mode: env.KAGGLE_USERNAME ? 'worker-secrets' : 'byok-relay',
      pinRequired: Boolean(env.STUDIO_ACCESS_PIN)
    }, 200, request);
  }

  const auth = resolveAuth(request, env);
  if (auth.error) return jsonResponse({ ok: false, error: auth.error }, auth.status, request);

  if (request.method === 'POST' && path === '/kaggle/start') {
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ ok: false, error: 'Invalid JSON request body' }, 400, request);
    }
    const prompt = sanitizePrompt(body?.prompt);
    if (!prompt) return jsonResponse({ ok: false, error: 'Prompt is required' }, 400, request);

    const kernelSlug = String(body?.kernelSlug || 'anyconverter-studio-video-gen')
      .toLowerCase().replace(/[^a-z0-9-]+/g, '-').slice(0, 64);
    const id = `${auth.userName}/${kernelSlug}`;
    const scriptText = buildKagglePythonScript(prompt, body);
    const pushPayload = {
      id,
      title: 'AnyConverter Studio Video Generator',
      code_file: 'main.py',
      language: 'python',
      kernel_type: 'script',
      enable_gpu: true,
      enable_internet: true,
      is_private: true,
      text: scriptText
    };

    const res = await fetchFn(`${apiBase}/kernels/push`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': auth.authHeader
      },
      body: JSON.stringify(pushPayload)
    });

    const text = await res.text().catch(() => '');
    let parsed = null;
    try { parsed = JSON.parse(text); } catch { /* non-JSON fallback */ }
    if (!res.ok) {
      return jsonResponse({
        ok: false,
        error: `Kaggle kernels/push returned HTTP ${res.status}`,
        detail: parsed?.message || text.slice(0, 240)
      }, res.status, request);
    }
    return jsonResponse({
      ok: true,
      slug: id,
      userName: auth.userName,
      kernelSlug,
      versionNumber: parsed?.versionNumber ?? null,
      ref: parsed?.ref || id
    }, 200, request);
  }

  if (request.method === 'GET' && path === '/kaggle/status') {
    const target = parseSlug(url.searchParams.get('slug') || 'anyconverter-studio-video-gen', auth.userName);
    if (!target) return jsonResponse({ ok: false, error: 'Invalid kernel slug' }, 400, request);

    const statusUrl = `${apiBase}/kernels/status?userName=${encodeURIComponent(target.owner)}&kernelSlug=${encodeURIComponent(target.kernelSlug)}`;
    const res = await fetchFn(statusUrl, {
      method: 'GET',
      headers: { 'Authorization': auth.authHeader }
    });
    const text = await res.text().catch(() => '');
    let parsed = null;
    try { parsed = JSON.parse(text); } catch { /* non-JSON */ }
    if (!res.ok) {
      return jsonResponse({
        ok: false,
        error: `Kaggle kernels/status returned HTTP ${res.status}`,
        detail: parsed?.message || text.slice(0, 240)
      }, res.status, request);
    }
    return jsonResponse({
      ok: true,
      slug: target.slug,
      status: String(parsed?.status || 'unknown').toLowerCase(),
      failureMessage: parsed?.failureMessage || null
    }, 200, request);
  }

  if (request.method === 'GET' && path === '/kaggle/output') {
    const target = parseSlug(url.searchParams.get('slug') || 'anyconverter-studio-video-gen', auth.userName);
    if (!target) return jsonResponse({ ok: false, error: 'Invalid kernel slug' }, 400, request);

    const fileName = String(url.searchParams.get('fileName') || 'anyconverter_ai_shot_package.zip').replace(/[^a-zA-Z0-9._-]/g, '');
    const dlUrl = `${apiBase}/kernels/output/download/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.kernelSlug)}/${encodeURIComponent(fileName)}`;
    const res = await fetchFn(dlUrl, {
      method: 'GET',
      headers: { 'Authorization': auth.authHeader }
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return jsonResponse({
        ok: false,
        error: `Kaggle output download returned HTTP ${res.status}`,
        detail: errText.slice(0, 240)
      }, res.status, request);
    }
    return new Response(res.body, {
      status: 200,
      headers: {
        'Content-Type': res.headers.get('Content-Type') || 'application/zip',
        'Cache-Control': 'no-store',
        ...corsHeaders(request)
      }
    });
  }

  return jsonResponse({ ok: false, error: 'Not found' }, 404, request);
}

export default {
  fetch: handleRequest
};
