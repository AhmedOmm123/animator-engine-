(() => {
  const INITIAL_HEAD_SHEET_SRC = "pixil-frame-0_33.png";
  const INITIAL_BODY_SHEET_SRC = "pixil-frame-0_-_2026-03-31T110016.989.png";
  const BRAND_LOGO_CANDIDATES = [
    "sky-heaven-logo.webp",
    "2dc257ad-614d-4680-b359-25bc0a913343.webp",
    "logo.webp",
    "logo.png"
  ];
  const BRAND_TITLE_TEXT = "Sky Heaven Animator";
  const SIDEBAR_WIDTH_STORAGE_KEY = "skyHeavenSidebarWidthPx";
  const TIMELINE_HEIGHT_STORAGE_KEY = "skyHeavenTimelineHeightPx";
  const MIN_SIDEBAR_WIDTH = 280;
  const MAX_SIDEBAR_WIDTH = 560;
  const MIN_TIMELINE_HEIGHT = 150;

  const KEY_COLORS = ["#60a5fa", "#38bdf8", "#818cf8", "#2dd4bf"];
  const DIRECTIONS = ["UP", "LEFT", "DOWN", "RIGHT"];
  const DEFAULT_TIMELINE_FRAMES = 40;
  const MIN_TIMELINE_FRAMES = 4;
  const MAX_HISTORY_STEPS = 40;

  let pasteSerialCounter = 1;
  let canvasPointerDownPos = null;
  let resolvedBrandLogoSrc = null;

  const BLUE_THEME = {
    bgDeep: "#09101d",
    bgPanel: "#0e192e",
    bgCard: "#13223d",
    bgCardHover: "#192d52",
    borderSoft: "rgba(96, 165, 250, 0.16)",
    borderStrong: "#3b82f6",
    accent: "#3b82f6",
    accentBright: "#60a5fa",
    accentGlow: "rgba(59, 130, 246, 0.35)",
    textMain: "#eff6ff",
    textMuted: "#93c5fd"
  };

  function getFallbackLogoDataUri() {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#38bdf8"/>
          <stop offset="100%" stop-color="#2563eb"/>
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="56" height="56" rx="14" fill="url(#g)" stroke="#93c5fd" stroke-width="3"/>
      <text x="32" y="39" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" font-weight="900" fill="#ffffff">SH</text>
    </svg>`;
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  }

  function applyResolvedLogoToDom(src) {
    resolvedBrandLogoSrc = src;
    let favicon = document.querySelector('link[rel="icon"]');
    if (!favicon) {
      favicon = document.createElement("link");
      favicon.rel = "icon";
      document.head.appendChild(favicon);
    }
    if (src.endsWith(".webp")) {
      favicon.type = "image/webp";
    } else if (src.endsWith(".png")) {
      favicon.type = "image/png";
    } else if (src.startsWith("data:image/svg+xml")) {
      favicon.type = "image/svg+xml";
    }
    favicon.href = src;

    const badgeImg = document.getElementById("skyHeavenBrandLogoImg");
    if (badgeImg) {
      badgeImg.src = src;
    }
  }

  function resolveBrandLogoCandidate(index = 0) {
    if (index >= BRAND_LOGO_CANDIDATES.length) {
      applyResolvedLogoToDom(getFallbackLogoDataUri());
      return;
    }
    const candidate = BRAND_LOGO_CANDIDATES[index];
    const probe = new Image();
    probe.onload = () => {
      if (probe.naturalWidth > 0 && probe.naturalHeight > 0) {
        applyResolvedLogoToDom(candidate);
      } else {
        resolveBrandLogoCandidate(index + 1);
      }
    };
    probe.onerror = () => {
      resolveBrandLogoCandidate(index + 1);
    };
    probe.src = candidate;
  }

  function applyBrandIdentity() {
    document.title = BRAND_TITLE_TEXT;

    if (!document.getElementById("skyHeavenBrandHeaderBadge")) {
      const badge = document.createElement("div");
      badge.id = "skyHeavenBrandHeaderBadge";
      badge.style.cssText = `
        position: fixed;
        top: 10px;
        left: 62px;
        z-index: 80;
        display: inline-flex;
        align-items: center;
        gap: 9px;
        padding: 4px 13px 4px 6px;
        border-radius: 12px;
        background: rgba(11, 23, 46, 0.92);
        border: 1px solid rgba(96, 165, 250, 0.42);
        box-shadow: 0 6px 18px rgba(3, 9, 22, 0.58);
        backdrop-filter: blur(8px);
        pointer-events: none;
        user-select: none;
      `;

      const img = document.createElement("img");
      img.id = "skyHeavenBrandLogoImg";
      img.src = resolvedBrandLogoSrc || BRAND_LOGO_CANDIDATES[0];
      img.alt = BRAND_TITLE_TEXT;
      img.style.cssText = `
        height: 28px;
        width: auto;
        max-width: 68px;
        border-radius: 7px;
        object-fit: cover;
        image-rendering: auto;
        border: 1px solid rgba(147, 197, 253, 0.55);
        flex-shrink: 0;
      `;

      const label = document.createElement("span");
      label.textContent = BRAND_TITLE_TEXT;
      label.style.cssText = `
        font-family: "Trebuchet MS", "Segoe UI", Arial, sans-serif;
        font-size: 12.5px;
        font-weight: 800;
        letter-spacing: 0.4px;
        color: #eff6ff;
        white-space: nowrap;
      `;

      badge.appendChild(img);
      badge.appendChild(label);
      document.body.appendChild(badge);
    }

    resolveBrandLogoCandidate(0);
  }

  const state = {
    sprites: [],
    selectedSpriteId: null,
    spriteClipboard: null,
    searchQuery: "",
    activeSidebarTab: "SPRITES",
    sidebarWidth: (() => {
      try {
        const saved = Number(localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY));
        if (saved >= MIN_SIDEBAR_WIDTH) return Math.min(MAX_SIDEBAR_WIDTH, saved);
      } catch {}
      return 360;
    })(),
    timelineHeight: (() => {
      try {
        const saved = Number(localStorage.getItem(TIMELINE_HEIGHT_STORAGE_KEY));
        if (saved >= MIN_TIMELINE_HEIGHT) return saved;
      } catch {}
      return 210;
    })(),
    isResizingSidebar: false,
    sidebarResizeStartX: 0,
    sidebarResizeStartWidth: 360,
    isResizingTimeline: false,
    timelineResizeStartY: 0,
    timelineResizeStartHeight: 210,
    zoom: 1.5,
    showGrid: true,
    baseFps: 24,
    speedMultiplier: 1,
    totalFrames: DEFAULT_TIMELINE_FRAMES,
    currentFrame: 0,
    currentDirection: "DOWN",
    directionData: {
      UP: { layers: null, zCounter: 1, selectedLayerId: null, currentFrame: 0, totalFrames: DEFAULT_TIMELINE_FRAMES },
      LEFT: { layers: null, zCounter: 1, selectedLayerId: null, currentFrame: 0, totalFrames: DEFAULT_TIMELINE_FRAMES },
      DOWN: { layers: null, zCounter: 1, selectedLayerId: null, currentFrame: 0, totalFrames: DEFAULT_TIMELINE_FRAMES },
      RIGHT: { layers: null, zCounter: 1, selectedLayerId: null, currentFrame: 0, totalFrames: DEFAULT_TIMELINE_FRAMES }
    },
    isPlaying: false,
    isScrubbingPlayhead: false,
    isSelectingRange: false,
    rangeDragAnchor: null,
    panOffset: { x: 0, y: 0 },
    isPanning: false,
    panStart: { x: 0, y: 0 },
    layers: [],
    zCounter: 1,
    selectedLayerId: null,
    multiSelectedFrames: [],
    draggingLayerId: null,
    dragOffsetWorld: { x: 0, y: 0 },
    hasMovedDuringDrag: false,
    frameClipboard: null,
    modalSprite: null,
    lastOpenedSprite: null,
    imgCache: new Map(),
    undoStack: [],
    isExportingGif: false,
    sidebarBadgeEl: null,
    sidebarTextEl: null,
    toastEl: null,
    toastTimer: null,
    dirBarEl: null,
    timecodeBadgeEl: null,
    fpsLiveBadgeEl: null,
    hasBootstrappedCharacter: false,
    activeParticles: [],
    attachedParticleFrames: {},
    lastTriggeredFrameKey: null,
    particleSettings: {
      emitterName: "emitter_22",
      offsetX: 18,
      offsetY: 54,
      spawnW: 34,
      spawnH: 10,
      interval: 1,
      minQty: 4,
      maxQty: 6,
      activeLimit: 40,
      followCharacter: true,
      layerMode: "Above (Over)"
    }
  };

  const els = {
    canvas: document.getElementById("stageCanvas"),
    viewport: document.getElementById("canvasViewport"),
    coordX: document.getElementById("coordX"),
    coordY: document.getElementById("coordY"),
    selectedCoordLabel: document.getElementById("selectedCoordLabel"),
    singleCellBar: document.getElementById("singleCellBar"),
    multiCellsBar: document.getElementById("multiCellsBar"),
    multiSelectedLabel: document.getElementById("multiSelectedLabel"),
    playToggleBtn: document.getElementById("playToggleBtn"),
    speedToggleBtn: document.getElementById("speedToggleBtn"),
    frameCounter: document.getElementById("frameCounter"),
    tlWorkspace: document.getElementById("tlWorkspace"),
    tlPlayhead: document.getElementById("tlPlayhead"),
    tlTopRuler: document.getElementById("tlTopRuler"),
    tlNumbers: document.getElementById("tlNumbers"),
    tlTracks: document.getElementById("tlTracks"),
    spriteSearch: document.getElementById("spriteSearch"),
    headSheetInput: document.getElementById("headSheetInput"),
    bodySheetInput: document.getElementById("bodySheetInput"),
    singleImageInput: document.getElementById("singleImageInput"),
    spritesList: document.getElementById("spritesList"),
    editSpriteModal: document.getElementById("editSpriteModal"),
    modalSpriteTitle: document.getElementById("modalSpriteTitle"),
    modalPartName: document.getElementById("modalPartName"),
    modalCategorySelect: document.getElementById("modalCategorySelect"),
    modalPreviewImg: document.getElementById("modalPreviewImg"),
    cropW: document.getElementById("cropW"),
    cropH: document.getElementById("cropH"),
    cropX: document.getElementById("cropX"),
    cropY: document.getElementById("cropY"),
    attrPosX: document.getElementById("attrPosX"),
    attrPosY: document.getElementById("attrPosY"),
    attrRot: document.getElementById("attrRot"),
    attrScaleX: document.getElementById("attrScaleX"),
    attrScaleY: document.getElementById("attrScaleY"),
    toolExportGif: document.getElementById("toolExportGif")
  };

  const ctx = els.canvas.getContext("2d");

  function getCharacterAnchorWorld() {
    if (!state.particleSettings.followCharacter || !state.layers.length) {
      return { x: 0, y: 0 };
    }
    const sel = getSelectedLayer();
    const body = state.layers.find((l) => l.category === "outfit");
    const target = sel || body || state.layers[0];
    const pose = evalPose(target, state.currentFrame);
    return {
      x: typeof pose.x === "number" ? pose.x : 0,
      y: typeof pose.y === "number" ? pose.y : 0
    };
  }

  function spawnParticlesFromConfig(customConfig = null) {
    const cfg = customConfig || state.particleSettings;
    const minQ = Math.max(1, Math.min(Number(cfg.minQty) || 1, Number(cfg.maxQty) || 6));
    const maxQ = Math.max(minQ, Number(cfg.maxQty) || minQ);
    const count = minQ + Math.floor(Math.random() * (maxQ - minQ + 1));
    const anchor = getCharacterAnchorWorld();

    const originX = anchor.x + (Number(cfg.offsetX) || 0);
    const originY = anchor.y + (Number(cfg.offsetY) || 0);
    const halfW = Math.max(2, (Number(cfg.spawnW) || 24) / 2);
    const halfH = Math.max(2, (Number(cfg.spawnH) || 10) / 2);

    const palette = ["#60a5fa", "#38bdf8", "#93c5fd", "#7dd3fc", "#818cf8"];
    const selectedSprite =
      state.sprites.find((s) => s.id === state.selectedSpriteId && s.category === "prop") ||
      state.sprites.find((s) => s.category === "prop") ||
      null;

    for (let i = 0; i < count; i++) {
      if (state.activeParticles.length >= (cfg.activeLimit || 50)) {
        state.activeParticles.shift();
      }
      const px = originX + (Math.random() * 2 - 1) * halfW;
      const py = originY + (Math.random() * 2 - 1) * halfH;
      const vx = (Math.random() * 2 - 1) * 42;
      const vy = -28 - Math.random() * 52;
      const maxLife = 0.55 + Math.random() * 0.45;

      state.activeParticles.push({
        x: px,
        y: py,
        vx,
        vy,
        gravity: 135,
        size: 3 + Math.random() * 3.5,
        life: maxLife,
        maxLife,
        color: palette[Math.floor(Math.random() * palette.length)],
        spriteSrc: selectedSprite ? selectedSprite.src : null
      });
    }
    drawCanvas();
  }

  function stepParticles(dtSeconds) {
    if (!state.activeParticles.length) return false;
    const nextList = [];
    for (const p of state.activeParticles) {
      p.life -= dtSeconds;
      if (p.life <= 0) continue;
      p.vy += p.gravity * dtSeconds;
      p.x += p.vx * dtSeconds;
      p.y += p.vy * dtSeconds;
      nextList.push(p);
    }
    state.activeParticles = nextList;
    return true;
  }

  function drawParticlesOnContext(targetCtx, origin) {
    if (!state.activeParticles.length) return;
    targetCtx.save();
    for (const p of state.activeParticles) {
      const alpha = Math.max(0, Math.min(1, p.life / Math.max(0.01, p.maxLife)));
      const sx = origin.x + p.x * state.zoom;
      const sy = origin.y + p.y * state.zoom;
      const r = Math.max(2, p.size * state.zoom * (0.45 + 0.55 * alpha));

      targetCtx.globalAlpha = alpha;
      if (p.spriteSrc) {
        const img = getImg(p.spriteSrc);
        if (img && img.complete && img.naturalWidth > 0) {
          targetCtx.drawImage(img, sx - r, sy - r, r * 2, r * 2);
          continue;
        }
      }

      targetCtx.fillStyle = p.color;
      targetCtx.shadowColor = p.color;
      targetCtx.shadowBlur = 8;
      targetCtx.beginPath();
      targetCtx.arc(sx, sy, r, 0, Math.PI * 2);
      targetCtx.fill();
    }
    targetCtx.restore();
  }

  function attachCurrentEmitterToFrame() {
    const key = `${state.currentDirection}:${state.currentFrame}`;
    state.attachedParticleFrames[key] = {
      emitterName: state.particleSettings.emitterName,
      offsetX: state.particleSettings.offsetX,
      offsetY: state.particleSettings.offsetY,
      spawnW: state.particleSettings.spawnW,
      spawnH: state.particleSettings.spawnH,
      minQty: state.particleSettings.minQty,
      maxQty: state.particleSettings.maxQty,
      followCharacter: state.particleSettings.followCharacter
    };
    spawnParticlesFromConfig(state.attachedParticleFrames[key]);
    showToast(`Attached ${state.particleSettings.emitterName} → Frame ${state.currentFrame + 1}`);
  }

  function checkAndTriggerAttachedFrameParticles() {
    const key = `${state.currentDirection}:${state.currentFrame}`;
    const cfg = state.attachedParticleFrames[key];
    if (cfg && state.lastTriggeredFrameKey !== key) {
      state.lastTriggeredFrameKey = key;
      spawnParticlesFromConfig(cfg);
    } else if (!cfg) {
      state.lastTriggeredFrameKey = null;
    }
  }

  function formatTimecode(frameIndex) {
    const effectiveFps = Math.max(1, state.baseFps * state.speedMultiplier);
    const totalSecondsFloat = frameIndex / effectiveFps;
    const minutes = Math.floor(totalSecondsFloat / 60);
    const seconds = Math.floor(totalSecondsFloat % 60);
    const subFrame = frameIndex % Math.max(1, Math.round(effectiveFps));
    const mm = String(minutes).padStart(2, "0");
    const ss = String(seconds).padStart(2, "0");
    const ff = String(subFrame).padStart(2, "0");
    return `${mm}:${ss}:${ff}`;
  }

  function injectUnifiedBlueAndTimelineStyles() {
    if (document.getElementById("skyHeavenUnifiedBlueStyle")) return;
    const style = document.createElement("style");
    style.id = "skyHeavenUnifiedBlueStyle";
    style.textContent = `
      :root {
        --blue-bg-deep: ${BLUE_THEME.bgDeep};
        --blue-bg-panel: ${BLUE_THEME.bgPanel};
        --blue-bg-card: ${BLUE_THEME.bgCard};
        --blue-accent: ${BLUE_THEME.accent};
        --blue-accent-bright: ${BLUE_THEME.accentBright};
      }

      @keyframes bluePulseGlow {
        0%, 100% {
          box-shadow: 0 0 0 0 rgba(59, 130, 246, 0.45), inset 0 0 8px rgba(96, 165, 250, 0.25);
        }
        50% {
          box-shadow: 0 0 12px 2px rgba(59, 130, 246, 0.45), inset 0 0 12px rgba(96, 165, 250, 0.45);
        }
      }

      @keyframes greenChangedGlow {
        0%, 100% {
          box-shadow: 0 0 0 1.5px #6ee7b7, inset 0 0 10px rgba(110, 231, 183, 0.45);
        }
        50% {
          box-shadow: 0 0 14px 2px rgba(16, 185, 129, 0.7), inset 0 0 14px rgba(167, 243, 208, 0.65);
        }
      }

      @keyframes playheadSlide {
        0%, 100% {
          filter: drop-shadow(0 0 4px rgba(96, 165, 250, 0.7));
        }
        50% {
          filter: drop-shadow(0 0 10px rgba(59, 130, 246, 0.95));
        }
      }

      body {
        background-color: var(--blue-bg-deep) !important;
        color: ${BLUE_THEME.textMain} !important;
      }

      #canvasViewport {
        background: radial-gradient(circle at center, #11203d 0%, #091120 100%) !important;
      }

      .toolbar, .top-bar, .action-bar, .floating-bar, .editor-toolbar, header, nav {
        border-color: ${BLUE_THEME.borderSoft} !important;
      }

      button, input, select {
        transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease, transform 0.12s ease, box-shadow 0.16s ease;
      }

      button:hover {
        border-color: ${BLUE_THEME.accentBright} !important;
      }

      button.active, .tool-btn.active {
        background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%) !important;
        border-color: #60a5fa !important;
        color: #ffffff !important;
        box-shadow: 0 0 12px rgba(59, 130, 246, 0.4) !important;
      }

      #singleCellBar, #multiCellsBar {
        background: rgba(13, 24, 46, 0.92) !important;
        border: 1px solid rgba(96, 165, 250, 0.3) !important;
        backdrop-filter: blur(8px);
        border-radius: 10px !important;
        box-shadow: 0 8px 24px rgba(4, 10, 24, 0.55) !important;
      }

      #tlWorkspace {
        background: linear-gradient(180deg, #0c162b 0%, #080f1e 100%) !important;
        border-top: 1px solid rgba(96, 165, 250, 0.22) !important;
        overflow-x: auto !important;
        overflow-y: auto !important;
      }

      #tlTopRuler {
        background: linear-gradient(90deg, #0d1a33 0%, #122447 50%, #0d1a33 100%) !important;
        border-bottom: 1px solid rgba(96, 165, 250, 0.24) !important;
      }

      .tl-num-cell {
        color: #93c5fd !important;
        font-weight: 700 !important;
        font-size: 11px !important;
        border-right: 1px solid rgba(96, 165, 250, 0.1) !important;
        transition: background-color 0.14s ease, color 0.14s ease, transform 0.12s ease;
      }

      .tl-num-cell:hover {
        background: rgba(59, 130, 246, 0.2) !important;
        color: #ffffff !important;
      }

      .tl-track-row {
        border-bottom: 1px solid rgba(96, 165, 250, 0.1) !important;
        transition: background-color 0.15s ease;
      }

      .tl-track-row:hover {
        background: rgba(59, 130, 246, 0.05) !important;
      }

      .tl-track-label {
        background: #0e1a33 !important;
        color: #dbeafe !important;
        border-right: 1px solid rgba(96, 165, 250, 0.2) !important;
        transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
      }

      .tl-track-label.selected {
        background: linear-gradient(90deg, rgba(37, 99, 235, 0.35) 0%, rgba(29, 78, 216, 0.15) 100%) !important;
        color: #ffffff !important;
        border-left: 3px solid #60a5fa !important;
      }

      .tl-cell {
        position: relative;
        border-right: 1px solid rgba(96, 165, 250, 0.09) !important;
        transition: background-color 0.12s ease, transform 0.12s ease, box-shadow 0.12s ease;
      }

      .tl-cell.has-key {
        background: linear-gradient(180deg, rgba(59, 130, 246, 0.26) 0%, rgba(29, 78, 216, 0.18) 100%) !important;
      }

      .tl-cell.multi-selected {
        background: rgba(37, 99, 235, 0.5) !important;
        box-shadow: inset 0 0 0 1px #60a5fa !important;
      }

      .tl-cell.active-frame {
        background: rgba(59, 130, 246, 0.42) !important;
        box-shadow: inset 0 0 0 1.5px #93c5fd !important;
        animation: bluePulseGlow 1.5s infinite ease-in-out;
      }

      .tl-cell.sprite-changed,
      .tl-cell.sprite-changed.has-key,
      .tl-cell.sprite-changed.multi-selected,
      .tl-cell.sprite-changed.active-frame {
        background: linear-gradient(180deg, #10b981 0%, #047857 100%) !important;
        border: 1.5px solid #a7f3d0 !important;
        box-shadow: inset 0 0 10px rgba(209, 250, 229, 0.45), 0 0 10px rgba(16, 185, 129, 0.55) !important;
        animation: greenChangedGlow 1.5s infinite ease-in-out !important;
      }

      .tl-cell.sprite-changed::after {
        content: "";
        position: absolute;
        top: 3px;
        right: 3px;
        width: 6px;
        height: 6px;
        border-radius: 999px;
        background: #ecfdf5;
        box-shadow: 0 0 6px #ffffff;
        pointer-events: none;
      }

      .tl-cell:hover {
        background: rgba(96, 165, 250, 0.26) !important;
      }

      .tl-cell.sprite-changed:hover {
        background: linear-gradient(180deg, #34d399 0%, #059669 100%) !important;
      }

      #tlPlayhead {
        background: linear-gradient(180deg, #93c5fd 0%, #3b82f6 100%) !important;
        width: 2px !important;
        transition: left 0.06s linear;
        animation: playheadSlide 1.4s infinite ease-in-out;
      }

      #editSpriteModal .modal-content, #editSpriteModal > div {
        background: #0e192e !important;
        border: 1px solid rgba(96, 165, 250, 0.35) !important;
        color: #eff6ff !important;
      }
    `;
    document.head.appendChild(style);
  }

  function applyColoredLeftToolbar() {
    const toolIds = [
      "toolAddPart",
      "toolAddFrame",
      "toolRemoveFrame",
      "toolExportGif",
      "toolZoom",
      "toolGrid"
    ];

    const sampleTool = toolIds.map((id) => document.getElementById(id)).find(Boolean);
    const leftBar =
      sampleTool?.closest("aside, .left-toolbar, .tools-panel, #leftToolbar, .sidebar-left") ||
      sampleTool?.parentElement ||
      null;

    if (leftBar) {
      leftBar.style.setProperty(
        "background",
        "linear-gradient(180deg, #0d1d3a 0%, #091429 55%, #060d1c 100%)",
        "important"
      );
      leftBar.style.setProperty("border-right", "1px solid rgba(96, 165, 250, 0.35)", "important");
      leftBar.style.setProperty("box-shadow", "6px 0 24px rgba(3, 9, 22, 0.55)", "important");
      leftBar.style.setProperty("color", "#e0f2fe", "important");
    }

    toolIds.forEach((id) => {
      const btn = document.getElementById(id);
      if (!btn) return;
      const isActive = btn.classList.contains("active");
      btn.style.setProperty(
        "background",
        isActive
          ? "linear-gradient(135deg, #2563eb 0%, #38bdf8 100%)"
          : "rgba(30, 58, 138, 0.26)",
        "important"
      );
      btn.style.setProperty(
        "border",
        isActive ? "1px solid #93c5fd" : "1px solid rgba(96, 165, 250, 0.28)",
        "important"
      );
      btn.style.setProperty("border-radius", "10px", "important");
      btn.style.setProperty("color", "#eff6ff", "important");
      btn.style.setProperty(
        "box-shadow",
        isActive
          ? "0 4px 14px rgba(56, 189, 248, 0.35)"
          : "inset 0 1px 0 rgba(186, 230, 253, 0.12)",
        "important"
      );
    });

    if (els.playToggleBtn) {
      els.playToggleBtn.style.setProperty(
        "background",
        state.isPlaying
          ? "linear-gradient(135deg, #0284c7 0%, #38bdf8 100%)"
          : "linear-gradient(135deg, #1d4ed8 0%, #2563eb 100%)",
        "important"
      );
      els.playToggleBtn.style.setProperty("border", "1px solid rgba(147, 197, 253, 0.6)", "important");
      els.playToggleBtn.style.setProperty("border-radius", "12px", "important");
      els.playToggleBtn.style.setProperty("color", "#ffffff", "important");
      els.playToggleBtn.style.setProperty("box-shadow", "0 6px 16px rgba(37, 99, 235, 0.38)", "important");
    }

    if (els.speedToggleBtn) {
      els.speedToggleBtn.style.setProperty("background", "rgba(37, 99, 235, 0.24)", "important");
      els.speedToggleBtn.style.setProperty("border", "1px solid rgba(125, 211, 252, 0.35)", "important");
      els.speedToggleBtn.style.setProperty("border-radius", "999px", "important");
      els.speedToggleBtn.style.setProperty("color", "#bae6fd", "important");
      els.speedToggleBtn.style.setProperty("font-weight", "800", "important");
      els.speedToggleBtn.style.setProperty("padding", "2px 8px", "important");
    }

    if (els.coordX) els.coordX.style.color = "#7dd3fc";
    if (els.coordY) els.coordY.style.color = "#93c5fd";
  }

  function getMaxTimelineHeight() {
    return Math.max(MIN_TIMELINE_HEIGHT, Math.round(window.innerHeight * 0.65));
  }

  function applyResizableTimelineLayout() {
    if (!els.tlWorkspace) return;
    const container =
      els.tlWorkspace.closest(".timeline-panel, .timeline, #timeline") ||
      els.tlWorkspace.parentElement;
    if (!container) return;

    const maxH = getMaxTimelineHeight();
    const clampedH = Math.max(MIN_TIMELINE_HEIGHT, Math.min(maxH, state.timelineHeight));
    state.timelineHeight = clampedH;

    container.style.setProperty("position", "relative", "important");
    container.style.setProperty("height", `${clampedH}px`, "important");
    container.style.setProperty("min-height", `${clampedH}px`, "important");
    container.style.setProperty("max-height", `${maxH}px`, "important");
    container.style.setProperty("flex-shrink", "0", "important");
    container.style.setProperty("overflow", "visible", "important");

    if (!document.getElementById("skyHeavenTimelineResizeHandle")) {
      const topHandle = document.createElement("div");
      topHandle.id = "skyHeavenTimelineResizeHandle";
      topHandle.title = "اسحب لأعلى أو لأسفل لتكبير أو تصغير شريط الفريمات والدقائق";
      topHandle.style.cssText = `
        position: absolute;
        top: -5px;
        left: 0;
        width: 100%;
        height: 10px;
        cursor: ns-resize;
        z-index: 95;
        background: transparent;
        transition: background 0.14s ease;
        touch-action: none;
      `;

      const barGrip = document.createElement("div");
      barGrip.style.cssText = `
        position: absolute;
        left: 50%;
        top: 4px;
        transform: translateX(-50%);
        width: 64px;
        height: 2px;
        border-radius: 999px;
        background: rgba(96, 165, 250, 0.55);
        pointer-events: none;
        transition: background 0.14s ease, width 0.14s ease;
      `;
      topHandle.appendChild(barGrip);

      topHandle.addEventListener("mouseenter", () => {
        topHandle.style.background = "rgba(59, 130, 246, 0.16)";
        barGrip.style.background = "#60a5fa";
        barGrip.style.width = "92px";
      });

      topHandle.addEventListener("mouseleave", () => {
        if (!state.isResizingTimeline) {
          topHandle.style.background = "transparent";
          barGrip.style.background = "rgba(96, 165, 250, 0.55)";
          barGrip.style.width = "64px";
        }
      });

      const startTlResize = (clientY) => {
        state.isResizingTimeline = true;
        state.timelineResizeStartY = clientY;
        state.timelineResizeStartHeight = container.getBoundingClientRect().height || state.timelineHeight;
        document.body.style.cursor = "ns-resize";
        document.body.style.userSelect = "none";
      };

      topHandle.addEventListener("mousedown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        startTlResize(e.clientY);
      });

      topHandle.addEventListener(
        "touchstart",
        (e) => {
          if (!e.touches.length) return;
          e.stopPropagation();
          startTlResize(e.touches[0].clientY);
        },
        { passive: true }
      );

      container.appendChild(topHandle);
    }
  }

  function updateTimelineResizeByClientY(clientY) {
    if (!state.isResizingTimeline) return;
    const deltaY = state.timelineResizeStartY - clientY;
    const maxH = getMaxTimelineHeight();
    const nextH = Math.max(
      MIN_TIMELINE_HEIGHT,
      Math.min(maxH, Math.round(state.timelineResizeStartHeight + deltaY))
    );
    state.timelineHeight = nextH;
    try {
      localStorage.setItem(TIMELINE_HEIGHT_STORAGE_KEY, String(nextH));
    } catch {}
    applyResizableTimelineLayout();
    renderTimeline();
    drawCanvas();
  }

  function finishTimelineResize() {
    if (!state.isResizingTimeline) return;
    state.isResizingTimeline = false;
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
    const topHandle = document.getElementById("skyHeavenTimelineResizeHandle");
    if (topHandle) {
      topHandle.style.background = "transparent";
      const barGrip = topHandle.firstElementChild;
      if (barGrip) {
        barGrip.style.background = "rgba(96, 165, 250, 0.55)";
        barGrip.style.width = "64px";
      }
    }
    renderTimeline();
    drawCanvas();
  }

  function applyColoredTimelineSidebarBox() {
    if (!els.tlWorkspace) return;

    const boxId = "skyHeavenColoredSidebarFill";
    let fillBox = document.getElementById(boxId);

    if (!fillBox) {
      fillBox = document.createElement("div");
      fillBox.id = boxId;
      fillBox.style.cssText = `
        position: sticky;
        left: 0;
        width: 116px;
        min-height: 92px;
        margin-top: 4px;
        padding: 8px;
        box-sizing: border-box;
        border-radius: 10px;
        background:
          radial-gradient(circle at 20% 20%, rgba(56, 189, 248, 0.24), transparent 60%),
          linear-gradient(165deg, #13294e 0%, #0d1c36 55%, #091326 100%);
        border: 1px solid rgba(96, 165, 250, 0.42);
        box-shadow:
          inset 0 1px 0 rgba(186, 230, 253, 0.2),
          0 6px 18px rgba(3, 9, 22, 0.55);
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 6px;
        color: #eff6ff;
        font-family: "Trebuchet MS", "Segoe UI", Arial, sans-serif;
        user-select: none;
        pointer-events: none;
        z-index: 4;
        flex-shrink: 0;
      `;

      const topTag = document.createElement("div");
      topTag.id = "skyHeavenSidebarFillDir";
      topTag.style.cssText = `
        font-size: 10px;
        font-weight: 800;
        letter-spacing: 0.7px;
        color: #7dd3fc;
        background: rgba(37, 99, 235, 0.28);
        border: 1px solid rgba(125, 211, 252, 0.35);
        border-radius: 6px;
        padding: 3px 6px;
        text-align: center;
      `;

      const accentStrip = document.createElement("div");
      accentStrip.style.cssText = `
        height: 4px;
        width: 100%;
        border-radius: 999px;
        background: linear-gradient(90deg, #3b82f6, #38bdf8, #818cf8);
        opacity: 0.9;
      `;

      const bottomMeta = document.createElement("div");
      bottomMeta.id = "skyHeavenSidebarFillMeta";
      bottomMeta.style.cssText = `
        font-size: 10px;
        font-weight: 700;
        color: #bfdbfe;
        display: flex;
        align-items: center;
        justify-content: space-between;
      `;

      fillBox.appendChild(topTag);
      fillBox.appendChild(accentStrip);
      fillBox.appendChild(bottomMeta);
      els.tlWorkspace.appendChild(fillBox);
    }

    const dirLabel = document.getElementById("skyHeavenSidebarFillDir");
    const metaLabel = document.getElementById("skyHeavenSidebarFillMeta");
    if (dirLabel) dirLabel.textContent = `DIR • ${state.currentDirection}`;
    if (metaLabel) {
      metaLabel.innerHTML = `<span>F:${state.currentFrame + 1}/${state.totalFrames}</span><span style="color:#60a5fa;">■</span>`;
    }
  }

  function initTimelineProHeader() {
    if (!els.tlWorkspace) return;

    const existing = document.getElementById("skyHeavenTimelineProBar");
    if (existing) existing.remove();

    const bar = document.createElement("div");
    bar.id = "skyHeavenTimelineProBar";
    bar.style.cssText = `
      position: sticky;
      left: 10px;
      bottom: 8px;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      height: 30px;
      padding: 0 11px;
      margin-top: 8px;
      width: fit-content;
      background: linear-gradient(135deg, #0f2447 0%, #173566 60%, #10254a 100%);
      border: 1px solid rgba(125, 211, 252, 0.45);
      border-radius: 999px;
      box-shadow:
        0 6px 18px rgba(3, 10, 24, 0.65),
        inset 0 1px 0 rgba(186, 230, 253, 0.22);
      color: #eff6ff;
      font-family: "Trebuchet MS", "Segoe UI", Arial, sans-serif;
      font-size: 11px;
      font-weight: 700;
      line-height: 1;
      user-select: none;
      flex-shrink: 0;
      z-index: 12;
      box-sizing: border-box;
    `;

    const titleBadge = document.createElement("span");
    titleBadge.innerHTML = `<span style="color:#38bdf8;margin-right:4px;">◫</span>TIME`;
    titleBadge.style.cssText = `
      font-weight: 800;
      letter-spacing: 0.6px;
      color: #eff6ff;
      white-space: nowrap;
    `;

    const timecodeBadge = document.createElement("span");
    timecodeBadge.id = "skyHeavenTimecodeBadge";
    timecodeBadge.textContent = formatTimecode(state.currentFrame);
    timecodeBadge.style.cssText = `
      padding: 3px 8px;
      border-radius: 999px;
      background: rgba(37, 99, 235, 0.42);
      border: 1px solid rgba(147, 197, 253, 0.52);
      color: #ffffff;
      font-family: monospace;
      font-weight: 700;
      font-size: 11px;
      letter-spacing: 0.5px;
      white-space: nowrap;
    `;

    const fpsBadge = document.createElement("span");
    fpsBadge.id = "skyHeavenFpsLiveBadge";
    fpsBadge.textContent = `${Math.round(state.baseFps * state.speedMultiplier)} FPS`;
    fpsBadge.style.cssText = `
      padding: 3px 8px;
      border-radius: 999px;
      background: rgba(56, 189, 248, 0.22);
      border: 1px solid rgba(125, 211, 252, 0.45);
      color: #bae6fd;
      font-size: 10.5px;
      font-weight: 800;
      white-space: nowrap;
    `;

    const legendBadge = document.createElement("span");
    legendBadge.innerHTML = `<span style="display:inline-block;width:7px;height:7px;border-radius:999px;background:#34d399;margin-right:4px;box-shadow:0 0 6px #10b981;"></span>CLOTH/PART CHANGE`;
    legendBadge.style.cssText = `
      padding: 3px 8px;
      border-radius: 999px;
      background: rgba(16, 185, 129, 0.16);
      border: 1px solid rgba(52, 211, 153, 0.42);
      color: #a7f3d0;
      font-size: 10px;
      font-weight: 800;
      white-space: nowrap;
    `;

    const motionIndicator = document.createElement("span");
    motionIndicator.id = "skyHeavenMotionPill";
    motionIndicator.textContent = state.isPlaying ? "● PLAY" : "● RDY";
    motionIndicator.style.cssText = `
      font-size: 10.5px;
      font-weight: 800;
      letter-spacing: 0.5px;
      color: ${state.isPlaying ? "#7dd3fc" : "#93c5fd"};
      white-space: nowrap;
      transition: color 0.2s ease, transform 0.2s ease;
    `;

    bar.appendChild(titleBadge);
    bar.appendChild(timecodeBadge);
    bar.appendChild(fpsBadge);
    bar.appendChild(legendBadge);
    bar.appendChild(motionIndicator);

    els.tlWorkspace.appendChild(bar);
    state.timecodeBadgeEl = timecodeBadge;
    state.fpsLiveBadgeEl = fpsBadge;
  }

  function syncTimelineProTelemetry(nowMs = performance.now()) {
    if (state.timecodeBadgeEl) {
      state.timecodeBadgeEl.textContent = formatTimecode(state.currentFrame);
    }
    if (state.fpsLiveBadgeEl) {
      state.fpsLiveBadgeEl.textContent = `${Math.round(state.baseFps * state.speedMultiplier)} FPS`;
    }
    const pill = document.getElementById("skyHeavenMotionPill");
    if (pill) {
      pill.textContent = state.isPlaying ? "● PLAY" : "● RDY";
      pill.style.color = state.isPlaying ? "#7dd3fc" : "#93c5fd";
      const scale = state.isPlaying ? 1 + Math.sin(nowMs * 0.01) * 0.04 : 1;
      pill.style.transform = `scale(${scale.toFixed(3)})`;
    }
  }

  function getMaxSidebarWidth() {
    return Math.max(MIN_SIDEBAR_WIDTH, Math.min(MAX_SIDEBAR_WIDTH, Math.round(window.innerWidth * 0.45)));
  }

  function findSidebarContainer() {
    if (!els.spritesList) return null;
    const candidates = [
      els.spritesList.closest("aside, .right-panel, .sidebar, .sprites-panel, #spritesPanel, #rightSidebar"),
      els.spritesList.parentElement,
      els.spritesList.parentElement?.parentElement
    ].filter(Boolean);

    for (const el of candidates) {
      const rect = el.getBoundingClientRect();
      if (rect.width >= 150 && rect.height >= 220 && rect.width < window.innerWidth * 0.98) {
        return el;
      }
    }
    return els.spritesList.parentElement || null;
  }

  function applyResizableSidebarLayout() {
    const panel = findSidebarContainer();
    if (!panel || !els.spritesList) return;

    const maxAllowed = getMaxSidebarWidth();
    const clampedWidth = Math.max(MIN_SIDEBAR_WIDTH, Math.min(maxAllowed, state.sidebarWidth));
    state.sidebarWidth = clampedWidth;

    const parentRect = panel.parentElement
      ? panel.parentElement.getBoundingClientRect()
      : { top: 0, bottom: window.innerHeight, height: window.innerHeight };

    panel.style.setProperty("position", "fixed", "important");
    panel.style.setProperty("top", `${Math.max(0, Math.round(parentRect.top))}px`, "important");
    panel.style.setProperty("right", "0px", "important");
    panel.style.setProperty("height", `${Math.max(240, Math.round(parentRect.height))}px`, "important");
    panel.style.setProperty("width", `${clampedWidth}px`, "important");
    panel.style.setProperty("min-width", `${clampedWidth}px`, "important");
    panel.style.setProperty("max-width", `${maxAllowed}px`, "important");
    panel.style.setProperty("background", `linear-gradient(180deg, ${BLUE_THEME.bgPanel} 0%, ${BLUE_THEME.bgDeep} 100%)`, "important");
    panel.style.setProperty("border-left", `1px solid rgba(96, 165, 250, 0.35)`, "important");
    panel.style.setProperty("box-shadow", "-14px 0 34px rgba(3, 8, 20, 0.72)", "important");
    panel.style.setProperty("display", "flex", "important");
    panel.style.setProperty("flex-direction", "column", "important");
    panel.style.setProperty("overflow", "visible", "important");
    panel.style.setProperty("z-index", "75", "important");

    els.spritesList.style.setProperty("display", "grid", "important");
    els.spritesList.style.setProperty("grid-template-columns", "repeat(auto-fill, minmax(76px, 1fr))", "important");
    els.spritesList.style.setProperty("gap", "10px", "important");
    els.spritesList.style.setProperty("padding", "12px 14px 20px 14px", "important");
    els.spritesList.style.setProperty("align-content", "start", "important");
    els.spritesList.style.setProperty("overflow-y", "auto", "important");
    els.spritesList.style.setProperty("overflow-x", "hidden", "important");
    els.spritesList.style.setProperty("width", "100%", "important");
    els.spritesList.style.setProperty("min-width", "0", "important");
    els.spritesList.style.setProperty("max-width", "none", "important");
    els.spritesList.style.setProperty("flex", "1 1 auto", "important");

    let handle = document.getElementById("skyHeavenSidebarResizeHandle");
    if (!handle) {
      handle = document.createElement("div");
      handle.id = "skyHeavenSidebarResizeHandle";
      handle.title = "اسحب الشريط بالكامل يميناً أو يساراً لتطويله وتمديده";
      handle.style.cssText = `
        position: absolute;
        top: 0;
        left: -8px;
        width: 16px;
        height: 100%;
        cursor: ew-resize;
        z-index: 140;
        background: transparent;
        transition: background 0.14s ease;
        touch-action: none;
      `;

      const gripLine = document.createElement("div");
      gripLine.style.cssText = `
        position: absolute;
        top: 50%;
        left: 7px;
        transform: translateY(-50%);
        width: 3px;
        height: 70px;
        border-radius: 999px;
        background: rgba(96, 165, 250, 0.72);
        pointer-events: none;
        transition: background 0.14s ease, height 0.14s ease, width 0.14s ease;
      `;
      handle.appendChild(gripLine);

      handle.addEventListener("mouseenter", () => {
        handle.style.background = "rgba(59, 130, 246, 0.22)";
        gripLine.style.background = "#93c5fd";
        gripLine.style.width = "4px";
        gripLine.style.height = "94px";
      });

      handle.addEventListener("mouseleave", () => {
        if (!state.isResizingSidebar) {
          handle.style.background = "transparent";
          gripLine.style.background = "rgba(96, 165, 250, 0.72)";
          gripLine.style.width = "3px";
          gripLine.style.height = "70px";
        }
      });

      const startResize = (clientX) => {
        const currentRect = panel.getBoundingClientRect();
        state.isResizingSidebar = true;
        state.sidebarResizeStartX = clientX;
        state.sidebarResizeStartWidth = currentRect.width || state.sidebarWidth;
        document.body.style.cursor = "ew-resize";
        document.body.style.userSelect = "none";
      };

      handle.addEventListener("mousedown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        startResize(e.clientX);
      });

      handle.addEventListener(
        "touchstart",
        (e) => {
          if (!e.touches.length) return;
          e.stopPropagation();
          startResize(e.touches[0].clientX);
        },
        { passive: true }
      );

      panel.appendChild(handle);
    }

    let headerShell = document.getElementById("skyHeavenSpritesHeaderShell");
    if (!headerShell) {
      headerShell = document.createElement("div");
      headerShell.id = "skyHeavenSpritesHeaderShell";
      headerShell.style.cssText = `
        display: flex;
        flex-direction: column;
        width: 100%;
        min-width: 0;
        background: #0d182e;
        flex-shrink: 0;
        user-select: none;
      `;

      const tabsRow = document.createElement("div");
      tabsRow.style.cssText = `
        display: grid;
        grid-template-columns: 1fr 1fr;
        border-bottom: 1px solid rgba(96, 165, 250, 0.18);
        background: #081020;
        width: 100%;
      `;

      const makeTabBtn = (label, key) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.dataset.sidebarTab = key;
        btn.innerHTML =
          key === "SPRITES"
            ? `<span style="margin-right:6px;">◈</span>${label}`
            : `<span style="margin-right:6px;">✺</span>${label}`;
        btn.style.cssText = `
          padding: 12px 10px;
          background: transparent;
          border: none;
          border-bottom: 2px solid transparent;
          font-family: "Trebuchet MS", "Segoe UI", Arial, sans-serif;
          font-size: 12px;
          font-weight: 800;
          letter-spacing: 0.7px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: color 0.14s ease, border-color 0.14s ease, background 0.14s ease;
        `;
        btn.addEventListener("click", () => {
          state.activeSidebarTab = key;
          syncSidebarTabStyles();
          renderSpritesList();
        });
        return btn;
      };

      const spritesTabBtn = makeTabBtn("SPRITES", "SPRITES");
      const particlesTabBtn = makeTabBtn("PARTICLES", "PARTICLES");
      tabsRow.appendChild(spritesTabBtn);
      tabsRow.appendChild(particlesTabBtn);

      const sectionHead = document.createElement("div");
      sectionHead.style.cssText = `
        padding: 13px 15px 9px 15px;
        display: flex;
        flex-direction: column;
        gap: 6px;
        border-bottom: 1px solid rgba(96, 165, 250, 0.12);
        width: 100%;
        box-sizing: border-box;
      `;

      const titleRow = document.createElement("div");
      titleRow.style.cssText = `
        display: flex;
        align-items: center;
        justify-content: space-between;
      `;

      const titleText = document.createElement("div");
      titleText.id = "skyHeavenSpritesSectionTitle";
      titleText.innerHTML = `<span style="color:#60a5fa;margin-right:8px;">◈</span>SPRITES`;
      titleText.style.cssText = `
        color: #eff6ff;
        font-family: "Trebuchet MS", "Segoe UI", Arial, sans-serif;
        font-size: 14px;
        font-weight: 800;
        letter-spacing: 0.7px;
      `;

      const plusBtn = document.createElement("button");
      plusBtn.type = "button";
      plusBtn.textContent = "+";
      plusBtn.title = "استيراد عنصر أو صورة جديدة";
      plusBtn.style.cssText = `
        width: 34px;
        height: 34px;
        border-radius: 10px;
        border: 1px solid rgba(147, 197, 253, 0.5);
        background: linear-gradient(135deg, #2563eb 0%, #3b82f6 100%);
        color: #ffffff;
        font-size: 21px;
        font-weight: 900;
        line-height: 1;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 4px 14px rgba(37, 99, 235, 0.35);
        transition: filter 0.14s ease, transform 0.1s ease;
      `;
      plusBtn.addEventListener("mouseenter", () => {
        plusBtn.style.filter = "brightness(1.12)";
      });
      plusBtn.addEventListener("mouseleave", () => {
        plusBtn.style.filter = "brightness(1)";
      });
      plusBtn.addEventListener("click", () => {
        if (els.singleImageInput) {
          els.singleImageInput.click();
        } else if (els.headSheetInput) {
          els.headSheetInput.click();
        }
      });

      const helperHint = document.createElement("div");
      helperHint.id = "skyHeavenSpritesHelperHint";
      helperHint.textContent = "Use + to import. Drag any part onto the canvas.";
      helperHint.style.cssText = `
        color: #93c5fd;
        font-family: "Trebuchet MS", "Segoe UI", Arial, sans-serif;
        font-size: 12px;
        line-height: 1.35;
      `;

      titleRow.appendChild(titleText);
      titleRow.appendChild(plusBtn);
      sectionHead.appendChild(titleRow);
      sectionHead.appendChild(helperHint);

      headerShell.appendChild(tabsRow);
      headerShell.appendChild(sectionHead);

      els.spritesList.insertAdjacentElement("beforebegin", headerShell);
    }

    syncSidebarTabStyles();
  }

  function syncSidebarTabStyles() {
    const shell = document.getElementById("skyHeavenSpritesHeaderShell");
    if (!shell) return;
    const btns = shell.querySelectorAll("[data-sidebar-tab]");
    btns.forEach((btn) => {
      const active = btn.dataset.sidebarTab === state.activeSidebarTab;
      btn.style.color = active ? "#60a5fa" : "#93c5fd";
      btn.style.borderBottomColor = active ? "#3b82f6" : "transparent";
      btn.style.background = active ? "rgba(59, 130, 246, 0.14)" : "transparent";
    });

    const titleEl = document.getElementById("skyHeavenSpritesSectionTitle");
    const hintEl = document.getElementById("skyHeavenSpritesHelperHint");
    if (titleEl && hintEl) {
      if (state.activeSidebarTab === "PARTICLES") {
        titleEl.innerHTML = `<span style="color:#38bdf8;margin-right:8px;">✺</span>PARTICLES`;
        hintEl.textContent = "Configure emitter parameters or trigger live particles on stage.";
      } else {
        titleEl.innerHTML = `<span style="color:#60a5fa;margin-right:8px;">◈</span>SPRITES`;
        hintEl.textContent = "Use + to import. Drag any part onto the canvas.";
      }
    }
  }

  function renderParticlesInspectorInList() {
    const p = state.particleSettings;
    els.spritesList.style.setProperty("display", "flex", "important");
    els.spritesList.style.setProperty("flex-direction", "column", "important");
    els.spritesList.style.setProperty("gap", "12px", "important");

    const box = document.createElement("div");
    box.style.cssText = `
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 12px;
      border-radius: 12px;
      background: rgba(19, 34, 61, 0.85);
      border: 1px solid rgba(96, 165, 250, 0.24);
      color: #eff6ff;
      font-size: 12px;
      width: 100%;
      box-sizing: border-box;
    `;

    const topRow = document.createElement("div");
    topRow.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;";
    topRow.innerHTML = `<span style="font-weight:800;color:#93c5fd;letter-spacing:0.6px;">ACTIVE EMITTER</span>`;

    const newBtn = document.createElement("button");
    newBtn.type = "button";
    newBtn.textContent = "+ New";
    newBtn.style.cssText = `
      padding: 5px 10px;
      border-radius: 7px;
      background: rgba(37, 99, 235, 0.28);
      border: 1px solid rgba(96, 165, 250, 0.45);
      color: #eff6ff;
      font-weight: 700;
      cursor: pointer;
    `;
    newBtn.addEventListener("click", () => {
      p.emitterName = `emitter_${Math.floor(1 + Math.random() * 99)}`;
      renderSpritesList();
      showToast(`Created ${p.emitterName}`);
    });
    topRow.appendChild(newBtn);

    const nameRow = document.createElement("div");
    nameRow.style.cssText = "display:flex;gap:8px;align-items:center;";
    const nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.value = p.emitterName;
    nameInput.style.cssText = `
      flex: 1;
      min-width: 0;
      padding: 7px 10px;
      border-radius: 8px;
      background: #091120;
      border: 1px solid rgba(96, 165, 250, 0.28);
      color: #eff6ff;
      font-size: 12px;
    `;
    nameInput.addEventListener("input", (e) => {
      p.emitterName = e.target.value;
    });
    nameRow.appendChild(nameInput);

    const actionRow = document.createElement("div");
    actionRow.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:8px;";

    const testBtn = document.createElement("button");
    testBtn.type = "button";
    testBtn.textContent = "▶ Test Trigger";
    testBtn.style.cssText = `
      padding: 8px;
      border-radius: 8px;
      background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
      border: 1px solid #60a5fa;
      color: #fff;
      font-weight: 700;
      cursor: pointer;
    `;
    testBtn.addEventListener("click", () => {
      spawnParticlesFromConfig(p);
      showToast(`Triggered ${p.emitterName}`);
    });

    const attachBtn = document.createElement("button");
    attachBtn.type = "button";
    attachBtn.textContent = "Attach to Frame";
    attachBtn.style.cssText = `
      padding: 8px;
      border-radius: 8px;
      background: #0e192e;
      border: 1px solid rgba(96, 165, 250, 0.35);
      color: #dbeafe;
      font-weight: 700;
      cursor: pointer;
    `;
    attachBtn.addEventListener("click", () => {
      attachCurrentEmitterToFrame();
    });

    actionRow.appendChild(testBtn);
    actionRow.appendChild(attachBtn);

    const makePairRow = (labelText, valA, valB, onChangeA, onChangeB) => {
      const row = document.createElement("div");
      row.style.cssText = "display:grid;grid-template-columns:1fr auto auto;gap:6px;align-items:center;";
      const lbl = document.createElement("span");
      lbl.textContent = labelText;
      lbl.style.color = "#93c5fd";

      const inpA = document.createElement("input");
      inpA.type = "number";
      inpA.value = valA;
      inpA.style.cssText = `
        width: 64px;
        padding: 5px 6px;
        border-radius: 6px;
        background: #091120;
        border: 1px solid rgba(96, 165, 250, 0.25);
        color: #eff6ff;
        text-align: center;
      `;
      inpA.addEventListener("change", (e) => onChangeA(Number(e.target.value) || 0));

      const inpB = document.createElement("input");
      inpB.type = "number";
      inpB.value = valB;
      inpB.style.cssText = `
        width: 64px;
        padding: 5px 6px;
        border-radius: 6px;
        background: #091120;
        border: 1px solid rgba(96, 165, 250, 0.25);
        color: #eff6ff;
        text-align: center;
      `;
      inpB.addEventListener("change", (e) => onChangeB(Number(e.target.value) || 0));

      row.appendChild(lbl);
      row.appendChild(inpA);
      row.appendChild(inpB);
      return row;
    };

    box.appendChild(topRow);
    box.appendChild(nameRow);
    box.appendChild(actionRow);
    box.appendChild(
      makePairRow(
        "Offset (X, Y)",
        p.offsetX,
        p.offsetY,
        (v) => (p.offsetX = v),
        (v) => (p.offsetY = v)
      )
    );
    box.appendChild(
      makePairRow(
        "Spawn Area",
        p.spawnW,
        p.spawnH,
        (v) => (p.spawnW = v),
        (v) => (p.spawnH = v)
      )
    );
    box.appendChild(
      makePairRow(
        "Quantity",
        p.minQty,
        p.maxQty,
        (v) => (p.minQty = v),
        (v) => (p.maxQty = v)
      )
    );

    els.spritesList.appendChild(box);
  }

  function updateSidebarResizeByClientX(clientX) {
    if (!state.isResizingSidebar) return;
    const deltaX = state.sidebarResizeStartX - clientX;
    const maxAllowed = getMaxSidebarWidth();
    const nextWidth = Math.max(
      MIN_SIDEBAR_WIDTH,
      Math.min(maxAllowed, Math.round(state.sidebarResizeStartWidth + deltaX))
    );
    state.sidebarWidth = nextWidth;
    try {
      localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, String(nextWidth));
    } catch {}
    applyResizableSidebarLayout();
  }

  function finishSidebarResize() {
    if (!state.isResizingSidebar) return;
    state.isResizingSidebar = false;
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
    const handle = document.getElementById("skyHeavenSidebarResizeHandle");
    if (handle) {
      handle.style.background = "transparent";
      const gripLine = handle.firstElementChild;
      if (gripLine) {
        gripLine.style.background = "rgba(96, 165, 250, 0.72)";
        gripLine.style.width = "3px";
        gripLine.style.height = "70px";
      }
    }
    renderTimeline();
  }

  function freezePriorFramesForLayer(layer, frameIndex) {
    if (!layer || !layer.keyframes) return;
    for (let f = 0; f < frameIndex; f++) {
      if (!layer.keyframes[f]) {
        const snapshotPose = evalPose(layer, f);
        layer.keyframes[f] = {
          x: Math.round(snapshotPose.x),
          y: Math.round(snapshotPose.y),
          scaleX: Number((snapshotPose.scaleX ?? 1).toFixed(2)),
          scaleY: Number((snapshotPose.scaleY ?? 1).toFixed(2)),
          rotation: Math.round(snapshotPose.rotation ?? 0),
          tint: Boolean(snapshotPose.tint),
          spriteSrc: snapshotPose.spriteSrc !== undefined ? snapshotPose.spriteSrc : layer.spriteSrc,
          visible: snapshotPose.visible !== undefined ? Boolean(snapshotPose.visible) : (layer.visible !== false)
        };
      }
    }
  }

  function applyIsolatedFrameEdit(layer, frameIndex, patchPose, nextSpriteSrc, nextVisible) {
    if (!layer) return;
    if (!layer.keyframes) layer.keyframes = {};
    freezePriorFramesForLayer(layer, frameIndex);

    const basePose = evalPose(layer, frameIndex);
    const merged = {
      x: patchPose && typeof patchPose.x === "number" ? patchPose.x : basePose.x,
      y: patchPose && typeof patchPose.y === "number" ? patchPose.y : basePose.y,
      scaleX: patchPose && typeof patchPose.scaleX === "number" ? patchPose.scaleX : basePose.scaleX,
      scaleY: patchPose && typeof patchPose.scaleY === "number" ? patchPose.scaleY : (basePose.scaleY ?? 1),
      rotation: patchPose && typeof patchPose.rotation === "number" ? patchPose.rotation : basePose.rotation,
      tint: patchPose && patchPose.tint !== undefined ? Boolean(patchPose.tint) : Boolean(basePose.tint),
      spriteSrc: nextSpriteSrc !== undefined ? nextSpriteSrc : (basePose.spriteSrc ?? layer.spriteSrc),
      visible: nextVisible !== undefined ? Boolean(nextVisible) : (basePose.visible !== false)
    };

    layer.keyframes[frameIndex] = {
      x: Math.round(merged.x),
      y: Math.round(merged.y),
      scaleX: Number(merged.scaleX.toFixed(2)),
      scaleY: Number((merged.scaleY ?? 1).toFixed(2)),
      rotation: Math.round(merged.rotation),
      tint: Boolean(merged.tint),
      spriteSrc: merged.spriteSrc,
      visible: merged.visible
    };

    if (frameIndex === 0) {
      layer.spriteSrc = merged.spriteSrc;
      layer.visible = merged.visible;
    }
  }

  function insertSpriteOntoStageAtWorldPos(sprite, worldX, worldY) {
    if (!sprite) return;
    pushUndoSnapshot();
    const category = sprite.category || (state.activeSidebarTab === "PARTICLES" ? "prop" : "head");
    const name = createUniquePastedLayerName(sprite.name || "PART");
    const targetX = typeof worldX === "number" ? worldX : 0;
    const targetY =
      typeof worldY === "number"
        ? worldY
        : category === "outfit"
        ? 24
        : category === "hand"
        ? 16
        : category === "prop"
        ? 0
        : -24;

    const layerId = "tr_" + Date.now() + "_" + Math.floor(Math.random() * 9999);
    const scaleDefault = category === "hand" ? 0.6 : 1;
    const targetLayer = {
      id: layerId,
      name,
      category,
      zOrder: state.zCounter++,
      spriteSrc: sprite.src,
      visible: true,
      keyframes: {
        0: {
          x: Math.round(targetX),
          y: Math.round(targetY),
          scaleX: state.currentDirection === "LEFT" ? -scaleDefault : scaleDefault,
          scaleY: scaleDefault,
          rotation: 0,
          tint: false,
          spriteSrc: sprite.src,
          visible: true
        }
      }
    };
    state.layers.push(targetLayer);

    if (state.currentFrame > 0) {
      applyIsolatedFrameEdit(
        targetLayer,
        state.currentFrame,
        {
          x: Math.round(targetX),
          y: Math.round(targetY),
          scaleX: state.currentDirection === "LEFT" ? -scaleDefault : scaleDefault,
          scaleY: scaleDefault,
          rotation: 0,
          tint: false
        },
        sprite.src,
        true
      );
    }

    state.selectedLayerId = targetLayer.id;
    state.multiSelectedFrames = [];
    saveCurrentDirectionSnapshot();
    updateFloatingBarMode();
    renderTimeline();
    drawCanvas();
    showToast(`Added ${name} in Frame ${state.currentFrame + 1}`);
  }

  function getPoolForCategory(category) {
    const cat = category || "head";
    const matching = state.sprites.filter((s) => (s.category || "head") === cat);
    return matching.length ? matching : state.sprites;
  }

  function pickSpriteByColumn(pool, targetCol, fallbackSrc) {
    if (!pool.length) return fallbackSrc;
    const withCol = pool.filter((s) => typeof s.sheetCol === "number");
    if (withCol.length) {
      const exact = withCol.find((s) => s.sheetCol === targetCol);
      if (exact) return exact.src;
      const sideFallback = targetCol === 2 ? withCol.find((s) => s.sheetCol >= 2) : null;
      if (sideFallback) return sideFallback.src;
    }
    if (targetCol === 0) return pool[0]?.src || fallbackSrc;
    if (targetCol === 1) return pool[1]?.src || pool[0]?.src || fallbackSrc;
    if (targetCol === 2) return pool[2]?.src || pool[1]?.src || pool[0]?.src || fallbackSrc;
    return fallbackSrc;
  }

  function findBestSpriteForCategoryAndDirection(category, dir, fallbackSrc) {
    const pool = getPoolForCategory(category);
    if (!pool.length) return fallbackSrc;

    if (dir === "DOWN") {
      return pickSpriteByColumn(pool, 0, fallbackSrc);
    }
    if (dir === "UP") {
      return pickSpriteByColumn(pool, 1, fallbackSrc);
    }
    if (dir === "RIGHT" || dir === "LEFT") {
      return pickSpriteByColumn(pool, 2, fallbackSrc);
    }
    return fallbackSrc;
  }

  function bootstrapInitialCharacterIfNeeded() {
    if (state.hasBootstrappedCharacter) return;
    const headFront =
      state.sprites.find((s) => s.category === "head" && s.sheetCol === 0) ||
      state.sprites.find((s) => s.category === "head");
    const bodyFront =
      state.sprites.find((s) => s.category === "outfit" && s.sheetCol === 0) ||
      state.sprites.find((s) => s.category === "outfit");

    if (!headFront && !bodyFront) return;
    state.hasBootstrappedCharacter = true;

    const layers = [];
    if (bodyFront) {
      layers.push({
        id: "tr_init_body",
        name: "BODY",
        category: "outfit",
        zOrder: 1,
        spriteSrc: bodyFront.src,
        visible: true,
        keyframes: {
          0: { x: 0, y: 24, scaleX: 1, scaleY: 1, rotation: 0, tint: false, spriteSrc: bodyFront.src, visible: true }
        }
      });
    }
    if (headFront) {
      layers.push({
        id: "tr_init_head",
        name: "HEAD",
        category: "head",
        zOrder: 2,
        spriteSrc: headFront.src,
        visible: true,
        keyframes: {
          0: { x: 0, y: -24, scaleX: 1, scaleY: 1, rotation: 0, tint: false, spriteSrc: headFront.src, visible: true }
        }
      });
    }

    state.layers = layers;
    state.zCounter = 3;
    state.selectedLayerId = headFront ? "tr_init_head" : bodyFront.id;
    state.currentDirection = "DOWN";
    state.currentFrame = 0;

    DIRECTIONS.forEach((d) => {
      if (d === "DOWN") {
        state.directionData.DOWN = {
          layers: JSON.parse(JSON.stringify(state.layers)),
          zCounter: state.zCounter,
          selectedLayerId: state.selectedLayerId,
          currentFrame: 0,
          totalFrames: state.totalFrames
        };
      } else {
        state.directionData[d] = {
          layers: null,
          zCounter: state.zCounter,
          selectedLayerId: state.selectedLayerId,
          currentFrame: 0,
          totalFrames: state.totalFrames
        };
      }
    });

    updateDirectionTabsUI();
    renderTimeline();
    drawCanvas();
  }

  function ensureNoMissingLayersFromOtherDirections(layersList) {
    const current = Array.isArray(layersList) ? [...layersList] : [];
    const existingKeys = new Set(current.map((l) => `${l.name}__${l.category || "head"}`));

    DIRECTIONS.forEach((d) => {
      const saved = state.directionData[d]?.layers;
      if (!Array.isArray(saved)) return;
      saved.forEach((refLayer) => {
        const key = `${refLayer.name}__${refLayer.category || "head"}`;
        if (!existingKeys.has(key)) {
          existingKeys.add(key);
          current.push(JSON.parse(JSON.stringify(refLayer)));
        }
      });
    });

    return current;
  }

  function applyDirectionPoseAdjustments(layersList, nextDir, prevDir) {
    const merged = ensureNoMissingLayersFromOtherDirections(layersList);

    const headLayer = merged.find((l) => (l.category || "head") === "head");
    const bodyLayer = merged.find((l) => (l.category || "head") === "outfit");

    const headPoseNow = headLayer ? evalPose(headLayer, state.currentFrame) : null;
    const bodyPoseNow = bodyLayer ? evalPose(bodyLayer, state.currentFrame) : null;

    let groupCenterX = 0;
    let groupCenterY = 0;
    if (headPoseNow && bodyPoseNow) {
      groupCenterX = (headPoseNow.x + bodyPoseNow.x) / 2;
      groupCenterY = (headPoseNow.y + bodyPoseNow.y) / 2;
    } else if (headPoseNow) {
      groupCenterX = headPoseNow.x;
      groupCenterY = headPoseNow.y + 24;
    } else if (bodyPoseNow) {
      groupCenterX = bodyPoseNow.x;
      groupCenterY = bodyPoseNow.y - 24;
    }

    const relHeadX = headPoseNow ? headPoseNow.x - groupCenterX : 0;
    const relHeadY = headPoseNow ? headPoseNow.y - groupCenterY : -24;
    const relBodyX = bodyPoseNow ? bodyPoseNow.x - groupCenterX : 0;
    const relBodyY = bodyPoseNow ? bodyPoseNow.y - groupCenterY : 24;

    return merged.map((layer) => {
      const cloned = JSON.parse(JSON.stringify(layer));
      cloned.visible = true;

      const nextSpriteSrc = findBestSpriteForCategoryAndDirection(
        cloned.category,
        nextDir,
        cloned.spriteSrc
      );
      if (nextSpriteSrc) {
        cloned.spriteSrc = nextSpriteSrc;
      }

      const cat = cloned.category || "head";
      const baseRelX = cat === "head" ? relHeadX : cat === "outfit" ? relBodyX : 0;
      const baseRelY =
        cat === "head" ? relHeadY : cat === "outfit" ? relBodyY : cat === "hand" ? 16 : 0;

      const keys = Object.keys(cloned.keyframes || {});
      if (!keys.length) {
        cloned.keyframes = {
          [state.currentFrame]: {
            x: Math.round(groupCenterX + baseRelX),
            y: Math.round(groupCenterY + baseRelY),
            scaleX: nextDir === "LEFT" ? -1 : 1,
            scaleY: 1,
            rotation: 0,
            tint: false,
            spriteSrc: cloned.spriteSrc,
            visible: true
          }
        };
      }

      Object.keys(cloned.keyframes).forEach((k) => {
        const kf = cloned.keyframes[k];
        if (!kf) return;
        const absX = Math.abs(typeof kf.scaleX === "number" ? kf.scaleX : 1) || 1;
        const curX = typeof kf.x === "number" ? kf.x : groupCenterX + baseRelX;
        const curY = typeof kf.y === "number" ? kf.y : groupCenterY + baseRelY;

        const offsetFromCenterX = curX - groupCenterX;
        const offsetFromCenterY = curY - groupCenterY;

        if (nextDir === "LEFT") {
          kf.scaleX = -absX;
          kf.x = Math.round(groupCenterX - offsetFromCenterX);
          kf.y = Math.round(groupCenterY + offsetFromCenterY);
        } else {
          kf.scaleX = absX;
          if (prevDir === "LEFT") {
            kf.x = Math.round(groupCenterX - offsetFromCenterX);
          } else {
            kf.x = Math.round(groupCenterX + offsetFromCenterX);
          }
          kf.y = Math.round(groupCenterY + offsetFromCenterY);
        }
        if (nextSpriteSrc) {
          kf.spriteSrc = nextSpriteSrc;
        }
      });

      return cloned;
    });
  }

  function saveCurrentDirectionSnapshot() {
    const dir = state.currentDirection;
    state.directionData[dir] = {
      layers: JSON.parse(JSON.stringify(state.layers)),
      zCounter: state.zCounter,
      selectedLayerId: state.selectedLayerId,
      currentFrame: state.currentFrame,
      totalFrames: state.totalFrames
    };
  }

  function switchDirection(nextDir) {
    if (!DIRECTIONS.includes(nextDir)) return;
    if (nextDir === state.currentDirection) {
      updateDirectionTabsUI();
      return;
    }

    const prevDir = state.currentDirection;
    saveCurrentDirectionSnapshot();
    const prevLayersSnapshot = JSON.parse(JSON.stringify(state.layers || []));
    const prevZCounter = state.zCounter || 1;
    const prevSelectedId = state.selectedLayerId || null;
    const prevTotalFrames = state.totalFrames || DEFAULT_TIMELINE_FRAMES;

    state.currentDirection = nextDir;

    const existing = state.directionData[nextDir];
    const hasSavedLayers = Array.isArray(existing?.layers) && existing.layers.length > 0;

    if (hasSavedLayers) {
      const restored = ensureNoMissingLayersFromOtherDirections(existing.layers);
      state.layers = restored.map((l) => {
        const copy = JSON.parse(JSON.stringify(l));
        copy.visible = true;
        const matchedSrc = findBestSpriteForCategoryAndDirection(
          copy.category,
          nextDir,
          copy.spriteSrc
        );
        if (matchedSrc) copy.spriteSrc = matchedSrc;

        Object.keys(copy.keyframes || {}).forEach((k) => {
          const kf = copy.keyframes[k];
          if (!kf) return;
          const absX = Math.abs(typeof kf.scaleX === "number" ? kf.scaleX : 1) || 1;
          kf.scaleX = nextDir === "LEFT" ? -absX : absX;
          if (!kf.spriteSrc && matchedSrc) kf.spriteSrc = matchedSrc;
        });
        return copy;
      });
      state.zCounter = existing.zCounter || prevZCounter;
      const stillExists = state.layers.some((l) => l.id === prevSelectedId);
      state.selectedLayerId = stillExists
        ? prevSelectedId
        : existing.selectedLayerId || state.layers[0]?.id || null;
      state.totalFrames = existing.totalFrames || prevTotalFrames;
      state.currentFrame = Math.min(existing.currentFrame || 0, Math.max(0, state.totalFrames - 1));
    } else {
      state.layers = applyDirectionPoseAdjustments(prevLayersSnapshot, nextDir, prevDir);
      state.zCounter = prevZCounter;
      state.selectedLayerId = prevSelectedId || state.layers[0]?.id || null;
      state.totalFrames = prevTotalFrames;
      state.currentFrame = Math.min(state.currentFrame || 0, Math.max(0, state.totalFrames - 1));
      saveCurrentDirectionSnapshot();
    }

    state.multiSelectedFrames = [];
    state.undoStack = [];
    state.lastTriggeredFrameKey = null;

    updateDirectionTabsUI();
    updateFloatingBarMode();
    renderTimeline();
    drawCanvas();
    showToast(`Direction: ${nextDir}`);
  }

  function updateDirectionTabsUI() {
    if (!state.dirBarEl) return;
    const btns = state.dirBarEl.querySelectorAll("[data-dir-tab]");
    btns.forEach((btn) => {
      const isActive = btn.dataset.dirTab === state.currentDirection;
      btn.style.color = isActive ? "#ffffff" : "#93c5fd";
      btn.style.fontWeight = isActive ? "800" : "600";
      btn.style.borderBottom = isActive ? "2px solid #3b82f6" : "2px solid transparent";
      btn.style.background = isActive ? "rgba(59, 130, 246, 0.14)" : "transparent";
      btn.style.borderRadius = "8px 8px 0 0";
    });
  }

  function initDirectionTabsBar() {
    if (document.getElementById("skyHeavenDirBar")) {
      state.dirBarEl = document.getElementById("skyHeavenDirBar");
      updateDirectionTabsUI();
      return;
    }

    const bar = document.createElement("div");
    bar.id = "skyHeavenDirBar";
    bar.style.cssText = `
      display: flex;
      align-items: center;
      gap: 18px;
      padding: 6px 18px 0 18px;
      background: #0b1528;
      border-top: 1px solid rgba(96, 165, 250, 0.16);
      border-bottom: 1px solid rgba(96, 165, 250, 0.14);
      user-select: none;
      flex-shrink: 0;
    `;

    DIRECTIONS.forEach((dir) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.dirTab = dir;
      btn.textContent = dir;
      btn.style.cssText = `
        background: transparent;
        border: none;
        border-bottom: 2px solid transparent;
        color: #93c5fd;
        font-family: "Trebuchet MS", "Segoe UI", Arial, sans-serif;
        font-size: 13px;
        letter-spacing: 0.8px;
        padding: 8px 12px 9px 12px;
        cursor: pointer;
        transition: color 0.14s ease, border-color 0.14s ease, background 0.14s ease;
      `;
      btn.addEventListener("click", () => switchDirection(dir));
      bar.appendChild(btn);
    });

    const timelineContainer =
      els.tlWorkspace?.closest(".timeline-panel, .timeline, #timeline") ||
      els.tlWorkspace?.parentElement;

    if (timelineContainer && timelineContainer.parentElement) {
      timelineContainer.insertAdjacentElement("afterend", bar);
    } else if (els.tlWorkspace) {
      els.tlWorkspace.insertAdjacentElement("afterend", bar);
    } else {
      document.body.appendChild(bar);
    }

    state.dirBarEl = bar;
    updateDirectionTabsUI();
  }

  function showToast(msg) {
    if (!state.toastEl) {
      const el = document.createElement("div");
      el.id = "pixelStudioToast";
      el.style.cssText = `
        position: fixed;
        top: 14px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(11, 24, 48, 0.96);
        color: #93c5fd;
        border: 1px solid rgba(96, 165, 250, 0.55);
        padding: 7px 16px;
        border-radius: 9px;
        font-size: 12px;
        font-weight: 700;
        z-index: 9999;
        pointer-events: none;
        box-shadow: 0 8px 20px rgba(4, 10, 24, 0.55);
        opacity: 0;
        transition: opacity 0.16s ease, transform 0.16s ease;
      `;
      document.body.appendChild(el);
      state.toastEl = el;
    }
    state.toastEl.textContent = msg;
    state.toastEl.style.opacity = "1";
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
      if (state.toastEl) state.toastEl.style.opacity = "0";
    }, 1400);
  }

  function createUniquePastedLayerName(baseName) {
    const cleanBase = (baseName || "PART").trim().toUpperCase().replace(/_\d+$/, "");
    const existingNames = new Set(state.layers.map((l) => (l.name || "").toUpperCase()));
    if (!existingNames.has(cleanBase)) {
      return cleanBase;
    }
    pasteSerialCounter += 1;
    let candidate = `${cleanBase}_${pasteSerialCounter}`;
    while (existingNames.has(candidate)) {
      pasteSerialCounter += 1;
      candidate = `${cleanBase}_${pasteSerialCounter}`;
    }
    return candidate;
  }

  function enhanceSpriteModalWithCopyPaste() {
    const modalFooter =
      document.querySelector("#editSpriteModal .modal-footer") ||
      document.getElementById("insertInFrameBtn")?.parentElement;
    if (!modalFooter || document.getElementById("copySpriteBtn")) return;

    const copyBtn = document.createElement("button");
    copyBtn.id = "copySpriteBtn";
    copyBtn.type = "button";
    copyBtn.textContent = "Copy Sprite";
    copyBtn.style.cssText = `
      background: #172848;
      color: #dbeafe;
      border: 1px solid #3b82f6;
      border-radius: 6px;
      padding: 6px 10px;
      font-size: 12px;
      cursor: pointer;
    `;
    copyBtn.addEventListener("click", () => {
      copySelectedSprite(false);
    });

    const pasteBtn = document.createElement("button");
    pasteBtn.id = "pasteSpriteBtn";
    pasteBtn.type = "button";
    pasteBtn.textContent = "Paste Sprite";
    pasteBtn.style.cssText = `
      background: #2563eb;
      color: #ffffff;
      border: 1px solid #60a5fa;
      border-radius: 6px;
      padding: 6px 10px;
      font-size: 12px;
      cursor: pointer;
    `;
    pasteBtn.addEventListener("click", () => {
      pasteCopiedSprite();
    });

    modalFooter.prepend(pasteBtn);
    modalFooter.prepend(copyBtn);
  }

  function copySpriteData(sprite, silent = false) {
    if (!sprite) return false;
    const currentName =
      state.modalSprite && state.modalSprite.id === sprite.id && els.modalPartName
        ? (els.modalPartName.value || sprite.name).trim().toUpperCase()
        : sprite.name;

    const currentCategory =
      state.modalSprite && state.modalSprite.id === sprite.id && els.modalCategorySelect
        ? els.modalCategorySelect.value
        : sprite.category || "head";

    const activeLayer = getSelectedLayer();
    const activePose = activeLayer ? evalPose(activeLayer, state.currentFrame) : null;

    state.spriteClipboard = {
      name: (currentName || "PART").replace(/_\d+$/, ""),
      category: currentCategory,
      src: sprite.src,
      pose: activePose
        ? {
            x: Number(activePose.x) || 0,
            y: Number(activePose.y) || 0,
            scaleX: Number(activePose.scaleX) || (currentCategory === "hand" ? 0.6 : 1),
            scaleY: Number(activePose.scaleY) || (currentCategory === "hand" ? 0.6 : 1),
            rotation: Number(activePose.rotation) || 0,
            tint: Boolean(activePose.tint)
          }
        : {
            x: 0,
            y: 0,
            scaleX: currentCategory === "hand" ? 0.6 : 1,
            scaleY: currentCategory === "hand" ? 0.6 : 1,
            rotation: 0,
            tint: false
          }
    };

    if (!silent) {
      showToast(`Copied Sprite: ${state.spriteClipboard.name}`);
    }
    return true;
  }

  function copySelectedSprite(silent = false) {
    const activeLayer = getSelectedLayer();
    const sourceSprite =
      state.modalSprite ||
      (activeLayer
        ? {
            name: activeLayer.name,
            category: activeLayer.category || "head",
            src: evalPose(activeLayer, state.currentFrame).spriteSrc || activeLayer.spriteSrc
          }
        : null) ||
      state.sprites.find((s) => s.id === state.selectedSpriteId) ||
      state.sprites[0];

    if (!sourceSprite) return false;
    return copySpriteData(sourceSprite, silent);
  }

  function generateUniqueSpriteId() {
    let id = Math.floor(100 + Math.random() * 899);
    const usedIds = new Set(state.sprites.map((s) => s.id));
    while (usedIds.has(id)) {
      id = Math.floor(100 + Math.random() * 899);
    }
    return id;
  }

  function pasteCopiedSprite() {
    if (!state.spriteClipboard) {
      copySelectedSprite(true);
    }
    if (!state.spriteClipboard) return false;

    pushUndoSnapshot();

    const clip = state.spriteClipboard;
    const spriteCategory = clip.category || "head";
    const spriteSrc = clip.src;
    const basePose = clip.pose || {
      x: 0,
      y: 0,
      scaleX: spriteCategory === "hand" ? 0.6 : 1,
      scaleY: spriteCategory === "hand" ? 0.6 : 1,
      rotation: 0,
      tint: false
    };

    const existingSameCount = state.layers.filter((l) => l.category === spriteCategory).length;
    const offsetStep = 18 + existingSameCount * 6;
    const nextX = Math.round((Number(basePose.x) || 0) + offsetStep);
    const nextY = Math.round((Number(basePose.y) || 0) + 12);

    const uniqueName = createUniquePastedLayerName(clip.name || "PART");
    const newLayerId = "tr_" + Date.now() + "_" + Math.floor(Math.random() * 9999);

    const pastedLayer = {
      id: newLayerId,
      name: uniqueName,
      category: spriteCategory,
      zOrder: state.zCounter++,
      spriteSrc,
      visible: true,
      keyframes: {}
    };

    applyIsolatedFrameEdit(
      pastedLayer,
      state.currentFrame,
      {
        x: nextX,
        y: nextY,
        scaleX: Number(basePose.scaleX) || (spriteCategory === "hand" ? 0.6 : 1),
        scaleY: Number(basePose.scaleY) || (spriteCategory === "hand" ? 0.6 : 1),
        rotation: Math.round(Number(basePose.rotation) || 0),
        tint: Boolean(basePose.tint)
      },
      spriteSrc,
      true
    );

    clip.pose = {
      ...basePose,
      x: nextX,
      y: nextY
    };

    state.layers.push(pastedLayer);
    state.selectedLayerId = pastedLayer.id;
    state.multiSelectedFrames = [];
    saveCurrentDirectionSnapshot();

    if (els.editSpriteModal && !els.editSpriteModal.classList.contains("hidden")) {
      closeEditSpriteModal();
    }

    updateFloatingBarMode();
    renderTimeline();
    drawCanvas();
    showToast(`Pasted ${uniqueName} in Frame ${state.currentFrame + 1}`);
    return true;
  }

  function initLeftSidebarBanner() {
    const existing = document.getElementById("skyHeavenSideBanner");
    if (existing) existing.remove();

    const banner = document.createElement("div");
    banner.id = "skyHeavenSideBanner";
    banner.style.cssText = `
      position: fixed;
      left: 8px;
      bottom: 84px;
      width: max-content;
      pointer-events: none;
      z-index: 60;
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 2px 4px;
      background: transparent;
      border: none;
      box-shadow: none;
      overflow: visible;
    `;

    const textSpan = document.createElement("div");
    textSpan.textContent = "Sky heaven";
    textSpan.style.cssText = `
      font-family: "Trebuchet MS", "Segoe UI", Arial, sans-serif;
      font-weight: 900;
      font-style: italic;
      font-size: 14px;
      line-height: 1.1;
      letter-spacing: 0.4px;
      white-space: nowrap;
      background: linear-gradient(90deg, #60a5fa, #38bdf8, #93c5fd, #60a5fa);
      background-size: 220% 220%;
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
      filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.95));
      transform-origin: left center;
      transition: transform 0.08s linear;
    `;

    const dirArrow = document.createElement("span");
    dirArrow.textContent = "➔";
    dirArrow.style.cssText = `
      font-size: 13px;
      color: #60a5fa;
      text-shadow: 0 0 8px rgba(59, 130, 246, 0.85);
      transition: transform 0.08s linear;
    `;

    banner.appendChild(textSpan);
    banner.appendChild(dirArrow);
    document.body.appendChild(banner);

    state.sidebarBadgeEl = dirArrow;
    state.sidebarTextEl = textSpan;
  }

  function updateLeftSidebarBannerMotion(nowMs = performance.now()) {
    if (!state.sidebarTextEl || !state.sidebarBadgeEl) return;

    const framePhase = state.isPlaying
      ? (state.currentFrame / Math.max(1, state.totalFrames)) * Math.PI * 2
      : (nowMs * 0.003) % (Math.PI * 2);

    const waveY = Math.sin(framePhase) * 2.5;
    const tiltDeg = -12 + Math.sin(framePhase * 1.5) * 3;
    const bgPosX = ((framePhase / (Math.PI * 2)) * 200) % 200;

    state.sidebarTextEl.style.backgroundPosition = `${bgPosX}% 50%`;
    state.sidebarTextEl.style.transform = `translate(2px, ${waveY.toFixed(2)}px) rotate(${tiltDeg.toFixed(1)}deg)`;

    const arrowShiftX = Math.cos(framePhase) * 3.5;
    state.sidebarBadgeEl.style.transform = `translateX(${arrowShiftX.toFixed(2)}px)`;
  }

  function pushUndoSnapshot() {
    const snap = {
      layers: JSON.parse(JSON.stringify(state.layers)),
      zCounter: state.zCounter,
      selectedLayerId: state.selectedLayerId,
      currentFrame: state.currentFrame,
      totalFrames: state.totalFrames,
      multiSelectedFrames: [...state.multiSelectedFrames]
    };
    state.undoStack.push(snap);
    if (state.undoStack.length > MAX_HISTORY_STEPS) {
      state.undoStack.shift();
    }
  }

  function undoLastAction() {
    if (!state.undoStack.length) return;
    const snap = state.undoStack.pop();
    state.layers = snap.layers;
    state.zCounter = snap.zCounter;
    state.selectedLayerId = snap.selectedLayerId;
    state.currentFrame = Math.min(snap.currentFrame, Math.max(0, snap.totalFrames - 1));
    state.totalFrames = snap.totalFrames;
    state.multiSelectedFrames = snap.multiSelectedFrames.filter((f) => f < state.totalFrames);
    saveCurrentDirectionSnapshot();
    updateFloatingBarMode();
    renderTimeline();
    drawCanvas();
  }

  function getImg(src) {
    if (!src) return null;
    if (state.imgCache.has(src)) return state.imgCache.get(src);
    const img = new Image();
    img.src = src;
    state.imgCache.set(src, img);
    return img;
  }

  function getSelectedLayer() {
    return state.layers.find((l) => l.id === state.selectedLayerId) || null;
  }

  function getSortedLayersForDraw() {
    return [...state.layers]
      .map((layer, index) => ({ layer, index }))
      .sort((a, b) => {
        const za = typeof a.layer.zOrder === "number" ? a.layer.zOrder : 0;
        const zb = typeof b.layer.zOrder === "number" ? b.layer.zOrder : 0;
        if (za !== zb) return za - zb;
        return a.index - b.index;
      })
      .map((item) => item.layer);
  }

  function toggleLayerVisibility(layerId) {
    const target = state.layers.find((l) => l.id === layerId);
    if (!target) return;
    pushUndoSnapshot();
    const curPose = evalPose(target, state.currentFrame);
    const nextVis = !(curPose.visible !== false);
    applyIsolatedFrameEdit(target, state.currentFrame, curPose, curPose.spriteSrc, nextVis);
    state.selectedLayerId = target.id;
    saveCurrentDirectionSnapshot();
    renderTimeline();
    drawCanvas();
  }

  function extractFromImageElement(img, sheetKind, appendToExisting = true, openModalOnExtract = false) {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return;

    const work = document.createElement("canvas");
    work.width = w;
    work.height = h;
    const wctx = work.getContext("2d");
    wctx.imageSmoothingEnabled = false;
    wctx.drawImage(img, 0, 0);

    let boxes = [];
    try {
      const data = wctx.getImageData(0, 0, w, h).data;
      const visited = new Uint8Array(w * h);
      const isOpaque = (px, py) => data[(py * w + px) * 4 + 3] > 20;

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx = y * w + x;
          if (visited[idx] || !isOpaque(x, y)) continue;

          let minX = x, maxX = x, minY = y, maxY = y, count = 0;
          const queue = [idx];
          visited[idx] = 1;

          while (queue.length) {
            const cur = queue.pop();
            const cx = cur % w;
            const cy = Math.floor(cur / w);
            count++;
            if (cx < minX) minX = cx;
            if (cx > maxX) maxX = cx;
            if (cy < minY) minY = cy;
            if (cy > maxY) maxY = cy;

            const neighbors = [
              cy > 0 ? cur - w : -1,
              cy < h - 1 ? cur + w : -1,
              cx > 0 ? cur - 1 : -1,
              cx < w - 1 ? cur + 1 : -1
            ];

            for (const n of neighbors) {
              if (n >= 0 && !visited[n]) {
                const nx = n % w;
                const ny = Math.floor(n / w);
                if (isOpaque(nx, ny)) {
                  visited[n] = 1;
                  queue.push(n);
                }
              }
            }
          }

          const bw = maxX - minX + 1;
          const bh = maxY - minY + 1;
          if (count >= 10 && bw >= 4 && bh >= 4) {
            boxes.push({ minX, minY, bw, bh, centerX: (minX + maxX) / 2, centerY: (minY + maxY) / 2 });
          }
        }
      }
    } catch {
      boxes = [{ minX: 0, minY: 0, bw: w, bh: h, centerX: w / 2, centerY: h / 2 }];
    }

    if (!boxes.length) {
      boxes = [{ minX: 0, minY: 0, bw: w, bh: h, centerX: w / 2, centerY: h / 2 }];
    }

    const minCenterX = Math.min(...boxes.map((b) => b.centerX));
    const maxCenterX = Math.max(...boxes.map((b) => b.centerX));
    const spanX = Math.max(1, maxCenterX - minCenterX);

    boxes.forEach((b) => {
      if (spanX < 8) {
        b.col = 0;
      } else {
        const ratio = (b.centerX - minCenterX) / spanX;
        b.col = ratio < 0.34 ? 0 : ratio < 0.68 ? 1 : 2;
      }
    });

    boxes.sort((a, b) => (Math.abs(a.minY - b.minY) > 12 ? a.minY - b.minY : a.minX - b.minX));

    const extracted = [];
    boxes.forEach((box, i) => {
      const out = document.createElement("canvas");
      out.width = box.bw;
      out.height = box.bh;
      const octx = out.getContext("2d");
      octx.imageSmoothingEnabled = false;
      octx.drawImage(work, box.minX, box.minY, box.bw, box.bh, 0, 0, box.bw, box.bh);

      let category = sheetKind === "head" ? "head" : sheetKind === "prop" ? "prop" : "outfit";
      let label = sheetKind === "head" ? "HEAD" : sheetKind === "prop" ? "PROP" : "BODY";

      if (sheetKind === "head" && box.bw <= 22 && box.bh <= 22 && box.minY > h * 0.55) {
        category = "hand";
        label = "HAND";
      }

      let dataUrl = "";
      try {
        dataUrl = out.toDataURL("image/png");
      } catch {
        dataUrl = img.src;
      }

      extracted.push({
        id: Math.floor(100 + Math.random() * 899) + i,
        name: label,
        category,
        sheetCol: box.col,
        src: dataUrl
      });
    });

    if (extracted.length) {
      state.sprites = appendToExisting ? [...extracted, ...state.sprites] : [...state.sprites, ...extracted];
      if (!state.selectedSpriteId && extracted[0]) {
        state.selectedSpriteId = extracted[0].id;
      }
      renderSpritesList();
      bootstrapInitialCharacterIfNeeded();
      if (openModalOnExtract && extracted[0]) {
        openEditSpriteModal(extracted[0]);
      }
    }
  }

  function loadInitialSheets() {
    state.sprites = [];
    renderSpritesList();

    const headImg = new Image();
    headImg.onload = () => extractFromImageElement(headImg, "head", true, false);
    headImg.src = INITIAL_HEAD_SHEET_SRC;

    const bodyImg = new Image();
    bodyImg.onload = () => extractFromImageElement(bodyImg, "outfit", true, false);
    bodyImg.src = INITIAL_BODY_SHEET_SRC;
  }

  function extractSheetPartsFromFile(file, sheetKind) {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => extractFromImageElement(img, sheetKind, true, true);
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function addSingleImageProp(file) {
    const reader = new FileReader();
    reader.onload = () => {
      const sp = {
        id: generateUniqueSpriteId(),
        name: file.name.split(".")[0].toUpperCase() || "PROP",
        category: state.activeSidebarTab === "PARTICLES" ? "prop" : "head",
        src: reader.result
      };
      state.sprites.unshift(sp);
      state.selectedSpriteId = sp.id;
      renderSpritesList();
      openEditSpriteModal(sp);
    };
    reader.readAsDataURL(file);
  }

  function evalPose(layer, frame) {
    const keys = Object.keys(layer.keyframes || {})
      .map(Number)
      .sort((a, b) => a - b);

    const baseSrc = layer.spriteSrc;
    const baseVis = layer.visible !== false;

    if (!keys.length) {
      return {
        x: 0,
        y: 0,
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
        tint: false,
        spriteSrc: baseSrc,
        visible: baseVis
      };
    }

    if (layer.keyframes[frame]) {
      const kf = layer.keyframes[frame];
      return {
        x: kf.x ?? 0,
        y: kf.y ?? 0,
        scaleX: kf.scaleX ?? 1,
        scaleY: kf.scaleY ?? 1,
        rotation: kf.rotation ?? 0,
        tint: Boolean(kf.tint),
        spriteSrc: kf.spriteSrc !== undefined ? kf.spriteSrc : baseSrc,
        visible: kf.visible !== undefined ? Boolean(kf.visible) : baseVis
      };
    }

    if (frame <= keys[0]) {
      const kf = layer.keyframes[keys[0]];
      return {
        x: kf.x ?? 0,
        y: kf.y ?? 0,
        scaleX: kf.scaleX ?? 1,
        scaleY: kf.scaleY ?? 1,
        rotation: kf.rotation ?? 0,
        tint: Boolean(kf.tint),
        spriteSrc: kf.spriteSrc !== undefined ? kf.spriteSrc : baseSrc,
        visible: kf.visible !== undefined ? Boolean(kf.visible) : baseVis
      };
    }

    const last = keys[keys.length - 1];
    if (frame >= last) {
      const kf = layer.keyframes[last];
      return {
        x: kf.x ?? 0,
        y: kf.y ?? 0,
        scaleX: kf.scaleX ?? 1,
        scaleY: kf.scaleY ?? 1,
        rotation: kf.rotation ?? 0,
        tint: Boolean(kf.tint),
        spriteSrc: kf.spriteSrc !== undefined ? kf.spriteSrc : baseSrc,
        visible: kf.visible !== undefined ? Boolean(kf.visible) : baseVis
      };
    }

    let prev = keys[0];
    let next = last;
    for (let i = 0; i < keys.length - 1; i++) {
      if (keys[i] < frame && keys[i + 1] > frame) {
        prev = keys[i];
        next = keys[i + 1];
        break;
      }
    }

    const t = (frame - prev) / (next - prev);
    const a = layer.keyframes[prev];
    const b = layer.keyframes[next];
    return {
      x: (a.x ?? 0) + ((b.x ?? 0) - (a.x ?? 0)) * t,
      y: (a.y ?? 0) + ((b.y ?? 0) - (a.y ?? 0)) * t,
      scaleX: (a.scaleX ?? 1) + ((b.scaleX ?? 1) - (a.scaleX ?? 1)) * t,
      scaleY: (a.scaleY ?? 1) + ((b.scaleY ?? 1) - (a.scaleY ?? 1)) * t,
      rotation: (a.rotation ?? 0) + ((b.rotation ?? 0) - (a.rotation ?? 0)) * t,
      tint: Boolean(a.tint || b.tint),
      spriteSrc: a.spriteSrc !== undefined ? a.spriteSrc : baseSrc,
      visible: a.visible !== undefined ? Boolean(a.visible) : baseVis
    };
  }

  function setKeyframe(layer, frame, pose) {
    const existing = layer.keyframes[frame] || {};
    layer.keyframes[frame] = {
      x: Math.round(pose.x),
      y: Math.round(pose.y),
      scaleX: Number(pose.scaleX.toFixed(2)),
      scaleY: Number((pose.scaleY || 1).toFixed(2)),
      rotation: Math.round(pose.rotation),
      tint: Boolean(pose.tint),
      spriteSrc: pose.spriteSrc !== undefined ? pose.spriteSrc : (existing.spriteSrc ?? layer.spriteSrc),
      visible: pose.visible !== undefined ? Boolean(pose.visible) : (existing.visible ?? (layer.visible !== false))
    };
  }

  function getOrigin() {
    return {
      x: Math.floor(els.canvas.width / 2) + state.panOffset.x,
      y: Math.floor(els.canvas.height / 2) + state.panOffset.y
    };
  }

  function screenToWorld(sx, sy) {
    const o = getOrigin();
    return {
      x: (sx - o.x) / state.zoom,
      y: (sy - o.y) / state.zoom
    };
  }

  function fitCanvas() {
    const rect = els.viewport.getBoundingClientRect();
    const w = Math.max(120, Math.floor(rect.width));
    const h = Math.max(120, Math.floor(rect.height));
    if (els.canvas.width !== w || els.canvas.height !== h) {
      els.canvas.width = w;
      els.canvas.height = h;
    }
  }

  function renderFrameToCanvas(frameIndex, targetCtx, targetW, targetH) {
    targetCtx.fillStyle = "#ffffff";
    targetCtx.fillRect(0, 0, targetW, targetH);
    targetCtx.imageSmoothingEnabled = false;

    const o = {
      x: Math.floor(targetW / 2),
      y: Math.floor(targetH * 0.44)
    };

    const orderedLayers = getSortedLayersForDraw();
    orderedLayers.forEach((layer) => {
      const pose = evalPose(layer, frameIndex);
      if (pose.visible === false || !pose.spriteSrc) return;
      const px = o.x + pose.x * state.zoom;
      const py = o.y + pose.y * state.zoom;
      const baseSize = layer.category === "hand" ? 14 : 44;
      const drawW = baseSize * state.zoom;
      const drawH = baseSize * state.zoom;
      const img = getImg(pose.spriteSrc);

      targetCtx.save();
      targetCtx.translate(px, py);
      targetCtx.rotate((pose.rotation * Math.PI) / 180);
      targetCtx.scale(pose.scaleX, pose.scaleY || 1);

      if (img && img.complete && img.naturalWidth > 0) {
        targetCtx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      }
      targetCtx.restore();
    });
  }

  function drawCanvas() {
    fitCanvas();
    const w = els.canvas.width;
    const h = els.canvas.height;
    const o = getOrigin();

    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;

    if (state.showGrid) {
      const step = 24 * state.zoom;
      ctx.strokeStyle = "rgba(96, 165, 250, 0.08)";
      ctx.lineWidth = 1;
      const sx = ((o.x % step) + step) % step;
      for (let x = sx; x < w; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      const sy = ((o.y % step) + step) % step;
      for (let y = sy; y < h; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    }

    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(59, 130, 246, 0.55)";
    ctx.beginPath();
    ctx.moveTo(0, o.y);
    ctx.lineTo(w, o.y);
    ctx.stroke();

    ctx.strokeStyle = "rgba(96, 165, 250, 0.55)";
    ctx.beginPath();
    ctx.moveTo(o.x, 0);
    ctx.lineTo(o.x, h);
    ctx.stroke();

    const orderedLayers = getSortedLayersForDraw();
    orderedLayers.forEach((layer) => {
      const pose = evalPose(layer, state.currentFrame);
      if (pose.visible === false || !pose.spriteSrc) return;
      const px = o.x + pose.x * state.zoom;
      const py = o.y + pose.y * state.zoom;
      const baseSize = layer.category === "hand" ? 14 : 44;
      const drawW = baseSize * state.zoom;
      const drawH = baseSize * state.zoom;
      const img = getImg(pose.spriteSrc);

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate((pose.rotation * Math.PI) / 180);
      ctx.scale(pose.scaleX, pose.scaleY || 1);

      if (img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      } else {
        ctx.fillStyle = "rgba(59, 130, 246, 0.25)";
        ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
      }

      if (pose.tint) {
        ctx.fillStyle = "rgba(96, 165, 250, 0.35)";
        ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
      }

      if (layer.id === state.selectedLayerId) {
        ctx.strokeStyle = "#60a5fa";
        ctx.lineWidth = 2;
        ctx.strokeRect(-drawW / 2 - 2, -drawH / 2 - 2, drawW + 4, drawH + 4);
      }

      ctx.restore();
    });

    drawParticlesOnContext(ctx, o);

    const sel = getSelectedLayer();
    if (sel) {
      const p = evalPose(sel, state.currentFrame);
      if (p.visible !== false) {
        els.selectedCoordLabel.textContent = `x: ${Math.round(p.x)}  y: ${Math.round(p.y)}`;
      } else {
        els.selectedCoordLabel.textContent = "x: 0  y: 0";
      }
    } else {
      els.selectedCoordLabel.textContent = "x: 0  y: 0";
    }
  }

  function encodeGif89a(framesRgba, width, height, delayCentisecs) {
    const out = [];
    const writeStr = (s) => {
      for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i));
    };
    const writeByte = (b) => out.push(b & 0xff);
    const writeShort = (v) => {
      out.push(v & 0xff);
      out.push((v >> 8) & 0xff);
    };

    const freqMap = new Map();
    for (const rgba of framesRgba) {
      for (let i = 0; i < rgba.length; i += 4) {
        const a = rgba[i + 3];
        if (a < 30) continue;
        const r = rgba[i];
        const g = rgba[i + 1];
        const b = rgba[i + 2];
        if (r > 248 && g > 248 && b > 248) continue;

        const key = (r << 16) | (g << 8) | b;
        freqMap.set(key, (freqMap.get(key) || 0) + 1);
      }
    }

    const sortedColors = [...freqMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 255)
      .map(([rgb]) => [(rgb >> 16) & 0xff, (rgb >> 8) & 0xff, rgb & 0xff]);

    const palette = [];
    const WHITE_INDEX = 255;

    for (let i = 0; i < 255; i++) {
      if (i < sortedColors.length) {
        palette.push(sortedColors[i][0], sortedColors[i][1], sortedColors[i][2]);
      } else {
        palette.push(255, 255, 255);
      }
    }
    palette.push(255, 255, 255);

    const matchCache = new Map();
    const findClosestPaletteIndex = (r, g, b, a) => {
      if (a < 30 || (r > 248 && g > 248 && b > 248)) {
        return WHITE_INDEX;
      }

      const rgbKey = (r << 16) | (g << 8) | b;
      const cached = matchCache.get(rgbKey);
      if (cached !== undefined) return cached;

      let bestIdx = 0;
      let bestDist = Infinity;
      const count = sortedColors.length;

      for (let i = 0; i < count; i++) {
        const pr = sortedColors[i][0];
        const pg = sortedColors[i][1];
        const pb = sortedColors[i][2];
        const dr = r - pr;
        const dg = g - pg;
        const db = b - pb;
        const dist = dr * dr * 2 + dg * dg * 4 + db * db * 3;
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
          if (dist === 0) break;
        }
      }

      matchCache.set(rgbKey, bestIdx);
      return bestIdx;
    };

    const lzwEncode = (minCodeSize, indices) => {
      const clearCode = 1 << minCodeSize;
      const eoiCode = clearCode + 1;
      let codeSize = minCodeSize + 1;
      let nextCode = eoiCode + 1;
      let dict = new Map();

      const resetDict = () => {
        dict = new Map();
        for (let i = 0; i < clearCode; i++) {
          dict.set(String(i), i);
        }
        codeSize = minCodeSize + 1;
        nextCode = eoiCode + 1;
      };

      const bytes = [];
      let bitBuf = 0;
      let bitCount = 0;

      const emitCode = (code) => {
        bitBuf |= code << bitCount;
        bitCount += codeSize;
        while (bitCount >= 8) {
          bytes.push(bitBuf & 0xff);
          bitBuf >>= 8;
          bitCount -= 8;
        }
      };

      resetDict();
      emitCode(clearCode);

      let curKey = "";
      for (let i = 0; i < indices.length; i++) {
        const k = String(indices[i]);
        const combined = curKey ? `${curKey},${k}` : k;
        if (dict.has(combined)) {
          curKey = combined;
        } else {
          emitCode(dict.get(curKey));
          if (nextCode < 4096) {
            dict.set(combined, nextCode++);
            if (nextCode > 1 << codeSize && codeSize < 12) {
              codeSize++;
            }
          } else {
            emitCode(clearCode);
            resetDict();
          }
          curKey = k;
        }
      }

      if (curKey) emitCode(dict.get(curKey));
      emitCode(eoiCode);
      if (bitCount > 0) bytes.push(bitBuf & 0xff);

      const subBlocks = [];
      for (let i = 0; i < bytes.length; i += 255) {
        const chunk = bytes.slice(i, i + 255);
        subBlocks.push(chunk.length, ...chunk);
      }
      subBlocks.push(0);
      return subBlocks;
    };

    writeStr("GIF89a");
    writeShort(width);
    writeShort(height);
    writeByte(0xf7);
    writeByte(WHITE_INDEX);
    writeByte(0);
    for (let i = 0; i < palette.length; i++) writeByte(palette[i]);

    writeByte(0x21);
    writeByte(0xff);
    writeByte(11);
    writeStr("NETSCAPE2.0");
    writeByte(3);
    writeByte(1);
    writeShort(0);
    writeByte(0);

    for (const rgba of framesRgba) {
      writeByte(0x21);
      writeByte(0xf9);
      writeByte(4);
      writeByte(0x04);
      writeShort(Math.max(2, delayCentisecs));
      writeByte(0);
      writeByte(0);

      writeByte(0x2c);
      writeShort(0);
      writeShort(0);
      writeShort(width);
      writeShort(height);
      writeByte(0);

      const indices = new Uint8Array(width * height);
      for (let p = 0, idx = 0; p < rgba.length; p += 4, idx++) {
        indices[idx] = findClosestPaletteIndex(rgba[p], rgba[p + 1], rgba[p + 2], rgba[p + 3]);
      }

      const minCodeSize = 8;
      writeByte(minCodeSize);
      const compressed = lzwEncode(minCodeSize, indices);
      for (let i = 0; i < compressed.length; i++) writeByte(compressed[i]);
    }

    writeByte(0x3b);
    return new Blob([new Uint8Array(out)], { type: "image/gif" });
  }

  function exportAnimationAsGif() {
    if (state.isExportingGif) return;
    state.isExportingGif = true;
    const origHtml = els.toolExportGif.innerHTML;
    els.toolExportGif.innerHTML = `<span>⏳</span>`;

    try {
      const aspect = els.canvas.width / Math.max(1, els.canvas.height);
      const exportW = Math.min(640, Math.max(420, Math.round(540 * aspect)));
      const exportH = Math.min(540, Math.max(380, Math.round(exportW / Math.max(0.5, aspect))));

      const tempCanvas = document.createElement("canvas");
      tempCanvas.width = exportW;
      tempCanvas.height = exportH;
      const tempCtx = tempCanvas.getContext("2d");

      const framesRgba = [];
      const maxFrames = Math.min(state.totalFrames, 120);
      for (let f = 0; f < maxFrames; f++) {
        renderFrameToCanvas(f, tempCtx, exportW, exportH);
        framesRgba.push(tempCtx.getImageData(0, 0, exportW, exportH).data);
      }

      const delayCentisecs = Math.max(2, Math.round(100 / (state.baseFps * state.speedMultiplier)));
      const blob = encodeGif89a(framesRgba, exportW, exportH, delayCentisecs);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "animation.gif";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } finally {
      state.isExportingGif = false;
      els.toolExportGif.innerHTML = origHtml;
    }
  }

  function updateFloatingBarMode() {
    if (state.multiSelectedFrames.length > 1) {
      els.singleCellBar.classList.add("hidden");
      els.multiCellsBar.classList.remove("hidden");
      const sorted = [...state.multiSelectedFrames].sort((a, b) => a - b);
      els.multiSelectedLabel.textContent = `CELLS SELECTED (${sorted.map((f) => `#${f + 1}`).join(", ")})`;
    } else {
      els.multiCellsBar.classList.add("hidden");
      els.singleCellBar.classList.remove("hidden");
    }
  }

  function updatePlayheadVisualOnly() {
    els.frameCounter.textContent = `${state.currentFrame} / ${state.totalFrames}`;
    syncTimelineProTelemetry();
    const firstNum = els.tlNumbers.querySelector(".tl-num-cell");
    if (!firstNum) {
      els.tlPlayhead.style.left = "116px";
      return;
    }
    const wsRect = els.tlWorkspace.getBoundingClientRect();
    const nRect = firstNum.getBoundingClientRect();
    const startX = nRect.left - wsRect.left + els.tlWorkspace.scrollLeft;
    const x = startX + state.currentFrame * nRect.width + nRect.width / 2;
    els.tlPlayhead.style.left = `${Math.max(0, x)}px`;
  }

  function frameFromClientX(clientX) {
    const firstNum = els.tlNumbers.querySelector(".tl-num-cell");
    if (!firstNum) return 0;
    const nRect = firstNum.getBoundingClientRect();
    const totalWidth = nRect.width * state.totalFrames;
    const relX = clientX - nRect.left;
    const ratio = Math.min(0.9999, Math.max(0, relX / Math.max(1, totalWidth)));
    return Math.floor(ratio * state.totalFrames);
  }

  function scrubPlayheadToClientX(clientX) {
    const targetFrame = frameFromClientX(clientX);
    if (targetFrame !== state.currentFrame) {
      state.currentFrame = targetFrame;
      checkAndTriggerAttachedFrameParticles();
      updatePlayheadVisualOnly();
      drawCanvas();
    }
  }

  function copyCurrentSelection() {
    if (!state.layers.length) return;
    const activeLayer = getSelectedLayer();
    const targetLayers = activeLayer ? [activeLayer] : state.layers;

    const framesToCopy = state.multiSelectedFrames.length
      ? [...new Set(state.multiSelectedFrames)].sort((a, b) => a - b)
      : [state.currentFrame];

    const baseFrame = framesToCopy[0];
    const items = [];

    framesToCopy.forEach((f) => {
      const offset = f - baseFrame;
      targetLayers.forEach((layer) => {
        const pose = evalPose(layer, f);
        if (pose.visible === false) return;
        items.push({
          layerId: layer.id,
          name: layer.name,
          category: layer.category,
          zOrder: layer.zOrder,
          spriteSrc: pose.spriteSrc || layer.spriteSrc,
          offset,
          pose: { ...pose }
        });
      });
    });

    if (items.length) {
      state.frameClipboard = items;
      showToast("Copied Frame Selection");
    }
  }

  function pasteIntoCurrentFrame() {
    if (!state.frameClipboard || !state.frameClipboard.length) {
      pasteCopiedSprite();
      return;
    }

    pushUndoSnapshot();

    const groupedByLayer = new Map();
    state.frameClipboard.forEach((item) => {
      const key = `${item.name}__${item.category || "head"}`;
      if (!groupedByLayer.has(key)) {
        groupedByLayer.set(key, []);
      }
      groupedByLayer.get(key).push(item);
    });

    let lastPastedLayerId = state.selectedLayerId;

    groupedByLayer.forEach((layerItems) => {
      const firstItem = layerItems[0];
      const uniqueName = createUniquePastedLayerName(firstItem.name || "PART");
      const newLayerId = "tr_" + Date.now() + "_" + Math.floor(Math.random() * 9999);

      const newLayer = {
        id: newLayerId,
        name: uniqueName,
        category: firstItem.category || "head",
        zOrder: state.zCounter++,
        spriteSrc: firstItem.spriteSrc,
        visible: true,
        keyframes: {}
      };

      layerItems.forEach((item) => {
        const targetFrame = state.currentFrame + item.offset;
        if (targetFrame < 0 || targetFrame >= state.totalFrames) return;
        const baseX = Number(item.pose?.x) || 0;
        const baseY = Number(item.pose?.y) || 0;
        applyIsolatedFrameEdit(
          newLayer,
          targetFrame,
          {
            ...item.pose,
            x: baseX + 18,
            y: baseY + 12
          },
          item.spriteSrc || item.pose?.spriteSrc,
          item.pose?.visible !== false
        );
      });

      state.layers.push(newLayer);
      lastPastedLayerId = newLayer.id;
    });

    state.selectedLayerId = lastPastedLayerId;
    saveCurrentDirectionSnapshot();
    renderTimeline();
    drawCanvas();
    showToast("Pasted Frame Selection");
  }

  function renderTimeline() {
    applyResizableTimelineLayout();
    els.speedToggleBtn.textContent = `${state.speedMultiplier}x`;
    syncTimelineProTelemetry();

    els.tlNumbers.innerHTML = "";
    els.tlNumbers.style.gridTemplateColumns = `repeat(${state.totalFrames}, minmax(24px, 1fr))`;
    for (let f = 0; f < state.totalFrames; f++) {
      const n = document.createElement("div");
      n.className = "tl-num-cell";
      n.textContent = f + 1;
      n.title = `Frame ${f + 1} • ${formatTimecode(f)}`;
      els.tlNumbers.appendChild(n);
    }

    els.tlTracks.innerHTML = "";
    state.layers.forEach((layer, idx) => {
      const poseAtCur = evalPose(layer, state.currentFrame);
      const isVisible = poseAtCur.visible !== false;
      const row = document.createElement("div");
      row.className = "tl-track-row";

      const label = document.createElement("div");
      label.className =
        "tl-track-label" +
        (layer.id === state.selectedLayerId ? " selected" : "") +
        (!isVisible ? " hidden-layer" : "");

      const nameSpan = document.createElement("span");
      nameSpan.textContent = layer.name;
      if (!isVisible) nameSpan.style.opacity = "0.5";

      const eyeBtn = document.createElement("button");
      eyeBtn.type = "button";
      eyeBtn.className = "tl-eye-btn";
      eyeBtn.title = isVisible ? "إخفاء العنصر في هذا الفريم" : "إظهار العنصر في هذا الفريم";
      eyeBtn.textContent = isVisible ? "👁" : "🚫";
      eyeBtn.style.cssText = `
        background: transparent;
        border: none;
        color: inherit;
        cursor: pointer;
        font-size: 13px;
        line-height: 1;
        padding: 2px 4px;
        opacity: ${isVisible ? "1" : "0.65"};
        position: relative;
        z-index: 3;
      `;

      eyeBtn.addEventListener("mousedown", (e) => {
        e.stopPropagation();
      });

      eyeBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleLayerVisibility(layer.id);
      });

      label.addEventListener("click", () => {
        state.selectedLayerId = layer.id;
        saveCurrentDirectionSnapshot();
        renderTimeline();
        drawCanvas();
      });

      label.appendChild(nameSpan);
      label.appendChild(eyeBtn);

      const grid = document.createElement("div");
      grid.className = "tl-cells-grid";
      grid.style.gridTemplateColumns = `repeat(${state.totalFrames}, minmax(24px, 1fr))`;
      grid.style.setProperty("--key-color", KEY_COLORS[idx % KEY_COLORS.length]);

      const keys = Object.keys(layer.keyframes || {}).map(Number);
      const maxKey = keys.length ? Math.max(...keys) : 0;

      for (let f = 0; f < state.totalFrames; f++) {
        const cell = document.createElement("div");
        cell.className = "tl-cell";
        if (f <= maxKey) cell.classList.add("has-key");

        const curFramePose = evalPose(layer, f);
        const prevFramePose = f > 0 ? evalPose(layer, f - 1) : null;
        const curSrc = curFramePose.spriteSrc || layer.spriteSrc || "";
        const prevSrc = prevFramePose ? (prevFramePose.spriteSrc || layer.spriteSrc || "") : curSrc;
        const isSpriteChangedHere = f > 0 && curSrc !== prevSrc;

        if (isSpriteChangedHere) {
          cell.classList.add("sprite-changed");
          cell.title = `Frame ${f + 1}: ${layer.name} changed sprite/outfit`;
        } else {
          cell.title = `Frame ${f + 1}: ${layer.name}`;
        }

        if (f === state.currentFrame) cell.classList.add("active-frame");
        if (state.multiSelectedFrames.includes(f)) {
          cell.classList.add("multi-selected");
        }

        cell.addEventListener("mousedown", (e) => {
          state.selectedLayerId = layer.id;
          state.currentFrame = f;
          state.isSelectingRange = true;
          state.rangeDragAnchor = f;
          state.multiSelectedFrames = [f];
          if (e.shiftKey) {
            state.isScrubbingPlayhead = true;
          }
          checkAndTriggerAttachedFrameParticles();
          updateFloatingBarMode();
          renderTimeline();
          drawCanvas();
        });

        cell.addEventListener("mouseenter", () => {
          if (!state.isSelectingRange || state.rangeDragAnchor === null) return;
          const minF = Math.min(state.rangeDragAnchor, f);
          const maxF = Math.max(state.rangeDragAnchor, f);
          const arr = [];
          for (let k = minF; k <= maxF; k++) arr.push(k);
          state.multiSelectedFrames = arr;
          state.currentFrame = f;
          updateFloatingBarMode();
          renderTimeline();
          drawCanvas();
        });

        grid.appendChild(cell);
      }

      row.appendChild(label);
      row.appendChild(grid);
      els.tlTracks.appendChild(row);
    });

    applyColoredTimelineSidebarBox();
    initTimelineProHeader();
    applyColoredLeftToolbar();
    requestAnimationFrame(updatePlayheadVisualOnly);
  }

  els.tlTopRuler.addEventListener("mousedown", (e) => {
    state.isScrubbingPlayhead = true;
    state.multiSelectedFrames = [];
    updateFloatingBarMode();
    scrubPlayheadToClientX(e.clientX);
  });

  window.addEventListener("mousemove", (e) => {
    if (state.isResizingSidebar) {
      updateSidebarResizeByClientX(e.clientX);
      return;
    }
    if (state.isResizingTimeline) {
      updateTimelineResizeByClientY(e.clientY);
      return;
    }
    if (state.isScrubbingPlayhead) {
      scrubPlayheadToClientX(e.clientX);
    }
  });

  window.addEventListener(
    "touchmove",
    (e) => {
      if (!e.touches.length) return;
      if (state.isResizingSidebar) {
        updateSidebarResizeByClientX(e.touches[0].clientX);
      } else if (state.isResizingTimeline) {
        updateTimelineResizeByClientY(e.touches[0].clientY);
      }
    },
    { passive: true }
  );

  window.addEventListener("mouseup", (e) => {
    const movedDistance = canvasPointerDownPos
      ? Math.hypot(e.clientX - canvasPointerDownPos.x, e.clientY - canvasPointerDownPos.y)
      : 0;

    if (state.isPanning && !state.draggingLayerId && movedDistance < 4 && state.selectedLayerId !== null) {
      state.selectedLayerId = null;
      saveCurrentDirectionSnapshot();
      renderTimeline();
      drawCanvas();
    }

    canvasPointerDownPos = null;
    finishSidebarResize();
    finishTimelineResize();
    if (state.isScrubbingPlayhead) {
      state.isScrubbingPlayhead = false;
      renderTimeline();
    }
    if (state.isSelectingRange) {
      state.isSelectingRange = false;
      state.rangeDragAnchor = null;
    }
  });

  window.addEventListener("touchend", () => {
    canvasPointerDownPos = null;
    finishSidebarResize();
    finishTimelineResize();
  });

  function openEditSpriteModal(sprite) {
    enhanceSpriteModalWithCopyPaste();
    state.modalSprite = sprite;
    state.selectedSpriteId = sprite.id;
    state.lastOpenedSprite = { ...sprite };
    copySpriteData(sprite, true);

    els.modalSpriteTitle.textContent = `#${sprite.id} Editing Sprite`;
    els.modalPartName.value = sprite.name;
    els.modalCategorySelect.value = sprite.category || "head";
    els.modalPreviewImg.src = sprite.src;
    els.cropW.value = 64;
    els.cropH.value = 64;
    els.cropX.value = 0;
    els.cropY.value = 0;

    const curLayer = getSelectedLayer();
    const curPose = curLayer ? evalPose(curLayer, state.currentFrame) : { x: 0, y: -24, rotation: 0, scaleX: 1, scaleY: 1 };
    els.attrPosX.value = Math.round(curPose.x);
    els.attrPosY.value = Math.round(curPose.y);
    els.attrRot.value = Math.round(curPose.rotation);
    els.attrScaleX.value = curPose.scaleX;
    els.attrScaleY.value = curPose.scaleY || 1;

    els.editSpriteModal.classList.remove("hidden");
  }

  function closeEditSpriteModal() {
    els.editSpriteModal.classList.add("hidden");
    state.modalSprite = null;
  }

  function insertModalSpriteInCurrentFrame() {
    if (!state.modalSprite) return;
    copySpriteData(state.modalSprite, true);
    pushUndoSnapshot();
    const name = (els.modalPartName.value || state.modalSprite.name || "PART").trim().toUpperCase();
    const category = els.modalCategorySelect.value;

    let targetLayer = state.layers.find((l) => l.name === name && l.category === category);
    const existingPose = targetLayer ? evalPose(targetLayer, state.currentFrame) : null;

    const posX = Number(els.attrPosX.value);
    const posY = Number(els.attrPosY.value);
    const finalX = !Number.isNaN(posX)
      ? posX
      : existingPose
      ? existingPose.x
      : 0;
    const finalY = !Number.isNaN(posY)
      ? posY
      : existingPose
      ? existingPose.y
      : category === "outfit"
      ? 24
      : category === "hand"
      ? 16
      : category === "prop"
      ? 0
      : -24;

    const rot = Number(els.attrRot.value) || (existingPose ? existingPose.rotation : 0) || 0;
    const scaleX = Number(els.attrScaleX.value) || (existingPose ? existingPose.scaleX : (category === "hand" ? 0.6 : 1));
    const scaleY = Number(els.attrScaleY.value) || (existingPose ? (existingPose.scaleY || 1) : (category === "hand" ? 0.6 : 1));

    if (!targetLayer) {
      const layerId = "tr_" + Date.now() + "_" + Math.floor(Math.random() * 99);
      targetLayer = {
        id: layerId,
        name,
        category,
        zOrder: state.zCounter++,
        spriteSrc: state.modalSprite.src,
        visible: true,
        keyframes: {
          0: {
            x: finalX,
            y: finalY,
            scaleX,
            scaleY,
            rotation: rot,
            tint: false,
            spriteSrc: state.modalSprite.src,
            visible: true
          }
        }
      };
      state.layers.push(targetLayer);
    }

    applyIsolatedFrameEdit(
      targetLayer,
      state.currentFrame,
      {
        x: finalX,
        y: finalY,
        scaleX,
        scaleY,
        rotation: rot,
        tint: false
      },
      state.modalSprite.src,
      true
    );

    state.selectedLayerId = targetLayer.id;
    state.multiSelectedFrames = [];
    saveCurrentDirectionSnapshot();
    closeEditSpriteModal();
    updateFloatingBarMode();
    renderTimeline();
    drawCanvas();
    showToast(`Applied ${name} in Frame ${state.currentFrame + 1}`);
  }

  document.getElementById("insertInFrameBtn").addEventListener("click", insertModalSpriteInCurrentFrame);
  document.getElementById("cancelModalBtn").addEventListener("click", closeEditSpriteModal);
  document.getElementById("saveCloseModalBtn").addEventListener("click", () => {
    if (state.modalSprite) {
      state.modalSprite.name = (els.modalPartName.value || state.modalSprite.name).trim().toUpperCase();
      state.modalSprite.category = els.modalCategorySelect.value;
      copySpriteData(state.modalSprite, true);
      renderSpritesList();
    }
    closeEditSpriteModal();
  });

  document.getElementById("deleteSpriteBtn").addEventListener("click", () => {
    if (!state.modalSprite) return;
    state.sprites = state.sprites.filter((s) => s.id !== state.modalSprite.id);
    if (state.selectedSpriteId === state.modalSprite.id) {
      state.selectedSpriteId = state.sprites[0]?.id || null;
    }
    closeEditSpriteModal();
    renderSpritesList();
  });

  document.getElementById("importLastOpenedBtn").addEventListener("click", () => {
    if (!state.lastOpenedSprite || !state.modalSprite) return;
    state.modalSprite.src = state.lastOpenedSprite.src;
    els.modalPreviewImg.src = state.lastOpenedSprite.src;
  });

  document.querySelectorAll(".m-tab[data-mtab]").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".m-tab[data-mtab]").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      const isSource = tab.dataset.mtab === "source";
      document.getElementById("modalTabSource").classList.toggle("hidden", !isSource);
      document.getElementById("modalTabAttrs").classList.toggle("hidden", isSource);
    });
  });

  function renderSpritesList() {
    applyResizableSidebarLayout();
    els.spritesList.innerHTML = "";

    if (state.activeSidebarTab === "PARTICLES") {
      renderParticlesInspectorInList();
      return;
    }

    const q = state.searchQuery.trim().toLowerCase();
    const list = state.sprites.filter((s) => {
      return !q || String(s.id).toLowerCase().includes(q) || s.name.toLowerCase().includes(q);
    });

    list.forEach((sp) => {
      const isSelected = sp.id === state.selectedSpriteId;
      const card = document.createElement("div");
      card.className = "sprite-item" + (isSelected ? " selected" : "");
      card.title = `#${sp.id} - ${sp.name}`;
      card.draggable = true;
      card.style.cssText = `
        position: relative;
        aspect-ratio: 1 / 1;
        min-height: 76px;
        background: ${isSelected ? "rgba(59, 130, 246, 0.22)" : "#13223d"};
        border: 1px solid ${isSelected ? "#60a5fa" : "rgba(96, 165, 250, 0.18)"};
        border-radius: 11px;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 8px;
        cursor: grab;
        transition: transform 0.12s ease, border-color 0.12s ease, background 0.12s ease;
        box-sizing: border-box;
        box-shadow: ${isSelected ? "0 0 0 1px rgba(96,165,250,0.45)" : "inset 0 1px 0 rgba(255,255,255,0.04)"};
      `;

      const tagBadge = document.createElement("span");
      tagBadge.textContent = sp.name.slice(0, 4);
      tagBadge.style.cssText = `
        position: absolute;
        top: 5px;
        left: 6px;
        font-size: 9px;
        font-weight: 800;
        letter-spacing: 0.4px;
        color: ${sp.category === "outfit" ? "#93c5fd" : sp.category === "hand" ? "#bfdbfe" : "#60a5fa"};
        opacity: 0.9;
        pointer-events: none;
      `;

      const imgEl = document.createElement("img");
      imgEl.src = sp.src;
      imgEl.alt = sp.name;
      imgEl.draggable = false;
      imgEl.style.cssText = `
        max-width: 100%;
        max-height: 100%;
        object-fit: contain;
        image-rendering: pixelated;
        pointer-events: none;
      `;

      card.appendChild(tagBadge);
      card.appendChild(imgEl);

      card.addEventListener("mouseenter", () => {
        state.selectedSpriteId = sp.id;
        card.style.transform = "translateY(-1px)";
        if (!isSelected) {
          card.style.borderColor = "rgba(96, 165, 250, 0.75)";
          card.style.background = "#192d52";
        }
      });

      card.addEventListener("mouseleave", () => {
        card.style.transform = "translateY(0)";
        if (!isSelected) {
          card.style.borderColor = "rgba(96, 165, 250, 0.18)";
          card.style.background = "#13223d";
        }
      });

      card.addEventListener("dragstart", (e) => {
        state.selectedSpriteId = sp.id;
        copySpriteData(sp, true);
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = "copy";
          e.dataTransfer.setData("text/plain", String(sp.id));
        }
      });

      card.addEventListener("click", () => openEditSpriteModal(sp));
      els.spritesList.appendChild(card);
    });
  }

  els.spriteSearch.addEventListener("input", (e) => {
    state.searchQuery = e.target.value;
    renderSpritesList();
  });

  els.headSheetInput.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (file) extractSheetPartsFromFile(file, "head");
  });

  els.bodySheetInput.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (file) extractSheetPartsFromFile(file, "outfit");
  });

  els.singleImageInput.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (file) addSingleImageProp(file);
  });

  document.getElementById("resetSamplesBtn").addEventListener("click", () => {
    state.hasBootstrappedCharacter = false;
    loadInitialSheets();
  });

  document.getElementById("newSpriteBtn").addEventListener("click", () => {
    const fallbackSrc = state.sprites[0]?.src || INITIAL_HEAD_SHEET_SRC;
    const sp = {
      id: generateUniqueSpriteId(),
      name: "HEAD",
      category: "head",
      src: fallbackSrc
    };
    state.sprites.unshift(sp);
    state.selectedSpriteId = sp.id;
    renderSpritesList();
    openEditSpriteModal(sp);
  });

  document.getElementById("btnUndo").addEventListener("click", undoLastAction);
  document.getElementById("btnUndoMulti").addEventListener("click", undoLastAction);

  document.getElementById("btnDupLast").addEventListener("click", () => {
    const layer = getSelectedLayer();
    if (!layer || state.currentFrame === 0) return;
    pushUndoSnapshot();
    const prevPose = evalPose(layer, state.currentFrame - 1);
    applyIsolatedFrameEdit(layer, state.currentFrame, prevPose, prevPose.spriteSrc, prevPose.visible);
    saveCurrentDirectionSnapshot();
    renderTimeline();
    drawCanvas();
  });

  document.getElementById("btnDupNext").addEventListener("click", () => {
    const layer = getSelectedLayer();
    if (!layer || state.currentFrame >= state.totalFrames - 1) return;
    pushUndoSnapshot();
    const p = evalPose(layer, state.currentFrame);
    state.currentFrame += 1;
    applyIsolatedFrameEdit(layer, state.currentFrame, p, p.spriteSrc, p.visible);
    saveCurrentDirectionSnapshot();
    renderTimeline();
    drawCanvas();
  });

  document.getElementById("btnCreateTween").addEventListener("click", () => {
    const layer = getSelectedLayer();
    if (!layer) return;
    pushUndoSnapshot();
    const p = evalPose(layer, state.currentFrame);
    const nextF = Math.min(state.totalFrames - 1, state.currentFrame + 5);
    applyIsolatedFrameEdit(layer, state.currentFrame, p, p.spriteSrc, p.visible);
    setKeyframe(layer, nextF, { ...p, y: p.y - 10 });
    saveCurrentDirectionSnapshot();
    renderTimeline();
    drawCanvas();
  });

  document.getElementById("btnDelCell").addEventListener("click", () => {
    const layer = getSelectedLayer();
    if (!layer) return;
    pushUndoSnapshot();
    if (state.currentFrame === 0) {
      state.layers = state.layers.filter((l) => l.id !== layer.id);
      state.selectedLayerId = state.layers[0]?.id || null;
    } else {
      const p = evalPose(layer, state.currentFrame);
      applyIsolatedFrameEdit(layer, state.currentFrame, p, p.spriteSrc, false);
      showToast(`Removed ${layer.name} in Frame ${state.currentFrame + 1}`);
    }
    saveCurrentDirectionSnapshot();
    renderTimeline();
    drawCanvas();
  });

  document.getElementById("btnCenterCell").addEventListener("click", () => {
    const layer = getSelectedLayer();
    if (!layer) return;
    pushUndoSnapshot();
    const p = evalPose(layer, state.currentFrame);
    applyIsolatedFrameEdit(layer, state.currentFrame, { ...p, x: 0, y: 0 }, p.spriteSrc, p.visible);
    saveCurrentDirectionSnapshot();
    renderTimeline();
    drawCanvas();
  });

  document.getElementById("btnScaleDown").addEventListener("click", () => {
    const layer = getSelectedLayer();
    if (!layer) return;
    pushUndoSnapshot();
    const p = evalPose(layer, state.currentFrame);
    const factor = 0.85;
    applyIsolatedFrameEdit(
      layer,
      state.currentFrame,
      {
        ...p,
        scaleX: p.scaleX * factor,
        scaleY: (p.scaleY || 1) * factor
      },
      p.spriteSrc,
      p.visible
    );
    saveCurrentDirectionSnapshot();
    drawCanvas();
  });

  document.getElementById("btnScaleUp").addEventListener("click", () => {
    const layer = getSelectedLayer();
    if (!layer) return;
    pushUndoSnapshot();
    const p = evalPose(layer, state.currentFrame);
    const factor = 1.15;
    applyIsolatedFrameEdit(
      layer,
      state.currentFrame,
      {
        ...p,
        scaleX: p.scaleX * factor,
        scaleY: (p.scaleY || 1) * factor
      },
      p.spriteSrc,
      p.visible
    );
    saveCurrentDirectionSnapshot();
    drawCanvas();
  });

  document.getElementById("btnFlipH").addEventListener("click", () => {
    const layer = getSelectedLayer();
    if (!layer) return;
    pushUndoSnapshot();
    const p = evalPose(layer, state.currentFrame);
    applyIsolatedFrameEdit(layer, state.currentFrame, { ...p, scaleX: p.scaleX * -1 }, p.spriteSrc, p.visible);
    saveCurrentDirectionSnapshot();
    drawCanvas();
  });

  document.getElementById("btnFlipV").addEventListener("click", () => {
    const layer = getSelectedLayer();
    if (!layer) return;
    pushUndoSnapshot();
    const p = evalPose(layer, state.currentFrame);
    applyIsolatedFrameEdit(layer, state.currentFrame, { ...p, scaleY: (p.scaleY || 1) * -1 }, p.spriteSrc, p.visible);
    saveCurrentDirectionSnapshot();
    drawCanvas();
  });

  document.getElementById("btnSendBack").addEventListener("click", () => {
    const sel = getSelectedLayer();
    if (!sel) return;
    pushUndoSnapshot();
    const minZ = state.layers.reduce(
      (acc, l) => Math.min(acc, typeof l.zOrder === "number" ? l.zOrder : 0),
      0
    );
    sel.zOrder = minZ - 1;
    saveCurrentDirectionSnapshot();
    drawCanvas();
  });

  document.getElementById("btnBringFront").addEventListener("click", () => {
    const sel = getSelectedLayer();
    if (!sel) return;
    pushUndoSnapshot();
    const maxZ = state.layers.reduce(
      (acc, l) => Math.max(acc, typeof l.zOrder === "number" ? l.zOrder : 0),
      0
    );
    sel.zOrder = maxZ + 1;
    state.zCounter = Math.max(state.zCounter, sel.zOrder + 1);
    saveCurrentDirectionSnapshot();
    drawCanvas();
  });

  document.getElementById("btnCopyCell").addEventListener("click", copyCurrentSelection);
  document.getElementById("btnPasteCell").addEventListener("click", pasteIntoCurrentFrame);

  function shiftSelectedFrames(delta) {
    const layer = getSelectedLayer();
    if (!layer || !state.multiSelectedFrames.length) return;
    pushUndoSnapshot();
    const sorted = [...state.multiSelectedFrames].sort((a, b) => (delta > 0 ? b - a : a - b));
    sorted.forEach((f) => {
      const target = f + delta;
      if (target >= 0 && target < state.totalFrames && layer.keyframes[f]) {
        layer.keyframes[target] = { ...layer.keyframes[f] };
        delete layer.keyframes[f];
      }
    });
    state.multiSelectedFrames = state.multiSelectedFrames
      .map((f) => f + delta)
      .filter((f) => f >= 0 && f < state.totalFrames);
    saveCurrentDirectionSnapshot();
    updateFloatingBarMode();
    renderTimeline();
    drawCanvas();
  }

  document.getElementById("btnShiftLeft").addEventListener("click", () => shiftSelectedFrames(-1));
  document.getElementById("btnShiftRight").addEventListener("click", () => shiftSelectedFrames(1));

  document.getElementById("btnMultiTween").addEventListener("click", () => {
    const layer = getSelectedLayer();
    if (!layer || state.multiSelectedFrames.length < 2) return;
    pushUndoSnapshot();
    const sorted = [...state.multiSelectedFrames].sort((a, b) => a - b);
    const first = evalPose(layer, sorted[0]);
    const last = evalPose(layer, sorted[sorted.length - 1]);
    setKeyframe(layer, sorted[0], first);
    setKeyframe(layer, sorted[sorted.length - 1], last);
    saveCurrentDirectionSnapshot();
    renderTimeline();
    drawCanvas();
  });

  document.getElementById("btnMultiDupLast").addEventListener("click", () => {
    const layer = getSelectedLayer();
    if (!layer || !state.multiSelectedFrames.length) return;
    const minF = Math.min(...state.multiSelectedFrames);
    if (minF <= 0) return;
    pushUndoSnapshot();
    const prevPose = evalPose(layer, minF - 1);
    state.multiSelectedFrames.forEach((f) => setKeyframe(layer, f, prevPose));
    saveCurrentDirectionSnapshot();
    renderTimeline();
    drawCanvas();
  });

  document.getElementById("btnRemoveTint").addEventListener("click", () => {
    const layer = getSelectedLayer();
    if (!layer) return;
    pushUndoSnapshot();
    state.multiSelectedFrames.forEach((f) => {
      if (layer.keyframes[f]) layer.keyframes[f].tint = false;
    });
    saveCurrentDirectionSnapshot();
    drawCanvas();
  });

  els.canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      state.zoom = Math.min(5, Math.max(0.4, Number((state.zoom + (e.deltaY < 0 ? 0.2 : -0.2)).toFixed(2))));
      drawCanvas();
    },
    { passive: false }
  );

  els.canvas.addEventListener("dragover", (e) => {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
  });

  els.canvas.addEventListener("drop", (e) => {
    e.preventDefault();
    const idStr = e.dataTransfer?.getData("text/plain");
    const draggedSprite =
      state.sprites.find((s) => String(s.id) === String(idStr)) ||
      state.sprites.find((s) => s.id === state.selectedSpriteId);
    if (!draggedSprite) return;
    const rect = els.canvas.getBoundingClientRect();
    const world = screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
    insertSpriteOntoStageAtWorldPos(draggedSprite, world.x, world.y);
  });

  els.canvas.addEventListener("mousedown", (e) => {
    const rect = els.canvas.getBoundingClientRect();
    const world = screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
    canvasPointerDownPos = { x: e.clientX, y: e.clientY };

    const hit = [...getSortedLayersForDraw()].reverse().find((layer) => {
      const p = evalPose(layer, state.currentFrame);
      if (p.visible === false || !p.spriteSrc) return false;
      const baseSize = layer.category === "hand" ? 14 : 44;
      const halfW = (baseSize * Math.abs(p.scaleX || 1)) / 2;
      const halfH = (baseSize * Math.abs(p.scaleY || 1)) / 2;
      return Math.abs(world.x - p.x) <= halfW && Math.abs(world.y - p.y) <= halfH;
    });

    if (hit) {
      if (e.ctrlKey || e.metaKey) {
        pushUndoSnapshot();
        const curP = evalPose(hit, state.currentFrame);
        applyIsolatedFrameEdit(hit, state.currentFrame, curP, curP.spriteSrc, false);
        saveCurrentDirectionSnapshot();
        renderTimeline();
        drawCanvas();
        return;
      }
      state.selectedLayerId = hit.id;
      state.draggingLayerId = hit.id;
      state.hasMovedDuringDrag = false;
      const p = evalPose(hit, state.currentFrame);
      state.dragOffsetWorld = { x: world.x - p.x, y: world.y - p.y };
      saveCurrentDirectionSnapshot();
      renderTimeline();
      drawCanvas();
    } else {
      state.isPanning = true;
      state.panStart = { x: e.clientX - state.panOffset.x, y: e.clientY - state.panOffset.y };
    }
  });

  els.canvas.addEventListener("mousemove", (e) => {
    const rect = els.canvas.getBoundingClientRect();
    const world = screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
    els.coordX.textContent = Math.round(world.x);
    els.coordY.textContent = Math.round(world.y);

    if (state.isPanning) {
      state.panOffset.x = e.clientX - state.panStart.x;
      state.panOffset.y = e.clientY - state.panStart.y;
      drawCanvas();
      return;
    }

    if (state.draggingLayerId) {
      if (!state.hasMovedDuringDrag) {
        pushUndoSnapshot();
        state.hasMovedDuringDrag = true;
      }
      const layer = state.layers.find((l) => l.id === state.draggingLayerId);
      if (!layer) return;
      const p = evalPose(layer, state.currentFrame);
      applyIsolatedFrameEdit(
        layer,
        state.currentFrame,
        {
          ...p,
          x: world.x - state.dragOffsetWorld.x,
          y: world.y - state.dragOffsetWorld.y
        },
        p.spriteSrc,
        p.visible
      );
      saveCurrentDirectionSnapshot();
      renderTimeline();
      drawCanvas();
    }
  });

  window.addEventListener("mouseup", (e) => {
    const movedDistance = canvasPointerDownPos
      ? Math.hypot(e.clientX - canvasPointerDownPos.x, e.clientY - canvasPointerDownPos.y)
      : 0;

    if (state.isPanning && !state.draggingLayerId && movedDistance < 4 && state.selectedLayerId !== null) {
      state.selectedLayerId = null;
      saveCurrentDirectionSnapshot();
      renderTimeline();
      drawCanvas();
    }

    canvasPointerDownPos = null;
    state.draggingLayerId = null;
    state.hasMovedDuringDrag = false;
    state.isPanning = false;
  });

  window.addEventListener(
    "keydown",
    (e) => {
      const activeTag = document.activeElement?.tagName;
      const isTextInput = ["INPUT", "TEXTAREA", "SELECT"].includes(activeTag);

      const keyLower = (e.key || "").toLowerCase();
      const isUndoKey = e.code === "KeyZ" || keyLower === "z" || e.key === "ئ";
      const isCopyKey = e.code === "KeyC" || keyLower === "c" || e.key === "ؤ";
      const isPasteKey = e.code === "KeyV" || keyLower === "v" || e.key === "ر";

      if (isTextInput) return;

      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && isUndoKey) {
        e.preventDefault();
        e.stopPropagation();
        undoLastAction();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && isCopyKey) {
        e.preventDefault();
        copySelectedSprite(false);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && isPasteKey) {
        e.preventDefault();
        pasteCopiedSprite();
        return;
      }

      const layer = getSelectedLayer();
      if (!layer) return;
      const step = e.shiftKey ? 10 : 1;
      const p = evalPose(layer, state.currentFrame);

      if (e.key === "ArrowLeft") p.x -= step;
      else if (e.key === "ArrowRight") p.x += step;
      else if (e.key === "ArrowUp") p.y -= step;
      else if (e.key === "ArrowDown") p.y += step;
      else return;

      e.preventDefault();
      pushUndoSnapshot();
      applyIsolatedFrameEdit(layer, state.currentFrame, p, p.spriteSrc, p.visible);
      saveCurrentDirectionSnapshot();
      renderTimeline();
      drawCanvas();
    },
    true
  );

  els.playToggleBtn.addEventListener("click", () => {
    state.isPlaying = !state.isPlaying;
    els.playToggleBtn.textContent = state.isPlaying ? "⏸" : "▶";
    if (state.isPlaying) {
      checkAndTriggerAttachedFrameParticles();
    }
    applyColoredLeftToolbar();
    syncTimelineProTelemetry();
  });

  els.speedToggleBtn.addEventListener("click", () => {
    const speeds = [1, 2, 0.5];
    const nextIdx = (speeds.indexOf(state.speedMultiplier) + 1) % speeds.length;
    state.speedMultiplier = speeds[nextIdx];
    renderTimeline();
  });

  document.getElementById("toolAddPart").addEventListener("click", () => {
    if (state.sprites[0]) openEditSpriteModal(state.sprites[0]);
  });

  document.getElementById("toolAddFrame").addEventListener("click", () => {
    pushUndoSnapshot();
    state.totalFrames += 8;
    saveCurrentDirectionSnapshot();
    renderTimeline();
  });

  document.getElementById("toolRemoveFrame").addEventListener("click", () => {
    const maxUsedFrame = state.layers.reduce((maxF, layer) => {
      const keys = Object.keys(layer.keyframes || {}).map(Number);
      const localMax = keys.length ? Math.max(...keys) : 0;
      return Math.max(maxF, localMax);
    }, 0);

    const floorFrames = Math.max(MIN_TIMELINE_FRAMES, maxUsedFrame + 1);
    const nextTotal = Math.max(floorFrames, state.totalFrames - 8);
    if (nextTotal === state.totalFrames) return;

    pushUndoSnapshot();
    state.totalFrames = nextTotal;
    if (state.currentFrame >= state.totalFrames) {
      state.currentFrame = state.totalFrames - 1;
    }
    state.multiSelectedFrames = state.multiSelectedFrames.filter((f) => f < state.totalFrames);
    saveCurrentDirectionSnapshot();
    updateFloatingBarMode();
    renderTimeline();
    drawCanvas();
  });

  els.toolExportGif.addEventListener("click", exportAnimationAsGif);

  document.getElementById("toolZoom").addEventListener("click", () => {
    state.zoom = state.zoom >= 2.5 ? 1 : Number((state.zoom + 0.5).toFixed(2));
    drawCanvas();
  });

  document.getElementById("toolGrid").addEventListener("click", (e) => {
    state.showGrid = !state.showGrid;
    e.currentTarget.classList.toggle("active", state.showGrid);
    applyColoredLeftToolbar();
    drawCanvas();
  });

  let lastTime = 0;
  let lastFrameTick = 0;
  function loop(now) {
    const dtSeconds = lastTime ? Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000)) : 0.016;
    lastTime = now;

    if (state.isPlaying) {
      const effectiveFps = Math.max(1, state.baseFps * state.speedMultiplier);
      const interval = 1000 / effectiveFps;
      if (now - lastFrameTick >= interval) {
        lastFrameTick = now;
        state.currentFrame = (state.currentFrame + 1) % state.totalFrames;
        checkAndTriggerAttachedFrameParticles();
        renderTimeline();
        drawCanvas();
      }
    }

    const hadParticles = stepParticles(dtSeconds);
    if (hadParticles) {
      drawCanvas();
    }

    updateLeftSidebarBannerMotion(now);
    syncTimelineProTelemetry(now);
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", () => {
    applyResizableSidebarLayout();
    applyResizableTimelineLayout();
    renderTimeline();
    drawCanvas();
  });

  applyBrandIdentity();
  injectUnifiedBlueAndTimelineStyles();
  initLeftSidebarBanner();
  initDirectionTabsBar();
  enhanceSpriteModalWithCopyPaste();
  applyResizableSidebarLayout();
  applyResizableTimelineLayout();
  loadInitialSheets();
  updateFloatingBarMode();
  renderTimeline();
  applyColoredTimelineSidebarBox();
  initTimelineProHeader();
  applyColoredLeftToolbar();
  drawCanvas();
  requestAnimationFrame(loop);
})();
