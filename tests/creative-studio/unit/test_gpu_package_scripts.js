'use strict';

// Runs the generated GPU scripts for real, with the model libraries replaced by stubs.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { NotebookWorkflowGenerator } = require('../../../assets/js/creative-studio/notebook-workflow');

const source = fs.readFileSync(path.join(__dirname, '../../../workers/kaggle-proxy/src/index.js'), 'utf8');
const between = (from, to) => source.slice(source.indexOf(from), source.indexOf(to));
const gpuScript = require('../../../assets/js/creative-studio/gpu-script');
const buildScript = vm.runInNewContext(between('function sanitizePrompt', 'function resolveAuth') + ';buildKagglePythonScript', { gpuScript });

const STUBS = {
  'torch.py': `float16 = None
__version__ = "stub"
class cuda:
    is_available = staticmethod(lambda: True)
    empty_cache = staticmethod(lambda: None)
    get_device_name = staticmethod(lambda i: "stub GPU")
    get_device_properties = staticmethod(lambda i: type("P", (), {"total_memory": VRAM})())
VRAM = int(__import__("os").environ.get("STUB_VRAM_GB", "16")) * 1024 ** 3
class Generator:
    def __init__(self, device): pass
    def manual_seed(self, seed): return self
class no_grad:
    def __enter__(self): pass
    def __exit__(self, *a): pass
class nn:
    class functional:
        cosine_similarity = staticmethod(lambda image, text: [0.05 if "unrelated" in text else 0.3])
`,
  'numpy.py': `class Array(float):
    def std(self): return 50.0
    def mean(self): return float(self)
    def __sub__(self, other): return Array(float(self) - float(other))
def asarray(value, dtype=None): return Array(getattr(value, "level", 0))
def abs(value): return Array(__builtins__["abs"](float(value)))
`,
  'transformers.py': `class Inputs(dict):
    def to(self, device): return self
class CLIPProcessor:
    @classmethod
    def from_pretrained(cls, *a, **k): return cls()
    def __call__(self, text, images, **k): return Inputs(text=text[0])
class CLIPModel(CLIPProcessor):
    def to(self, device): return self
    def __call__(self, text): return type("O", (), {"image_embeds": None, "text_embeds": text})()
`,
  'imageio_ffmpeg.py': 'def get_ffmpeg_exe(): return "unused"\n',
  'diffusers/__init__.py': `class Image:
    def __init__(self, prompt, level=0): self.prompt, self.level = prompt, level
    def convert(self, mode): return self
    def save(self, path): open(path, "wb").write(("png " + self.prompt).encode())
class Result:
    def __init__(self, prompt): self.images, self.frames = [Image(prompt)], [[Image(prompt, i * 9) for i in range(3)]]
class Pipe:
    @classmethod
    def from_pretrained(cls, *a, **k): return cls()
    def to(self, device): return self
    def enable_model_cpu_offload(self): pass
class AutoPipelineForText2Image(Pipe):
    def __call__(self, prompt, **k): return Result(prompt)
class StableVideoDiffusionPipeline(Pipe):
    def __call__(self, image, **k):
        if "BROKEN" in image.prompt: raise RuntimeError("out of memory")
        return Result(image.prompt)
`,
  'diffusers/utils.py': 'def export_to_video(frames, path, fps): open(path, "wb").write(("mp4 " + frames[0].prompt).encode())\n'
};

function run(script, outDir, env = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ac-gpu-'));
  for (const [name, body] of Object.entries(STUBS)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), body);
  }
  // No package installs and no real ffmpeg: a non-zero encoder result keeps the MP4.
  fs.writeFileSync(path.join(dir, 'main.py'), 'import subprocess, shutil\nshutil.disk_usage = lambda path: type("D", (), {"free": 100 * 1024 ** 3})()\nsubprocess.check_call = lambda *a, **k: 0\n'
    + 'subprocess.run = lambda *a, **k: type("R", (), {"returncode": 1})()\n' + script);
  try {
    execFileSync('python', ['main.py'], { cwd: dir, stdio: 'pipe', env: { ...process.env, ...env } });
    // A second run must reuse finished scenes instead of generating them again.
    execFileSync('python', ['main.py'], { cwd: dir, stdio: 'pipe', env: { ...process.env, ...env } });
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, outDir, 'manifest.json'), 'utf8'));
    for (const file of manifest.files) {
      const bytes = fs.readFileSync(path.join(dir, outDir, file.name));
      assert.equal(file.sha256, crypto.createHash('sha256').update(bytes).digest('hex'));
      assert.equal(file.bytes, bytes.length);
    }
    return manifest;
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

const scenes = ['A battery on a wall', 'BROKEN scene', 'An unrelated picture', 'A "quoted" line', 'A fifth', 'A sixth'];

test('Worker script makes one numbered, hashed file per scene and flags still images', () => {
  const manifest = run(buildScript('Solar batteries', { scenes, seconds: 30 }), 'ac_outputs');
  assert.deepEqual(manifest.files.map(file => file.scene), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(manifest.files.map(file => file.fallback), [false, true, false, false, false, false]);
  assert.equal(manifest.files[1].type, 'image/png');
  assert.equal(manifest.files[2].quality.passed, false, 'an off-topic picture is reported');
  assert.equal(manifest.files[2].quality.attempts, 3, 'and was retried first');
  assert.equal(manifest.files[0].quality.passed, true);
  assert.match(manifest.models.video.revision, /^[0-9a-f]{40}$/);
});

test('a small GPU is refused with a clear message', () => {
  assert.throws(() => run(buildScript('Solar batteries', { scenes }), 'ac_outputs', { STUB_VRAM_GB: '8' }),
    error => /at least 14 GB/.test(String(error.stderr)));
});

test('shared characters lead every prompt and cannot become code', () => {
  const script = buildScript('p', { scenes: ['A', 'B'], continuity: 'two friends in hijabs"\nimport os', styleId: 'product' });
  const prompts = JSON.parse(script.match(/^SCENES = (.*)$/m)[1]);
  assert.ok(prompts.every(prompt => prompt.startsWith('two friends in hijabs')));
  assert.match(script, /^SEED, SHARED_SEED = 1000, True$/m);
});

test('downloadable notebook draws each scene from its own text', () => {
  const notebook = NotebookWorkflowGenerator.generateNotebook({ defaultPrompt: 'Solar "batteries"\nimport os', scenes, aspect: '9:16' });
  const code = notebook.cells.filter(cell => cell.cell_type === 'code').slice(2, 4).map(cell => cell.source.join('')).join('\n');
  const manifest = run(code, 'outputs');
  manifest.files.forEach((file, index) => assert.ok(file.prompt.startsWith(scenes[index]), file.prompt));
  assert.match(manifest.files[0].prompt, /wide establishing shot/);
  assert.deepEqual(manifest.files.map(file => file.fallback), [false, true, false, false, false, false]);
  assert.equal(manifest.files[0].width, 576);
});
