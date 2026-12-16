/**
 * AnyConverter Creative Studio — Stateless Kaggle GPU Proxy Worker
 *
 * Bridges static AnyConverter browser requests cleanly to Kaggle REST API
 * (`kernels/push` -> `kernels/status` -> `kernels/output`) without exposing
 * server-held Kaggle credentials in client JavaScript.
 */

import gpuScript from '../../../assets/js/creative-studio/gpu-script.js';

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

function originAllowed(request) {
  const origin = request.headers.get('Origin');
  // Command-line callers send no Origin; a browser on another site always does.
  return !origin || ALLOWED_ORIGINS.some(rx => rx.test(origin));
}

/** The JSON body, refused when it is larger than any real request. */
async function readBody(request) {
  const reader = request.body?.getReader();
  const chunks = [];
  let size = 0;
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > BODY_LIMIT) {
      await reader.cancel();
      throw Object.assign(new Error('The request is too large'), { status: 413 });
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(await new Blob(chunks).text());
  } catch {
    throw Object.assign(new Error('Invalid JSON request body'), { status: 400 });
  }
}

function sanitizePrompt(raw) {
  return String(raw || '')
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/["\\`]/g, "'")
    .trim()
    .slice(0, 1200);
}

function aspectSize(aspect) {
  if (aspect === '9:16') return { width: 576, height: 1024 };
  if (aspect === '1:1') return { width: 768, height: 768 };
  return { width: 1024, height: 576 };
}

function resolveScenes(prompt, options = {}) {
  const base = sanitizePrompt(prompt) || 'Cinematic sunlit educational scene, clear framing';
  const seconds = Number(options.seconds) || 30;
  const given = Array.isArray(options.scenes)
    ? options.scenes.map(sanitizePrompt).slice(0, 8)
    : [];
  // One clip per storyboard scene; guess a count only when no scenes were sent.
  const count = given.length || Math.max(2, Math.min(5, Math.round(seconds / 10)));
  return Array.from({ length: count },
    (_, i) => given[i] || base);
}

function buildKagglePythonScript(prompt, options = {}) {
  const { width, height } = aspectSize(options.aspect);
  const lines = resolveScenes(prompt, options);
  const continuity = sanitizePrompt(options.continuity);
  const { packages, params, run } = gpuScript.parts({
    prompt: sanitizePrompt(prompt) || 'Cinematic sunlit educational scene, clear framing',
    scenes: lines.map((line, index) => gpuScript.direct(line, index, { continuity, styleId: String(options.styleId || '') })),
    lines, width, height, sharedSeed: Boolean(continuity),
    numFrames: Math.max(14, Math.min(25, Number(options.numFrames) || 25))
  });
  return [
    'import shutil, subprocess, sys',
    `subprocess.check_call([sys.executable, "-m", "pip", "install", "-q", ${packages.map(name => JSON.stringify(name)).join(', ')}])`,
    ...params,
    ...run,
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
  // Kaggle's older API keys are 32 hex digits; its newer tokens are sent as they are.
  const authHeader = /^[0-9a-f]{32}$/i.test(key) ? `Basic ${btoa(`${userName}:${key}`)}` : `Bearer ${key}`;
  return { userName, authHeader, ownKey: Boolean(headerUser && headerKey) };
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

const TOPIC_KERNEL = 'anyconverter-shorts';
const BODY_LIMIT = 64 * 1024;
const KAGGLE_TIMEOUT = 60000;
const BUNDLE = 'topic-bundle.json';
// Kaggle's own copy of the writer model, attached so the job need not download it.
const MODELS = ['qwen-lm/qwen2.5/transformers/14b-instruct/1'];

/** The topic job: the same script the command line runs, with the request written into it. */
function topicScript(template, topic, minutes, direction) {
  const job = { topics: [topic], seed: 7, ...(minutes && { seconds: Math.round(minutes * 60) }), ...direction };
  return template.replace('__JOB__', () => JSON.stringify(JSON.stringify(job)));
}

const plain = (value, length) => String(value || '').replace(/[\u0000-\u001f\u007f{}]+/g, ' ').replace(/ {2,}/g, ' ').trim().slice(0, length);
const COAT_ORDER = ['blue', 'purple', 'yellow'];

/** Who talks and where, as the job expects them. Returns { error } when they cannot be used. */
function readDirection(body, env = {}) {
  const direction = {};
  if (body?.cast !== undefined) {
    const given = Array.isArray(body.cast) ? body.cast : [];
    const cast = given.slice(0, 3).map((member, i) => {
      const voice = member?.voice === 'male' ? 'male' : 'female';
      const child = Boolean(member?.child);
      return {
        name: plain(member?.name, 20), role: plain(member?.role, 80), voice,
        ...(child && { voiceName: voice === 'male' ? 'am_puck' : 'af_bella' }),
        hat: child ? 'cap' : 'none', coat: COAT_ORDER[i], child,
        glasses: Boolean(member?.glasses), moustache: Boolean(member?.moustache)
      };
    });
    const names = new Set(cast.map(member => member.name.toLowerCase()));
    if (given.length !== 3 || names.size !== 3 || !cast.every(member => /^\p{L}[\p{L} .'-]*$/u.test(member.name) && member.role)) {
      return { error: 'Give three characters, each with a different name and a role' };
    }
    direction.cast = cast;
  }
  if (body?.places !== undefined) {
    const places = (Array.isArray(body.places) ? body.places : []).map(place => plain(place, 160)).filter(Boolean).slice(0, 3);
    if (!places.length) return { error: 'Describe at least one place' };
    direction.places = places.map(picture => ({ name: picture, picture }));
  }
  if (body?.text !== undefined) {
    // The author's own text: lines are kept, odd characters are not.
    const text = String(body.text || '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]+/g, ' ')
      .replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, 6000);
    if (text && text.length < 200) return { error: 'Your own text needs at least 200 characters' };
    if (text) direction.text = text;
  }
  if (body?.facts !== undefined) {
    const facts = plain(body.facts, 800);
    if (facts) direction.facts = facts;
  }
  if (body?.chart !== undefined) {
    const chart = readChart(body.chart);
    if (!chart) return { error: 'A chart needs a title and 2 to 6 bars with positive numbers' };
    direction.chart = chart;
  }
  if (body?.template !== undefined && body.template !== null && body.template !== '') {
    const found = readTemplate(body.template, env.TOPIC_TEMPLATES);
    if (!found) return { error: 'Unknown template' };
    if (found.status === 'blocked') return { error: 'This template is not available yet' };
    direction.template = found;
    const registry = env.TOPIC_TEMPLATES;
    direction.visual = { moods: registry.moods, profiles: registry.profiles, limits: registry.limits, gradeBounds: registry.gradeBounds, protectBounds: registry.protectBounds, libraries: registry.libraries, gazetteer: registry.gazetteer };
    // Optional look controls: each is checked against a short list, never passed through as text.
    if (['draft', 'balanced', 'high'].includes(body.quality)) direction.quality = body.quality;
    if (['low', 'normal', 'high'].includes(body.intensity)) direction.intensity = body.intensity;
    if (body.mood === false) direction.mood = false;
  }
  return { direction };
}

/** The part of a registered template the job uses. Only an id is accepted from the page, never instructions. */
function readTemplate(id, registry) {
  const template = typeof id === 'string' && /^\d\d[A-C]-[a-z-]{3,60}$/.test(id)
    ? registry?.templates?.find(entry => entry.id === id) : null;
  if (!template) return null;
  const { id: key, version, name, narrative, reasoning, writing, visualDirection, sdxl, sceneTypes, narrator, narrationMode, criticalDomain, validation, characters, background, design, look, requires, status } = template;
  return { id: key, version, name: { en: name.en }, narrative, reasoning, writing, visualDirection, sdxl, sceneTypes, narrator, narrationMode, criticalDomain, validation, characters, background, design, look, requires, status };
}

/** The author's own figures, drawn as bars. A second series needs a name for each colour. */
function readChart(given) {
  const title = plain(given?.title, 60);
  const rows = Array.isArray(given?.items) ? given.items : [];
  const number = value => typeof value === 'number' && value > 0 && value <= 1e12;
  const pairs = rows.filter(row => row?.plain !== undefined).length;
  const names = (Array.isArray(given?.names) ? given.names : []).slice(0, 2).map(name => plain(name, 30)).filter(Boolean);
  if (!title || rows.length < 2 || rows.length > 6 || (pairs && (pairs !== rows.length || names.length !== 2))) return null;
  const items = rows.map(row => ({
    label: plain(row?.label, 16), value: row?.value, ...(pairs && { plain: row.plain })
  }));
  if (!items.every(item => item.label && number(item.value) && (!pairs || number(item.plain)))) return null;
  return { title, items, ...(pairs && { names }) };
}

/** Starts the job, or with asFile only hands it back for the visitor to run in Kaggle's editor. */
async function startTopic(request, env, auth, apiBase, fetchFn, asFile = false) {
  if (!env.TOPIC_SCRIPT) return jsonResponse({ ok: false, error: 'This relay was built without the topic job' }, 501, request);
  const body = await readBody(request);
  const topic = String(body?.topic || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 200);
  const minutes = Number(body?.minutes) || 0;
  if (topic.length < 3) return jsonResponse({ ok: false, error: 'Enter a topic' }, 400, request);
  if (minutes < 0 || minutes > 4) return jsonResponse({ ok: false, error: 'The longest video is 4 minutes' }, 400, request);

  const { direction, error } = readDirection(body, env);
  if (error) return jsonResponse({ ok: false, error }, 400, request);
  // Only the long form takes a given cast and places.
  if ((direction.cast || direction.places) && minutes < 2) {
    return jsonResponse({ ok: false, error: 'Characters and places need a video of 2 minutes or more' }, 400, request);
  }

  if (asFile) return jsonResponse({ ok: true, script: topicScript(env.TOPIC_SCRIPT, topic, minutes, direction) }, 200, request);

  const res = await fetchFn(`${apiBase}/kernels/push`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': auth.authHeader },
    body: JSON.stringify({
      slug: `${auth.userName}/${TOPIC_KERNEL}`, newTitle: 'AnyConverter Shorts',
      text: topicScript(env.TOPIC_SCRIPT, topic, minutes, direction), language: 'python', kernelType: 'script',
      isPrivate: true, enableGpu: true, enableInternet: true, machineShape: 'NvidiaTeslaT4', modelDataSources: MODELS
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    return jsonResponse({ ok: false, error: `Kaggle did not accept the job: ${data.error || data.message || res.status}` },
      res.ok ? 502 : res.status, request);
  }
  return jsonResponse({ ok: true, slug: `${auth.userName}/${TOPIC_KERNEL}` }, 200, request);
}

/** Streams the bundle the finished job wrote. The address comes only from Kaggle. */
async function topicResult(request, auth, apiBase, fetchFn) {
  const query = `userName=${encodeURIComponent(auth.userName)}&kernelSlug=${TOPIC_KERNEL}`;
  let page = '';
  for (let pages = 0; pages < 20; pages++) {
    const res = await fetchFn(`${apiBase}/kernels/output?${query}${page && `&pageToken=${encodeURIComponent(page)}`}`,
      { headers: { 'Authorization': auth.authHeader } });
    if (!res.ok) return jsonResponse({ ok: false, error: `Kaggle returned HTTP ${res.status}` }, res.status, request);
    const output = await res.json().catch(() => ({}));
    const found = (output.files || []).find(file => String(file.fileName).split('/').pop() === BUNDLE);
    if (found) {
      const download = await fetchFn(found.url);
      if (!download.ok) return jsonResponse({ ok: false, error: 'The result could not be downloaded' }, 502, request);
      return new Response(download.body, {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...corsHeaders(request) }
      });
    }
    page = output.nextPageToken || '';
    if (!page) break;
  }
  return jsonResponse({ ok: false, error: 'The job left no result' }, 404, request);
}

export async function handleRequest(request, env = {}) {
  try {
    return await route(request, env);
  } catch (error) {
    // Without this a failure has no CORS headers, and the page cannot tell what went wrong.
    if (error.status) return jsonResponse({ ok: false, error: error.message }, error.status, request);
    return jsonResponse({ ok: false, error: 'Kaggle could not be reached. Try again.' }, 502, request);
  }
}

async function route(request, env) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders(request) });
  }

  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const apiBase = (env.KAGGLE_API_BASE || 'https://www.kaggle.com/api/v1').replace(/\/+$/, '');
  const send = env.FETCHER || fetch;
  // Only calls to Kaggle's API are timed; a result download may stream for longer.
  const fetchFn = (target, options = {}) => send(target,
    String(target).startsWith(apiBase) && !String(target).includes('/download/')
      ? { ...options, signal: AbortSignal.timeout(KAGGLE_TIMEOUT) } : options);

  if (!originAllowed(request)) return jsonResponse({ ok: false, error: 'This site may not use the relay' }, 403, request);

  if (request.method === 'GET' && path === '/health') {
    return jsonResponse({
      ok: true,
      service: 'anyconverter-kaggle-proxy',
      mode: env.KAGGLE_USERNAME ? 'worker-secrets' : 'byok-relay',
      pinRequired: Boolean(env.STUDIO_ACCESS_PIN),
      // Lets the page refuse to start a template job on a relay that would ignore the template.
      ...(env.TOPIC_TEMPLATES?.templates && { templates: {
        schema: env.TOPIC_TEMPLATES.schema, version: env.TOPIC_TEMPLATES.version, count: env.TOPIC_TEMPLATES.templates.length,
        available: env.TOPIC_TEMPLATES.templates.filter(entry => entry.status !== 'blocked').length, visual: true
      } })
    }, 200, request);
  }

  const auth = resolveAuth(request, env);
  if (auth.error) return jsonResponse({ ok: false, error: auth.error }, auth.status, request);
  // Jobs on the owner's account must not be open to anyone who finds the address.
  if (!auth.ownKey && !env.STUDIO_ACCESS_PIN && env.ALLOW_OWNER_KEY !== 'local') {
    return jsonResponse({ ok: false, error: 'Enter your own Kaggle user name and key' }, 401, request);
  }

  if (path.startsWith('/kaggle/topic')) {
    if (request.method === 'POST' && path === '/kaggle/topic') return startTopic(request, env, auth, apiBase, fetchFn);
    if (request.method === 'POST' && path === '/kaggle/topic/notebook') return startTopic(request, env, auth, apiBase, fetchFn, true);
    if (request.method === 'GET' && path === '/kaggle/topic/result') return topicResult(request, auth, apiBase, fetchFn);
  }

  if (request.method === 'POST' && path === '/kaggle/start') {
    const body = await readBody(request);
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
      // The field name Kaggle's API reads; a visitor's prompt must not become a public notebook.
      isPrivate: true,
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
