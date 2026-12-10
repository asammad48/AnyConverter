/**
 * AnyConverter Creative Studio — Reproducible Notebook Workflow Generator
 * File 09 Implementation: Colab / Kaggle .ipynb Generator & Import Workflow
 *
 * Core Principles:
 * - Offline / Free GPU fallback for models requiring heavy compute (SVD, AnimateDiff, SDXL).
 * - Version-pinned nbformat v4 JSON output.
 * - Zero embedded API keys or credentials.
 * - Explicit CUDA/GPU checks with graceful abort.
 * - Output manifest (`manifest.json`) and ZIP generation for seamless import into AnyConverter.
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CreativeStudio = root.CreativeStudio || {};
    root.CreativeStudio.NotebookWorkflow = factory();
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  class NotebookWorkflowGenerator {
    /**
     * Generates a fully compliant Jupyter Notebook (.ipynb) for video/image generation
     * @param {Object} options - { title, modelId, modelSource, taskType, defaultPrompt, vramRequiredGb }
     * @returns {Object} JSON object conforming to nbformat 4.5
     */
    static generateNotebook(options = {}) {
      const title = options.title || 'Stable Video Diffusion (SVD) Shot Generator';
      const modelId = options.modelId || 'stabilityai/stable-video-diffusion-img2vid-xt';
      const vramRequiredGb = options.vramRequiredGb || 16;
      const defaultPrompt = options.defaultPrompt || 'Cinematic corporate shot, high fidelity, 4k';
      const lines = (Array.isArray(options.scenes) && options.scenes.length ? options.scenes : [defaultPrompt]).slice(0, 8);
      const gpu = typeof module === 'object' && module.exports ? require('./gpu-script.js') : globalThis.StudioGpuScript;
      const size = options.aspect === '9:16' ? [576, 1024] : options.aspect === '1:1' ? [768, 768] : [1024, 576];
      const script = gpu.parts({
        prompt: defaultPrompt, lines, videoModel: modelId, width: size[0], height: size[1], seed: 42, outDir: 'outputs',
        scenes: lines.map((line, index) => gpu.direct(line, index, options)), sharedSeed: Boolean(options.continuity)
      });
      const cellSource = code => code.map(line => line + '\n');

      const cells = [
        // Cell 1: Markdown Introduction & License
        {
          cell_type: 'markdown',
          metadata: {},
          source: [
            `# ${title}\n`,
            `**Model:** \`${modelId}\`  \n`,
            `**Target Runtime:** Google Colab (T4 / A100 GPU) or Kaggle GPU  \n`,
            `**Hardware Requirement:** Minimum **${vramRequiredGb} GB VRAM** GPU  \n`,
            `**AnyConverter Integration:** Offline GPU Fallback (Zero Backend Inference Cost)  \n\n`,
            `---\n\n`,
            `### 🔒 Privacy & Safety Notice\n`,
            `- **Zero Embedded Secrets:** This notebook does NOT require or embed any AnyConverter or third-party secret keys.\n`,
            `- **User-Run Sandbox:** All execution takes place strictly within your own Colab/Kaggle session.\n`,
            `- **Output Destination:** Outputs are saved locally in this environment and packaged into a ZIP archive for you to download and import into AnyConverter.\n`
          ]
        },

        // Cell 2: Code — Hardware Verification (GPU check)
        {
          cell_type: 'code',
          execution_count: null,
          metadata: {},
          outputs: [],
          source: [
            `# 1. Hardware Verification: Verify CUDA GPU Availability\n`,
            `import torch\n`,
            `import sys\n\n`,
            `print(f"PyTorch Version: {torch.__version__}")\n`,
            `if not torch.cuda.is_available():\n`,
            `    print("❌ ERROR: No GPU detected! Please change runtime type to GPU (T4 / A100).", file=sys.stderr)\n`,
            `    raise SystemExit("Execution stopped: GPU hardware accelerator required.")\n\n`,
            `gpu_name = torch.cuda.get_device_name(0)\n`,
            `total_mem_gb = torch.cuda.get_device_properties(0).total_memory / (1024 ** 3)\n`,
            `print(f"✅ GPU Detected: {gpu_name} ({total_mem_gb:.2f} GB VRAM)")\n`
          ]
        },

        // Cell 3: Code — Version-Pinned Dependency Installation
        {
          cell_type: 'code',
          execution_count: null,
          metadata: {},
          outputs: [],
          source: [
            `# 2. Dependency Installation (Pinned Versions)\n`,
            `!pip install --quiet ${script.packages.join(' ')}\n`
          ]
        },

        // Cell 4: Code — User Parameters (Form UI)
        {
          cell_type: 'code',
          execution_count: null,
          metadata: {},
          outputs: [],
          source: cellSource(['# 3. Shot parameters (edit the text, then run the next cell)', ...script.params])
        },

        // Cell 5: Code — Model Pipeline & Execution
        {
          cell_type: 'code',
          execution_count: null,
          metadata: {},
          outputs: [],
          source: cellSource(['# 4. Generate, check and package each scene', ...script.run])
        },

        // Cell 6: Code — Packaging & Download
        {
          cell_type: 'code',
          execution_count: null,
          metadata: {},
          outputs: [],
          source: [
            `# 5. Package Outputs into ZIP Archive for AnyConverter Import\n`,
            `import shutil\n`,
            `\n`,
            `archive_path = "anyconverter_ai_shot_package"\n`,
            `shutil.make_archive(archive_path, 'zip', OUTPUT_DIR)\n`,
            `print(f"✅ Archive created: {archive_path}.zip")\n\n`,
            `# Prompt browser download\n`,
            `try:\n`,
            `    from google.colab import files\n`,
            `    files.download(f"{archive_path}.zip")\n`,
            `except ImportError:\n`,
            `    print("Download the ZIP from the Output panel.")\n`
          ]
        },

        // Cell 7: Markdown — Import Instructions
        {
          cell_type: 'markdown',
          metadata: {},
          source: [
            `### 📥 How to Import into AnyConverter Creative Studio\n`,
            `1. Download the generated \`anyconverter_ai_shot_package.zip\`.\n`,
            `2. In AnyConverter Creative Studio, open your project.\n`,
            `3. Click **Add Track / Import Layer** -> **Import Generated Media ZIP**.\n`,
            `4. AnyConverter reads \`manifest.json\`, verifies file hashes, and places each clip on its scene.\n`
          ]
        }
      ];

      return {
        nbformat: 4,
        nbformat_minor: 5,
        metadata: {
          kernelspec: {
            display_name: 'Python 3',
            language: 'python',
            name: 'python3'
          },
          language_info: {
            name: 'python',
            version: '3.10.12'
          },
          accelerator: 'GPU',
          colab: {
            provenance: []
          }
        },
        cells: cells
      };
    }
  }

  return {
    NotebookWorkflowGenerator
  };
}));
