(() => {
  const INITIAL_HEAD_SHEET_SRC = "pixil-frame-0_33.png";
  const INITIAL_BODY_SHEET_SRC = "pixil-frame-0_-_2026-03-31T110016.989.png";

  const KEY_COLORS = ["#fb7185", "#fef08a", "#86efac", "#60a5fa"];
  const DEFAULT_TIMELINE_FRAMES = 40;
  const MIN_TIMELINE_FRAMES = 4;
  const MAX_HISTORY_STEPS = 40;

  const state = {
    sprites: [],
    selectedSpriteId: null,
    spriteClipboard: null,
    searchQuery: "",
    zoom: 1.5,
    showGrid: true,
    baseFps: 24,
    speedMultiplier: 1,
    totalFrames: DEFAULT_TIMELINE_FRAMES,
    currentFrame: 0,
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
    toastTimer: null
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

  function showToast(msg) {
    if (!state.toastEl) {
      const el = document.createElement("div");
      el.id = "pixelStudioToast";
      el.style.cssText = `
        position: fixed;
        top: 14px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(15, 23, 42, 0.94);
        color: #38bdf8;
        border: 1px solid rgba(56, 189, 248, 0.5);
        padding: 6px 14px;
        border-radius: 8px;
        font-size: 12px;
        font-weight: 700;
        z-index: 9999;
        pointer-events: none;
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.45);
        opacity: 0;
        transition: opacity 0.15s ease;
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
      background: #1e293b;
      color: #e2e8f0;
      border: 1px solid #334155;
      border-radius: 6px;
      padding: 6px 10px;
      font-size: 12px;
      cursor: pointer;
    `;
    copyBtn.addEventListener("click", () => {
      copySelectedSprite(true);
    });

    const pasteBtn = document.createElement("button");
    pasteBtn.id = "pasteSpriteBtn";
    pasteBtn.type = "button";
    pasteBtn.textContent = "Paste Sprite";
    pasteBtn.style.cssText = `
      background: #0369a1;
      color: #ffffff;
      border: 1px solid #0284c7;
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

    state.spriteClipboard = {
      name: currentName,
      category: currentCategory,
      src: sprite.src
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
            src: activeLayer.spriteSrc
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

    const clonedSprite = {
      id: generateUniqueSpriteId(),
      name: state.spriteClipboard.name,
      category: state.spriteClipboard.category || "head",
      src: state.spriteClipboard.src
    };

    state.sprites.unshift(clonedSprite);
    state.selectedSpriteId = clonedSprite.id;
    renderSpritesList();

    const activeLayer = getSelectedLayer();
    const basePose = activeLayer
      ? evalPose(activeLayer, state.currentFrame)
      : { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0, tint: false };

    const newLayerId = "tr_" + Date.now() + "_" + Math.floor(Math.random() * 999);
    const newLayer = {
      id: newLayerId,
      name: clonedSprite.name,
      category: clonedSprite.category || "head",
      zOrder: state.zCounter++,
      spriteSrc: clonedSprite.src,
      visible: true,
      keyframes: {
        [state.currentFrame]: {
          x: Math.round(basePose.x + 14),
          y: Math.round(basePose.y + 14),
          scaleX: basePose.scaleX || 1,
          scaleY: basePose.scaleY || 1,
          rotation: Math.round(basePose.rotation || 0),
          tint: false
        }
      }
    };

    state.layers.push(newLayer);
    state.selectedLayerId = newLayerId;
    state.multiSelectedFrames = [];

    if (!els.editSpriteModal.classList.contains("hidden")) {
      closeEditSpriteModal();
    }

    updateFloatingBarMode();
    renderTimeline();
    drawCanvas();
    showToast(`Pasted ${clonedSprite.name} onto Stage`);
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
      background: linear-gradient(90deg, #38bdf8, #a855f7, #f59e0b, #38bdf8);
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
      color: #38bdf8;
      text-shadow: 0 0 8px rgba(56, 189, 248, 0.85);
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
    updateFloatingBarMode();
    renderTimeline();
    drawCanvas();
  }

  function getImg(src) {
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
    target.visible = target.visible === false ? true : !target.visible;
    state.selectedLayerId = target.id;
    renderTimeline();
    drawCanvas();
  }

  function extractFromImageElement(img, sheetKind, appendToExisting = true) {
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
            boxes.push({ minX, minY, bw, bh });
          }
        }
      }
    } catch {
      boxes = [{ minX: 0, minY: 0, bw: w, bh: h }];
    }

    if (!boxes.length) {
      boxes = [{ minX: 0, minY: 0, bw: w, bh: h }];
    }

    boxes.sort((a, b) => (Math.abs(a.minY - b.minY) > 10 ? a.minY - b.minY : a.minX - b.minX));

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

      if (sheetKind === "head" && i >= 3 && box.bw <= 24 && box.bh <= 24) {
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
        src: dataUrl
      });
    });

    if (extracted.length) {
      state.sprites = appendToExisting ? [...extracted, ...state.sprites] : [...state.sprites, ...extracted];
      if (!state.selectedSpriteId && extracted[0]) {
        state.selectedSpriteId = extracted[0].id;
      }
      renderSpritesList();
      if (appendToExisting) {
        openEditSpriteModal(extracted[0]);
      }
    }
  }

  function loadInitialSheets() {
    state.sprites = [];
    renderSpritesList();

    const headImg = new Image();
    headImg.onload = () => extractFromImageElement(headImg, "head", true);
    headImg.src = INITIAL_HEAD_SHEET_SRC;

    const bodyImg = new Image();
    bodyImg.onload = () => extractFromImageElement(bodyImg, "outfit", true);
    bodyImg.src = INITIAL_BODY_SHEET_SRC;
  }

  function extractSheetPartsFromFile(file, sheetKind) {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => extractFromImageElement(img, sheetKind, true);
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
        category: "prop",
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
    const keys = Object.keys(layer.keyframes)
      .map(Number)
      .sort((a, b) => a - b);
    if (!keys.length) return { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0, tint: false };
    if (layer.keyframes[frame]) return { ...layer.keyframes[frame] };
    if (frame <= keys[0]) return { ...layer.keyframes[keys[0]] };
    const last = keys[keys.length - 1];
    if (frame >= last) return { ...layer.keyframes[last] };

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
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      scaleX: a.scaleX + (b.scaleX - a.scaleX) * t,
      scaleY: (a.scaleY || 1) + ((b.scaleY || 1) - (a.scaleY || 1)) * t,
      rotation: a.rotation + (b.rotation - a.rotation) * t,
      tint: Boolean(a.tint || b.tint)
    };
  }

  function setKeyframe(layer, frame, pose) {
    layer.keyframes[frame] = {
      x: Math.round(pose.x),
      y: Math.round(pose.y),
      scaleX: Number(pose.scaleX.toFixed(2)),
      scaleY: Number((pose.scaleY || 1).toFixed(2)),
      rotation: Math.round(pose.rotation),
      tint: Boolean(pose.tint)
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
    const w = Math.max(200, Math.floor(rect.width));
    const h = Math.max(200, Math.floor(rect.height));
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
      if (layer.visible === false) return;
      const pose = evalPose(layer, frameIndex);
      const px = o.x + pose.x * state.zoom;
      const py = o.y + pose.y * state.zoom;
      const baseSize = layer.category === "hand" ? 14 : 44;
      const drawW = baseSize * state.zoom;
      const drawH = baseSize * state.zoom;
      const img = getImg(layer.spriteSrc);

      targetCtx.save();
      targetCtx.translate(px, py);
      targetCtx.rotate((pose.rotation * Math.PI) / 180);
      targetCtx.scale(pose.scaleX, pose.scaleY || 1);

      if (img.complete && img.naturalWidth > 0) {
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
      ctx.strokeStyle = "rgba(255,255,255,0.05)";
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
    ctx.strokeStyle = "#dc2626";
    ctx.beginPath();
    ctx.moveTo(0, o.y);
    ctx.lineTo(w, o.y);
    ctx.stroke();

    ctx.strokeStyle = "#2563eb";
    ctx.beginPath();
    ctx.moveTo(o.x, 0);
    ctx.lineTo(o.x, h);
    ctx.stroke();

    const orderedLayers = getSortedLayersForDraw();
    orderedLayers.forEach((layer) => {
      if (layer.visible === false) return;
      const pose = evalPose(layer, state.currentFrame);
      const px = o.x + pose.x * state.zoom;
      const py = o.y + pose.y * state.zoom;
      const baseSize = layer.category === "hand" ? 14 : 44;
      const drawW = baseSize * state.zoom;
      const drawH = baseSize * state.zoom;
      const img = getImg(layer.spriteSrc);

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate((pose.rotation * Math.PI) / 180);
      ctx.scale(pose.scaleX, pose.scaleY || 1);

      if (img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      } else {
        ctx.fillStyle = "rgba(56,189,248,0.25)";
        ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
      }

      if (pose.tint) {
        ctx.fillStyle = "rgba(96, 165, 250, 0.35)";
        ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
      }

      if (layer.id === state.selectedLayerId) {
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 2;
        ctx.strokeRect(-drawW / 2 - 2, -drawH / 2 - 2, drawW + 4, drawH + 4);
      }

      ctx.restore();
    });

    const sel = getSelectedLayer();
    if (sel && sel.visible !== false) {
      const p = evalPose(sel, state.currentFrame);
      els.selectedCoordLabel.textContent = `x: ${Math.round(p.x)}  y: ${Math.round(p.y)}`;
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
      updatePlayheadVisualOnly();
      drawCanvas();
    }
  }

  function copyCurrentSelection() {
    if (!state.layers.length) return;
    const framesToCopy = state.multiSelectedFrames.length
      ? [...new Set(state.multiSelectedFrames)].sort((a, b) => a - b)
      : [state.currentFrame];

    const baseFrame = framesToCopy[0];
    const items = [];

    framesToCopy.forEach((f) => {
      const offset = f - baseFrame;
      state.layers.forEach((layer) => {
        if (layer.visible === false) return;
        const pose = evalPose(layer, f);
        items.push({
          layerId: layer.id,
          name: layer.name,
          category: layer.category,
          zOrder: layer.zOrder,
          spriteSrc: layer.spriteSrc,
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
    if (!state.frameClipboard || !state.frameClipboard.length) return;
    pushUndoSnapshot();

    let lastPastedLayerId = state.selectedLayerId;

    state.frameClipboard.forEach((item) => {
      const targetFrame = state.currentFrame + item.offset;
      if (targetFrame < 0 || targetFrame >= state.totalFrames) return;

      let targetLayer = state.layers.find((l) => l.id === item.layerId);
      if (!targetLayer) {
        const newId = "tr_" + Date.now() + "_" + Math.floor(Math.random() * 999);
        targetLayer = {
          id: newId,
          name: item.name,
          category: item.category,
          zOrder: item.zOrder,
          spriteSrc: item.spriteSrc,
          visible: true,
          keyframes: {}
        };
        state.layers.push(targetLayer);
      }

      setKeyframe(targetLayer, targetFrame, item.pose);
      lastPastedLayerId = targetLayer.id;
    });

    if (lastPastedLayerId) {
      state.selectedLayerId = lastPastedLayerId;
    }
    renderTimeline();
    drawCanvas();
    showToast("Pasted Frame Selection");
  }

  function renderTimeline() {
    els.speedToggleBtn.textContent = `${state.speedMultiplier}x`;

    els.tlNumbers.innerHTML = "";
    els.tlNumbers.style.gridTemplateColumns = `repeat(${state.totalFrames}, minmax(22px, 1fr))`;
    for (let f = 0; f < state.totalFrames; f++) {
      const n = document.createElement("div");
      n.className = "tl-num-cell";
      n.textContent = f + 1;
      els.tlNumbers.appendChild(n);
    }

    els.tlTracks.innerHTML = "";
    state.layers.forEach((layer, idx) => {
      const isVisible = layer.visible !== false;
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
      eyeBtn.title = isVisible ? "إخفاء العنصر" : "إظهار العنصر";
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
        renderTimeline();
        drawCanvas();
      });

      label.appendChild(nameSpan);
      label.appendChild(eyeBtn);

      const grid = document.createElement("div");
      grid.className = "tl-cells-grid";
      grid.style.gridTemplateColumns = `repeat(${state.totalFrames}, minmax(22px, 1fr))`;
      grid.style.setProperty("--key-color", KEY_COLORS[idx % KEY_COLORS.length]);

      const keys = Object.keys(layer.keyframes).map(Number);
      const maxKey = keys.length ? Math.max(...keys) : 0;

      for (let f = 0; f < state.totalFrames; f++) {
        const cell = document.createElement("div");
        cell.className = "tl-cell";
        if (f <= maxKey) cell.classList.add("has-key");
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

    requestAnimationFrame(updatePlayheadVisualOnly);
  }

  els.tlTopRuler.addEventListener("mousedown", (e) => {
    state.isScrubbingPlayhead = true;
    state.multiSelectedFrames = [];
    updateFloatingBarMode();
    scrubPlayheadToClientX(e.clientX);
  });

  window.addEventListener("mousemove", (e) => {
    if (state.isScrubbingPlayhead) {
      scrubPlayheadToClientX(e.clientX);
    }
  });

  window.addEventListener("mouseup", () => {
    if (state.isScrubbingPlayhead) {
      state.isScrubbingPlayhead = false;
      renderTimeline();
    }
    if (state.isSelectingRange) {
      state.isSelectingRange = false;
      state.rangeDragAnchor = null;
    }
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
    const posX = Number(els.attrPosX.value) || 0;
    const posY = Number(els.attrPosY.value) || (category === "outfit" ? 24 : category === "hand" ? 16 : category === "prop" ? 0 : -24);
    const rot = Number(els.attrRot.value) || 0;
    const scaleX = Number(els.attrScaleX.value) || (category === "hand" ? 0.6 : 1);
    const scaleY = Number(els.attrScaleY.value) || (category === "hand" ? 0.6 : 1);

    const layerId = "tr_" + Date.now() + "_" + Math.floor(Math.random() * 99);
    const layer = {
      id: layerId,
      name,
      category,
      zOrder: state.zCounter++,
      spriteSrc: state.modalSprite.src,
      visible: true,
      keyframes: {
        [state.currentFrame]: { x: posX, y: posY, scaleX, scaleY, rotation: rot, tint: false }
      }
    };

    state.layers.push(layer);
    state.selectedLayerId = layerId;
    state.multiSelectedFrames = [];
    closeEditSpriteModal();
    updateFloatingBarMode();
    renderTimeline();
    drawCanvas();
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
    els.spritesList.innerHTML = "";
    const q = state.searchQuery.trim().toLowerCase();
    const list = state.sprites.filter(
      (s) => !q || String(s.id).toLowerCase().includes(q) || s.name.toLowerCase().includes(q)
    );

    list.forEach((sp) => {
      const card = document.createElement("div");
      card.className = "sprite-item" + (sp.id === state.selectedSpriteId ? " selected" : "");
      card.title = `#${sp.id} - ${sp.name}`;
      if (sp.id === state.selectedSpriteId) {
        card.style.outline = "2px solid #38bdf8";
      }
      card.innerHTML = `<img src="${sp.src}" alt="${sp.name}" />`;
      card.addEventListener("mouseenter", () => {
        state.selectedSpriteId = sp.id;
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
    setKeyframe(layer, state.currentFrame, evalPose(layer, state.currentFrame - 1));
    renderTimeline();
    drawCanvas();
  });

  document.getElementById("btnDupNext").addEventListener("click", () => {
    const layer = getSelectedLayer();
    if (!layer || state.currentFrame >= state.totalFrames - 1) return;
    pushUndoSnapshot();
    const p = evalPose(layer, state.currentFrame);
    state.currentFrame += 1;
    setKeyframe(layer, state.currentFrame, p);
    renderTimeline();
    drawCanvas();
  });

  document.getElementById("btnCreateTween").addEventListener("click", () => {
    const layer = getSelectedLayer();
    if (!layer) return;
    pushUndoSnapshot();
    const p = evalPose(layer, state.currentFrame);
    const nextF = Math.min(state.totalFrames - 1, state.currentFrame + 5);
    setKeyframe(layer, state.currentFrame, p);
    setKeyframe(layer, nextF, { ...p, y: p.y - 10 });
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
      delete layer.keyframes[state.currentFrame];
    }
    renderTimeline();
    drawCanvas();
  });

  document.getElementById("btnCenterCell").addEventListener("click", () => {
    const layer = getSelectedLayer();
    if (!layer) return;
    pushUndoSnapshot();
    const p = evalPose(layer, state.currentFrame);
    setKeyframe(layer, state.currentFrame, { ...p, x: 0, y: 0 });
    renderTimeline();
    drawCanvas();
  });

  document.getElementById("btnScaleDown").addEventListener("click", () => {
    const layer = getSelectedLayer();
    if (!layer) return;
    pushUndoSnapshot();
    const p = evalPose(layer, state.currentFrame);
    const factor = 0.85;
    setKeyframe(layer, state.currentFrame, {
      ...p,
      scaleX: p.scaleX * factor,
      scaleY: (p.scaleY || 1) * factor
    });
    drawCanvas();
  });

  document.getElementById("btnScaleUp").addEventListener("click", () => {
    const layer = getSelectedLayer();
    if (!layer) return;
    pushUndoSnapshot();
    const p = evalPose(layer, state.currentFrame);
    const factor = 1.15;
    setKeyframe(layer, state.currentFrame, {
      ...p,
      scaleX: p.scaleX * factor,
      scaleY: (p.scaleY || 1) * factor
    });
    drawCanvas();
  });

  document.getElementById("btnFlipH").addEventListener("click", () => {
    const layer = getSelectedLayer();
    if (!layer) return;
    pushUndoSnapshot();
    const p = evalPose(layer, state.currentFrame);
    setKeyframe(layer, state.currentFrame, { ...p, scaleX: p.scaleX * -1 });
    drawCanvas();
  });

  document.getElementById("btnFlipV").addEventListener("click", () => {
    const layer = getSelectedLayer();
    if (!layer) return;
    pushUndoSnapshot();
    const p = evalPose(layer, state.currentFrame);
    setKeyframe(layer, state.currentFrame, { ...p, scaleY: (p.scaleY || 1) * -1 });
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

  els.canvas.addEventListener("mousedown", (e) => {
    const rect = els.canvas.getBoundingClientRect();
    const world = screenToWorld(e.clientX - rect.left, e.clientY - rect.top);

    const hit = [...getSortedLayersForDraw()].reverse().find((layer) => {
      if (layer.visible === false) return false;
      const p = evalPose(layer, state.currentFrame);
      const half = layer.category === "hand" ? 12 : 24;
      return Math.abs(world.x - p.x) <= half && Math.abs(world.y - p.y) <= half;
    });

    if (hit) {
      if (e.ctrlKey || e.metaKey) {
        pushUndoSnapshot();
        hit.visible = false;
        renderTimeline();
        drawCanvas();
        return;
      }
      state.selectedLayerId = hit.id;
      state.draggingLayerId = hit.id;
      state.hasMovedDuringDrag = false;
      const p = evalPose(hit, state.currentFrame);
      state.dragOffsetWorld = { x: world.x - p.x, y: world.y - p.y };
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
      setKeyframe(layer, state.currentFrame, {
        ...p,
        x: world.x - state.dragOffsetWorld.x,
        y: world.y - state.dragOffsetWorld.y
      });
      renderTimeline();
      drawCanvas();
    }
  });

  window.addEventListener("mouseup", () => {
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
      setKeyframe(layer, state.currentFrame, p);
      renderTimeline();
      drawCanvas();
    },
    true
  );

  els.playToggleBtn.addEventListener("click", () => {
    state.isPlaying = !state.isPlaying;
    els.playToggleBtn.textContent = state.isPlaying ? "⏸" : "▶";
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
    renderTimeline();
  });

  document.getElementById("toolRemoveFrame").addEventListener("click", () => {
    const maxUsedFrame = state.layers.reduce((maxF, layer) => {
      const keys = Object.keys(layer.keyframes).map(Number);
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
    drawCanvas();
  });

  let lastTime = 0;
  function loop(now) {
    if (state.isPlaying) {
      const effectiveFps = Math.max(1, state.baseFps * state.speedMultiplier);
      const interval = 1000 / effectiveFps;
      if (now - lastTime >= interval) {
        lastTime = now;
        state.currentFrame = (state.currentFrame + 1) % state.totalFrames;
        renderTimeline();
        drawCanvas();
      }
    }
    updateLeftSidebarBannerMotion(now);
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", () => {
    renderTimeline();
    drawCanvas();
  });

  initLeftSidebarBanner();
  enhanceSpriteModalWithCopyPaste();
  loadInitialSheets();
  updateFloatingBarMode();
  renderTimeline();
  drawCanvas();
  requestAnimationFrame(loop);
})();