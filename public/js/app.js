/**
 * Main Photobox Application Controller
 * - Sesi Foto 6 Menit (Unlimited Retake selama waktu masih ada)
 * - Tampilan Review Foto Besar tiap selesai jepret (Langsung bisa Retake jika tidak cocok)
 * - Standar Kertas 4R (10x15 cm) berisi 2 Kertas Photostrip (5x15 cm / 2x6 inci) = 6 Foto Berbeda (1 Strip = 3 Foto)
 * - Editor Grayscale (Hitam Putih), Filter Warna, Kecerahan, & Stiker Drag-and-Drop Interaktif
 */
(function () {
  const state = {
    config: {
      studioName: 'PHOTOBOX STUDIO',
      eventSubtitle: 'Capture Your Best Moments',
      adminPin: '1234',
      defaultPrintCount: 1,
      allowUserChangePrintCount: true,
      maxPrintCount: 6,
      autoPrintOnFinish: false,
      selectedPrinter: 'Default',
      silentPrint: true,
      paperSize: '4R',
      duplicateStripOn4R: true,
      cameraMode: 'hdmi',
      hdmiResolution: '1080p',
      hdmiTargetFps: 60,
      selectedVideoDeviceId: '',
      selectedVideoDeviceLabel: '',
      autoTrimHdmiBars: true,
      hdmiZoomPercent: 0,
      sessionDurationMinutes: 6,
      countdownSeconds: 5,
      delayBetweenPosesMs: 4000,
      mirrorLiveView: true,
      allowRetake: true,
      maxRetakes: 999,
      enableFlashEffect: true,
      enableSoundEffects: true,
      saveRawPoses: true,
      enableQrDownload: true,
      footerWatermark: 'Photobox Studio'
    },
    serverInfo: { localIp: '127.0.0.1', port: 3030, storagePath: '' },
    cameraStatus: {
      connectionType: 'hdmi',
      hdmiCaptureDetected: false,
      cameraName: null,
      hdmiDevices: [],
      videoDevices: []
    },
    customTemplates: [],
    overlayImgCache: {},

    // Session State
    currentScreen: 'home',
    selectedLayoutId: 'strip-3',
    selectedTemplateId: 'png_strip3_wedding_gold',
    selectedCategory: 'ALL',
    poseDataUrls: [],
    poseImgElements: [],
    retakesUsed: 0,
    activeRetakeIndex: null,
    isCapturingSequence: false,
    captureMechanism: 'manual', // Fokus menggunakan Take Manual dengan Timer 5 Detik

    // 6-Minute Session Timer State
    sessionRemainingSeconds: 360,
    sessionTimerInterval: null,

    // Large Shot Review State
    reviewResolveCallback: null,
    reviewAutoTimer: null,
    currentReviewPoseIndex: null,

    // Camera Runtime (HDMI Capture Card Zero-Delay Stream)
    mediaStream: null,
    selectedVideoDeviceId: '',
    simAnimFrame: null,
    activeStreamInfo: {
      active: false,
      isHdmiCapture: false,
      label: '',
      width: 0,
      height: 0,
      fps: 0
    },
    lastCaptureLatencyMs: 0,

    // Editor State
    edit: {
      grayscale: 0,
      sepia: 0,
      brightness: 0,
      contrast: 0,
      saturation: 0,
      warmth: 0,
      softGlow: 0,
      vignette: 0,
      presetFilter: 'normal',
      stickerId: 'none',
      customCaption: '',
      showDate: true,
      customBgColor: '',
      customTextColor: '',
      customCornerRadius: null,
      footerStyle: 'auto',
      placedStickers: [],
      activeStickerId: null
    },
    printCopies: 1,
    lastSavedSession: null
  };

  // Web Audio Synthesizer for Countdown Beep & Shutter Sound
  let audioCtx = null;
  function getAudioCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function playBeep(freq = 880, durationMs = 130) {
    if (!state.config.enableSoundEffects) return;
    try {
      const ctx = getAudioCtx();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + durationMs / 1000);
    } catch (_) {}
  }

  function playShutterSound() {
    if (!state.config.enableSoundEffects) return;
    try {
      const ctx = getAudioCtx();
      if (!ctx) return;
      const bufferSize = ctx.sampleRate * 0.14;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.03));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.45, ctx.currentTime);
      noise.connect(gain);
      gain.connect(ctx.destination);
      noise.start();
    } catch (_) {}
  }

  function showToast(msg) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3600);
  }

  function getAllTemplates() {
    return [...state.customTemplates, ...window.BUILTIN_TEMPLATES];
  }

  function getSelectedLayout() {
    return window.PHOTOBOX_LAYOUTS.find((l) => l.id === state.selectedLayoutId) || window.PHOTOBOX_LAYOUTS[0];
  }

  function getSelectedTemplate() {
    const all = getAllTemplates();
    const found = all.find((t) => t.id === state.selectedTemplateId);
    if (found) return found;
    if (all.length > 0) {
      state.selectedTemplateId = all[0].id;
      return all[0];
    }
    return window.BUILTIN_TEMPLATES[0];
  }

  function preloadOverlayImage(url, forceReload = false) {
    return new Promise((resolve) => {
      if (!url) return resolve(null);
      if (!forceReload && state.overlayImgCache[url]) return resolve(state.overlayImgCache[url]);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        state.overlayImgCache[url] = img;
        resolve(img);
      };
      img.onerror = () => resolve(null);
      img.src = `${url}?v=${Date.now()}`;
    });
  }

  async function reloadTemplatesFromServer(forceRebuild = false) {
    try {
      const endpoint = forceRebuild ? '/api/templates/rebuild' : '/api/templates';
      const method = forceRebuild ? 'POST' : 'GET';
      const tplRes = await fetch(endpoint, { method }).then((r) => r.json());
      if (tplRes.customTemplates) {
        state.customTemplates = tplRes.customTemplates;
        state.overlayImgCache = {};
        await Promise.all(
          state.customTemplates.map((t) => (t.overlayUrl ? preloadOverlayImage(t.overlayUrl, true) : Promise.resolve()))
        );
      }
      renderLayoutTabs();
      renderTemplateGrid();
      if (forceRebuild) {
        showToast(`Berhasil memuat ${state.customTemplates.length + window.BUILTIN_TEMPLATES.length} template bingkai!`);
      }
    } catch (err) {
      console.error('Gagal memuat ulang template:', err);
    }
  }

  // =========================================================================
  // 6-MINUTE SESSION COUNTDOWN TIMER (UNLIMITED RETAKES WITHIN TIME LIMIT)
  // =========================================================================
  function formatMMSS(totalSec) {
    const s = Math.max(0, Math.floor(totalSec));
    const mins = String(Math.floor(s / 60)).padStart(2, '0');
    const secs = String(s % 60).padStart(2, '0');
    return `${mins}:${secs}`;
  }

  function startSessionTimer() {
    stopSessionTimer();
    const durationMins = Number(state.config.sessionDurationMinutes) || 6;
    state.sessionRemainingSeconds = Math.max(60, Math.round(durationMins * 60));
    updateSessionTimerUI();

    state.sessionTimerInterval = setInterval(() => {
      if (state.currentScreen !== 'capture') return;
      state.sessionRemainingSeconds--;
      updateSessionTimerUI();

      if (state.sessionRemainingSeconds === 60) {
        showToast('⏱️ Waktu sesi pemotretan tersisa 1 menit lagi!');
      }

      if (state.sessionRemainingSeconds <= 0) {
        stopSessionTimer();
        closeLargeShotReview(null);
        state.isCapturingSequence = false;
        showToast('⏱️ Waktu sesi 6 menit telah habis! Melanjutkan ke halaman Edit & Cetak...');
        ensureAllSlotsFilledBeforeEditor().then(() => {
          goToScreen('editor');
        });
      }
    }, 1000);
  }

  function stopSessionTimer() {
    if (state.sessionTimerInterval) {
      clearInterval(state.sessionTimerInterval);
      state.sessionTimerInterval = null;
    }
  }

  function updateSessionTimerUI() {
    const valEl = document.getElementById('sessionTimerValue');
    const badgeEl = document.getElementById('sessionTimerBadge');
    if (valEl) valEl.textContent = formatMMSS(state.sessionRemainingSeconds);
    if (badgeEl) {
      badgeEl.classList.toggle('warning', state.sessionRemainingSeconds <= 60);
    }
  }

  async function ensureAllSlotsFilledBeforeEditor() {
    const layout = getSelectedLayout();
    for (let i = 0; i < layout.posesCount; i++) {
      if (!state.poseDataUrls[i]) {
        // If user ran out of time before shooting all 6 photos, reuse earlier pose or capture current frame
        const fallbackDataUrl = state.poseDataUrls.find(Boolean) || (await captureSinglePhotoFrame());
        state.poseDataUrls[i] = fallbackDataUrl;
        state.poseImgElements[i] = await loadDataUrlIntoImage(fallbackDataUrl);
      }
    }
  }

  // Screen Navigation (Forward-only lock once frame is confirmed & capture starts)
  const SCREEN_ORDER = {
    home: 0,
    templates: 1,
    capture: 2,
    editor: 3,
    finish: 4
  };

  function isSessionLockedFromBack() {
    return state.currentScreen === 'capture' || state.currentScreen === 'editor' || state.currentScreen === 'finish';
  }

  function pushHistoryGuard() {
    try {
      window.history.pushState({ photoboxGuard: true, screen: state.currentScreen }, '', window.location.href);
    } catch (_) {}
  }

  function goToScreen(screenId, opts = {}) {
    const currentOrder = SCREEN_ORDER[state.currentScreen] ?? 0;
    const nextOrder = SCREEN_ORDER[screenId] ?? 0;

    // Prevent going back once user has entered Capture / Editor / Finish unless explicitly forced (Finish -> Home or Admin Reset)
    if (!opts.force && isSessionLockedFromBack() && nextOrder < currentOrder) {
      showToast('Sesi sedang berlangsung — tidak dapat kembali ke halaman sebelumnya.');
      return;
    }

    state.currentScreen = screenId;
    pushHistoryGuard();

    document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
    const target = document.getElementById(`screen-${screenId}`);
    if (target) target.classList.add('active');

    document.querySelectorAll('.step-pill').forEach((pill) => {
      pill.classList.toggle('active', pill.dataset.step === screenId);
    });

    if (screenId === 'templates') {
      stopCameraStreams();
      stopSessionTimer();
      renderLayoutTabs();
      renderTemplateGrid();
      reloadTemplatesFromServer(false);
    } else if (screenId === 'capture') {
      initCaptureScreen();
    } else if (screenId === 'editor') {
      stopCameraStreams();
      stopSessionTimer();
      closeLargeShotReview(null);
      initEditorScreen();
    } else if (screenId === 'home') {
      stopCameraStreams();
      stopSessionTimer();
      closeLargeShotReview(null);
    }
  }

  // Load Initial Server Config & Status
  async function loadInitialData() {
    try {
      const [cfgRes, tplRes, camRes] = await Promise.all([
        fetch('/api/config').then((r) => r.json()),
        fetch('/api/templates').then((r) => r.json()),
        fetch('/api/camera/status').then((r) => r.json())
      ]);
      if (cfgRes.config) {
        state.config = cfgRes.config;
        state.selectedVideoDeviceId = cfgRes.config.selectedVideoDeviceId || '';
      }
      if (cfgRes.serverInfo) state.serverInfo = cfgRes.serverInfo;
      if (tplRes.customTemplates) {
        state.customTemplates = tplRes.customTemplates;
        await Promise.all(
          state.customTemplates.map((t) => (t.overlayUrl ? preloadOverlayImage(t.overlayUrl) : Promise.resolve()))
        );
      }
      if (camRes) state.cameraStatus = camRes;
      getSelectedTemplate();
      applyConfigToUI();
      if (state.currentScreen === 'templates') {
        renderTemplateGrid();
      }
    } catch (err) {
      console.error('Gagal memuat data awal:', err);
    }
  }

  function applyConfigToUI() {
    const cfg = state.config;
    const mins = cfg.sessionDurationMinutes || 6;
    document.getElementById('topStudioName').textContent = cfg.studioName || 'PHOTOBOX STUDIO';
    document.getElementById('heroStudioName').textContent = cfg.studioName || 'PHOTOBOX STUDIO';
    document.getElementById('heroSubtitle').textContent =
      cfg.eventSubtitle || `Nikmati sesi foto ${mins} menit bebas retake dengan respons jepret instan via HDMI tanpa delay. Cetak 2 Photostrip (5×15 cm / 2×6 inci) di kertas 4R!`;
    document.getElementById('homeDefaultPrintBadge').textContent = `HDMI Tanpa Delay • Waktu ${mins} Menit`;

    const dot = document.getElementById('camStatusDot');
    const txt = document.getElementById('camStatusText');
    if (cfg.cameraMode === 'simulation') {
      dot.className = 'status-dot warn';
      txt.textContent = 'Kamera: Mode Simulasi Studio';
    } else if (state.activeStreamInfo.active && state.activeStreamInfo.isHdmiCapture) {
      dot.className = 'status-dot';
      txt.textContent = `HDMI Aktif (${state.activeStreamInfo.width}×${state.activeStreamInfo.height} • 0ms)`;
    } else if (state.cameraStatus.hdmiCaptureDetected) {
      dot.className = 'status-dot';
      txt.textContent = `HDMI Siap: ${state.cameraStatus.cameraName || 'Capture Card'}`;
    } else if (state.activeStreamInfo.active) {
      dot.className = 'status-dot warn';
      txt.textContent = `Video Aktif: ${state.activeStreamInfo.label || 'Kamera UVC'}`;
    } else {
      dot.className = 'status-dot warn';
      txt.textContent = 'Menunggu HDMI Capture Card...';
    }
  }

  // =========================================================================
  // SCREEN 2: LAYOUT & FRAME TEMPLATES (PHOTOSTRIP 5x15 CM ON 4R)
  // =========================================================================
  function renderLayoutTabs() {
    const container = document.getElementById('layoutTabs');
    container.innerHTML = '';
    window.PHOTOBOX_LAYOUTS.forEach((layout) => {
      const btn = document.createElement('button');
      btn.className = `layout-tab ${layout.id === state.selectedLayoutId ? 'active' : ''}`;
      btn.textContent = layout.name;
      btn.onclick = () => {
        state.selectedLayoutId = layout.id;
        renderLayoutTabs();
        renderCategoryFilterTabs();
        renderTemplateGrid();
      };
      container.appendChild(btn);
    });
    renderCategoryFilterTabs();
  }

  function renderCategoryFilterTabs() {
    const bar = document.getElementById('categoryFilterTabs');
    if (!bar) return;
    const allForLayout = getAllTemplates();
    const categories = ['ALL', ...new Set(allForLayout.map((t) => t.category || 'Studio'))];
    bar.innerHTML = '';
    categories.forEach((cat) => {
      const btn = document.createElement('button');
      btn.className = `pill-btn ${state.selectedCategory === cat ? 'active' : ''}`;
      btn.textContent = cat === 'ALL' ? `Semua Tema (${allForLayout.length})` : cat;
      btn.onclick = () => {
        state.selectedCategory = cat;
        renderCategoryFilterTabs();
        renderTemplateGrid();
      };
      bar.appendChild(btn);
    });
  }

  function renderTemplateGrid() {
    const grid = document.getElementById('templatesGrid');
    grid.innerHTML = '';
    const layout = getSelectedLayout();
    getSelectedTemplate();
    let templates = getAllTemplates();
    if (state.selectedCategory && state.selectedCategory !== 'ALL') {
      templates = templates.filter((t) => (t.category || 'Studio') === state.selectedCategory);
    }

    templates.forEach((tpl) => {
      const card = document.createElement('div');
      card.className = `template-card ${tpl.id === state.selectedTemplateId ? 'selected' : ''}`;

      const thumbWrap = document.createElement('div');
      thumbWrap.className = 'template-thumb-wrap';
      const canvas = document.createElement('canvas');
      canvas.className = 'template-thumb-canvas';
      // Preview single 5x15cm strip in thumbnail card for visual clarity
      window.renderPhotoboxComposite(
        canvas,
        layout,
        tpl,
        [],
        { showDate: true, customCaption: state.config.eventSubtitle },
        state.config,
        state.overlayImgCache,
        false,
        true
      );
      thumbWrap.appendChild(canvas);

      const title = document.createElement('div');
      title.className = 'template-name';
      title.textContent = tpl.name;

      const badge = document.createElement('div');
      badge.className = 'template-badge';
      badge.textContent = `${tpl.category || 'Studio'} • 2 Strip (5×15 cm) di 4R`;

      card.appendChild(thumbWrap);
      card.appendChild(title);
      card.appendChild(badge);

      card.onclick = () => {
        state.selectedTemplateId = tpl.id;
        renderTemplateGrid();
      };
      card.ondblclick = () => {
        state.selectedTemplateId = tpl.id;
        startNewCaptureSession();
      };

      grid.appendChild(card);
    });
  }

  function startNewCaptureSession() {
    const layout = getSelectedLayout();
    state.poseDataUrls = new Array(layout.posesCount).fill(null);
    state.poseImgElements = new Array(layout.posesCount).fill(null);
    state.retakesUsed = 0;
    state.activeRetakeIndex = 0;
    startSessionTimer();
    goToScreen('capture');
  }

  // =========================================================================
  // SCREEN 3: CAMERA CAPTURE (6-MINUTE TIMER, BIG PHOTO REVIEW & RETAKE)
  // =========================================================================
  async function initCaptureScreen() {
    const layout = getSelectedLayout();
    const tpl = getSelectedTemplate();
    document.getElementById('captureTemplateLabel').textContent =
      `${layout.shortName || layout.name} — Bingkai: ${tpl.name}`;

    const selTimer = document.getElementById('selManualTimerSec');
    if (selTimer) {
      const cfgSec = String(state.config.countdownSeconds || 5);
      if (![...selTimer.options].some((o) => o.value === cfgSec)) {
        const opt = document.createElement('option');
        opt.value = cfgSec;
        opt.textContent = `${cfgSec} Detik`;
        selTimer.prepend(opt);
      }
      selTimer.value = cfgSec;
    }

    if (!state.sessionTimerInterval) {
      startSessionTimer();
    }

    closeLargeShotReview(null);
    setCaptureMechanism();
    updateMirrorClass();
    renderPoseSlotsSidebar();
    updateCaptureButtons();
    await startCameraViewfinder();
  }

  function updateMirrorClass() {
    const isMirrored = !!state.config.mirrorLiveView;
    const zoomPct = Math.max(0, Math.min(25, Number(state.config.hdmiZoomPercent) || 0));
    const scaleFactor = zoomPct > 0 ? (1 + zoomPct / 100) : 1;

    ['liveVideo', 'liveImageStream', 'simCanvas'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.classList.toggle('mirrored', isMirrored);
      const mirrorX = isMirrored ? -scaleFactor : scaleFactor;
      el.style.transform = scaleFactor > 1 || isMirrored ? `scale(${mirrorX}, ${scaleFactor})` : '';
    });
  }

  function stopCameraStreams() {
    if (state.mediaStream) {
      state.mediaStream.getTracks().forEach((t) => t.stop());
      state.mediaStream = null;
    }
    if (state.simAnimFrame) {
      cancelAnimationFrame(state.simAnimFrame);
      state.simAnimFrame = null;
    }
    state.activeStreamInfo = {
      active: false,
      isHdmiCapture: false,
      label: '',
      width: 0,
      height: 0,
      fps: 0
    };
  }

  function isInternalWebcamLabel(label) {
    const l = String(label || '');
    return /user\s*facing|integrated|internal|built-?in|front|rear|ir\s*camera|facetime|azurewave|ov9734|chicony|easycamera|truevision|wide\s*vision|bison/i.test(l);
  }

  function isHdmiCaptureLabel(label) {
    const l = String(label || '');
    if (!l || isInternalWebcamLabel(l)) return false;
    if (/hdmi|capture|cam\s*link|usb\s*video|usb3\.?0|fhd|elgato|avermedia|ezcap|ugreen|vention|ms2109|ms2130|hd\s*video/i.test(l)) {
      return true;
    }
    // Any external non-laptop camera on desktop/kiosk is treated as external capture input
    return true;
  }

  function scoreVideoDeviceForHdmi(dev) {
    const label = String(dev.label || '');
    if (/hdmi|capture|cam\s*link|usb\s*video|usb3\.?0|fhd|elgato|avermedia|ezcap|ugreen|vention|ms2109|ms2130/i.test(label)) {
      return 100;
    }
    if (isInternalWebcamLabel(label)) {
      return -100;
    }
    return label ? 40 : 0;
  }

  function getTargetHdmiDimensions() {
    const res = state.config.hdmiResolution || '1080p';
    if (res === '4k') return { width: 3840, height: 2160 };
    if (res === '720p') return { width: 1280, height: 720 };
    return { width: 1920, height: 1080 };
  }

  async function enumerateVideoDevicesWithLabels() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return [];
    let devs = await navigator.mediaDevices.enumerateDevices();
    let videoInputs = devs.filter((d) => d.kind === 'videoinput');

    // Unlock device labels if browser has not granted permission yet
    if (videoInputs.length > 0 && videoInputs.every((d) => !d.label) && navigator.mediaDevices.getUserMedia) {
      try {
        const tempStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        tempStream.getTracks().forEach((t) => t.stop());
        devs = await navigator.mediaDevices.enumerateDevices();
        videoInputs = devs.filter((d) => d.kind === 'videoinput');
      } catch (_) {}
    }
    return videoInputs;
  }

  async function startCameraViewfinder() {
    stopCameraStreams();
    const videoEl = document.getElementById('liveVideo');
    const imgStreamEl = document.getElementById('liveImageStream');
    const simCanvasEl = document.getElementById('simCanvas');
    const modeBadge = document.getElementById('vfCameraModeBadge');

    videoEl.style.display = 'none';
    imgStreamEl.style.display = 'none';
    simCanvasEl.style.display = 'none';

    try {
      const latestStatus = await fetch('/api/camera/status').then((r) => r.json());
      if (latestStatus) {
        state.cameraStatus = latestStatus;
        applyConfigToUI();
      }
    } catch (_) {}

    const mode = state.config.cameraMode || 'hdmi';
    if (mode === 'simulation') {
      modeBadge.textContent = 'Simulasi Studio HDMI (1920×1080 • 0ms)';
      startSimulationCanvas(simCanvasEl);
      applyConfigToUI();
      return;
    }

    await startHdmiOrVideoStream(videoEl, simCanvasEl, modeBadge);
    updateMirrorClass();
    applyConfigToUI();
  }

  async function startHdmiOrVideoStream(videoEl, simCanvasEl, modeBadge) {
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        const videoInputs = await enumerateVideoDevicesWithLabels();
        const preferredId = state.selectedVideoDeviceId || state.config.selectedVideoDeviceId || '';
        const preferredLabel = state.config.selectedVideoDeviceLabel || '';

        let chosenDevice = null;
        if (preferredId) {
          chosenDevice = videoInputs.find((d) => d.deviceId === preferredId) || null;
        }
        if (!chosenDevice && preferredLabel) {
          chosenDevice = videoInputs.find((d) => d.label === preferredLabel) || null;
        }
        if (!chosenDevice && videoInputs.length > 0) {
          // Sort so HDMI Capture Card ("USB Video", "HDMI Capture", "Cam Link", etc.) always beats internal laptop webcam
          const ranked = [...videoInputs].sort((a, b) => scoreVideoDeviceForHdmi(b) - scoreVideoDeviceForHdmi(a));
          chosenDevice = ranked[0];
        }

        const { width: idealW, height: idealH } = getTargetHdmiDimensions();
        const idealFps = Number(state.config.hdmiTargetFps) || 60;
        const devConstraint = chosenDevice?.deviceId ? { deviceId: { exact: chosenDevice.deviceId } } : {};

        // Try highest quality HDMI stream first, with graceful driver fallbacks
        const constraintCandidates = [
          {
            video: {
              ...devConstraint,
              width: { ideal: idealW },
              height: { ideal: idealH },
              frameRate: { ideal: idealFps, min: 24 }
            },
            audio: false
          },
          {
            video: {
              ...devConstraint,
              width: { ideal: idealW },
              height: { ideal: idealH }
            },
            audio: false
          },
          {
            video: chosenDevice?.deviceId ? { deviceId: { exact: chosenDevice.deviceId } } : true,
            audio: false
          }
        ];

        let stream = null;
        for (const c of constraintCandidates) {
          try {
            stream = await navigator.mediaDevices.getUserMedia(c);
            if (stream) break;
          } catch (_) {}
        }

        if (stream) {
          state.mediaStream = stream;
          videoEl.srcObject = stream;
          await videoEl.play();
          videoEl.style.display = 'block';

          const track = stream.getVideoTracks()[0];
          const settings = track ? track.getSettings() : {};
          const actualLabel = (track && track.label) || chosenDevice?.label || 'HDMI Video Input';
          const actualW = videoEl.videoWidth || settings.width || idealW;
          const actualH = videoEl.videoHeight || settings.height || idealH;
          const actualFps = Math.round(settings.frameRate || 30);
          const isHdmi = isHdmiCaptureLabel(actualLabel);

          state.activeStreamInfo = {
            active: true,
            isHdmiCapture: isHdmi,
            label: actualLabel,
            width: actualW,
            height: actualH,
            fps: actualFps
          };

          if (isHdmi || state.config.cameraMode === 'webcam') {
            modeBadge.textContent = `⚡ HDMI Live • ${actualLabel} (${actualW}×${actualH} @ ${actualFps}fps • Tanpa Delay)`;
          } else {
            modeBadge.textContent = `⚠️ HDMI Capture Belum Terbaca — Memakai ${actualLabel} (${actualW}×${actualH})`;
          }
          return;
        }
      } catch (err) {
        console.warn('Input HDMI / video tidak dapat dibuka, beralih ke simulator studio:', err.message);
      }
    }

    modeBadge.textContent = 'Simulasi Studio HDMI (Hubungkan HDMI Capture Card)';
    startSimulationCanvas(simCanvasEl);
  }

  function startSimulationCanvas(canvas) {
    canvas.style.display = 'block';
    canvas.width = 1920;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    let tick = 0;

    function drawFrame() {
      tick += 0.035;
      const w = canvas.width;
      const h = canvas.height;

      const bg = ctx.createRadialGradient(w * 0.5, h * 0.4, 80, w * 0.5, h * 0.5, w * 0.75);
      bg.addColorStop(0, '#5c4230');
      bg.addColorStop(0.6, '#3b281c');
      bg.addColorStop(1, '#241710');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const subjects = [
        { cx: w * 0.37, cy: h * 0.58, shirt: '#8a5a36', wave: Math.sin(tick * 1.5) },
        { cx: w * 0.63, cy: h * 0.58, shirt: '#e6d5c3', wave: Math.cos(tick * 1.5) }
      ];

      subjects.forEach((sub, idx) => {
        ctx.save();
        ctx.translate(sub.cx, sub.cy + Math.sin(tick * 2 + idx) * 8);

        ctx.fillStyle = sub.shirt;
        ctx.beginPath();
        ctx.arc(0, 210, 155, Math.PI, 0, false);
        ctx.fill();

        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(0, 0, 92, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = idx === 0 ? '#1e293b' : '#451a03';
        ctx.beginPath();
        ctx.arc(0, -18, 94, Math.PI, 0, false);
        ctx.fill();

        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(-32, -8, 9, 0, Math.PI * 2);
        ctx.arc(32, -8, 9, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 12, 34, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();

        ctx.save();
        ctx.translate(idx === 0 ? -115 : 115, 30 + sub.wave * 15);
        ctx.font = '68px "Segoe UI Emoji", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(idx === 0 ? '✌️' : '🫶', 0, 0);
        ctx.restore();

        ctx.restore();
      });

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(w * 0.2, h * 0.18, w * 0.6, h * 0.64);
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.8)';
      ctx.strokeRect(w * 0.5 - 24, h * 0.45 - 24, 48, 48);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.font = 'bold 22px monospace';
      ctx.fillText('CANON 750D • CLEAN HDMI 1080p60 • ZERO-DELAY CAPTURE', 42, h - 32);

      state.simAnimFrame = requestAnimationFrame(drawFrame);
    }

    drawFrame();
  }

  // =========================================================================
  // LARGE FULL-VIEWFINDER PHOTO REVIEW & INSTANT RETAKE OVERLAY
  // =========================================================================
  function showLargeShotReview(poseIdx, dataUrl, autoCloseMs = 0) {
    return new Promise((resolve) => {
      closeLargeShotReview(null);
      state.currentReviewPoseIndex = poseIdx;
      state.reviewResolveCallback = resolve;

      const overlay = document.getElementById('shotReviewOverlay');
      const imgEl = document.getElementById('shotReviewImage');
      const titleBadge = document.getElementById('shotReviewTitleBadge');
      const acceptBtn = document.getElementById('btnReviewAcceptNext');

      const stripNum = poseIdx < 3 ? 1 : 2;
      const posInStrip = (poseIdx % 3) + 1;
      titleBadge.textContent = `Hasil Jepretan — Foto ${poseIdx + 1} (Kertas Strip ${stripNum} • Pose ${posInStrip}/3)`;
      imgEl.src = dataUrl;
      overlay.style.display = 'flex';

      if (autoCloseMs > 0) {
        let remSec = Math.ceil(autoCloseMs / 1000);
        acceptBtn.textContent = `✅ Cocok — Simpan & Lanjut (${remSec}d)`;
        state.reviewAutoTimer = setInterval(() => {
          remSec--;
          if (remSec <= 0) {
            closeLargeShotReview('accept');
          } else {
            acceptBtn.textContent = `✅ Cocok — Simpan & Lanjut (${remSec}d)`;
          }
        }, 1000);
      } else {
        acceptBtn.textContent = '✅ Cocok — Simpan & Lanjut';
      }
    });
  }

  function closeLargeShotReview(decision) {
    if (state.reviewAutoTimer) {
      clearInterval(state.reviewAutoTimer);
      state.reviewAutoTimer = null;
    }
    const overlay = document.getElementById('shotReviewOverlay');
    if (overlay) overlay.style.display = 'none';

    const cb = state.reviewResolveCallback;
    state.reviewResolveCallback = null;
    if (cb && decision) {
      cb(decision);
    }
  }

  function getNextManualPoseIndex() {
    if (state.activeRetakeIndex !== null && state.activeRetakeIndex >= 0) {
      return state.activeRetakeIndex;
    }
    const firstEmpty = state.poseDataUrls.findIndex((p) => !p);
    return firstEmpty !== -1 ? firstEmpty : 0;
  }

  function setCaptureMechanism() {
    state.captureMechanism = 'manual';
    const autoWrap = document.getElementById('controlsAutoWrap');
    const manualWrap = document.getElementById('controlsManualWrap');
    if (autoWrap) autoWrap.style.display = 'none';
    if (manualWrap) manualWrap.style.display = 'flex';

    if (!state.isCapturingSequence) {
      const nextIdx = state.poseDataUrls.findIndex((p) => !p);
      state.activeRetakeIndex = nextIdx !== -1 ? nextIdx : 0;
    }
    renderPoseSlotsSidebar();
    updateCaptureButtons();
  }

  function renderPoseSlotsSidebar() {
    const list = document.getElementById('poseSlotsList');
    list.innerHTML = '';
    const layout = getSelectedLayout();

    for (let i = 0; i < layout.posesCount; i++) {
      // Group header for Strip 1 (Foto 1-3) and Strip 2 (Foto 4-6)
      if (i === 0) {
        const h1 = document.createElement('div');
        h1.className = 'strip-group-header';
        h1.textContent = '📄 Kertas Strip 1 (5×15 cm) — Foto 1 s/d 3';
        list.appendChild(h1);
      } else if (i === 3) {
        const h2 = document.createElement('div');
        h2.className = 'strip-group-header';
        h2.textContent = '📄 Kertas Strip 2 (5×15 cm) — Foto 4 s/d 6';
        list.appendChild(h2);
      }

      const card = document.createElement('div');
      const hasPhoto = !!state.poseDataUrls[i];
      const isTarget = state.activeRetakeIndex === i;
      card.className = `pose-slot-card ${hasPhoto ? 'filled' : ''} ${isTarget ? 'active-target' : ''}`;
      card.title = hasPhoto
        ? `Klik untuk melihat Foto ${i + 1} ukuran besar atau Foto Ulang`
        : `Klik untuk memilih Foto ${i + 1} sebagai target jepret`;

      card.onclick = async () => {
        if (state.isCapturingSequence) return;
        state.activeRetakeIndex = i;
        renderPoseSlotsSidebar();
        updateCaptureButtons();

        // If slot already has a photo, open it in the BIG Viewfinder Review so user can inspect clearly & retake!
        if (state.poseDataUrls[i]) {
          const decision = await showLargeShotReview(i, state.poseDataUrls[i], 0);
          if (decision === 'retake') {
            await retakeSinglePose(i);
          }
        }
      };

      const numBadge = document.createElement('div');
      numBadge.className = 'pose-slot-num';
      numBadge.textContent = `Foto ${i + 1}`;
      card.appendChild(numBadge);

      if (hasPhoto) {
        const img = document.createElement('img');
        img.src = state.poseDataUrls[i];
        card.appendChild(img);
      } else {
        const emptyTxt = document.createElement('span');
        emptyTxt.style.color = isTarget ? '#6b4226' : '#8a705c';
        emptyTxt.style.fontSize = '12.5px';
        emptyTxt.style.fontWeight = '700';
        emptyTxt.textContent = isTarget ? '🎯 Siap Jepret' : 'Belum Foto';
        card.appendChild(emptyTxt);
      }

      list.appendChild(card);
    }

    const retakeInfo = document.getElementById('retakeCounterInfo');
    if (retakeInfo) {
      retakeInfo.textContent = `Bebas Retake (${state.retakesUsed}x retake dilakukan)`;
    }
  }

  function updateCaptureButtons() {
    const layout = getSelectedLayout();
    const allFilled = state.poseDataUrls.length === layout.posesCount && state.poseDataUrls.every(Boolean);
    const startBtn = document.getElementById('btnStartCaptureSeq');
    const quickManualBtn = document.getElementById('btnQuickManualShot');
    const manualShutterBtn = document.getElementById('btnManualShutter');
    const nextBtn = document.getElementById('btnProceedToEditor');

    startBtn.disabled = state.isCapturingSequence;
    startBtn.innerHTML = allFilled ? '🔄 Foto Ulang Semua (Otomatis)' : `📸 Mulai Jepret Otomatis (${layout.posesCount} Foto)`;

    const targetPoseNum = getNextManualPoseIndex() + 1;
    const timerSec = Number(state.config.countdownSeconds) || 5;
    if (quickManualBtn) {
      quickManualBtn.disabled = state.isCapturingSequence;
      quickManualBtn.textContent = `Ambil Foto ${targetPoseNum}`;
    }
    if (manualShutterBtn) {
      manualShutterBtn.disabled = state.isCapturingSequence;
      manualShutterBtn.textContent = `📸 Ambil Foto ${targetPoseNum} (Timer ${timerSec} Detik / Spasi)`;
    }

    const counterBadge = document.getElementById('vfPoseCounterBadge');
    if (counterBadge && !state.isCapturingSequence) {
      const stripNum = targetPoseNum <= 3 ? 1 : 2;
      counterBadge.textContent = allFilled
        ? 'Semua 6 Foto Selesai! Klik Foto Mana Saja untuk Retake atau Lanjut Edit'
        : `Target: Foto ${targetPoseNum} dari ${layout.posesCount} (Kertas Strip ${stripNum})`;
    }

    nextBtn.style.display = allFilled && !state.isCapturingSequence ? 'inline-flex' : 'none';
  }

  // Reusable scratch canvas for zero-allocation instant HDMI frame grab
  const hdmiScratchCanvas = document.createElement('canvas');
  const hdmiScratchCtx = hdmiScratchCanvas.getContext('2d', { willReadFrequently: true });

  // Detect pillarbox/letterbox pure-black HDMI borders (e.g. when Canon 750D outputs 3:2 LiveView inside 16:9 HDMI)
  function detectCleanHdmiBounds(ctx, w, h) {
    const maxScanX = Math.floor(w * 0.16);
    const maxScanY = Math.floor(h * 0.14);
    const sampleYs = [0.25, 0.4, 0.5, 0.6, 0.75].map((r) => Math.floor(h * r));
    const sampleXs = [0.25, 0.4, 0.5, 0.6, 0.75].map((r) => Math.floor(w * r));
    const threshold = 12;

    let left = 0;
    let right = w;
    let top = 0;
    let bottom = h;

    try {
      // Scan left & right pillarbox bars
      for (const sy of sampleYs) {
        const row = ctx.getImageData(0, sy, w, 1).data;
        let l = 0;
        while (l < maxScanX) {
          const idx = l * 4;
          if (row[idx] > threshold || row[idx + 1] > threshold || row[idx + 2] > threshold) break;
          l++;
        }
        left = left === 0 ? l : Math.min(left, l);

        let r = w - 1;
        while (w - 1 - r < maxScanX) {
          const idx = r * 4;
          if (row[idx] > threshold || row[idx + 1] > threshold || row[idx + 2] > threshold) break;
          r--;
        }
        right = right === w ? r + 1 : Math.max(right, r + 1);
      }

      // Scan top & bottom letterbox bars
      for (const sx of sampleXs) {
        const col = ctx.getImageData(sx, 0, 1, h).data;
        let t = 0;
        while (t < maxScanY) {
          const idx = t * 4;
          if (col[idx] > threshold || col[idx + 1] > threshold || col[idx + 2] > threshold) break;
          t++;
        }
        top = top === 0 ? t : Math.min(top, t);

        let b = h - 1;
        while (h - 1 - b < maxScanY) {
          const idx = b * 4;
          if (col[idx] > threshold || col[idx + 1] > threshold || col[idx + 2] > threshold) break;
          b--;
        }
        bottom = bottom === h ? b + 1 : Math.max(bottom, b + 1);
      }
    } catch (_) {
      return { sx: 0, sy: 0, sw: w, sh: h };
    }

    // Only apply symmetric trim if genuine HDMI black bars (>8px) are detected
    const padX = left > 8 && (w - right) > 8 ? Math.min(left, w - right) + 2 : 0;
    const padY = top > 8 && (h - bottom) > 8 ? Math.min(top, h - bottom) + 2 : 0;
    const sx = Math.min(maxScanX, padX);
    const sy = Math.min(maxScanY, padY);
    const sw = Math.max(320, w - sx * 2);
    const sh = Math.max(240, h - sy * 2);
    return { sx, sy, sw, sh };
  }

  // Instant Zero-Delay Frame Grabber directly from live HDMI <video> buffer (0ms shutter/USB lag)
  function captureInstantHdmiFrameSync() {
    const t0 = performance.now();
    const videoEl = document.getElementById('liveVideo');
    const simCanvasEl = document.getElementById('simCanvas');

    let sourceEl = simCanvasEl;
    let rawW = simCanvasEl.width || 1920;
    let rawH = simCanvasEl.height || 1080;

    if (videoEl && videoEl.style.display !== 'none' && videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
      sourceEl = videoEl;
      rawW = videoEl.videoWidth;
      rawH = videoEl.videoHeight;
    }

    hdmiScratchCanvas.width = rawW;
    hdmiScratchCanvas.height = rawH;
    hdmiScratchCtx.drawImage(sourceEl, 0, 0, rawW, rawH);

    // 1. Optional auto-trim of DSLR HDMI black pillarbox/letterbox bars
    let crop = { sx: 0, sy: 0, sw: rawW, sh: rawH };
    if (sourceEl === videoEl && state.config.autoTrimHdmiBars !== false) {
      crop = detectCleanHdmiBounds(hdmiScratchCtx, rawW, rawH);
    }

    // 2. Optional extra HDMI zoom/crop (%) configured by Admin
    const zoomPct = Math.max(0, Math.min(25, Number(state.config.hdmiZoomPercent) || 0));
    if (zoomPct > 0) {
      const factor = 1 / (1 + zoomPct / 100);
      const zw = Math.round(crop.sw * factor);
      const zh = Math.round(crop.sh * factor);
      crop.sx += Math.round((crop.sw - zw) / 2);
      crop.sy += Math.round((crop.sh - zh) / 2);
      crop.sw = zw;
      crop.sh = zh;
    }

    // 3. Render final aspect-correct Full HD output (mirroring if enabled)
    const outCanvas = document.createElement('canvas');
    outCanvas.width = crop.sw;
    outCanvas.height = crop.sh;
    const outCtx = outCanvas.getContext('2d');

    if (state.config.mirrorLiveView) {
      outCtx.translate(outCanvas.width, 0);
      outCtx.scale(-1, 1);
    }

    outCtx.drawImage(
      hdmiScratchCanvas,
      crop.sx,
      crop.sy,
      crop.sw,
      crop.sh,
      0,
      0,
      outCanvas.width,
      outCanvas.height
    );

    const dataUrl = outCanvas.toDataURL('image/jpeg', 0.95);
    state.lastCaptureLatencyMs = Math.max(1, Math.round(performance.now() - t0));
    return {
      dataUrl,
      width: outCanvas.width,
      height: outCanvas.height,
      latencyMs: state.lastCaptureLatencyMs
    };
  }

  async function captureSinglePhotoFrame() {
    return captureInstantHdmiFrameSync().dataUrl;
  }

  // Countdown + Zero-Delay Instant Snap at the exact moment countdown hits 0
  async function runCountdownAndSnap(seconds) {
    const bubble = document.getElementById('countdownBubble');
    bubble.classList.add('active');
    for (let s = seconds; s >= 1; s--) {
      bubble.textContent = s;
      playBeep(s === 1 ? 1100 : 780, 150);
      await new Promise((r) => setTimeout(r, 950));
    }
    bubble.textContent = '📸';
    // Capture HDMI frame AT THE EXACT SAME INSTANT as shutter sound & white flash (0ms lag!)
    const snap = captureInstantHdmiFrameSync();
    playShutterSound();
    triggerFlashAnimation();
    await new Promise((r) => setTimeout(r, 120));
    bubble.classList.remove('active');
    return snap.dataUrl;
  }

  function triggerFlashAnimation() {
    if (!state.config.enableFlashEffect) return;
    const fl = document.getElementById('flashLayer');
    fl.classList.add('flash-on');
    setTimeout(() => fl.classList.remove('flash-on'), 110);
  }

  function loadDataUrlIntoImage(dataUrl) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = dataUrl;
    });
  }

  // Shoot 1 pose via zero-delay HDMI frame grab and immediately show BIG review overlay
  async function shootPoseWithLargeReview(poseIdx, countdownSec, autoReviewMs) {
    const layout = getSelectedLayout();
    let accepted = false;

    while (!accepted && state.sessionRemainingSeconds > 0 && state.currentScreen === 'capture') {
      state.activeRetakeIndex = poseIdx;
      renderPoseSlotsSidebar();
      const stripNum = poseIdx < 3 ? 1 : 2;
      document.getElementById('vfPoseCounterBadge').textContent =
        `Bersiap — Foto ${poseIdx + 1} dari ${layout.posesCount} (Kertas Strip ${stripNum})`;

      const dataUrl = await runCountdownAndSnap(countdownSec);
      state.poseDataUrls[poseIdx] = dataUrl;
      state.poseImgElements[poseIdx] = await loadDataUrlIntoImage(dataUrl);
      renderPoseSlotsSidebar();

      // Show BIG photo preview in viewfinder immediately so user can inspect & Retake
      const decision = await showLargeShotReview(poseIdx, dataUrl, autoReviewMs);
      if (decision === 'retake') {
        state.retakesUsed++;
        showToast(`Mengambil ulang Foto ${poseIdx + 1}... Bersiap bergaya!`);
      } else {
        accepted = true;
      }
    }
  }

  async function startFullCaptureSequence() {
    if (state.isCapturingSequence) return;
    const layout = getSelectedLayout();
    state.isCapturingSequence = true;
    state.poseDataUrls = new Array(layout.posesCount).fill(null);
    state.poseImgElements = new Array(layout.posesCount).fill(null);
    updateCaptureButtons();
    renderPoseSlotsSidebar();

    const countdownSec = Number(state.config.countdownSeconds) || 3;
    const reviewMs = Math.max(2500, Number(state.config.delayBetweenPosesMs) || 4000);

    for (let i = 0; i < layout.posesCount; i++) {
      if (state.sessionRemainingSeconds <= 0 || state.currentScreen !== 'capture') break;
      await shootPoseWithLargeReview(i, countdownSec, reviewMs);
    }

    state.activeRetakeIndex = null;
    state.isCapturingSequence = false;
    renderPoseSlotsSidebar();
    updateCaptureButtons();
    showToast('Semua 6 foto selesai! Anda masih bisa klik foto mana saja untuk Retake atau lanjut ke Edit.');
  }

  async function retakeSinglePose(poseIdx) {
    if (state.isCapturingSequence) return;
    if (!state.config.allowRetake) {
      return showToast('Fitur foto ulang dinonaktifkan oleh Admin.');
    }

    state.isCapturingSequence = true;
    state.retakesUsed++;
    updateCaptureButtons();

    const countdownSec = Number(state.config.countdownSeconds) || 5;

    await shootPoseWithLargeReview(poseIdx, countdownSec, 0);

    const nextEmpty = state.poseDataUrls.findIndex((p) => !p);
    state.activeRetakeIndex = nextEmpty !== -1 ? nextEmpty : poseIdx;
    state.isCapturingSequence = false;
    renderPoseSlotsSidebar();
    updateCaptureButtons();
  }

  async function captureManualNextPose() {
    if (state.isCapturingSequence) return;
    const targetIdx = getNextManualPoseIndex();
    const isReplacingExisting = !!state.poseDataUrls[targetIdx];
    if (isReplacingExisting) {
      state.retakesUsed++;
    }

    state.isCapturingSequence = true;
    updateCaptureButtons();

    const manualTimerSec = Number(state.config.countdownSeconds) || 5;

    // Shoot & open BIG review overlay (waits for user to click Cocok or Foto Ulang)
    await shootPoseWithLargeReview(targetIdx, manualTimerSec, 0);

    const nextEmpty = state.poseDataUrls.findIndex((p) => !p);
    state.activeRetakeIndex = nextEmpty !== -1 ? nextEmpty : 0;
    state.isCapturingSequence = false;
    renderPoseSlotsSidebar();
    updateCaptureButtons();

    if (state.poseDataUrls.every(Boolean)) {
      showToast('Semua 6 foto telah terisi! Silakan lanjut ke Edit Warna & Cetak 4R.');
    }
  }

  function getContrastTextColor(hex) {
    if (!hex || !hex.startsWith('#') || hex.length < 7) return '';
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const yiq = (r * 299 + g * 587 + b * 114) / 1000;
    return yiq >= 140 ? '#1c1917' : '#f8fafc';
  }

  // =========================================================================
  // SCREEN 4: PHOTO EDITOR (GRAYSCALE, COLOR TONES & 2 PHOTOSTRIPS ON 4R)
  // =========================================================================
  function initEditorScreen() {
    state.edit = {
      grayscale: 0,
      sepia: 0,
      brightness: 0,
      contrast: 0,
      saturation: 0,
      warmth: 0,
      softGlow: 0,
      vignette: 0,
      presetFilter: 'normal',
      stickerId: 'none',
      customCaption: state.config.eventSubtitle || 'Capture Your Best Moments',
      showDate: true,
      customBgColor: '',
      customTextColor: '',
      customCornerRadius: null,
      footerStyle: 'auto',
      placedStickers: [],
      activeStickerId: null
    };
    state.printCopies = Number(state.config.defaultPrintCount) || 1;

    ['grayscale', 'sepia', 'brightness', 'contrast', 'saturation', 'warmth', 'softGlow', 'vignette'].forEach((key) => {
      const input = document.getElementById(`slider-${key}`);
      const valSpan = document.getElementById(`val-${key}`);
      if (input) input.value = state.edit[key];
      if (valSpan) valSpan.textContent = state.edit[key];
    });

    const cornerSlider = document.getElementById('slider-cornerRadius');
    const cornerVal = document.getElementById('val-cornerRadius');
    if (cornerSlider) cornerSlider.value = 6;
    if (cornerVal) cornerVal.textContent = 'Default';

    const capInput = document.getElementById('inputCustomCaption');
    if (capInput) capInput.value = state.edit.customCaption;

    const dateChk = document.getElementById('chkShowDate');
    if (dateChk) dateChk.checked = state.edit.showDate;

    document.querySelectorAll('#frameColorSwatches .color-swatch').forEach((sw, i) => {
      sw.classList.toggle('active', i === 0);
    });
    document.querySelectorAll('#footerStylePills .pill-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.fstyle === 'auto');
    });

    renderEditorFilterPills();
    renderEditorFrameSwitcher();
    renderInteractiveStickerPalette();
    renderEditorStickerPills();
    updateActiveStickerToolbar();
    updatePrintCopiesControlUI();
    rerenderEditorCanvas();
  }

  function rerenderEditorCanvas(isExport = false) {
    const canvas = document.getElementById('compositeCanvas');
    const layout = getSelectedLayout();
    const template = getSelectedTemplate();
    window.renderPhotoboxComposite(
      canvas,
      layout,
      template,
      state.poseImgElements,
      state.edit,
      state.config,
      state.overlayImgCache,
      isExport,
      false
    );
  }

  function renderEditorFilterPills() {
    const filters = [
      { id: 'normal', label: '✨ Warna Asli (Normal)' },
      { id: 'bw', label: '🖤 Grayscale (Hitam Putih)' },
      { id: 'noir', label: '🎬 B&W High Contrast' },
      { id: 'soft-bw', label: '🌫️ Soft Mono (B&W Halus)' },
      { id: 'sepia', label: '📜 Sepia Klasik' },
      { id: 'vintage', label: '🎞️ Vintage 90s' },
      { id: 'beauty', label: '🌸 Bright Beauty' },
      { id: 'warm', label: '☀️ Warm Golden' },
      { id: 'cool', label: '❄️ Cool Cinema' },
      { id: 'vivid', label: '🌈 Pop Vivid (Warna Tajam)' },
      { id: 'pastel', label: '🍬 Soft Pastel' },
      { id: 'emerald', label: '🌲 Emerald Tone' }
    ];
    const container = document.getElementById('filterPillsContainer');
    container.innerHTML = '';
    filters.forEach((f) => {
      const btn = document.createElement('button');
      btn.className = `pill-btn ${state.edit.presetFilter === f.id ? 'active' : ''}`;
      btn.textContent = f.label;
      btn.onclick = () => {
        state.edit.presetFilter = f.id;
        // Sync grayscale slider visual hint if grayscale preset is chosen
        if (f.id === 'bw' || f.id === 'noir' || f.id === 'soft-bw') {
          state.edit.grayscale = 100;
        } else if (state.edit.grayscale === 100) {
          state.edit.grayscale = 0;
        }
        const gSlider = document.getElementById('slider-grayscale');
        const gVal = document.getElementById('val-grayscale');
        if (gSlider) gSlider.value = state.edit.grayscale;
        if (gVal) gVal.textContent = state.edit.grayscale;

        renderEditorFilterPills();
        rerenderEditorCanvas();
      };
      container.appendChild(btn);
    });
  }

  function renderEditorFrameSwitcher() {
    const container = document.getElementById('editorFramePills');
    container.innerHTML = '';
    getAllTemplates().forEach((tpl) => {
      const btn = document.createElement('button');
      btn.className = `pill-btn ${state.selectedTemplateId === tpl.id ? 'active' : ''}`;
      btn.textContent = tpl.name;
      btn.onclick = () => {
        state.selectedTemplateId = tpl.id;
        renderEditorFrameSwitcher();
        rerenderEditorCanvas();
      };
      container.appendChild(btn);
    });
  }

  function renderInteractiveStickerPalette() {
    const container = document.getElementById('interactiveStickerPalette');
    if (!container || !window.INTERACTIVE_STICKER_PALETTE) return;
    container.innerHTML = '';
    window.INTERACTIVE_STICKER_PALETTE.forEach((item) => {
      const btn = document.createElement('button');
      btn.className = 'pill-btn';
      btn.type = 'button';
      btn.textContent = item.label;
      btn.onclick = () => {
        const id = `stk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const jitterX = (Math.random() - 0.5) * 0.22;
        const jitterY = (Math.random() - 0.5) * 0.22;
        const newSticker = {
          id,
          text: item.text,
          isBadge: !!item.isBadge,
          bg: item.bg || '#f97316',
          fg: item.fg || '#ffffff',
          x: Math.max(0.15, Math.min(0.85, 0.5 + jitterX)),
          y: Math.max(0.15, Math.min(0.85, 0.5 + jitterY)),
          scale: item.scale || 1.0,
          rotation: 0
        };
        state.edit.placedStickers.push(newSticker);
        state.edit.activeStickerId = id;
        updateActiveStickerToolbar();
        rerenderEditorCanvas();
        showToast('Stiker ditambahkan! Klik & geser stiker di atas bingkai untuk memindahkan.');
      };
      container.appendChild(btn);
    });
  }

  function updateActiveStickerToolbar() {
    const toolbar = document.getElementById('activeStickerToolbar');
    const clearBtn = document.getElementById('btnClearAllStickers');
    const hasActive = state.edit.placedStickers.some((s) => s.id === state.edit.activeStickerId);
    if (toolbar) toolbar.style.display = hasActive ? 'inline-flex' : 'none';
    if (clearBtn) clearBtn.style.display = state.edit.placedStickers.length > 0 ? 'inline-flex' : 'none';
  }

  function renderEditorStickerPills() {
    const container = document.getElementById('stickerPillsContainer');
    container.innerHTML = '';
    window.STICKER_OPTIONS.forEach((st) => {
      const btn = document.createElement('button');
      btn.className = `pill-btn ${state.edit.stickerId === st.id ? 'active' : ''}`;
      btn.textContent = st.label;
      btn.onclick = () => {
        state.edit.stickerId = st.id;
        renderEditorStickerPills();
        rerenderEditorCanvas();
      };
      container.appendChild(btn);
    });
  }

  function updatePrintCopiesControlUI() {
    const valEl = document.getElementById('printCopiesVal');
    const minusBtn = document.getElementById('btnCopyMinus');
    const plusBtn = document.getElementById('btnCopyPlus');
    const noteEl = document.getElementById('printRuleNote');

    valEl.textContent = state.printCopies;
    const totalStrips = state.printCopies * 2;
    if (!state.config.allowUserChangePrintCount) {
      minusBtn.disabled = true;
      plusBtn.disabled = true;
      noteEl.textContent = `Dikunci Admin: ${state.printCopies} Kertas 4R = ${totalStrips} Kertas Photostrip (5×15 cm)`;
    } else {
      minusBtn.disabled = state.printCopies <= 1;
      plusBtn.disabled = state.printCopies >= (state.config.maxPrintCount || 10);
      noteEl.textContent = `${state.printCopies} Lembar 4R = ${totalStrips} Kertas Photostrip (5×15 cm) • 6 Foto Berbeda`;
    }
  }

  // =========================================================================
  // SCREEN 5: SAVE, PRINT 4R (2 STRIPS OF 5x15 CM) & QR DOWNLOAD
  // =========================================================================
  async function handleFinishAndPrint(doPrint = true) {
    const btnPrint = document.getElementById('btnPrintNow');
    const originalText = btnPrint.innerHTML;
    btnPrint.disabled = true;
    btnPrint.innerHTML = '⏳ Memproses & Mencetak...';

    try {
      const compositeCanvas = document.getElementById('compositeCanvas');
      const layout = getSelectedLayout();
      const tpl = getSelectedTemplate();

      rerenderEditorCanvas(true);
      const compositeDataUrl = compositeCanvas.toDataURL('image/png');
      const printSheetDataUrl = window.buildPrintSheetDataUrl(compositeCanvas);

      const res = await fetch('/api/session/save-and-print', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          compositeDataUrl,
          printSheetDataUrl,
          rawPoses: state.poseDataUrls,
          copies: state.printCopies,
          doPrint,
          templateId: tpl.id,
          templateName: tpl.name,
          layoutId: layout.id
        })
      });

      const data = await res.json();
      if (!data.success) {
        throw new Error(data.error || 'Gagal menyimpan sesi');
      }

      state.lastSavedSession = data;

      document.getElementById('finishPreviewImg').src = compositeDataUrl;
      document.getElementById('finishSessionId').textContent = data.session.sessionId;
      const printFailed = doPrint && data.printResult && data.printResult.success === false;
      if (!doPrint) {
        document.getElementById('finishPrintStatus').textContent = 'Disimpan tanpa mencetak';
      } else if (printFailed) {
        document.getElementById('finishPrintStatus').textContent =
          `Gagal Silent Print (${data.printResult.error || 'Printer tidak merespons'}). Membuka dialog cetak alternatif...`;
      } else {
        document.getElementById('finishPrintStatus').textContent =
          `Berhasil mencetak ${data.copies} Kertas 4R (${data.copies * 2} Strip 5×15 cm • 6 Foto Berbeda) ke Printer (${state.config.selectedPrinter || 'Default Windows'})`;
      }
      document.getElementById('finishSavedPath').textContent = data.savedPath;
      document.getElementById('btnDirectDownload').href = compositeDataUrl;
      document.getElementById('btnDirectDownload').download = `${data.session.sessionId}_4R_2Strip.png`;

      const qrBox = document.getElementById('qrDownloadSection');
      if (state.config.enableQrDownload && data.downloadUrl) {
        qrBox.style.display = 'flex';
        window.renderQRCodeToCanvas(document.getElementById('qrCanvas'), data.downloadUrl, 165);
        document.getElementById('qrUrlText').textContent = data.downloadUrl;
      } else {
        qrBox.style.display = 'none';
      }

      if (doPrint && (!state.config.silentPrint || printFailed)) {
        const printArea = document.getElementById('printableArea');
        printArea.innerHTML = `<img src="${printSheetDataUrl}" style="max-width:100%;max-height:100vh;" />`;
        setTimeout(() => window.print(), 350);
      }

      goToScreen('finish');
      if (printFailed) {
        showToast(`Peringatan Printer: ${data.printResult.error}`);
      } else {
        showToast(doPrint ? `Berhasil mengirim ${data.copies} lembar 4R (2 strip 5×15 cm) ke printer!` : 'Foto berhasil disimpan!');
      }
    } catch (err) {
      showToast(`Gagal: ${err.message}`);
    } finally {
      btnPrint.disabled = false;
      btnPrint.innerHTML = originalText;
    }
  }

  // =========================================================================
  // ADMIN PANEL
  // =========================================================================
  function promptOpenAdmin() {
    const pin = prompt('Masukkan PIN Admin Photobox:', '');
    if (pin === null) return;
    if (pin === (state.config.adminPin || '1234')) {
      openAdminModal();
    } else {
      showToast('PIN Admin salah!');
    }
  }

  async function openAdminModal() {
    const modal = document.getElementById('adminModalBackdrop');
    modal.classList.add('open');

    const cfg = state.config;
    document.getElementById('admStudioName').value = cfg.studioName || '';
    document.getElementById('admEventSubtitle').value = cfg.eventSubtitle || '';
    document.getElementById('admFooterWatermark').value = cfg.footerWatermark || '';
    document.getElementById('admPin').value = cfg.adminPin || '1234';

    document.getElementById('admDefaultPrintCount').value = cfg.defaultPrintCount ?? 1;
    document.getElementById('admAllowUserChangePrint').checked = !!cfg.allowUserChangePrintCount;
    document.getElementById('admMaxPrintCount').value = cfg.maxPrintCount ?? 6;
    document.getElementById('admPaperSize').value = '4R';
    document.getElementById('admDuplicateStrip').checked = true;
    document.getElementById('admSilentPrint').checked = !!cfg.silentPrint;

    const sessMinInput = document.getElementById('admSessionDurationMinutes');
    if (sessMinInput) sessMinInput.value = cfg.sessionDurationMinutes ?? 6;
    const normalizedMode = (cfg.cameraMode === 'hybrid' || cfg.cameraMode === 'digicam' || !cfg.cameraMode) ? 'hdmi' : cfg.cameraMode;
    document.getElementById('admCameraMode').value = normalizedMode;
    const resSel = document.getElementById('admHdmiResolution');
    if (resSel) resSel.value = cfg.hdmiResolution || '1080p';
    const fpsSel = document.getElementById('admHdmiFps');
    if (fpsSel) fpsSel.value = String(cfg.hdmiTargetFps || 60);
    const zoomInput = document.getElementById('admHdmiZoomPercent');
    if (zoomInput) zoomInput.value = cfg.hdmiZoomPercent ?? 0;
    const trimChk = document.getElementById('admAutoTrimHdmiBars');
    if (trimChk) trimChk.checked = cfg.autoTrimHdmiBars !== false;

    document.getElementById('admCountdown').value = cfg.countdownSeconds ?? 5;
    document.getElementById('admDelayBetween').value = cfg.delayBetweenPosesMs ?? 4000;
    document.getElementById('admMirrorLive').checked = !!cfg.mirrorLiveView;
    document.getElementById('admAllowRetake').checked = !!cfg.allowRetake;
    document.getElementById('admEnableQr').checked = !!cfg.enableQrDownload;

    await refreshAdminHardwareStatus();
    await loadAdminSessionsGallery();
    renderAdminCustomTemplatesList();
  }

  async function refreshAdminHardwareStatus() {
    try {
      const pRes = await fetch('/api/printers').then((r) => r.json());
      const sel = document.getElementById('admSelectedPrinter');
      const defPrinter = Array.isArray(pRes.printers) ? pRes.printers.find((p) => p.Default) : null;
      sel.innerHTML = `<option value="Default">Default Printer Windows${defPrinter ? ` (${defPrinter.Name})` : ''}</option>`;
      if (Array.isArray(pRes.printers)) {
        pRes.printers.forEach((p) => {
          if (p.Name && p.Name !== 'Default') {
            const opt = document.createElement('option');
            opt.value = p.Name;
            opt.textContent = `${p.Name}${p.Default ? ' (Utama)' : ''}`;
            sel.appendChild(opt);
          }
        });
      }
      sel.value = state.config.selectedPrinter || 'Default';
    } catch (_) {}

    let browserVideoInputs = [];
    try {
      browserVideoInputs = await enumerateVideoDevicesWithLabels();
      const vSel = document.getElementById('admVideoDevice');
      vSel.innerHTML = '<option value="">Otomatis — Prioritaskan HDMI Capture Card</option>';
      browserVideoInputs.forEach((d, idx) => {
        const opt = document.createElement('option');
        opt.value = d.deviceId;
        const rawLabel = d.label || `Perangkat Video #${idx + 1}`;
        const tag = isHdmiCaptureLabel(rawLabel)
          ? '⚡ [HDMI Capture]'
          : (isInternalWebcamLabel(rawLabel) ? '💻 [Webcam Internal]' : '🎥 [Video Input]');
        opt.textContent = `${tag} ${rawLabel}`;
        opt.dataset.rawLabel = rawLabel;
        vSel.appendChild(opt);
      });
      const savedId = state.selectedVideoDeviceId || state.config.selectedVideoDeviceId || '';
      if (savedId && [...vSel.options].some((o) => o.value === savedId)) {
        vSel.value = savedId;
      } else if (state.config.selectedVideoDeviceLabel) {
        const matchOpt = [...vSel.options].find((o) => o.dataset.rawLabel === state.config.selectedVideoDeviceLabel);
        vSel.value = matchOpt ? matchOpt.value : '';
      } else {
        vSel.value = '';
      }
    } catch (_) {}

    try {
      const camStatus = await fetch('/api/camera/status').then((r) => r.json());
      state.cameraStatus = camStatus;
      const box = document.getElementById('admCanonDiagnosticBox');
      const browserHdmi = browserVideoInputs.find((d) => isHdmiCaptureLabel(d.label));
      const hdmiDetected = camStatus.hdmiCaptureDetected || !!browserHdmi;
      const detectedName = browserHdmi?.label || camStatus.cameraName || 'Belum terdeteksi';
      const activeDesc = state.activeStreamInfo.active
        ? `<span style="color:#2f6f4e;font-weight:700;">Streaming Aktif — ${state.activeStreamInfo.label} (${state.activeStreamInfo.width}×${state.activeStreamInfo.height} @ ${state.activeStreamInfo.fps}fps)</span>`
        : '<span style="color:#7c604c;">Standby (Aktif otomatis saat masuk layar Pemotretan)</span>';

      box.innerHTML = `
        <div><strong>Jalur Koneksi Kamera:</strong> <span style="color:#6b4226;font-weight:700;">⚡ HDMI Capture Card (Tanpa Kabel USB Mini-B • 0ms Shutter Delay)</span></div>
        <div><strong>Deteksi HDMI Capture Card:</strong> ${hdmiDetected ? `<span style="color:#2f6f4e;font-weight:700;">Terdeteksi (${detectedName})</span>` : '<span style="color:#b4691e;font-weight:600;">Belum terdeteksi — Colokkan HDMI Capture Card ke port USB PC</span>'}</div>
        <div><strong>Status Stream LiveView:</strong> ${activeDesc}</div>
        <div style="font-size:12px;color:var(--text-muted);margin-top:4px;">💡 <strong>Tips Canon EOS 750D Clean HDMI:</strong> Hubungkan kabel <em>Mini-HDMI ke HDMI Capture Card</em>, putar kamera ke mode <strong>Movie (🎥) 1080p</strong> atau LiveView, geser lensa ke <strong>MF</strong> (atau matikan kotak AF), tekan tombol <strong>INFO</strong> sampai layar bersih tanpa ikon, dan set <em>Auto Power Off = Disable</em>.</div>
      `;
      applyConfigToUI();
    } catch (_) {}
  }

  async function saveAdminSettings() {
    const vSel = document.getElementById('admVideoDevice');
    const chosenDevId = vSel ? vSel.value : '';
    const chosenOpt = vSel && vSel.selectedIndex >= 0 ? vSel.options[vSel.selectedIndex] : null;
    const chosenDevLabel = chosenDevId && chosenOpt ? (chosenOpt.dataset.rawLabel || '') : '';

    const newConfig = {
      ...state.config,
      studioName: document.getElementById('admStudioName').value.trim() || 'PHOTOBOX STUDIO',
      eventSubtitle: document.getElementById('admEventSubtitle').value.trim(),
      footerWatermark: document.getElementById('admFooterWatermark').value.trim(),
      adminPin: document.getElementById('admPin').value.trim() || '1234',

      defaultPrintCount: Math.max(1, parseInt(document.getElementById('admDefaultPrintCount').value, 10) || 1),
      allowUserChangePrintCount: document.getElementById('admAllowUserChangePrint').checked,
      maxPrintCount: Math.max(1, parseInt(document.getElementById('admMaxPrintCount').value, 10) || 6),
      selectedPrinter: document.getElementById('admSelectedPrinter').value,
      paperSize: '4R',
      duplicateStripOn4R: true,
      silentPrint: document.getElementById('admSilentPrint').checked,

      sessionDurationMinutes: Math.max(1, parseInt(document.getElementById('admSessionDurationMinutes')?.value, 10) || 6),
      cameraMode: document.getElementById('admCameraMode').value,
      hdmiResolution: document.getElementById('admHdmiResolution')?.value || '1080p',
      hdmiTargetFps: parseInt(document.getElementById('admHdmiFps')?.value, 10) || 60,
      selectedVideoDeviceId: chosenDevId,
      selectedVideoDeviceLabel: chosenDevLabel,
      autoTrimHdmiBars: document.getElementById('admAutoTrimHdmiBars') ? document.getElementById('admAutoTrimHdmiBars').checked : true,
      hdmiZoomPercent: Math.max(0, Math.min(25, parseInt(document.getElementById('admHdmiZoomPercent')?.value, 10) || 0)),
      countdownSeconds: Math.max(1, parseInt(document.getElementById('admCountdown').value, 10) || 5),
      delayBetweenPosesMs: Math.max(1000, parseInt(document.getElementById('admDelayBetween').value, 10) || 4000),
      mirrorLiveView: document.getElementById('admMirrorLive').checked,
      allowRetake: document.getElementById('admAllowRetake').checked,
      maxRetakes: 999,
      enableQrDownload: document.getElementById('admEnableQr').checked
    };

    state.selectedVideoDeviceId = chosenDevId;

    const res = await fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newConfig)
    }).then((r) => r.json());

    if (res.success) {
      state.config = res.config;
      updateMirrorClass();
      applyConfigToUI();
      updatePrintCopiesControlUI();
      document.getElementById('adminModalBackdrop').classList.remove('open');
      showToast('Pengaturan HDMI & Admin berhasil disimpan!');
      if (state.currentScreen === 'capture') {
        startCameraViewfinder();
      }
    }
  }

  async function handleUploadCustomTemplate() {
    const nameInput = document.getElementById('admNewTplName');
    const layoutSelect = document.getElementById('admNewTplLayout');
    const fileInput = document.getElementById('admNewTplFile');

    if (!nameInput.value.trim()) {
      return showToast('Masukkan nama bingkai terlebih dahulu.');
    }
    if (!fileInput.files || !fileInput.files[0]) {
      return showToast('Pilih file gambar PNG transparan terlebih dahulu.');
    }

    const file = fileInput.files[0];
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const overlayDataUrl = ev.target.result;
      const res = await fetch('/api/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: nameInput.value.trim(),
          layoutId: layoutSelect.value,
          overlayDataUrl
        })
      }).then((r) => r.json());

      if (res.success) {
        state.customTemplates = res.customTemplates;
        await preloadOverlayImage(res.template.overlayUrl, true);
        nameInput.value = '';
        fileInput.value = '';
        renderAdminCustomTemplatesList();
        if (state.currentScreen === 'templates') renderTemplateGrid();
        showToast('Template Bingkai Photostrip PNG berhasil ditambahkan!');
      } else {
        showToast(res.error || 'Gagal mengunggah template');
      }
    };
    reader.readAsDataURL(file);
  }

  function renderAdminCustomTemplatesList() {
    const box = document.getElementById('admCustomTemplatesList');
    if (!state.customTemplates.length) {
      box.innerHTML = '<p style="color:var(--text-muted);font-size:13px;">Belum ada bingkai PNG kustom yang diunggah.</p>';
      return;
    }
    box.innerHTML = '';
    state.customTemplates.forEach((t) => {
      const row = document.createElement('div');
      row.className = 'admin-list-row';
      row.innerHTML = `
        <div>
          <strong>${t.name}</strong> <span style="font-size:12px;color:var(--text-muted);">(Photostrip 5×15 cm • 3 Foto/Strip)</span>
        </div>
        <button class="btn btn-danger btn-sm" data-del="${t.id}">Hapus</button>
      `;
      row.querySelector('button').onclick = async () => {
        const res = await fetch(`/api/templates/${t.id}`, { method: 'DELETE' }).then((r) => r.json());
        if (res.success) {
          state.customTemplates = res.customTemplates;
          renderAdminCustomTemplatesList();
          if (state.currentScreen === 'templates') renderTemplateGrid();
        }
      };
      box.appendChild(row);
    });
  }

  async function loadAdminSessionsGallery() {
    const container = document.getElementById('admSessionsList');
    try {
      const data = await fetch('/api/sessions').then((r) => r.json());
      document.getElementById('admStatTodayPrints').textContent = `${data.stats?.totalPrintedToday || 0} Lembar 4R Dicetak Hari Ini`;
      if (!data.sessions || data.sessions.length === 0) {
        container.innerHTML = '<p style="color:var(--text-muted);">Belum ada riwayat sesi pemotretan.</p>';
        return;
      }
      container.innerHTML = '';
      data.sessions.forEach((s) => {
        const item = document.createElement('div');
        item.className = 'admin-list-row';
        item.innerHTML = `
          <div style="display:flex;align-items:center;gap:12px;">
            <img src="${s.finalImageUrl}" style="width:52px;height:52px;object-fit:cover;border-radius:6px;border:1px solid var(--border-subtle);" />
            <div>
              <div style="font-weight:700;">${s.sessionId} • ${s.templateName}</div>
              <div style="font-size:12px;color:var(--text-muted);">${new Date(s.createdAt).toLocaleString('id-ID')} • Dicetak: ${s.copiesPrinted} lembar 4R</div>
            </div>
          </div>
          <div style="display:flex;gap:8px;">
            <a href="${s.finalImageUrl}" download="${s.sessionId}.png" class="btn btn-secondary btn-sm" style="text-decoration:none;">Unduh</a>
            <button class="btn btn-primary btn-sm" data-reprint="${s.finalImageUrl}">Cetak Ulang (${state.config.defaultPrintCount}x)</button>
          </div>
        `;
        item.querySelector('[data-reprint]').onclick = async () => {
          if (!confirm(`Apakah Anda yakin ingin mencetak ulang foto sesi ${s.sessionId} (${state.config.defaultPrintCount} lembar 4R)?`)) {
            return;
          }
          showToast(`Mencetak ulang ${s.sessionId}...`);
          const r = await fetch('/api/session/reprint', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ imageUrl: s.finalImageUrl, copies: state.config.defaultPrintCount })
          }).then((res) => res.json());
          showToast(r.success ? 'Cetak ulang berhasil dikirim ke printer!' : 'Gagal mencetak ulang');
        };
        container.appendChild(item);
      });
    } catch (_) {}
  }

  function openPrintConfirmationModal() {
    const compositeCanvas = document.getElementById('compositeCanvas');
    const tpl = getSelectedTemplate();
    const previewImg = document.getElementById('confirmPrintPreviewImg');
    if (compositeCanvas && previewImg) {
      rerenderEditorCanvas(true);
      previewImg.src = compositeCanvas.toDataURL('image/png');
    }
    const totalStrips = state.printCopies * 2;
    document.getElementById('confirmPrintCopiesLabel').textContent =
      `${state.printCopies} Lembar 4R (${totalStrips} Kertas Strip 5×15 cm)`;
    document.getElementById('confirmPrintTemplateLabel').textContent = tpl ? tpl.name : '-';
    document.getElementById('printConfirmModalBackdrop').classList.add('open');
  }

  function bindInteractiveCanvasEvents() {
    const canvas = document.getElementById('compositeCanvas');
    if (!canvas) return;
    let isDraggingSticker = false;

    function getNormalizedCoords(e) {
      const rect = canvas.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      return {
        nx: Math.max(0.03, Math.min(0.97, (clientX - rect.left) / rect.width)),
        ny: Math.max(0.03, Math.min(0.97, (clientY - rect.top) / rect.height))
      };
    }

    canvas.addEventListener('pointerdown', (e) => {
      if (!state.edit.placedStickers.length) return;
      const { nx, ny } = getNormalizedCoords(e);
      let hit = null;
      for (let i = state.edit.placedStickers.length - 1; i >= 0; i--) {
        const s = state.edit.placedStickers[i];
        const dx = nx - s.x;
        const dy = ny - s.y;
        if (Math.hypot(dx, dy) < 0.085 * (s.scale || 1)) {
          hit = s;
          break;
        }
      }
      if (hit) {
        state.edit.activeStickerId = hit.id;
        isDraggingSticker = true;
        canvas.setPointerCapture(e.pointerId);
        canvas.style.cursor = 'grabbing';
      } else {
        state.edit.activeStickerId = null;
      }
      updateActiveStickerToolbar();
      rerenderEditorCanvas();
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!isDraggingSticker || !state.edit.activeStickerId) return;
      const active = state.edit.placedStickers.find((s) => s.id === state.edit.activeStickerId);
      if (!active) return;
      const { nx, ny } = getNormalizedCoords(e);
      active.x = nx;
      active.y = ny;
      rerenderEditorCanvas();
    });

    const stopDrag = () => {
      isDraggingSticker = false;
      canvas.style.cursor = 'grab';
    };
    canvas.addEventListener('pointerup', stopDrag);
    canvas.addEventListener('pointercancel', stopDrag);
  }

  // =========================================================================
  // EVENT LISTENERS BINDING
  // =========================================================================
  window.addEventListener('DOMContentLoaded', () => {
    loadInitialData();
    bindInteractiveCanvasEvents();

    document.getElementById('btnStartPhotobox').onclick = () => goToScreen('templates');
    document.getElementById('btnBackToHome').onclick = () => goToScreen('home');
    document.getElementById('btnConfirmTemplate').onclick = () => startNewCaptureSession();
    const btnReloadTpl = document.getElementById('btnReloadTemplates');
    if (btnReloadTpl) {
      btnReloadTpl.onclick = async () => {
        btnReloadTpl.disabled = true;
        btnReloadTpl.textContent = '⏳ Memuat...';
        await reloadTemplatesFromServer(false);
        showToast('Daftar bingkai berhasil dimuat ulang!');
        btnReloadTpl.disabled = false;
        btnReloadTpl.textContent = '🔄 Muat Ulang Bingkai';
      };
    }

    // Capture Mechanisms & Large Review Actions
    document.getElementById('btnModeAuto').onclick = () => setCaptureMechanism('auto');
    document.getElementById('btnModeManual').onclick = () => setCaptureMechanism('manual');
    document.getElementById('btnStartCaptureSeq').onclick = () => startFullCaptureSequence();
    document.getElementById('btnQuickManualShot').onclick = () => captureManualNextPose();
    document.getElementById('btnManualShutter').onclick = () => captureManualNextPose();

    document.getElementById('btnReviewRetakeNow').onclick = () => closeLargeShotReview('retake');
    document.getElementById('btnReviewAcceptNext').onclick = () => closeLargeShotReview('accept');

    document.getElementById('btnProceedToEditor').onclick = () => goToScreen('editor');

    // Interactive Frame Color Swatches & Custom Picker
    document.querySelectorAll('#frameColorSwatches .color-swatch').forEach((sw) => {
      sw.onclick = () => {
        document.querySelectorAll('#frameColorSwatches .color-swatch').forEach((b) => b.classList.remove('active'));
        sw.classList.add('active');
        const col = sw.dataset.color || '';
        state.edit.customBgColor = col;
        state.edit.customTextColor = col ? getContrastTextColor(col) : '';
        rerenderEditorCanvas();
      };
    });

    const customColInput = document.getElementById('inputCustomFrameColor');
    if (customColInput) {
      customColInput.oninput = (e) => {
        document.querySelectorAll('#frameColorSwatches .color-swatch').forEach((b) => b.classList.remove('active'));
        state.edit.customBgColor = e.target.value;
        state.edit.customTextColor = getContrastTextColor(e.target.value);
        rerenderEditorCanvas();
      };
    }

    const cornerSlider = document.getElementById('slider-cornerRadius');
    if (cornerSlider) {
      cornerSlider.oninput = (e) => {
        state.edit.customCornerRadius = Number(e.target.value);
        document.getElementById('val-cornerRadius').textContent = `${e.target.value}px`;
        rerenderEditorCanvas();
      };
    }

    document.querySelectorAll('#footerStylePills .pill-btn').forEach((btn) => {
      btn.onclick = () => {
        document.querySelectorAll('#footerStylePills .pill-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.edit.footerStyle = btn.dataset.fstyle || 'auto';
        rerenderEditorCanvas();
      };
    });

    const btnResetFrameCustom = document.getElementById('btnResetFrameCustom');
    if (btnResetFrameCustom) {
      btnResetFrameCustom.onclick = () => {
        state.edit.customBgColor = '';
        state.edit.customTextColor = '';
        state.edit.customCornerRadius = null;
        state.edit.footerStyle = 'auto';
        document.getElementById('slider-cornerRadius').value = 6;
        document.getElementById('val-cornerRadius').textContent = 'Default';
        document.querySelectorAll('#frameColorSwatches .color-swatch').forEach((sw, i) => sw.classList.toggle('active', i === 0));
        document.querySelectorAll('#footerStylePills .pill-btn').forEach((b) => b.classList.toggle('active', b.dataset.fstyle === 'auto'));
        rerenderEditorCanvas();
      };
    }

    const btnSwapPoses = document.getElementById('btnSwapPoses');
    if (btnSwapPoses) {
      btnSwapPoses.onclick = () => {
        if (state.poseImgElements.length < 2) return;
        state.poseImgElements.push(state.poseImgElements.shift());
        state.poseDataUrls.push(state.poseDataUrls.shift());
        rerenderEditorCanvas();
        showToast('Urutan foto berhasil diputar!');
      };
    }

    document.getElementById('btnStickerScaleUp').onclick = () => {
      const s = state.edit.placedStickers.find((x) => x.id === state.edit.activeStickerId);
      if (s) { s.scale = Math.min(2.8, (s.scale || 1) + 0.18); rerenderEditorCanvas(); }
    };
    document.getElementById('btnStickerScaleDown').onclick = () => {
      const s = state.edit.placedStickers.find((x) => x.id === state.edit.activeStickerId);
      if (s) { s.scale = Math.max(0.4, (s.scale || 1) - 0.18); rerenderEditorCanvas(); }
    };
    document.getElementById('btnStickerRotate').onclick = () => {
      const s = state.edit.placedStickers.find((x) => x.id === state.edit.activeStickerId);
      if (s) { s.rotation = ((s.rotation || 0) + 18) % 360; rerenderEditorCanvas(); }
    };
    document.getElementById('btnStickerDelete').onclick = () => {
      state.edit.placedStickers = state.edit.placedStickers.filter((x) => x.id !== state.edit.activeStickerId);
      state.edit.activeStickerId = null;
      updateActiveStickerToolbar();
      rerenderEditorCanvas();
    };
    document.getElementById('btnClearAllStickers').onclick = () => {
      state.edit.placedStickers = [];
      state.edit.activeStickerId = null;
      updateActiveStickerToolbar();
      rerenderEditorCanvas();
    };

    // Editor Photo Sliders (including Grayscale & Sepia)
    ['grayscale', 'sepia', 'brightness', 'contrast', 'saturation', 'warmth', 'softGlow', 'vignette'].forEach((key) => {
      const slider = document.getElementById(`slider-${key}`);
      const valSpan = document.getElementById(`val-${key}`);
      if (slider) {
        slider.oninput = () => {
          state.edit[key] = Number(slider.value);
          if (valSpan) valSpan.textContent = slider.value;
          rerenderEditorCanvas();
        };
      }
    });

    document.getElementById('btnResetAdjustments').onclick = () => {
      ['grayscale', 'sepia', 'brightness', 'contrast', 'saturation', 'warmth', 'softGlow', 'vignette'].forEach((key) => {
        state.edit[key] = 0;
        const sl = document.getElementById(`slider-${key}`);
        const vl = document.getElementById(`val-${key}`);
        if (sl) sl.value = 0;
        if (vl) vl.textContent = '0';
      });
      state.edit.presetFilter = 'normal';
      renderEditorFilterPills();
      rerenderEditorCanvas();
    };

    document.getElementById('inputCustomCaption').oninput = (e) => {
      state.edit.customCaption = e.target.value;
      rerenderEditorCanvas();
    };

    document.getElementById('chkShowDate').onchange = (e) => {
      state.edit.showDate = e.target.checked;
      rerenderEditorCanvas();
    };

    document.getElementById('btnCopyMinus').onclick = () => {
      if (!state.config.allowUserChangePrintCount) return;
      if (state.printCopies > 1) {
        state.printCopies--;
        updatePrintCopiesControlUI();
      }
    };
    document.getElementById('btnCopyPlus').onclick = () => {
      if (!state.config.allowUserChangePrintCount) return;
      if (state.printCopies < (state.config.maxPrintCount || 10)) {
        state.printCopies++;
        updatePrintCopiesControlUI();
      }
    };

    document.getElementById('btnPrintNow').onclick = () => openPrintConfirmationModal();
    document.getElementById('btnCancelPrintConfirm').onclick = () => {
      document.getElementById('printConfirmModalBackdrop').classList.remove('open');
    };
    document.getElementById('btnConfirmPrintYes').onclick = () => {
      document.getElementById('printConfirmModalBackdrop').classList.remove('open');
      handleFinishAndPrint(true);
    };
    document.getElementById('btnSaveOnly').onclick = () => handleFinishAndPrint(false);
    document.getElementById('btnNewSessionFromFinish').onclick = () => goToScreen('home', { force: true });

    const btnAdminForceReset = document.getElementById('btnAdminForceResetSession');
    if (btnAdminForceReset) {
      btnAdminForceReset.onclick = () => {
        if (!confirm('Reset sesi pelanggan saat ini dan kembali ke layar awal?')) return;
        document.getElementById('adminModalBackdrop').classList.remove('open');
        state.isCapturingSequence = false;
        goToScreen('home', { force: true });
        showToast('Sesi berhasil di-reset ke layar awal oleh Admin.');
      };
    }

    document.getElementById('btnOpenAdmin').onclick = () => promptOpenAdmin();

    // Block Browser Back button & Mouse Back button once capture session starts
    pushHistoryGuard();
    window.addEventListener('popstate', () => {
      pushHistoryGuard();
      if (isSessionLockedFromBack()) {
        showToast('Sesi pemotretan sedang berjalan — tidak dapat kembali.');
      } else if (state.currentScreen === 'templates') {
        goToScreen('home');
      }
    });

    let brandTaps = 0;
    let brandTapTimer = null;
    document.getElementById('brandSecretTrigger').onclick = () => {
      brandTaps++;
      clearTimeout(brandTapTimer);
      if (brandTaps >= 5) {
        brandTaps = 0;
        promptOpenAdmin();
      } else {
        brandTapTimer = setTimeout(() => { brandTaps = 0; }, 1500);
      }
    };

    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.shiftKey && (e.key === 'A' || e.key === 'a')) {
        e.preventDefault();
        promptOpenAdmin();
        return;
      }
      const activeTag = document.activeElement?.tagName;
      const isTyping = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';

      // Block keyboard back navigation (BrowserBack, Alt+Left, Backspace outside input)
      if (
        e.key === 'BrowserBack' ||
        (e.altKey && e.key === 'ArrowLeft') ||
        (e.key === 'Backspace' && !isTyping)
      ) {
        e.preventDefault();
        if (isSessionLockedFromBack()) {
          showToast('Sesi sedang berlangsung — tidak dapat kembali.');
        }
        return;
      }

      if (e.code === 'Space' && state.currentScreen === 'capture' && !state.isCapturingSequence) {
        if (!isTyping) {
          e.preventDefault();
          captureManualNextPose();
        }
      }
    });

    document.querySelectorAll('.admin-tab').forEach((tab) => {
      tab.onclick = () => {
        document.querySelectorAll('.admin-tab').forEach((t) => t.classList.remove('active'));
        document.querySelectorAll('.admin-tab-pane').forEach((p) => p.classList.remove('active'));
        tab.classList.add('active');
        document.getElementById(tab.dataset.target).classList.add('active');
      };
    });

    document.getElementById('btnCloseAdmin').onclick = () => {
      document.getElementById('adminModalBackdrop').classList.remove('open');
    };
    document.getElementById('btnSaveAdmin').onclick = () => saveAdminSettings();
    document.getElementById('btnRefreshHardware').onclick = () => refreshAdminHardwareStatus();
    document.getElementById('btnTestCanonShutter').onclick = async () => {
      showToast('Mengetes tangkapan frame instan dari HDMI...');
      let tempOpened = false;
      try {
        if (!state.mediaStream && state.config.cameraMode !== 'simulation') {
          const videoEl = document.getElementById('liveVideo');
          const simCanvasEl = document.getElementById('simCanvas');
          const modeBadge = document.getElementById('vfCameraModeBadge');
          await startHdmiOrVideoStream(videoEl, simCanvasEl, modeBadge);
          tempOpened = true;
          await new Promise((r) => setTimeout(r, 250));
        }
        const snap = captureInstantHdmiFrameSync();
        const r = await fetch('/api/camera/test-capture', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            frameDataUrl: snap.dataUrl,
            width: snap.width,
            height: snap.height,
            captureMs: snap.latencyMs
          })
        }).then((res) => res.json());

        if (r.success) {
          showToast(`⚡ Berhasil tangkap HDMI ${snap.width}×${snap.height} dalam ${snap.latencyMs} ms (0 Delay)!`);
        } else {
          showToast(r.error || 'Gagal menyimpan tes frame HDMI');
        }
      } catch (err) {
        showToast(`Gagal tes HDMI: ${err.message}`);
      } finally {
        if (tempOpened && state.currentScreen !== 'capture') {
          stopCameraStreams();
        }
        refreshAdminHardwareStatus();
      }
    };

    // Hot-plug detection: auto-switch to HDMI Capture Card as soon as user plugs it in
    if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
      let hotplugTimer = null;
      navigator.mediaDevices.addEventListener('devicechange', () => {
        clearTimeout(hotplugTimer);
        hotplugTimer = setTimeout(async () => {
          await refreshAdminHardwareStatus();
          if (state.currentScreen === 'capture' && !state.isCapturingSequence) {
            await startCameraViewfinder();
          }
        }, 650);
      });
    }
    const btnTestPrinter = document.getElementById('btnTestPrinter');
    if (btnTestPrinter) {
      btnTestPrinter.onclick = async () => {
        const chosenPrinter = document.getElementById('admSelectedPrinter').value || 'Default';
        if (!confirm(`Kirim 1 lembar tes cetak ke printer "${chosenPrinter}"?`)) return;
        showToast(`Mengirim tes cetak ke printer (${chosenPrinter})...`);
        const r = await fetch('/api/printers/test', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ printerName: chosenPrinter })
        }).then((res) => res.json());
        if (r.success) {
          showToast(`Tes cetak berhasil dikirim ke ${r.output || chosenPrinter}!`);
        } else {
          showToast(`Gagal mencetak: ${r.error || 'Periksa koneksi printer'}`);
        }
      };
    }
    document.getElementById('btnUploadCustomTpl').onclick = () => handleUploadCustomTemplate();
  });
})();
