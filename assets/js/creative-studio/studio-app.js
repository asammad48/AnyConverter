/**
 * AnyConverter Creative Studio — Main Browser Application Controller
 * Connects UI DOM elements to GraphicsCanvas, BusinessCardEngine, QrVcardEngine,
 * AcStudioArchive, CommandEngine, RenderAdapter, and ThreeSceneAdapter.
 */

(function () {
  'use strict';

  function t(map) {
    if (window.acT) return window.acT(map);
    const lang = (document.documentElement.lang || 'en').slice(0, 2);
    return map[lang] || map.en || '';
  }

  function shotLabel(shot, index) {
    const number = index + 1;
    const title = shot.title || shot.purpose;
    return t({ en: `Shot ${number}: ${title}`, es: `Toma ${number}: ${title}`, da: `Scene ${number}: ${title}` });
  }

  function shotMismatchMessage(number) {
    return t({
      en: `The illustration in shot ${number} does not match its text. Choose a matching illustration or use a placeholder.`,
      es: `La ilustración de la toma ${number} no coincide con el texto. Elige una ilustración adecuada o usa un marcador de posición.`,
      da: `Illustrationen i scene ${number} passer ikke til teksten. Vælg en passende illustration eller brug en pladsholder.`
    });
  }

  class StudioApp {
    constructor() {
      this.initialized = false;
      this.currentMode = 'thumbnail'; // thumbnail, business-card, video, 3d
      this.selectedLayerId = null;
      this.isPlaying = false;
      this.currentFrame = 0;
      this.totalFrames = 720; // 24 seconds @ 30fps default for master SaaS sequence
      this.fps = 30;
      this.zoom = 1.0;
      this.activeCardSide = 'front';
      this.activeSceneIndex = 0;
      this.activeShotIndex = 0;
      this.renderMode = 'production';

      // Core Engines Validation (B11: Never disguise missing dependencies with plain Objects)
      const missing = [];
      const checkEngine = (name, target) => {
        if (!target) missing.push(name);
        return target;
      };

      const GraphicsCanvasClass = checkEngine('GraphicsCanvas', window.GraphicsCanvas);
      const BusinessCardEngineClass = checkEngine('BusinessCardEngine', window.BusinessCardEngine);
      const QrVcardEngineClass = checkEngine('QrVcardEngine', window.QrVcardEngine);
      const AcStudioArchiveClass = checkEngine('AcStudioArchive', window.AcStudioArchive);
      const RenderAdapterClass = checkEngine('NativeCanvasRenderAdapter', window.NativeCanvasRenderAdapter);
      const AnimationEngineClass = checkEngine('AnimationEngine', window.AnimationEngine);

      if (missing.length > 0) {
        const errorMsg = `Creative Studio engine initialization failed: Missing required modules [${missing.join(', ')}].`;
        this._renderMissingDependencyBanner(missing, errorMsg);
        throw new Error(errorMsg);
      }

      this.graphics = new GraphicsCanvasClass({ width: 1280, height: 720 });
      this.cardEngine = new BusinessCardEngineClass();
      this.qrEngine = new QrVcardEngineClass();
      this.archive = new AcStudioArchiveClass();
      this.renderAdapter = new RenderAdapterClass();
      this.animation = new AnimationEngineClass();

      // Canonical Project Model
      this.project = {
        schemaVersion: '1.0.0',
        projectId: 'project-' + Date.now(),
        revisionId: 'rev-001-init',
        title: 'My Creative Project',
        kind: 'graphics',
        locale: document.documentElement.lang || 'en',
        canvas: {
          width: 1280,
          height: 720,
          fpsNumerator: 30,
          fpsDenominator: 1,
          background: '#ffffff'
        },
        assets: [],
        scenes: [
          {
            id: 'scene-01',
            name: 'Scene 1',
            startFrame: 0,
            durationFrames: 150,
            layers: []
          }
        ]
      };

      if (window.CommandEngine) {
        this.commands = new window.CommandEngine(this.project);
      }
      this.storage = window.StorageManager ? new window.StorageManager() : null;
      this._autosaveTimer = null;

      this.assetBlobs = new Map();
      this.cachedDirectionProjects = {};
    }

    _renderMissingDependencyBanner(missing, msg) {
      if (typeof document === 'undefined') return;
      const existing = document.getElementById('cs-dependency-error');
      if (existing) return;
      const banner = document.createElement('div');
      banner.id = 'cs-dependency-error';
      banner.className = 'cs-alert cs-alert-error';
      banner.setAttribute('role', 'alert');
      banner.style.cssText = 'position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:99999;background:#ef4444;color:#fff;padding:12px 20px;border-radius:8px;font-family:sans-serif;font-weight:600;box-shadow:0 4px 12px rgba(0,0,0,0.3);';
      banner.textContent = msg;
      document.body.appendChild(banner);
    }

    init() {
      if (this.initialized) return;
      this.cacheDom();
      this.layoutEditor = window.StudioLayoutEditor ? new window.StudioLayoutEditor(this) : null;
      this.typographyEditor = window.StudioTypographyEditor ? new window.StudioTypographyEditor(this) : null;
      this.motionEditor = window.StudioMotionEditor ? new window.StudioMotionEditor(this) : null;
      this.transitionEditor = window.StudioTransitionEditor ? new window.StudioTransitionEditor(this) : null;
      this.shotGallery = window.StudioShotGallery ? new window.StudioShotGallery(this) : null;
      this.storyboardEditor = window.StudioStoryboardEditor ? new window.StudioStoryboardEditor(this) : null;
      this.bindEvents();
      this.initScreenHelpers();
      window.StudioFonts?.prepare().then(() => {
        this.typographyEditor?.sync();
        this.render();
      });
      this.initDefaultLayers();
      this.currentMode = 'video';
      this.updateModeUI('video');
      if (this.dom.modeSelect) this.dom.modeSelect.value = 'video';
      if (window.CreativeDirector) {
        this.initCinematicSequence('cinematic-saas');
      }
      this.render();
      this.initialized = true;
      this.initAutosaveRecovery();
    }

    cacheDom() {
      this.dom = {
        canvas: document.getElementById('cs-canvas'),
        ctx: null,
        titleInput: document.getElementById('cs-project-title'),
        presetSelect: document.getElementById('cs-preset-select'),
        modeSelect: document.getElementById('cs-mode-select'),
        btnUndo: document.getElementById('cs-btn-undo'),
        btnRedo: document.getElementById('cs-btn-redo'),
        btnSave: document.getElementById('cs-btn-save-project'),
        btnOpen: document.getElementById('cs-btn-open-project'),
        fileInput: document.getElementById('cs-file-input'),
        btnExportPng: document.getElementById('cs-btn-export-png'),
        btnExportPdf: document.getElementById('cs-btn-export-pdf'),
        btnExportQr: document.getElementById('cs-btn-export-qr'),
        btnExportVideo: document.getElementById('cs-btn-export-video'),
        btnExportDraft: document.getElementById('cs-btn-export-draft'),
        layersList: document.getElementById('cs-layers-list'),
        btnAddText: document.getElementById('cs-btn-add-text'),
        btnAddShape: document.getElementById('cs-btn-add-shape'),
        btnAddImage: document.getElementById('cs-btn-add-image'),
        btnAddQr: document.getElementById('cs-btn-add-qr'),
        btnDeleteLayer: document.getElementById('cs-btn-delete-layer'),
        propContent: document.getElementById('cs-prop-content'),
        propFontSize: document.getElementById('cs-prop-font-size'),
        propFill: document.getElementById('cs-prop-fill'),
        propX: document.getElementById('cs-prop-x'),
        propY: document.getElementById('cs-prop-y'),
        propWidth: document.getElementById('cs-prop-w'),
        propHeight: document.getElementById('cs-prop-h'),
        btnPlay: document.getElementById('cs-btn-play-pause'),
        timelineScrubber: document.getElementById('cs-timeline-scrubber'),
        frameDisplay: document.getElementById('cs-frame-display'),
        btnSplitClip: document.getElementById('cs-btn-split-clip'),
        btnAddScene: document.getElementById('cs-btn-add-scene'),
        scenesTabs: document.getElementById('cs-scenes-tabs'),
        statusBadge: document.getElementById('cs-status-badge'),
        exportProgressModal: document.getElementById('cs-export-modal'),
        exportProgressBar: document.getElementById('cs-export-progress-bar'),
        exportProgressText: document.getElementById('cs-export-progress-text'),
        btnCancelExport: document.getElementById('cs-btn-cancel-export'),
        cardSideToggle: document.getElementById('cs-card-side-toggle'),
        cardSideFront: document.getElementById('cs-card-side-front'),
        cardSideBack: document.getElementById('cs-card-side-back'),
        directionSelect: document.getElementById('cs-direction-select'),
        renderModeSelect: document.getElementById('cs-render-mode-select'),
        shotSelect: document.getElementById('cs-shot-select'),
        btnShotMoveUp: document.getElementById('cs-btn-shot-move-up'),
        btnShotMoveDown: document.getElementById('cs-btn-shot-move-down'),
        shotHeadline: document.getElementById('cs-shot-headline'),
        shotSubhead: document.getElementById('cs-shot-subhead'),
        shotAccent: document.getElementById('cs-shot-accent'),
        shotDuration: document.getElementById('cs-shot-duration'),
        shotMotifSelect: document.getElementById('cs-shot-motif-select'),
        shotSuitabilityAlert: document.getElementById('cs-shot-suitability-alert'),
        shotSuitabilityMsg: document.getElementById('cs-shot-suitability-msg'),
        brandModeSelect: document.getElementById('cs-brand-mode'),
        btnMobileInspector: document.getElementById('cs-btn-mobile-inspector'),
        btnCloseInspector: document.getElementById('cs-btn-close-inspector'),
        sidebarRight: document.getElementById('cs-sidebar-right'),
        shotsList: document.getElementById('cs-shots-list'),
        timelineVideoTrack: document.getElementById('cs-timeline-video-track'),
        tabBtnShots: document.getElementById('cs-tab-btn-shots'),
        presetContainer: document.getElementById('cs-preset-container'),
        inspectorVideoGroup: document.getElementById('cs-inspector-video-group'),
        inspectorLayerGroup: document.getElementById('cs-inspector-layer-group'),
        inspectorVcardGroup: document.getElementById('cs-inspector-vcard-group')
      };

      if (this.dom.canvas) {
        this.dom.ctx = this.dom.canvas.getContext('2d');
      }
    }

    bindEvents() {
      // Title
      if (this.dom.titleInput) {
        this.dom.titleInput.addEventListener('input', (e) => {
          this.project.title = e.target.value || 'Untitled Project';
        });
        this.dom.titleInput.addEventListener('change', (e) => {
          if (e.target.value.trim()) return;
          e.target.value = e.target.defaultValue || t({ en: 'My Creative Project', es: 'Mi proyecto creativo', da: 'Mit kreative projekt' });
          this.project.title = e.target.value;
        });
      }

      // Presets
      if (this.dom.presetSelect) {
        this.dom.presetSelect.addEventListener('change', (e) => {
          this.applyPreset(e.target.value);
        });
      }

      // Mode Switcher
      if (this.dom.modeSelect) {
        this.dom.modeSelect.addEventListener('change', (e) => {
          this.switchMode(e.target.value);
        });
      }

      // Undo / Redo
      if (this.dom.btnUndo) {
        this.dom.btnUndo.addEventListener('click', () => this.undo());
      }
      if (this.dom.btnRedo) {
        this.dom.btnRedo.addEventListener('click', () => this.redo());
      }

      // Save / Open Project (.acstudio)
      if (this.dom.btnSave) {
        this.dom.btnSave.addEventListener('click', async () => {
          if (this.hasParrotMotion()) {
            try {
              const { asset, archiveBytes } = window.StudioPuppet;
              if (!this.assetBlobs.has(asset.id)) this.assetBlobs.set(asset.id, await archiveBytes());
            } catch (error) {
              this.motionEditor?.showError(error);
              return;
            }
          }
          this.saveProjectArchive();
        });
      }
      if (this.dom.btnOpen && this.dom.fileInput) {
        this.dom.btnOpen.addEventListener('click', () => this.dom.fileInput.click());
        this.dom.fileInput.addEventListener('change', (e) => this.openProjectArchive(e));
      }

      // Exports
      if (this.dom.btnExportPng) {
        this.dom.btnExportPng.addEventListener('click', () => this.exportPng());
      }
      if (this.dom.btnExportPdf) {
        this.dom.btnExportPdf.addEventListener('click', () => this.exportPdf());
      }
      if (this.dom.btnExportQr) {
        this.dom.btnExportQr.addEventListener('click', () => this.exportQr());
      }
      if (this.dom.btnExportVideo) {
        this.dom.btnCancelExport ||= document.createElement('button');
        const cancel = this.dom.btnCancelExport;
        cancel.id = 'cs-btn-cancel-export';
        cancel.type = 'button';
        cancel.className = 'cs-btn';
        cancel.hidden = true;
        cancel.textContent = t({en:'Cancel export',es:'Cancelar exportación',da:'Annuller eksport'});
        this.dom.exportStatus = document.createElement('span');
        this.dom.exportStatus.setAttribute('role','status');
        this.dom.btnExportVideo.after(cancel,this.dom.exportStatus);
        cancel.addEventListener('click', () => {
          if (this.renderAdapter.isRendering) {
            this.renderAdapter.cancel();
            cancel.disabled = true;
            if (this.dom.exportStatus) this.dom.exportStatus.textContent = t({
              en:'Cancelling export…',es:'Cancelando exportación…',da:'Annullerer eksport…'
            });
          }
        });
        this.dom.btnExportVideo.addEventListener('click', () => this.exportVideo({ requirePublishable: true }));
      }
      if (this.dom.btnExportDraft) {
        this.dom.btnExportDraft.addEventListener('click', () => this.exportVideo({ isDraft: true, requirePublishable: false }));
      }

      // Add Layers
      if (this.dom.btnAddText) {
        this.dom.btnAddText.addEventListener('click', () => this.addTextLayer());
      }
      if (this.dom.btnAddShape) {
        this.dom.btnAddShape.addEventListener('click', () => this.addShapeLayer());
      }
      if (this.dom.btnAddImage) {
        this.dom.btnAddImage.addEventListener('click', () => this.addImageLayer());
      }
      if (this.dom.btnAddQr) {
        this.dom.btnAddQr.addEventListener('click', () => this.addQrLayer());
      }
      if (this.dom.btnDeleteLayer) {
        this.dom.btnDeleteLayer.addEventListener('click', () => this.deleteSelectedLayer());
      }

      // Properties Inspector
      this.bindInspectorEvents();

      // Timeline & Playback
      if (this.dom.btnPlay) {
        this.dom.btnPlay.addEventListener('click', () => this.togglePlayback());
      }
      if (this.dom.timelineScrubber) {
        this.dom.timelineScrubber.addEventListener('input', (e) => {
          this.seekFrame(parseInt(e.target.value, 10));
        });
      }
      if (this.dom.btnSplitClip) {
        this.dom.btnSplitClip.addEventListener('click', () => this.splitActiveClip());
      }
      if (this.dom.btnAddScene) {
        this.dom.btnAddScene.addEventListener('click', () => this.addNewScene());
      }

      // Business Card Side Switch
      if (this.dom.cardSideFront) {
        this.dom.cardSideFront.addEventListener('click', () => this.switchCardSide('front'));
      }
      if (this.dom.cardSideBack) {
        this.dom.cardSideBack.addEventListener('click', () => this.switchCardSide('back'));
      }

      // Visual Direction & Render Mode
      if (this.dom.directionSelect) {
        this.dom.directionSelect.addEventListener('change', (e) => this.switchArtDirection(e.target.value));
      }
      if (this.dom.renderModeSelect) {
        this.dom.renderModeSelect.addEventListener('change', (e) => this.switchRenderMode(e.target.value));
      }

      // Cinematic Shot Editor
      if (this.dom.shotSelect) {
        this.dom.shotSelect.addEventListener('change', (e) => this.selectShot(parseInt(e.target.value, 10)));
      }
      if (this.dom.btnShotMoveUp) {
        this.dom.btnShotMoveUp.addEventListener('click', () => {
          if (this.activeShotIndex > 0) {
            this.moveShot(this.activeShotIndex, this.activeShotIndex - 1);
          }
        });
      }
      if (this.dom.btnShotMoveDown) {
        this.dom.btnShotMoveDown.addEventListener('click', () => {
          if (this.project.shots && this.activeShotIndex < this.project.shots.length - 1) {
            this.moveShot(this.activeShotIndex, this.activeShotIndex + 1);
          }
        });
      }
      if (this.dom.shotHeadline) {
        this.dom.shotHeadline.addEventListener('input', (e) => {
          this.updateActiveShot('headline', e.target.value);
          this.previewActiveShotText();
          this.checkActiveShotSuitability();
        });
      }
      if (this.dom.shotSubhead) {
        this.dom.shotSubhead.addEventListener('input', (e) => {
          this.updateActiveShot('subhead', e.target.value);
          this.previewActiveShotText();
          this.updateMotionTimeline(this.totalFrames);
          this.checkActiveShotSuitability();
        });
      }
      if (this.dom.shotAccent) {
        this.dom.shotAccent.addEventListener('input', (e) => this.updateActiveShot('accentColor', e.target.value));
      }
      if (this.dom.shotDuration) {
        this.dom.shotDuration.addEventListener('input', (e) => {
          // Apply only usable values while typing; out-of-range input is corrected on change.
          const value = parseInt(e.target.value, 10);
          const { min, max } = this.shotDurationLimits();
          if (value >= min && value <= max) this.updateActiveShot('durationFrames', value);
        });
        this.dom.shotDuration.addEventListener('change', (e) => {
          const shot = this.project.shots?.[this.activeShotIndex];
          if (!shot) return;
          const { min, max } = this.shotDurationLimits();
          const parsed = parseInt(e.target.value, 10);
          const value = Number.isFinite(parsed) ? Math.max(min, Math.min(max, parsed)) : shot.durationFrames;
          if (value !== shot.durationFrames) this.updateActiveShot('durationFrames', value);
          e.target.value = shot.durationFrames;
        });
      }
      if (this.dom.shotMotifSelect) {
        this.dom.shotMotifSelect.addEventListener('change', (e) => {
          this.updateActiveShot('motif', e.target.value);
          this.checkActiveShotSuitability();
        });
      }
      if (this.dom.brandModeSelect) {
        this.dom.brandModeSelect.addEventListener('change', (e) => {
          const mode = e.target.value;
          this.project.brandMode = mode;
          if (this.project.shots && this.project.shots.length > 0) {
            const lastShot = this.project.shots[this.project.shots.length - 1];
            if (lastShot) {
              lastShot.motif = (mode === 'unbranded') ? 'unbranded-conclusion' : 'branded-payoff';
            }
          }
          this.updateShotInspectorUI();
          this.render();
        });
      }

      // Mobile Inspector Toggle
      if (this.dom.btnMobileInspector && this.dom.sidebarRight) {
        this.dom.btnMobileInspector.addEventListener('click', () => {
          this.setMobileInspector(!this.dom.sidebarRight.classList.contains('mobile-open'));
        });
      }
      if (this.dom.btnCloseInspector && this.dom.sidebarRight) {
        this.dom.btnCloseInspector.addEventListener('click', () => this.setMobileInspector(false));
        this.dom.sidebarRight.addEventListener('keydown', event => {
          if (event.key !== 'Escape' || !this.dom.btnCloseInspector.getClientRects().length) return;
          if (!this.dom.sidebarRight.classList.contains('mobile-open')) return;
          event.preventDefault();
          this.setMobileInspector(false);
        });
      }

      // Canvas Dragging
      this.bindCanvasMouseEvents();

      // Tab switching in left sidebar
      const tabBtns = document.querySelectorAll('.cs-tab-btn');
      tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
          tabBtns.forEach(b => b.classList.remove('active'));
          document.querySelectorAll('.cs-tab-pane').forEach(p => p.classList.remove('active'));
          btn.classList.add('active');
          const target = document.getElementById(btn.getAttribute('data-target'));
          if (target) target.classList.add('active');
        });
      });
    }

    shotDurationLimits() {
      const shot = this.project.shots?.[this.activeShotIndex];
      // Split shots can be shorter than the default minimum; gallery shots can be much longer.
      const composition = shot && window.StudioShotComposition?.dataFor(shot);
      const split = shot?.customData?.continuousSplit;
      return { min: split ? 1 : 30, max: composition ? 18000 : Math.max(600, split ? shot.durationFrames : 0) };
    }

    previewActiveShotText() {
      // Text animates in, so frame 0 of a shot shows none of it.
      const shot = this.project.shots?.[this.activeShotIndex];
      if (!shot || this.isPlaying || this.currentMode !== 'video') return;
      const local = this.currentFrame - shot.startFrame;
      const settled = Math.min(shot.durationFrames - 1, Math.round(shot.durationFrames * 0.6));
      if (local >= settled && local < shot.durationFrames) return;
      this.seekFrame(shot.startFrame + settled, { preserveShot: true });
    }

    setMobilePanels(open) {
      const panel = document.querySelector('.cs-sidebar-left');
      if (!panel) return;
      panel.classList.toggle('mobile-open', open);
      this.dom.btnMobilePanels?.setAttribute('aria-expanded', String(open));
      (open ? this.dom.btnClosePanels : this.dom.btnMobilePanels)?.focus();
    }

    syncTabState() {
      document.querySelectorAll('.cs-tab-btn').forEach(tab => {
        const selected = tab.classList.contains('active');
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
      });
    }

    initScreenHelpers() {
      // Sidebar tabs: roles, selected state and arrow-key navigation.
      const tabs = [...document.querySelectorAll('.cs-tab-btn')];
      tabs[0]?.parentElement.setAttribute('role', 'tablist');
      tabs.forEach(tab => {
        const id = tab.dataset.target;
        tab.id ||= 'cs-' + id + '-btn';
        tab.type = 'button';
        tab.setAttribute('role', 'tab');
        tab.setAttribute('aria-controls', id);
        const pane = document.getElementById(id);
        pane?.setAttribute('role', 'tabpanel');
        pane?.setAttribute('aria-labelledby', tab.id);
        tab.addEventListener('click', () => this.syncTabState());
        tab.addEventListener('keydown', event => {
          const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
          if (!step) return;
          const shown = tabs.filter(item => item.getClientRects().length);
          const next = shown[(shown.indexOf(tab) + step + shown.length) % shown.length];
          event.preventDefault();
          next.click();
          next.focus();
        });
      });
      this.syncTabState();

      // Placeholder-only vCard fields need an accessible name.
      for (const [id, label] of [
        ['cs-vcard-name', { en: 'Full name', es: 'Nombre completo', da: 'Fulde navn' }],
        ['cs-vcard-email', { en: 'Email address', es: 'Correo electrónico', da: 'E-mailadresse' }],
        ['cs-vcard-phone', { en: 'Phone number', es: 'Teléfono', da: 'Telefonnummer' }]
      ]) document.getElementById(id)?.setAttribute('aria-label', t(label));

      // Small screens: the left sidebar opens as a drawer.
      const panel = document.querySelector('.cs-sidebar-left');
      const toolbar = document.querySelector('.cs-stage-toolbar');
      if (panel && toolbar) {
        panel.id ||= 'cs-sidebar-left';
        const open = document.createElement('button');
        open.type = 'button';
        open.id = 'cs-btn-mobile-panels';
        open.className = 'cs-btn cs-panels-toggle';
        open.setAttribute('aria-controls', panel.id);
        open.setAttribute('aria-expanded', 'false');
        open.textContent = '☰ ' + t({ en: 'Panels', es: 'Paneles', da: 'Paneler' });
        open.addEventListener('click', () => this.setMobilePanels(true));
        toolbar.prepend(open);
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'cs-btn cs-panels-close';
        close.textContent = '✕ ' + t({ en: 'Close', es: 'Cerrar', da: 'Luk' });
        close.addEventListener('click', () => this.setMobilePanels(false));
        panel.prepend(close);
        panel.addEventListener('keydown', event => {
          if (event.key === 'Escape' && panel.classList.contains('mobile-open')) this.setMobilePanels(false);
        });
        this.dom.btnMobilePanels = open;
        this.dom.btnClosePanels = close;
      }

      // Undo / redo shortcuts. Text fields and dialogs keep their own.
      document.addEventListener('keydown', event => {
        if (!(event.ctrlKey || event.metaKey) || event.altKey || event.defaultPrevented) return;
        const target = event.target;
        if (target.closest?.('input, textarea, select, dialog, [contenteditable=""], [contenteditable="true"]')) return;
        if (document.querySelector('dialog[open]')) return;
        const key = event.key.toLowerCase();
        if (key === 'z' && !event.shiftKey) { event.preventDefault(); this.undo(); }
        else if (key === 'y' || (key === 'z' && event.shiftKey)) { event.preventDefault(); this.redo(); }
      });

      // Empty state shown over the canvas when a mode has nothing to display.
      const viewport = document.querySelector('.cs-viewport');
      if (viewport) {
        const box = document.createElement('div');
        box.className = 'cs-empty-state';
        box.hidden = true;
        const title = document.createElement('strong');
        const text = document.createElement('p');
        const action = document.createElement('button');
        action.type = 'button';
        action.className = 'cs-btn cs-btn-primary';
        box.append(title, text, action);
        viewport.append(box);
        this.dom.emptyState = { box, title, text, action };
      }
    }

    updateEmptyState() {
      const view = this.dom.emptyState;
      if (!view) return;
      let copy = null;
      if (this.currentMode === '3d') {
        copy = {
          title: { en: 'Add a 3D model', es: 'Añade un modelo 3D', da: 'Tilføj en 3D-model' },
          text: { en: '3D models (.glb or .gltf) are placed in a video shot. Open the Shot gallery, pick a shot with media and import your model there.',
            es: 'Los modelos 3D (.glb o .gltf) se colocan en una toma de vídeo. Abre la galería de planos, elige un plano con medios e importa ahí tu modelo.',
            da: '3D-modeller (.glb eller .gltf) placeres i en videoscene. Åbn klipgalleriet, vælg et klip med medier, og importér modellen der.' },
          action: { en: 'Open Shot gallery', es: 'Abrir galería de planos', da: 'Åbn klipgalleriet' },
          run: () => {
            this.dom.modeSelect.value = 'video';
            this.switchMode('video');
            document.getElementById('cs-shot-gallery-open')?.click();
          }
        };
      } else if (this.currentMode === 'business-card' && this.graphics.layers.length === 0) {
        copy = this.activeCardSide === 'back' ? {
          title: { en: 'The back of your card is empty', es: 'El dorso de la tarjeta está vacío', da: 'Bagsiden af kortet er tom' },
          text: { en: 'Enter your name in the vCard details, then add a scannable QR code.',
            es: 'Escribe tu nombre en los datos vCard y luego añade un código QR escaneable.',
            da: 'Skriv dit navn i vCard-oplysningerne, og tilføj derefter en QR-kode, der kan scannes.' },
          action: { en: 'Add QR code', es: 'Añadir código QR', da: 'Tilføj QR-kode' },
          run: () => this.addQrLayer()
        } : {
          title: { en: 'The front of your card is empty', es: 'El frente de la tarjeta está vacío', da: 'Forsiden af kortet er tom' },
          text: { en: 'Add your name, role or company, then drag the text into place.',
            es: 'Añade tu nombre, cargo o empresa y arrastra el texto a su sitio.',
            da: 'Tilføj dit navn, din titel eller virksomhed, og træk teksten på plads.' },
          action: { en: 'Add text', es: 'Añadir texto', da: 'Tilføj tekst' },
          run: () => this.addTextLayer()
        };
      }
      view.box.hidden = !copy;
      if (!copy) return;
      view.title.textContent = t(copy.title);
      view.text.textContent = t(copy.text);
      view.action.textContent = t(copy.action);
      view.action.onclick = copy.run;
    }

    setMobileInspector(open) {
      this.dom.sidebarRight?.classList.toggle('mobile-open', open);
      this.dom.btnMobileInspector?.setAttribute('aria-expanded', String(open));
      const focusTarget = open ? this.dom.btnCloseInspector : this.dom.btnMobileInspector;
      focusTarget?.focus();
    }

    bindInspectorEvents() {
      const updateSelected = (key, val) => {
        const layer = this.getSelectedLayer();
        if (!layer) return;
        if (key === 'content') {
          if (layer.type==='qr') {
            try {
              layer.matrix = this.qrEngine.generateQrSvg(val,{size:180}).matrix;
            } catch {
              this.dom.propContent.value = layer.content ?? '';
              return;
            }
          }
          layer.content = val;
        } else if (key === 'fontSize') layer.fontSize = parseInt(val, 10) || 32;
        else if (key === 'fill') layer.fill = val;
        else if (key === 'x') layer.transform.x = parseFloat(val) || 0;
        else if (key === 'y') layer.transform.y = parseFloat(val) || 0;
        else if (key === 'width') layer.width = parseFloat(val) || 100;
        else if (key === 'height') layer.height = parseFloat(val) || 50;
        this.render();
      };

      if (this.dom.propContent) {
        this.dom.propContent.addEventListener('input', (e) => updateSelected('content', e.target.value));
      }
      if (this.dom.propFontSize) {
        this.dom.propFontSize.addEventListener('input', (e) => updateSelected('fontSize', e.target.value));
      }
      if (this.dom.propFill) {
        this.dom.propFill.addEventListener('input', (e) => updateSelected('fill', e.target.value));
      }
      if (this.dom.propX) {
        this.dom.propX.addEventListener('input', (e) => updateSelected('x', e.target.value));
      }
      if (this.dom.propY) {
        this.dom.propY.addEventListener('input', (e) => updateSelected('y', e.target.value));
      }
      if (this.dom.propWidth) {
        this.dom.propWidth.addEventListener('input', (e) => updateSelected('width', e.target.value));
      }
      if (this.dom.propHeight) {
        this.dom.propHeight.addEventListener('input', (e) => updateSelected('height', e.target.value));
      }
    }

    bindCanvasMouseEvents() {
      if (!this.dom.canvas) return;
      let isDragging = false;
      let startX = 0, startY = 0;
      let initialLayerX = 0, initialLayerY = 0;

      this.dom.canvas.addEventListener('mousedown', (e) => {
        if (this.currentMode === 'video' && this.project.shots?.length) return;
        const rect = this.dom.canvas.getBoundingClientRect();
        const mouseX = (e.clientX - rect.left) * (this.graphics.width / rect.width);
        const mouseY = (e.clientY - rect.top) * (this.graphics.height / rect.height);

        // Hit test layers in reverse order (topmost first)
        const hit = [...this.graphics.layers].reverse().find(l => {
          if (!l.visible) return false;
          const x = l.transform ? l.transform.x : 0;
          const y = l.transform ? l.transform.y : 0;
          const w = l.width || 200;
          const h = l.height || 100;
          return mouseX >= x && mouseX <= x + w && mouseY >= y && mouseY <= y + h;
        });

        if (hit) {
          this.selectLayer(hit.id);
          isDragging = true;
          startX = mouseX;
          startY = mouseY;
          initialLayerX = hit.transform.x;
          initialLayerY = hit.transform.y;
        } else {
          this.selectLayer(null);
        }
      });

      window.addEventListener('mousemove', (e) => {
        if (!isDragging || !this.selectedLayerId) return;
        const rect = this.dom.canvas.getBoundingClientRect();
        const mouseX = (e.clientX - rect.left) * (this.graphics.width / rect.width);
        const mouseY = (e.clientY - rect.top) * (this.graphics.height / rect.height);

        const dx = mouseX - startX;
        const dy = mouseY - startY;
        const layer = this.getSelectedLayer();
        if (layer) {
          layer.transform.x = Math.round(initialLayerX + dx);
          layer.transform.y = Math.round(initialLayerY + dy);
          this.updateInspectorValues();
          this.render();
        }
      });

      window.addEventListener('mouseup', () => {
        isDragging = false;
      });
    }

    initDefaultLayers() {
      // Add default background
      this.graphics.addLayer({
        id: 'layer-bg',
        name: 'Background',
        type: 'shape',
        shapeType: 'rect',
        fill: '#1e293b',
        width: 1280,
        height: 720,
        transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotationDeg: 0 }
      });

      // Add default title text
      this.graphics.addLayer({
        id: 'layer-title',
        name: 'Main Title',
        type: 'text',
        content: 'Creative Studio',
        fontSize: 64,
        fontWeight: 700,
        fill: '#ffffff',
        width: 600,
        height: 80,
        transform: { x: 100, y: 150, scaleX: 1, scaleY: 1, rotationDeg: 0 }
      });

      // Add default badge shape
      this.graphics.addLayer({
        id: 'layer-badge',
        name: 'Accent Pill',
        type: 'shape',
        shapeType: 'rect',
        fill: '#b5412b',
        width: 180,
        height: 36,
        borderRadius: 18,
        transform: { x: 100, y: 90, scaleX: 1, scaleY: 1, rotationDeg: 0 }
      });

      // Add subtitle text
      this.graphics.addLayer({
        id: 'layer-sub',
        name: 'Subtitle',
        type: 'text',
        content: 'High-performance client-side creative engine',
        fontSize: 24,
        fontWeight: 400,
        fill: '#94a3b8',
        width: 600,
        height: 40,
        transform: { x: 100, y: 240, scaleX: 1, scaleY: 1, rotationDeg: 0 }
      });

      this.selectLayer('layer-title');
    }

    initCinematicSequence(directionKey = 'cinematic-saas') {
      if (!window.CreativeDirector) return;

      // Save deep copy of current sequence state before switching
      if (this.project && this.project.visualDirection && this.project.shots) {
        this.cachedDirectionProjects[this.project.visualDirection] = {
          title: this.project.title,
          visualDirection: this.project.visualDirection,
          totalFrames: this.project.totalFrames,
          fps: this.project.fps,
          durationSeconds: this.project.durationSeconds,
          canvas: Object.assign({}, this.project.canvas),
          shots: this.project.shots.map(s => new window.ReferenceShot(s)),
          audioClips: this.project.audioClips,
          transitions: this.project.transitions
        };
      }

      let cached = this.cachedDirectionProjects[directionKey];
      let seq;
      if (cached) {
        seq = {
          title: cached.title,
          visualDirection: cached.visualDirection,
          totalFrames: cached.totalFrames,
          fps: cached.fps,
          durationSeconds: cached.durationSeconds,
          canvas: Object.assign({}, cached.canvas),
          shots: cached.shots.map(s => new window.ReferenceShot(s)),
          audioClips: cached.audioClips,
          transitions: cached.transitions
        };
      } else {
        if (directionKey === 'shot-gallery') {
          seq = { title: this.shotGallery.tr('newSequence'), totalFrames: 1, fps: 30, durationSeconds: 1 / 30,
            canvas: { width: 1280, height: 720, fpsNumerator: 30, fpsDenominator: 1, background: '#102622' },
            shots: [], audioClips: [], transitions: [] };
        } else if (directionKey === 'transition-story') {
          seq = window.StudioTransitionStory.create(this.project.locale.slice(0, 2));
        } else if (directionKey === 'motion-showreel') {
          seq = window.StudioMotionShowreel.create(this.project.locale);
        } else if (directionKey === 'character-comedy') {
          seq = window.CreativeDirector.createParrotComedyPilot();
        } else if (directionKey === 'minimal-suspense') {
          seq = window.CreativeDirector.createMinimalSuspensePilot();
        } else {
          seq = window.CreativeDirector.createMasterSaaSSequence();
        }
        this.cachedDirectionProjects[directionKey] = {
          title: seq.title,
          visualDirection: directionKey,
          totalFrames: seq.totalFrames,
          fps: seq.fps,
          durationSeconds: seq.durationSeconds,
          canvas: Object.assign({}, seq.canvas),
          shots: seq.shots.map(s => new window.ReferenceShot(s)),
          audioClips: seq.audioClips,
          transitions: seq.transitions
        };
      }

      this.project.title = seq.title;
      this.project.kind = 'cinematic';
      this.project.visualDirection = directionKey;
      this.project.renderMode = this.renderMode || 'production';
      this.project.totalFrames = seq.totalFrames;
      this.project.fps = seq.fps;
      this.project.durationSeconds = seq.durationSeconds;
      this.project.canvas = Object.assign({}, seq.canvas);
      this.project.shots = seq.shots;
      this.project.audioClips = seq.audioClips;
      this.project.transitions = seq.transitions;
      this.transitionEditor?.restore().then(() => this.render()).catch(error => this.motionEditor?.showError(error));
      this.prepareMotionAssets();

      this.totalFrames = seq.totalFrames;
      this.fps = seq.fps;
      this.currentFrame = 0;
      this.activeShotIndex = 0;

      if (this.dom.titleInput) this.dom.titleInput.value = seq.title;
      if (this.dom.timelineScrubber) {
        this.dom.timelineScrubber.max = this.totalFrames - 1;
        this.dom.timelineScrubber.value = 0;
      }
      if (this.dom.directionSelect) {
        this.dom.directionSelect.value = directionKey;
      }
      if (this.dom.renderModeSelect) {
        this.dom.renderModeSelect.value = this.renderMode;
      }

      this.updateShotSelectOptions();
      this.updateShotInspectorUI();
      this.updateShotsListUI();
      this.updateTimelineTracks();
      this.seekFrame(0);
    }

    hasParrotMotion() {
      return this.project.shots?.some(shot => shot.customData?.motion?.puppet === 'parrot' ||
        window.StudioShotComposition?.dataFor(shot)?.sceneActions?.objects.some(item=>item.kind==='actor'));
    }

    prepareMotionAssets() {
      if (this.hasParrotMotion()) {
        window.StudioPuppet.prepare(this.assetBlobs.get(window.StudioPuppet.asset.id)).then(() => this.render()).catch(error => this.motionEditor?.showError(error));
      }
    }

    switchArtDirection(directionKey) {
      this.initCinematicSequence(directionKey);
      this.render();
    }

    switchRenderMode(mode) {
      this.renderMode = mode;
      this.project.renderMode = mode;
      this.render();
    }

    selectShot(shotIndex) {
      if (!this.project.shots || !this.project.shots[shotIndex]) return;
      this.activeShotIndex = shotIndex;
      const shot = this.project.shots[shotIndex];
      this.updateShotInspectorUI();
      this.updateShotsListUI();
      this.updateTimelineTracks();
      this.seekFrame(shot.startFrame, { preserveShot: true });
    }

    updateActiveShot(field, value) {
      if (!this.project.shots || !this.project.shots[this.activeShotIndex]) return;
      const shot = this.project.shots[this.activeShotIndex];
      const composition = window.StudioShotComposition?.dataFor(shot);
      if (composition && (field === 'headline' || field === 'subhead')) {
        const key = field === 'headline' ? 'title' : 'caption';
        const node = composition.children.find(child => child.id === key);
        this.shotGallery.updateText(shot, node, value);
        const input = this.shotGallery.host.querySelector('[data-field="' + key + '"]');
        if (input) input.value = node.value;
      } else {
        if (composition && field === 'durationFrames') value = composition.durationFrames = Math.max(1,
          Math.min(18000, value), (composition.sceneActions?.cues?.[0]?.frame ?? -1)+1,
          ...((composition.sceneActions?.objects || []).map(item=>item.contact?.required ? item.contact.end+1 : 1)));
        shot[field] = value;
      }

      if (field === 'durationFrames') {
        this.retimeTransitions();
        this.updateShotSelectOptions();
        this.updateTimelineTracks();
        this.typographyEditor?.sync();
      }

      this.updateShotsListUI();
      this.render();
      this.scheduleAutosave();
    }

    retimeTransitions() {
      for (const clip of this.project.audioClips || []) {
        if (!['gallery-chirp', 'gallery-reveal'].includes(clip.clipId)) continue;
        const shot = this.project.shots.find(item => item.id === clip.shotId);
        if (shot) clip.offsetFrames = Math.round((shot.durationFrames - 1) * (clip.clipId === 'gallery-chirp' ? .22 : .24));
      }
      this.totalFrames = window.StudioTransitionEngine.schedule(this.project);
      this.syncLayoutSoundtrack();
      this.currentFrame = Math.max(0, Math.min(this.currentFrame, this.totalFrames - 1));
      if (this.dom.timelineScrubber) {
        this.dom.timelineScrubber.max = Math.max(0, this.totalFrames - 1);
        this.dom.timelineScrubber.value = this.currentFrame;
      }
      this.updateFrameDisplay();
    }

    moveShot(fromIndex, toIndex) {
      if (!this.project.shots || !Array.isArray(this.project.shots)) return false;
      const count = this.project.shots.length;
      if (fromIndex < 0 || fromIndex >= count) return false;
      if (toIndex < 0 || toIndex >= count) return false;
      if (fromIndex === toIndex) return false;

      // Move complete shot object
      const movedShot = this.project.shots.splice(fromIndex, 1)[0];
      this.project.shots.splice(toIndex, 0, movedShot);

      this.retimeTransitions();

      // Sync activeShotIndex to new index of moved shot
      this.activeShotIndex = toIndex;

      // Update cached direction project if exists
      if (this.cachedDirectionProjects && this.project.visualDirection) {
        this.cachedDirectionProjects[this.project.visualDirection] = {
          title: this.project.title,
          visualDirection: this.project.visualDirection,
          totalFrames: this.project.totalFrames,
          fps: this.project.fps,
          durationSeconds: this.project.durationSeconds,
          canvas: Object.assign({}, this.project.canvas),
          shots: this.project.shots.map(s => new window.ReferenceShot(s)),
          audioClips: this.project.audioClips,
          transitions: this.project.transitions
        };
      }

      // Refresh UI components
      this.updateShotSelectOptions();
      this.updateShotInspectorUI();
      this.updateShotsListUI();
      this.updateTimelineTracks();

      // Seek playhead to start of moved shot and render preview
      const targetShot = this.project.shots[toIndex];
      this.seekFrame(targetShot ? targetShot.startFrame : 0);
      this.render();
      return true;
    }

    updateShotSelectOptions() {
      if (!this.dom.shotSelect || !this.project.shots) return;
      this.dom.shotSelect.innerHTML = '';
      this.project.shots.forEach((s, idx) => {
        const opt = document.createElement('option');
        opt.value = idx;
        opt.textContent = `${shotLabel(s, idx)} (${s.durationFrames}f)`;
        if (idx === this.activeShotIndex) opt.selected = true;
        this.dom.shotSelect.appendChild(opt);
      });
    }

    updateShotInspectorUI() {
      this.shotGallery?.sync();
      if (!this.project.shots || !this.project.shots[this.activeShotIndex]) return;
      const shot = this.project.shots[this.activeShotIndex];
      if (this.dom.shotSelect) this.dom.shotSelect.value = this.activeShotIndex;
      const gallery = Boolean(shot.customData?.gallery);
      const compatibility = t({
        en: 'Change gallery colors and artwork in Shot Layers.',
        es: 'Cambia los colores y las ilustraciones en Capas del plano.',
        da: 'Redigér farver og illustrationer i Kliplag.'
      });
      for (const control of [this.dom.shotAccent, this.dom.shotMotifSelect, this.dom.brandModeSelect]) {
        if (!control) continue;
        control.disabled = gallery;
        control.title = gallery ? compatibility : '';
      }
      if (this.dom.shotHeadline) this.dom.shotHeadline.value = shot.headline || '';
      if (this.dom.shotSubhead) this.dom.shotSubhead.value = shot.subhead || '';
      if (this.dom.shotAccent) this.dom.shotAccent.value = shot.accentColor || '#38bdf8';
      if (this.dom.shotDuration) this.dom.shotDuration.value = shot.durationFrames || 90;
      if (this.dom.shotMotifSelect) this.dom.shotMotifSelect.value = shot.motif || 'default';
      if (this.dom.brandModeSelect) {
        this.dom.brandModeSelect.value = (shot.motif === 'unbranded-conclusion' || this.project.brandMode === 'unbranded')
          ? 'unbranded'
          : 'branded';
      }
      if (this.dom.btnShotMoveUp) {
        const canMoveUp = this.activeShotIndex > 0;
        this.dom.btnShotMoveUp.disabled = !canMoveUp;
        this.dom.btnShotMoveUp.style.opacity = canMoveUp ? '1' : '0.4';
        this.dom.btnShotMoveUp.style.cursor = canMoveUp ? 'pointer' : 'not-allowed';
      }
      if (this.dom.btnShotMoveDown) {
        const canMoveDown = this.project.shots && this.activeShotIndex < (this.project.shots.length - 1);
        this.dom.btnShotMoveDown.disabled = !canMoveDown;
        this.dom.btnShotMoveDown.style.opacity = canMoveDown ? '1' : '0.4';
        this.dom.btnShotMoveDown.style.cursor = canMoveDown ? 'pointer' : 'not-allowed';
      }
      this.typographyEditor?.sync();
      this.motionEditor?.sync();
      this.checkActiveShotSuitability();
    }

    checkActiveShotSuitability() {
      if (!this.project.shots || !this.project.shots[this.activeShotIndex]) return;
      const shot = this.project.shots[this.activeShotIndex];
      const evalResult = (window.ReferenceShot && window.ReferenceShot.evaluateSuitability)
        ? window.ReferenceShot.evaluateSuitability(shot)
        : { suitable: true };

      if (this.dom.shotSuitabilityAlert) {
        if (!evalResult.suitable) {
          this.dom.shotSuitabilityAlert.style.display = 'block';
          if (this.dom.shotSuitabilityMsg) {
            this.dom.shotSuitabilityMsg.textContent = shotMismatchMessage(this.activeShotIndex + 1);
          }
        } else {
          this.dom.shotSuitabilityAlert.style.display = 'none';
        }
      }
    }

    updateShotsListUI() {
      if (!this.dom.shotsList || !this.project.shots) return;
      this.dom.shotsList.innerHTML = '';
      const countBadge = document.getElementById('cs-shots-count-badge');
      if (countBadge) {
        const unit = t({ en: 'Shots', es: 'Tomas', da: 'Scener' });
        countBadge.textContent = this.project.shots.length + ' ' + unit;
      }
      const totalCount = this.project.shots.length;
      this.project.shots.forEach((s, idx) => {
        const item = document.createElement('div');
        item.className = 'cs-shot-item' + (idx === this.activeShotIndex ? ' active' : '');
        item.style.position = 'relative';
        item.innerHTML = `
          <button type="button" class="cs-shot-select-btn">
            <span class="cs-shot-title" data-shot-title></span>
            <span class="cs-shot-headline" data-shot-headline></span>
          </button>
          <div class="cs-shot-meta">
            <span class="cs-badge">${Number(s.durationFrames)}f</span>
            <button type="button" class="cs-btn cs-btn-icon cs-shot-move-up-item" data-index="${idx}" ${idx === 0 ? 'disabled' : ''}>▲</button>
            <button type="button" class="cs-btn cs-btn-icon cs-shot-move-down-item" data-index="${idx}" ${idx === totalCount - 1 ? 'disabled' : ''}>▼</button>
          </div>
        `;
        const moveUpLabel = t({ en: 'Move shot up', es: 'Subir toma', da: 'Flyt scene op' });
        const moveDownLabel = t({ en: 'Move shot down', es: 'Bajar toma', da: 'Flyt scene ned' });
        for (const [selector, label] of [['.cs-shot-move-up-item', moveUpLabel], ['.cs-shot-move-down-item', moveDownLabel]]) {
          const control = item.querySelector(selector);
          control.title = label;
          control.setAttribute('aria-label', label + ' (' + shotLabel(s, idx) + ')');
        }
        if (idx === this.activeShotIndex) item.querySelector('.cs-shot-select-btn').setAttribute('aria-current', 'true');

        item.querySelector('[data-shot-title]').textContent = shotLabel(s, idx);
        item.querySelector('[data-shot-headline]').textContent = s.headline || '';
        item.addEventListener('click', (e) => {
          if (e.target.closest('.cs-shot-move-up-item') || e.target.closest('.cs-shot-move-down-item')) return;
          this.selectShot(idx);
        });

        const btnUp = item.querySelector('.cs-shot-move-up-item');
        if (btnUp && idx > 0) {
          btnUp.addEventListener('click', (e) => {
            e.stopPropagation();
            this.moveShot(idx, idx - 1);
          });
        }

        const btnDown = item.querySelector('.cs-shot-move-down-item');
        if (btnDown && idx < totalCount - 1) {
          btnDown.addEventListener('click', (e) => {
            e.stopPropagation();
            this.moveShot(idx, idx + 1);
          });
        }

        this.dom.shotsList.appendChild(item);
      });
    }

    updateTimelineTracks(syncTransitionEditor = true) {
      if (!this.dom.timelineVideoTrack || !this.project.shots) return;
      this.dom.timelineVideoTrack.innerHTML = '';
      const totalF = this.totalFrames || 720;
      this.project.shots.forEach((s, idx) => {
        const block = document.createElement('div');
        block.className = 'cs-shot-block' + (idx === this.activeShotIndex ? ' active' : '');
        const pct = ((s.durationFrames / totalF) * 100).toFixed(2);
        block.style.width = `${pct}%`;
        if (Array.isArray(this.project.transitions)) {
          block.style.position = 'absolute';
          block.style.left = 100 * s.startFrame / totalF + '%';
          if (idx % 2 === 1) block.style.top = '17px';
          block.style.height = '19px';
          const join = window.StudioTransitionEngine.between(this.project, this.project.shots[idx - 1], s);
          if (join && join.type !== 'cut') {
            const marker = document.createElement('button');
            marker.type = 'button';
            marker.className = 'cs-transition-marker';
            marker.textContent = this.transitionEditor.label(join.type);
            marker.title = join.beat || marker.textContent;
            marker.style.left = 100 * s.startFrame / totalF + '%';
            marker.addEventListener('click', () => {
              this.transitionEditor.index = idx;
              this.transitionEditor.host.open = true;
              this.transitionEditor.sync();
              this.seekFrame(s.startFrame, { preserveShot: true });
            });
            this.dom.timelineVideoTrack.appendChild(marker);
          }
        }
        block.title = `${shotLabel(s, idx)} (${s.durationFrames}f)`;
        block.innerHTML = `
          <span class="cs-shot-block-label" data-shot-title></span>
          <span style="font-size:9px;opacity:0.8;">${Number(s.durationFrames)}f</span>
        `;
        block.querySelector('[data-shot-title]').textContent = shotLabel(s, idx);
        block.addEventListener('click', (e) => {
          e.stopPropagation();
          this.selectShot(idx);
        });
        block.setAttribute('role', 'button');
        block.tabIndex = 0;
        block.addEventListener('keydown', (e) => {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          e.preventDefault();
          this.selectShot(idx);
          this.dom.timelineVideoTrack.querySelectorAll('.cs-shot-block')[idx]?.focus();
        });
        this.dom.timelineVideoTrack.appendChild(block);
      });
      this.updateMotionTimeline(totalF);
      if (syncTransitionEditor) this.transitionEditor?.sync();
    }

    updateMotionTimeline(totalFrames) {
      const captionTrack = document.getElementById('cs-motion-caption-track');
      const audioTrack = document.getElementById('cs-motion-audio-track');
      if (!captionTrack || !audioTrack) return;
      const visible = Array.isArray(this.project.transitions) || this.project.shots.some(shot => shot.customData?.motion?.version === 1 || shot.customData?.gallery);
      captionTrack.hidden = audioTrack.hidden = !visible;
      audioTrack.parentElement.querySelector('.cs-legacy-audio-track').hidden = visible;
      if (!visible) return;
      captionTrack.replaceChildren();
      audioTrack.replaceChildren();
      const blocks = (host, label, start, duration, cue = false) => {
        const block = document.createElement('button');
        block.type = 'button';
        block.className = cue ? 'cs-clip cs-motion-clip cs-gallery-audio-cue' : 'cs-clip cs-motion-clip';
        block.style.left = 100 * start / totalFrames + '%';
        block.style.width = 100 * Math.max(0, Math.min(duration, totalFrames - start)) / totalFrames + '%';
        block.textContent = block.title = label;
        block.addEventListener('click', () => this.seekFrame(Math.min(totalFrames - 1, Math.round(start))));
        host.append(block);
      };
      for (const shot of this.project.shots) {
        if (!shot.subhead) continue;
        const caption = shot.customData?.typography?.caption ?? shot.customData?.captionWindow;
        const start = Math.max(0, caption?.startFrame || 0);
        const end = Math.min(shot.durationFrames, caption?.endFrame || shot.durationFrames);
        blocks(captionTrack, shot.subhead, shot.startFrame + start, Math.max(1, end - start));
      }
      for (const clip of this.project.audioClips || []) {
        const names = {
          inbox: ['Inbox music', 'Música del buzón', 'Indboksmusik'],
          delivery: ['Delivery music', 'Música del envío', 'Leveringsmusik'],
          'gallery-chirp': ['Reaction chirp', 'Gorjeo de reacción', 'Reaktionskvidder'],
          'gallery-reveal': ['Reveal cue', 'Sonido de revelación', 'Afsløringslyd'],
          'gallery-instrumental': ['Instrumental backing', 'Música instrumental', 'Instrumental baggrundsmusik'],
          hall: ['Hall ambience', 'Ambiente del pasillo', 'Gangens baggrundslyd'],
          'prop-hit': ['Envelope impact', 'Golpe del sobre', 'Kuvertslag'],
          'door-hit': ['Door impact', 'Golpe de puerta', 'Dørslag']
        };
        const language = Math.max(0, ['en', 'es', 'da'].indexOf(this.project.locale));
        blocks(audioTrack, names[clip.clipId]?.[language] || clip.clipId, clip.startSample * this.fps / 48000,
          clip.durationSamples * this.fps / 48000, Boolean(clip.shotId && clip.clipId?.startsWith('gallery-')));
      }
    }

    render() {
      if (!this.dom.ctx || !this.dom.canvas) return;

      this.updateEmptyState();
      const cinematic = this.currentMode === 'video' && window.CreativeDirector?.isCreativeProject(this.project);
      const { width, height } = cinematic ? this.project.canvas : this.graphics;

      // Match canvas internal resolution to current project geometry
      if (this.dom.canvas.width !== width) {
        this.dom.canvas.width = width;
      }
      if (this.dom.canvas.height !== height) {
        this.dom.canvas.height = height;
      }

      // Check if project is a Cinematic sequence
      if (cinematic) {
        const project = this.project;
        const frame = this.currentFrame;
        if (!this.renderAdapter.isRendering && !this.pendingMediaPreview) {
          const media = window.StudioShotComposition?.frameTasks(project,frame,this.fps,Boolean(this.motionEditor?.reduced));
          if (media) {
            this.pendingMediaPreview = media;
            media.then(() => {
              this.pendingMediaPreview = null;
              if (this.project === project) this.render();
            }, error => {
              this.pendingMediaPreview = null;
              if (error.name === 'AbortError') {
                if (this.project === project) this.render();
              } else {
                this.motionEditor?.showError(error);
              }
            });
          }
        }
        const resolved = window.CreativeDirector.renderFrame(
          this.dom.ctx,
          this.project,
          this.currentFrame,
          this.totalFrames,
          width,
          height,
          { mode: this.renderMode || 'production', reducedMotionPreview: this.motionEditor?.reduced,
            inspectorShotId: this.project.shots[this.activeShotIndex]?.id }
        );
        this.layoutEditor?.afterRender(resolved);
        this.motionEditor?.afterRender(resolved);
        this.shotGallery?.afterRender(resolved);
        return;
      }

      this.motionEditor?.afterRender();

      // 1. Draw graphic layers
      this.graphics.renderToCanvas(this.dom.ctx);

      // 2. Draw selection bounding box and handles
      const selected = this.getSelectedLayer();
      if (selected && selected.visible !== false) {
        const ctx = this.dom.ctx;
        ctx.save();
        const t = selected.transform || { x: 0, y: 0 };
        const w = selected.width || 200;
        const h = selected.height || 100;
        ctx.strokeStyle = '#3b82f6';
        ctx.lineWidth = 2;
        ctx.strokeRect(t.x, t.y, w, h);

        // Corner handles
        ctx.fillStyle = '#ffffff';
        const handleSize = 8;
        const corners = [
          [t.x, t.y],
          [t.x + w, t.y],
          [t.x, t.y + h],
          [t.x + w, t.y + h]
        ];
        for (const [cx, cy] of corners) {
          ctx.fillRect(cx - handleSize / 2, cy - handleSize / 2, handleSize, handleSize);
          ctx.strokeRect(cx - handleSize / 2, cy - handleSize / 2, handleSize, handleSize);
        }
        ctx.restore();
      }

      this.layoutEditor?.fit();
      this.dom.canvas.classList.remove('cs-layout-draggable');
      this.updateLayersListUI();
    }

    selectLayer(id) {
      this.selectedLayerId = id;
      this.graphics.selectedLayerIds.clear();
      if (id) this.graphics.selectedLayerIds.add(id);
      this.updateInspectorValues();
      this.render();
    }

    getSelectedLayer() {
      return this.graphics.getLayer(this.selectedLayerId);
    }

    updateInspectorValues() {
      const layer = this.getSelectedLayer();
      if (!layer) return;

      if (this.dom.propContent) this.dom.propContent.value = layer.content || '';
      if (this.dom.propFontSize) this.dom.propFontSize.value = layer.fontSize || 32;
      if (this.dom.propFill) this.dom.propFill.value = layer.fill || '#ffffff';
      if (this.dom.propX) this.dom.propX.value = layer.transform ? layer.transform.x : 0;
      if (this.dom.propY) this.dom.propY.value = layer.transform ? layer.transform.y : 0;
      if (this.dom.propWidth) this.dom.propWidth.value = layer.width || 200;
      if (this.dom.propHeight) this.dom.propHeight.value = layer.height || 100;
    }

    updateLayersListUI() {
      if (!this.dom.layersList) return;
      this.dom.layersList.innerHTML = '';

      // Display in reverse order (top layers at top of list)
      [...this.graphics.layers].reverse().forEach(layer => {
        const item = document.createElement('div');
        item.className = 'cs-layer-item' + (layer.id === this.selectedLayerId ? ' active' : '');
        item.innerHTML = `
          <span style="font-weight: 500">${layer.name || layer.id}</span>
          <div class="cs-layer-controls">
            <button class="cs-btn cs-btn-icon" data-action="toggle-vis" title="Visibility">${layer.visible === false ? '👁️‍🗨️' : '👁️'}</button>
            <button class="cs-btn cs-btn-icon" data-action="delete" title="Delete">🗑️</button>
          </div>
        `;

        item.addEventListener('click', (e) => {
          if (e.target.closest('button')) return;
          this.selectLayer(layer.id);
        });

        const btnVis = item.querySelector('[data-action="toggle-vis"]');
        if (btnVis) {
          btnVis.addEventListener('click', () => {
            layer.visible = layer.visible === false ? true : false;
            this.render();
          });
        }

        const btnDel = item.querySelector('[data-action="delete"]');
        if (btnDel) btnDel.addEventListener('click', () => this.deleteLayer(layer.id));

        this.dom.layersList.appendChild(item);
      });
    }

    addTextLayer() {
      const count = this.graphics.layers.filter(l => l.type === 'text').length + 1;
      const layer = {
        id: 'layer-text-' + Date.now(),
        name: `Text ${count}`,
        type: 'text',
        content: `Editable Text ${count}`,
        fontSize: 40,
        fontWeight: 600,
        fill: this.currentMode === 'business-card' ? '#111827' : '#ffffff',
        width: 320,
        height: 60,
        transform: { x: 120 + count * 20, y: 120 + count * 20, scaleX: 1, scaleY: 1, rotationDeg: 0 }
      };
      this.graphics.addLayer(layer);
      if (this.commands) {
        this.commands.execute({
          name: 'ADD_TEXT_LAYER',
          execute: () => {
            if (!this.graphics.getLayer(layer.id)) this.graphics.addLayer(layer);
            this.selectLayer(layer.id);
          },
          undo: () => {
            this.graphics.removeLayer(layer.id);
            if (this.selectedLayerId === layer.id) this.selectedLayerId = null;
          }
        });
      }
      this.selectLayer(layer.id);
    }

    addShapeLayer() {
      const count = this.graphics.layers.filter(l => l.type === 'shape').length + 1;
      const layer = {
        id: 'layer-shape-' + Date.now(),
        name: `Shape ${count}`,
        type: 'shape',
        shapeType: 'rect',
        fill: '#3b82f6',
        width: 200,
        height: 120,
        transform: { x: 150 + count * 20, y: 150 + count * 20, scaleX: 1, scaleY: 1, rotationDeg: 0 }
      };
      this.graphics.addLayer(layer);
      if (this.commands) {
        this.commands.execute({
          name: 'ADD_SHAPE_LAYER',
          execute: () => {
            if (!this.graphics.getLayer(layer.id)) this.graphics.addLayer(layer);
            this.selectLayer(layer.id);
          },
          undo: () => {
            this.graphics.removeLayer(layer.id);
            if (this.selectedLayerId === layer.id) this.selectedLayerId = null;
          }
        });
      }
      this.selectLayer(layer.id);
    }

    addImageLayer() {
      const count = this.graphics.layers.filter(l => l.type === 'image').length + 1;
      const layer = {
        id: 'layer-img-' + Date.now(),
        name: `Image ${count}`,
        type: 'image',
        width: 300,
        height: 200,
        transform: { x: 180, y: 180, scaleX: 1, scaleY: 1, rotationDeg: 0 }
      };
      this.graphics.addLayer(layer);
      if (this.commands) {
        this.commands.execute({
          name: 'ADD_IMAGE_LAYER',
          execute: () => {
            if (!this.graphics.getLayer(layer.id)) this.graphics.addLayer(layer);
            this.selectLayer(layer.id);
          },
          undo: () => {
            this.graphics.removeLayer(layer.id);
            if (this.selectedLayerId === layer.id) this.selectedLayerId = null;
          }
        });
      }
      this.selectLayer(layer.id);
    }

    addQrLayer() {
      const contact = this.currentMode==='business-card' ? {
        fullName:document.getElementById('cs-vcard-name')?.value.trim(),
        email:document.getElementById('cs-vcard-email')?.value.trim(),
        phone:document.getElementById('cs-vcard-phone')?.value.trim()
      } : {fullName:'Alex Morgan',organization:'AnyConverter Studio',email:'studio@anyconverter.io',
        url:'https://anyconverter.io'};
      if (!contact.fullName) {
        document.getElementById('cs-vcard-name')?.focus();
        return;
      }
      const vcardText = this.qrEngine.formatVcard(contact);
      const qrRes = this.qrEngine.generateQrSvg(vcardText,{size:180});
      const layer = this.graphics.addLayer({
        name:'vCard QR Code',type:'qr',content:vcardText,matrix:qrRes.matrix,
        width:180,height:180,transform:{x:200,y:200,scaleX:1,scaleY:1,rotationDeg:0}
      });
      this.selectLayer(layer.id);
    }

    deleteSelectedLayer() {
      if (!this.selectedLayerId) return;
      this.deleteLayer(this.selectedLayerId);
    }

    deleteLayer(id) {
      // Modes and card sides swap graphics.layers, so keep the list this layer belongs to.
      const layers = this.graphics.layers;
      const index = layers.findIndex(item => item.id === id);
      if (index < 0) return;
      const layer = layers[index];
      const remove = () => {
        const at = layers.indexOf(layer);
        if (at >= 0) layers.splice(at, 1);
        this.graphics.selectedLayerIds.delete(id);
        if (this.selectedLayerId === id) this.selectedLayerId = null;
        this.render();
        this.scheduleAutosave();
      };
      const restore = () => {
        if (!layers.includes(layer)) layers.splice(Math.min(index, layers.length), 0, layer);
        if (layers === this.graphics.layers) this.selectLayer(id);
        else this.render();
        this.scheduleAutosave();
      };
      if (this.commands) this.commands.execute({ name: 'DELETE_LAYER', execute: remove, undo: restore });
      else remove();
    }

    applyPreset(presetKey) {
      if (GraphicsCanvas.PRESETS[presetKey]) {
        this.graphics.setPreset(presetKey);
        if (presetKey==='card-standard-eu' || presetKey==='card-standard-us') {
          this.cardPreset = presetKey;
          this.cardEngine.setSize(presetKey==='card-standard-us'?'us-standard':'eu-standard');
        }
        this.project.canvas.width = this.graphics.width;
        this.project.canvas.height = this.graphics.height;
        this.render();
      }
    }

    switchMode(mode) {
      const previous = this.currentMode;
      if (previous==='business-card' && mode!=='business-card') {
        this.cardEngine.sides[this.activeCardSide].layers = this.graphics.layers;
        this.graphics.layers = this.nonCardLayers ?? [];
        this.selectedLayerId = null;
      }
      this.currentMode = mode;
      this.updateModeUI(mode);
      if (mode === 'business-card') {
        if (previous!=='business-card') {
          this.nonCardLayers = this.graphics.layers;
          this.graphics.layers = this.cardEngine.sides[this.activeCardSide].layers;
          this.selectedLayerId = null;
        }
        const preset = this.cardPreset ?? 'card-standard-eu';
        this.dom.presetSelect.value = preset;
        this.applyPreset(preset);
        this.updateLayersListUI();
      } else if (mode === 'thumbnail') {
        this.applyPreset('youtube-thumbnail');
      } else if (mode === 'video') {
        this.applyPreset('youtube-thumbnail');
      }
      this.render();
      this.scheduleAutosave();
    }

    updateModeUI(mode) {
      const isVideo = (mode === 'video');
      const isCard = (mode === 'business-card');
      const container = document.getElementById('main-content');
      if (container) container.dataset.mode = mode;
      this.dom.btnExportPng?.classList.toggle('cs-btn-primary', !isVideo);
      this.dom.btnExportVideo?.classList.toggle('cs-btn-primary', isVideo);
      if (!isVideo) {
        if (this.isPlaying) this.togglePlayback();
        if (this.dom.tabBtnShots?.classList.contains('active')) {
          document.querySelector('.cs-tab-btn[data-target="tab-layers"]')?.click();
        }
      }
      if (this.shotGallery) this.shotGallery.mobile.hidden = !isVideo;

      if (this.dom.presetContainer) {
        this.dom.presetContainer.style.display = isVideo ? 'none' : 'inline-block';
      }
      if (this.dom.directionSelect) {
        this.dom.directionSelect.style.display = isVideo ? 'inline-block' : 'none';
      }
      if (this.dom.renderModeSelect) {
        this.dom.renderModeSelect.style.display = isVideo ? 'inline-block' : 'none';
      }
      if (this.dom.cardSideToggle) {
        this.dom.cardSideToggle.style.display = isCard ? 'inline-flex' : 'none';
      }
      if (this.dom.inspectorVideoGroup) {
        this.dom.inspectorVideoGroup.style.display = isVideo ? 'block' : 'none';
      }
      if (this.dom.inspectorLayerGroup) {
        this.dom.inspectorLayerGroup.style.display = isVideo ? 'none' : 'block';
      }
      if (this.dom.inspectorVcardGroup) {
        this.dom.inspectorVcardGroup.style.display = isCard ? 'block' : 'none';
      }
    }

    switchCardSide(side) {
      const current = this.cardEngine.sides[this.activeCardSide];
      if (this.currentMode!=='business-card' || !this.cardEngine.sides[side]) return;
      current.layers = this.graphics.layers;
      this.graphics.layers = this.cardEngine.sides[side].layers;
      if (side!==this.activeCardSide && window.CommandEngine) this.commands = new window.CommandEngine(this.project);
      this.activeCardSide = side;
      this.selectedLayerId = null;
      if (this.dom.cardSideFront) this.dom.cardSideFront.classList.toggle('active', side === 'front');
      if (this.dom.cardSideBack) this.dom.cardSideBack.classList.toggle('active', side === 'back');
      this.cardEngine.setActiveSide(side);
      this.selectLayer(null);
      this.updateLayersListUI();
      this.render();
    }

    // --- Export Implementations ---

    async exportPng() {
      try {
        if (this.currentMode === 'video' && window.CreativeDirector?.isCreativeProject(this.project)) {
          if (this.project.shots?.some(shot => shot.customData?.typography?.version === 1)) await window.StudioFonts.prepare();
          if (this.renderAdapter.isRendering) return;
          const project = this.project;
          const frame = this.currentFrame;
          const { width, height } = project.canvas;
          await window.StudioShotComposition?.frameTasks(project, frame, this.fps);
          const output = document.createElement('canvas');
          output.width = width;
          output.height = height;
          window.CreativeDirector.renderFrame(output.getContext('2d'), project, frame,
            this.totalFrames, width, height, { mode: 'production' });
          this.downloadFile(output.toDataURL('image/png'), `${this.project.title || 'studio-export'}.png`);
          return;
        }
        const res = await this.graphics.exportPng({ scale: 1.0 });
        if (res && res.dataUrl) {
          this.downloadFile(res.dataUrl, `${this.project.title || 'studio-export'}.png`);
        }
      } catch (err) {
        console.error('Export PNG failed:', err);
      }
    }

    async exportPdf() {
      try {
        const side = this.currentMode==='business-card' ? this.activeCardSide : 'front';
        this.cardEngine.sides[side].layers = this.graphics.layers;
        const res = await this.cardEngine.exportPdf();
        if (res && res.blob) {
          const url = URL.createObjectURL(res.blob);
          this.downloadFile(url, `${this.project.title || 'business-card'}.pdf`);
        }
      } catch (err) {
        console.error('Export PDF failed:', err);
      }
    }

    exportQr() {
      try {
        const field = id => document.getElementById(id)?.value.trim();
        const fullName = field('cs-vcard-name');
        if (!fullName) {
          if (this.dom.exportStatus) this.dom.exportStatus.textContent = t({
            en: 'Enter your name in the vCard details to export a QR code.',
            es: 'Escribe tu nombre en los datos vCard para exportar un código QR.',
            da: 'Skriv dit navn i vCard-oplysningerne for at eksportere en QR-kode.'
          });
          if (window.matchMedia('(max-width: 1024px)').matches) this.setMobileInspector(true);
          document.getElementById('cs-vcard-name')?.focus();
          return;
        }
        if (this.dom.exportStatus) this.dom.exportStatus.textContent = '';
        const vcard = this.qrEngine.formatVcard({
          fullName, email: field('cs-vcard-email'), phone: field('cs-vcard-phone')
        });
        const res = this.qrEngine.generateQrSvg(vcard, { size: 300 });
        const blob = new Blob([res.svg], { type: 'image/svg+xml' });
        const url = URL.createObjectURL(blob);
        this.downloadFile(url, 'vcard-qr.svg');
      } catch (err) {
        console.error('Export QR failed:', err);
      }
    }

    syncLayoutSoundtrack() {
      if (!this.project.transitions && !this.project.shots?.some(shot => shot.customData?.layout?.version === 1 || shot.customData?.gallery)) return;
      const builtinThemes = new Map([
        ['saas-master-audio', 'saas'], ['gallery-instrumental', 'saas'], ['parrot-comedy-audio', 'comedy'], ['noir-suspense-audio', 'suspense']
      ]);
      const frames = this.totalFrames;
      const samples = Math.round(frames * 48000 / this.fps);
      for (const clip of this.project.audioClips || []) {
        const theme = builtinThemes.get(clip.clipId);
        if (clip.assetId || !theme || clip.startSample !== 0 || clip.durationSamples === samples) continue;
        clip.pcmData = window.CreativeDirector.synthesizeAudibleAudio(frames / this.fps, theme, 48000);
        clip.durationSamples = samples;
        clip.theme = theme;
      }
    }

    async exportVideo(options = {}) {
      if (this.exportInProgress) return { success:false,busy:true };
      this.exportInProgress = true;
      if (this.dom.exportStatus) this.dom.exportStatus.textContent = '';
      try {
        if (this.dom.titleInput) {
          this.project.title = this.dom.titleInput.value;
        }

        const isDraft = options.isDraft === true;
        if (this.project.visualRecipe?.draftOnly && !isDraft) {
          const error = t({
            en:'The storyboard has unresolved assets or observations. Resolve them in the storyboard and apply it again.',
            es:'Faltan recursos u observaciones. Resuélvelos en el guion gráfico y vuelve a aplicarlo.',
            da:'Der mangler medier eller observationer. Ret det i storyboardet, og anvend det igen.'
          });
          if (!options.silent) alert(error);
          return {success:false,blocked:true,error};
        }
        const requirePublishable = options.requirePublishable !== undefined ? options.requirePublishable : !isDraft;

        if (requirePublishable && window.StudioShotComposition?.mediaNodes(this.project).some(node =>
          ((node.requiredMedia || node.assetId) && !window.StudioShotComposition.hasImage(node)) ||
          (node.visual && !window.StudioProceduralCatalog.valid(node.visual)))) {
          const error = t({
            en: 'Required media is unavailable. Select a replacement in the Assets tray or explicitly switch the layer to typography only.',
            es: 'Falta un archivo requerido. Selecciona un reemplazo o usa solo tipografía.',
            da: 'Et påkrævet medie mangler. Vælg en erstatning eller brug kun typografi.'
          });
          if (!options.silent) alert(error);
          return { success: false, blocked: true, error };
        }

        if (requirePublishable) {
          for (const shot of this.project.shots || []) {
            const scene = window.StudioShotComposition?.dataFor(shot)?.sceneActions;
            const missed = scene && window.StudioSceneActions.firstUnreachable(scene,window.StudioSceneActions.stageBox(
              options.width || this.project.canvas.width, options.height || this.project.canvas.height,scene));
            if (!missed) continue;
            const error = t({
              en: 'Required contact is unreachable. Adjust the actor or target in Scene actions.',
              es: 'No se alcanza el contacto requerido. Ajusta el personaje o el objetivo.',
              da: 'Påkrævet kontakt kan ikke nås. Juster figuren eller målet.'
            }) + ' ' + missed.id + ' · ' + missed.frame;
            if (!options.silent) alert(error);
            return { success:false, blocked:true, error };
          }
        }

        if (requirePublishable && this.project.shots.some(shot => {
          const data = window.StudioShotComposition?.dataFor(shot);
          return data?.sceneActions?.objects.some(item => item.kind === 'media' &&
            !window.StudioShotComposition.hasImage(data.children.find(node=>node.id===item.slot)));
        })) {
          const error = t({
            en: 'A scene action requires missing media. Add the source to its gallery media layer.',
            es: 'Falta el medio de una acción. Añade el archivo a su capa de galería.',
            da: 'En scenehandling mangler medie. Tilføj filen til det relevante gallerilag.'
          });
          if (!options.silent) alert(error);
          return { success:false, blocked:true, error };
        }

        if (requirePublishable && this.project.shots.some(shot => {
          const data = window.StudioShotComposition?.dataFor(shot);
          return data && window.StudioShotRegistry.formatMismatch(data);
        })) {
          const error = t({
            en: 'A product shot headline disagrees with the declared format visible in its media. Correct the headline or check the visible-format field.',
            es: 'El titular del producto no coincide con el formato visible declarado. Corrige el titular o revisa el formato visible.',
            da: 'Produktoverskriften stemmer ikke med det angivne synlige format. Ret overskriften, eller tjek formatfeltet.'
          });
          if (!options.silent) alert(error);
          return { success: false, blocked: true, error };
        }

        if (requirePublishable && window.StudioShotComposition?.mediaNodes(this.project).some(node => {
          if (!node.assetId) return false;
          const asset = this.project.assets?.find(asset => asset.id === node.assetId);
          return window.StudioAssetRegistry.rightsStatus(asset?.rights) !== 'recorded';
        })) {
          const error = t({
            en: 'Resolve missing or restricted asset rights in the shot’s media layer before publishing.',
            es: 'Resuelve los derechos pendientes o restringidos en la capa multimedia del plano antes de publicar.',
            da: 'Afklar manglende eller begrænsede rettigheder i klippets medielag før udgivelse.'
          });
          if (!options.silent) alert(error);
          return { success: false, blocked: true, error };
        }

        // Pre-Export Semantic Suitability & Publishability Guard (for cinematic-saas direction)
        const isSaaSProject = !this.project.visualDirection || this.project.visualDirection === 'cinematic-saas';
        if (isSaaSProject && this.project.shots && window.ReferenceShot && window.ReferenceShot.evaluateSuitability) {
          for (let i = 0; i < this.project.shots.length; i++) {
            const shot = this.project.shots[i];
            const evalResult = window.ReferenceShot.evaluateSuitability(shot);

            // 1. Strict Concept Mismatch Block: Prevent publishing mismatched videos in both production and draft
            if (evalResult.isSuitable === false) {
              const errorMsg = shotMismatchMessage(i + 1);
              console.warn(errorMsg);
              if (this.dom.shotSuitabilityAlert) {
                this.dom.shotSuitabilityAlert.style.display = 'block';
                if (this.dom.shotSuitabilityMsg) {
                  this.dom.shotSuitabilityMsg.textContent = errorMsg;
                }
              }
              if (typeof alert === 'function' && !options.silent) {
                alert(errorMsg);
              }
              return { success: false, blocked: true, isDraft, error: errorMsg };
            }

            // 2. Publishable Requirement Block: Deny normal production export if placeholders exist
            if (requirePublishable && evalResult.isPublishable === false) {
              const errorMsg = t({
                en: `Shot ${i + 1} contains placeholders. Export a draft or add an illustration before publishing.`,
                es: `La toma ${i + 1} contiene marcadores de posición. Exporta un borrador o añade una ilustración antes de publicar.`,
                da: `Scene ${i + 1} indeholder pladsholdere. Eksportér en kladde, eller tilføj en illustration før udgivelse.`
              });
              console.warn(errorMsg);
              if (this.dom.shotSuitabilityAlert) {
                this.dom.shotSuitabilityAlert.style.display = 'block';
                if (this.dom.shotSuitabilityMsg) {
                  this.dom.shotSuitabilityMsg.textContent = errorMsg;
                }
              }
              if (typeof alert === 'function' && !options.silent) {
                alert(errorMsg);
              }
              return { success: false, blocked: true, isDraft: false, error: errorMsg };
            }
          }
        }

        if (this.project.scenes && this.project.scenes[this.activeSceneIndex || 0]) {
          this.project.scenes[this.activeSceneIndex || 0].layers = JSON.parse(JSON.stringify(this.graphics.layers));
        }

        const durationSeconds = options.durationSeconds || (this.currentMode === 'video' && this.project.shots?.length ? this.totalFrames / this.fps : this.project.durationSeconds) || this.totalFrames / this.fps || 24;
        const renderOpts = Object.assign({
          durationSeconds,
          fps: this.fps,
          width: this.project.canvas.width,
          height: this.project.canvas.height
        }, options);

        this.syncLayoutSoundtrack();
        if (this.hasParrotMotion()) await window.StudioPuppet.prepare(this.assetBlobs.get(window.StudioPuppet.asset.id));
        await this.transitionEditor?.restore({ forExport: true });
        const cancel = this.dom.btnCancelExport;
        if (cancel) {
          cancel.hidden = false;
          cancel.disabled = false;
        }
        const res = await this.renderAdapter.render(this.project, renderOpts, (prog) => {
          if (this.dom.exportProgressBar && this.dom.exportProgressText) {
            this.dom.exportProgressBar.style.width = `${prog.percent}%`;
            this.dom.exportProgressText.textContent = t({
              en: `Rendering frame ${prog.frame} of ${prog.totalFrames} (${prog.percent}%)`,
              es: `Renderizando fotograma ${prog.frame} de ${prog.totalFrames} (${prog.percent} %)`,
              da: `Gengiver billede ${prog.frame} af ${prog.totalFrames} (${prog.percent} %)`
            });
          }
        });
        if (res?.aborted) {
          if (this.dom.exportProgressBar) this.dom.exportProgressBar.style.width = '0%';
          if (this.dom.exportStatus) this.dom.exportStatus.textContent = t({
            en:'Export cancelled. You can export again.',
            es:'Exportación cancelada. Puedes volver a exportar.',
            da:'Eksport annulleret. Du kan eksportere igen.'
          });
          this.render();
          return res;
        }
        const previousUrl = this.lastExportResult?.videoUrl;
        if (previousUrl && previousUrl !== res?.videoUrl) URL.revokeObjectURL(previousUrl);
        this.lastExportResult = res;

        if (res && res.blob) {
          const ext = res.mimeType.includes('webm') ? 'webm' : 'mp4';
          const prefix = isDraft ? '[DRAFT]_' : '';
          res.videoUrl ||= URL.createObjectURL(res.blob);
          this.downloadFile(res.videoUrl, `${prefix}${this.project.title || 'video-export'}.${ext}`);
        }
        if (res) {
          res.isDraft = isDraft;
        }
        return res;
      } catch (err) {
        const capabilityMessage = {
          AUTHORED_AUDIO_UNSUPPORTED: {
            en: 'This browser cannot export the project’s audio. Save the editable project (.acstudio), then reopen it in a browser with VP8 and Opus encoding, such as a supported Chromium or Firefox build.',
            es: 'Este navegador no puede exportar el audio del proyecto. Guarda el proyecto editable (.acstudio) y vuelve a abrirlo en un navegador que codifique VP8 y Opus, como una versión compatible de Chromium o Firefox.',
            da: 'Browseren kan ikke eksportere projektets lyd. Gem det redigerbare projekt (.acstudio), og åbn det i en browser med VP8- og Opus-kodning, f.eks. en understøttet version af Chromium eller Firefox.'
          },
          NO_SUPPORTED_VIDEO_ENCODER: {
            en: 'Video export is unavailable in this browser. Save the editable project (.acstudio) and reopen it in a supported Chromium or Firefox build to export.',
            es: 'Este navegador no puede exportar vídeo. Guarda el proyecto editable (.acstudio) y ábrelo en una versión compatible de Chromium o Firefox para exportarlo.',
            da: 'Videoeksport er ikke tilgængelig i denne browser. Gem det redigerbare projekt (.acstudio), og åbn det i en understøttet version af Chromium eller Firefox for at eksportere.'
          }
        }[String(err.message).split(':')[0]];
        if (!capabilityMessage) console.error('Video export failed:', err);
        const message = t(capabilityMessage || {
          en: 'Video export failed. Save the editable project before trying again.',
          es: 'No se pudo exportar el vídeo. Guarda el proyecto editable antes de volver a intentarlo.',
          da: 'Videoen kunne ikke eksporteres. Gem det redigerbare projekt, før du prøver igen.'
        });
        if (!options.silent && typeof alert === 'function') alert(message);
        return { success: false, error: message };
      } finally {
        if (document.activeElement === this.dom.btnCancelExport) this.dom.btnExportVideo?.focus();
        if (this.dom.btnCancelExport) this.dom.btnCancelExport.hidden = true;
        this.exportInProgress = false;
      }
    }

    // --- Project Storage (.acstudio) ---

    saveProjectArchive() {
      try {
        // Sync graphics layers into canonical scene
        if (this.project.scenes && this.project.scenes[this.activeSceneIndex || 0]) {
          this.project.scenes[this.activeSceneIndex || 0].layers = JSON.parse(JSON.stringify(this.graphics.layers));
        }
        if (this.dom.titleInput) {
          this.project.title = this.dom.titleInput.value;
        }

        // Clean serialization of cinematic shots
        const savedShots = this.project.shots?.map(s => ({
          id: s.id,
          purpose: s.purpose,
          title: s.title,
          startFrame: s.startFrame,
          durationFrames: s.durationFrames,
          headline: s.headline,
          subhead: s.subhead,
          badge: s.badge,
          accentColor: s.accentColor,
          secondaryColor: s.secondaryColor,
          backgroundColor: s.backgroundColor,
          directorNotes: s.directorNotes,
          artDirection: s.artDirection,
          cameraMove: s.cameraMove,
          motif: s.motif || 'default',
          motifTitle: s.motifTitle || '',
          customData: s.customData || {}
        }));

        // Schema coherence: sync scenes duration to total cinematic frames
        if (this.project.scenes && this.project.scenes[0]) {
          this.project.scenes[0].durationFrames = this.totalFrames;
        }

        // Clean serialization of audio clips (avoid massive raw Float32Array in JSON)
        this.syncLayoutSoundtrack();
        const savedAudioClips = (this.project.audioClips || []).map(c => ({
          clipId: c.clipId,
          startSample: c.startSample,
          shotId: c.shotId,
          offsetFrames: c.offsetFrames,
          durationSamples: c.durationSamples,
          volume: c.volume,
          ...(c.assetId ? {assetId:c.assetId,trimSample:c.trimSample,fadeInSamples:c.fadeInSamples,fadeOutSamples:c.fadeOutSamples,
            ...(c.role!==undefined ? {role:c.role} : {}),...(c.ducking!==undefined ? {ducking:c.ducking} : {})} : {
            theme: c.theme || (this.project.visualDirection === 'character-comedy' ? 'comedy' : (this.project.visualDirection === 'minimal-suspense' ? 'suspense' : 'saas')) })
        }));
        const projectToPackage = Object.assign({}, this.project, {
          brandMode: this.project.brandMode || 'branded',
          shots: savedShots,
          audioClips: savedAudioClips
        });

        if (this.currentMode==='business-card') {
          this.cardEngine.sides[this.activeCardSide].layers = this.graphics.layers;
          projectToPackage.cardDesign = {
            version:1,preset:this.cardPreset ?? 'card-standard-eu',activeSide:this.activeCardSide,
            front:this.cardEngine.sides.front.layers,back:this.cardEngine.sides.back.layers
          };
        } else delete projectToPackage.cardDesign;
        projectToPackage.workspaceMode = this.currentMode;

        const binaryAssets = new Map(this.assetBlobs);
        if (this.hasParrotMotion()) {
          const { asset } = window.StudioPuppet;
          if (!binaryAssets.has(asset.id)) throw new Error('The parrot atlas is unavailable for save.');
          if (!projectToPackage.assets?.some(entry => entry.id === asset.id)) {
            projectToPackage.assets = [...(projectToPackage.assets || []), asset];
          }
        }
        const zipBuffer = this.archive.package(projectToPackage, binaryAssets, {
          credits: window.StudioAssetRegistry?.credits(projectToPackage.assets || [])
        });
        const blob = new Blob([zipBuffer], { type: 'application/x-acstudio+zip' });
        this.lastSavedBlob = blob;
        this.lastSavedZip = zipBuffer;

        const url = URL.createObjectURL(blob);
        this.downloadFile(url, `${this.project.title || 'project'}.acstudio`);
        return { success: true, size: zipBuffer.length, blob };
      } catch (err) {
        console.error('Save .acstudio failed:', err);
        alert(t({
          en: 'Could not save the editable project (.acstudio).',
          es: 'No se pudo guardar el proyecto editable (.acstudio).',
          da: 'Det redigerbare projekt (.acstudio) kunne ikke gemmes.'
        }));
        return { success: false, error: err.message };
      }
    }

    async openProjectArchive(e) {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const request = Symbol();
      this.archiveOpenRequest = request;

      try {
        const arrayBuf = await file.arrayBuffer();
        const res = this.archive.unpackage(new Uint8Array(arrayBuf));
        if (res && res.project) {
          if (res.project.shots?.some(shot => shot.customData?.typography?.version === 1)) await window.StudioFonts.prepare();
          const assets = res.assets || new Map();
          window.StudioVisualRecipe?.restoreAudio(res.project, assets);
          await window.StudioShotComposition?.restore(res.project, assets);
          await this.pendingMediaPreview?.catch(() => {});
          if (this.archiveOpenRequest !== request) {
            window.StudioShotComposition?.release(res.project);
            return;
          }
          const previous = this.project;
          if (previous.visualDirection === res.project.visualDirection ||
            this.cachedDirectionProjects[previous.visualDirection] !== previous) {
            window.StudioShotComposition?.release(previous);
          }
          this.project = res.project;
          this.assetBlobs = assets;
          if (window.CommandEngine) this.commands = new window.CommandEngine(this.project);
          this.shotGallery?.host.replaceChildren();
          await this.transitionEditor?.restore({ revealMissing: true });

          if (this.dom.titleInput) this.dom.titleInput.value = this.project.title;

          // Restore Cinematic Sequence if present
          const cardDesign = this.project.cardDesign;
          if (cardDesign?.version===1 && ['card-standard-eu','card-standard-us'].includes(cardDesign.preset) &&
              ['front','back'].includes(cardDesign.activeSide) && Array.isArray(cardDesign.front) && Array.isArray(cardDesign.back)) {
            this.cardEngine.sides.front.layers = cardDesign.front;
            this.cardEngine.sides.back.layers = cardDesign.back;
            this.cardPreset = cardDesign.preset;
            this.nonCardLayers = [];
            this.activeCardSide = cardDesign.activeSide;
            this.currentMode = 'business-card';
            this.dom.modeSelect.value = 'business-card';
            this.dom.presetSelect.value = cardDesign.preset;
            this.updateModeUI('business-card');
            this.applyPreset(cardDesign.preset);
            this.graphics.layers = this.cardEngine.sides[this.activeCardSide].layers;
            this.switchCardSide(this.activeCardSide);
          } else if (this.project.workspaceMode==='thumbnail') {
            this.currentMode = 'thumbnail';
            this.dom.modeSelect.value = 'thumbnail';
            this.updateModeUI('thumbnail');
            this.graphics.width = this.project.canvas.width;
            this.graphics.height = this.project.canvas.height;
            this.graphics.layers = this.project.scenes?.[0]?.layers ?? [];
            this.selectLayer(null);
          } else if (this.project.visualDirection && window.CreativeDirector) {
            this.currentMode = 'video';
            this.updateModeUI('video');
            if (this.dom.modeSelect) this.dom.modeSelect.value = 'video';
            if (this.dom.directionSelect) this.dom.directionSelect.value = this.project.visualDirection;
            this.totalFrames = this.project.totalFrames || 720;
            this.fps = this.project.fps || 30;
            if (this.dom.timelineScrubber) {
              this.dom.timelineScrubber.max = this.totalFrames - 1;
              this.dom.timelineScrubber.value = 0;
            }
            if (this.project.shots && window.ReferenceShot) {
              this.project.shots = this.project.shots.map(s => new window.ReferenceShot(s));
              this.prepareMotionAssets();
            }
            if (this.project.audioClips && window.CreativeDirector) {
              this.project.audioClips.forEach(c => {
                if (!c.pcmData && !c.assetId) {
                  const theme = c.theme || (this.project.visualDirection === 'character-comedy' ? 'comedy' : (this.project.visualDirection === 'minimal-suspense' ? 'suspense' : 'saas'));
                  const durSec = c.durationSamples ? c.durationSamples / 48000 : 24;
                  c.pcmData = window.CreativeDirector.synthesizeAudibleAudio(durSec, theme, 48000);
                }
              });
            }
            this.cachedDirectionProjects[this.project.visualDirection] = this.project;
            this.activeShotIndex = 0;
            this.updateShotSelectOptions();
            this.updateShotInspectorUI();
            this.updateShotsListUI();
            this.updateTimelineTracks();
            this.seekFrame(0);
          } else if (res.project.scenes && res.project.scenes[0]) {
            this.graphics.layers = res.project.scenes[0].layers || [];
          }
          this.lastOpenedUnpack = res;
          this.render();
          return res;
        }
      } catch (err) {
        if (this.archiveOpenRequest !== request) return;
        console.error('Open .acstudio failed:', err);
        alert(t({
          en: 'Could not open this project. Check that the file is a valid .acstudio archive.',
          es: 'No se pudo abrir el proyecto. Comprueba que el archivo .acstudio sea válido.',
          da: 'Projektet kunne ikke åbnes. Kontrollér, at filen er et gyldigt .acstudio-arkiv.'
        }));
        return { success: false, error: err.message };
      }
    }

    // --- Timeline & Playback ---

    togglePlayback() {
      this.isPlaying = !this.isPlaying;
      if (this.dom.btnPlay) {
        this.dom.btnPlay.textContent = this.isPlaying
          ? t({ en: '⏸️ Pause', es: '⏸️ Pausar', da: '⏸️ Sæt på pause' })
          : t({ en: '▶️ Play', es: '▶️ Reproducir', da: '▶️ Afspil' });
      }

      if (this.isPlaying) {
        this.playbackLoop();
      }
    }

    playbackLoop() {
      if (!this.isPlaying) return;
      this.currentFrame = (this.currentFrame + 1) % this.totalFrames;
      this.seekFrame(this.currentFrame);
      setTimeout(() => this.playbackLoop(), 1000 / this.fps);
    }

    updateFrameDisplay() {
      if (this.dom.frameDisplay) {
        const sec = (this.currentFrame / this.fps).toFixed(2);
        this.dom.frameDisplay.textContent = t({
          en: `Frame ${this.currentFrame} / ${this.totalFrames} (${sec}s)`,
          es: `Fotograma ${this.currentFrame} / ${this.totalFrames} (${sec}s)`,
          da: `Billede ${this.currentFrame} / ${this.totalFrames} (${sec}s)`
        });
      }
    }

    seekFrame(frame, { preserveShot = false } = {}) {
      this.currentFrame = frame;
      if (this.dom.timelineScrubber) this.dom.timelineScrubber.value = frame;
      this.updateFrameDisplay();

      // Track active shot index in cinematic project
      if (!preserveShot && this.project.shots && this.project.shots.length > 0) {
        for (let i = 0; i < this.project.shots.length; i++) {
          const s = this.project.shots[i];
          if (frame >= s.startFrame && (frame < this.project.shots[i + 1]?.startFrame || i === this.project.shots.length - 1)) {
            if (this.activeShotIndex !== i) {
              this.activeShotIndex = i;
              this.updateShotInspectorUI();
              this.updateShotsListUI();
              this.updateTimelineTracks();
            }
            break;
          }
        }
      }

      // Animate any keyframed layers (fallback mode)
      const timeRatio = frame / this.totalFrames;
      const titleLayer = this.graphics.getLayer('layer-title');
      if (titleLayer) {
        titleLayer.transform.x = Math.round(100 + Math.sin(timeRatio * Math.PI * 2) * 50);
      }
      this.render();
    }

    splitActiveClip() {
      if (this.currentMode !== 'video' || !Array.isArray(this.project.shots) || !this.project.shots.length) return false;
      const frame = this.currentFrame;
      const shotIndex = this.project.shots.findIndex((s, i) => {
        const nextStart = this.project.shots[i + 1]?.startFrame ?? this.totalFrames;
        return frame >= s.startFrame && frame < nextStart;
      });
      if (shotIndex < 0) return false;
      const target = this.project.shots[shotIndex];
      const localFrame = frame - target.startFrame;
      if (localFrame < 1 || localFrame >= target.durationFrames) {
        if (this.dom.exportStatus) {
          this.dom.exportStatus.textContent = t({
            en: 'Move the playhead inside a shot (away from a cut) to split.',
            es: 'Mueve el cabezal dentro de una toma (fuera de un corte) para dividir.',
            da: 'Flyt afspilningsmærket ind i et klip (væk fra et klipskift) for at opdele.'
          });
        }
        return false;
      }

      const sliceCaptions = (customData, from, to) => {
        if (!customData) return;
        const slice = items => items.filter(item => item.startFrame < to && item.endFrame > from)
          .map(item => ({ ...item, startFrame: Math.max(item.startFrame, from) - from, endFrame: Math.min(item.endFrame, to) - from }));
        if (Array.isArray(customData.captionEmphasis)) {
          const next = slice(customData.captionEmphasis);
          if (next.length) customData.captionEmphasis = next;
          else delete customData.captionEmphasis;
        }
        if (customData.captionWindow) {
          const startFrame = Math.max(customData.captionWindow.startFrame, from) - from;
          const endFrame = Math.min(customData.captionWindow.endFrame, to) - from;
          if (startFrame < endFrame) customData.captionWindow = { startFrame, endFrame };
          else delete customData.captionWindow;
        }
        if (Array.isArray(customData.captionSegments)) {
          const next = slice(customData.captionSegments);
          if (next.length) customData.captionSegments = next;
          else delete customData.captionSegments;
        }
      };

      const cloneShot = (src) => {
        const plain = JSON.parse(JSON.stringify(src));
        return window.ReferenceShot ? new window.ReferenceShot(plain) : plain;
      };

      const originalDuration = target.durationFrames;
      const prevWindow = target.customData?.motionWindow || { offset: 0, duration: originalDuration };
      const leftShot = cloneShot(target);
      const rightShot = cloneShot(target);
      rightShot.id = 'shot-' + ((typeof crypto !== 'undefined' && crypto.randomUUID)
        ? crypto.randomUUID().replaceAll('-', '').slice(0, 24)
        : Date.now().toString(36));
      leftShot.durationFrames = localFrame;
      rightShot.durationFrames = originalDuration - localFrame;
      leftShot.customData = { ...(leftShot.customData || {}), motionWindow: { offset: prevWindow.offset, duration: prevWindow.duration }, continuousSplit: true };
      rightShot.customData = { ...(rightShot.customData || {}), motionWindow: { offset: prevWindow.offset + localFrame, duration: prevWindow.duration }, continuousSplit: true };
      sliceCaptions(leftShot.customData, 0, localFrame);
      sliceCaptions(rightShot.customData, localFrame, originalDuration);
      if (rightShot.customData?.gallery) {
        rightShot.customData.gallery.durationFrames = prevWindow.duration;
      }

      const previousShots = this.project.shots.slice();
      const previousTransitions = JSON.parse(JSON.stringify(this.project.transitions || []));
      const previousAudioOffsets = (this.project.audioClips || []).map(clip => ({ clip, shotId: clip.shotId, offsetFrames: clip.offsetFrames }));
      const previousActiveIndex = this.activeShotIndex;
      const previousFrame = this.currentFrame;

      const nextTransitions = previousTransitions.map(tr => {
        if (tr.from !== target.id) return tr;
        if (tr.overlap && tr.overlap >= rightShot.durationFrames) return null;
        return { ...tr, from: rightShot.id };
      }).filter(Boolean);

      const applySplitState = (shots, transitions, activeIndex, seekTarget, audioState) => {
        this.project.shots = shots;
        this.project.transitions = transitions;
        if (audioState) {
          for (const entry of audioState) {
            entry.clip.shotId = entry.shotId;
            entry.clip.offsetFrames = entry.offsetFrames;
          }
        }
        this.activeShotIndex = activeIndex;
        this.retimeTransitions();
        this.updateShotSelectOptions();
        this.updateShotInspectorUI();
        this.updateShotsListUI();
        this.updateTimelineTracks();
        this.seekFrame(seekTarget);
        const hasGalleryAssets = shots.some(s => window.StudioShotComposition?.dataFor(s)?.children?.some(n => n.assetId));
        if (hasGalleryAssets && window.StudioShotComposition?.restore) {
          window.StudioShotComposition.restore(this.project, this.assetBlobs).then(() => this.render()).catch(() => {});
        }
        this.scheduleAutosave();
      };

      const splitAudioState = (this.project.audioClips || []).map(clip => {
        if (clip.shotId === target.id && Number.isFinite(clip.offsetFrames) && clip.offsetFrames >= localFrame) {
          return { clip, shotId: rightShot.id, offsetFrames: clip.offsetFrames - localFrame };
        }
        return { clip, shotId: clip.shotId, offsetFrames: clip.offsetFrames };
      });

      const nextShots = previousShots.slice();
      nextShots.splice(shotIndex, 1, leftShot, rightShot);

      const runExecute = () => applySplitState(nextShots, nextTransitions, shotIndex + 1, frame, splitAudioState);
      const runUndo = () => applySplitState(previousShots, previousTransitions, previousActiveIndex, previousFrame, previousAudioOffsets);

      if (this.commands) {
        this.commands.execute({ name: 'SPLIT_NATIVE_SHOT', execute: runExecute, undo: runUndo });
      } else {
        runExecute();
      }
      if (this.dom.exportStatus) {
        this.dom.exportStatus.textContent = t({
          en: `Split shot at frame ${frame} with continuous motion.`,
          es: `Toma dividida en el fotograma ${frame} con movimiento continuo.`,
          da: `Klip opdelt ved billede ${frame} med sammenhængende bevægelse.`
        });
      }
      return true;
    }

    initAutosaveRecovery() {
      if (!this.storage || !this.dom.btnOpen) return;
      const btn = document.createElement('button');
      btn.id = 'cs-btn-recover-draft';
      btn.type = 'button';
      btn.className = 'cs-btn';
      btn.hidden = true;
      btn.textContent = t({
        en: 'Recover autosave',
        es: 'Recuperar autoguardado',
        da: 'Gendan autogem'
      });
      this.dom.btnOpen.after(btn);
      this.dom.btnRecoverDraft = btn;
      btn.addEventListener('click', () => this.recoverAutosavedDraft());
      this.storage.loadDraft().then(res => {
        if (res?.document?.projectId && btn.isConnected) {
          btn.hidden = false;
        }
      }).catch(() => {});
    }

    scheduleAutosave() {
      if (!this.initialized || !this.storage) return;
      clearTimeout(this._autosaveTimer);
      this._autosaveTimer = setTimeout(() => this.autosaveDraft(), 500);
    }

    async autosaveDraft() {
      if (!this.storage || !this.project) return null;
      const serializable = {
        ...this.project,
        workspaceMode: this.currentMode,
        shots: (this.project.shots || []).map(s => JSON.parse(JSON.stringify(s))),
        audioClips: (this.project.audioClips || []).map(({ pcmData, ...rest }) => rest)
      };
      if (this.currentMode === 'business-card' && this.cardEngine?.sides) {
        this.cardEngine.sides[this.activeCardSide].layers = this.graphics.layers;
        serializable.cardDesign = {
          version: 1,
          preset: this.cardPreset ?? 'card-standard-eu',
          activeSide: this.activeCardSide,
          front: this.cardEngine.sides.front.layers,
          back: this.cardEngine.sides.back.layers
        };
      }
      const res = await this.storage.saveDraft(serializable);
      if (res?.success && this.dom.btnRecoverDraft) this.dom.btnRecoverDraft.hidden = false;
      return res;
    }

    async recoverAutosavedDraft() {
      if (!this.storage) return false;
      const res = await this.storage.loadDraft();
      if (!res?.document) return false;
      const doc = res.document;
      this.project = doc;
      if (window.CommandEngine) this.commands = new window.CommandEngine(this.project);
      if (this.dom.titleInput) this.dom.titleInput.value = this.project.title || 'My Creative Project';
      const mode = doc.workspaceMode || (doc.cardDesign ? 'business-card' : (doc.shots?.length ? 'video' : 'thumbnail'));
      if (mode === 'business-card' && doc.cardDesign) {
        this.cardEngine.sides.front.layers = doc.cardDesign.front || [];
        this.cardEngine.sides.back.layers = doc.cardDesign.back || [];
        this.cardPreset = doc.cardDesign.preset || 'card-standard-eu';
        this.activeCardSide = doc.cardDesign.activeSide || 'front';
        this.switchMode('business-card');
        this.graphics.layers = this.cardEngine.sides[this.activeCardSide].layers;
      } else if (mode === 'thumbnail') {
        this.switchMode('thumbnail');
        this.graphics.layers = doc.scenes?.[0]?.layers || [];
      } else {
        this.currentMode = 'video';
        this.updateModeUI('video');
        if (this.dom.modeSelect) this.dom.modeSelect.value = 'video';
        if (this.dom.directionSelect && this.project.visualDirection) this.dom.directionSelect.value = this.project.visualDirection;
        if (Array.isArray(this.project.shots) && window.ReferenceShot) {
          this.project.shots = this.project.shots.map(s => new window.ReferenceShot(s));
        }
        this.retimeTransitions();
        this.activeShotIndex = 0;
        this.updateShotSelectOptions();
        this.updateShotInspectorUI();
        this.updateShotsListUI();
        this.updateTimelineTracks();
        this.seekFrame(0);
      }
      if (window.StudioShotComposition?.restore) {
        await window.StudioShotComposition.restore(this.project, this.assetBlobs).catch(() => {});
      }
      this.render();
      if (this.dom.exportStatus) {
        this.dom.exportStatus.textContent = t({
          en: 'Autosaved draft recovered.',
          es: 'Borrador autoguardado recuperado.',
          da: 'Autogemt kladde gendannet.'
        });
      }
      return true;
    }

    addNewScene() {
      const count = this.project.scenes.length + 1;
      const newScene = {
        id: `scene-0${count}`,
        name: `Scene ${count}`,
        startFrame: count * 150,
        durationFrames: 150,
        layers: []
      };
      this.project.scenes.push(newScene);
      this.updateScenesUI();
    }

    updateScenesUI() {
      if (!this.dom.scenesTabs) return;
      this.dom.scenesTabs.innerHTML = '';
      this.project.scenes.forEach((scene, idx) => {
        const btn = document.createElement('button');
        btn.className = 'cs-btn' + (idx === this.activeSceneIndex ? ' cs-btn-primary' : '');
        btn.textContent = scene.name;
        btn.addEventListener('click', () => {
          this.activeSceneIndex = idx;
          this.updateScenesUI();
        });
        this.dom.scenesTabs.appendChild(btn);
      });
    }

    undo() {
      if (this.commands?.undo()) this.render();
      else this.storyboardEditor?.undoApplied();
    }

    redo() {
      if (this.commands?.redo()) this.render();
      else this.storyboardEditor?.redoApplied();
    }

    downloadFile(url, filename) {
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  }

  // Auto-mount on load
  window.StudioApp = StudioApp;
  document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('cs-canvas')) {
      window.studioApp = new StudioApp();
      window.app = window.studioApp;
      window.studioApp.init();
    }
  });
})();
