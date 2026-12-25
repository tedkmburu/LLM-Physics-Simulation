window.PhysicsApp = window.PhysicsApp || {};

window.PhysicsApp.ui = {
  els: {},

  init() {
    this.els = {
      imageInput: document.getElementById("imageInput"),
      previewImage: document.getElementById("previewImage"),
      previewEmpty: document.getElementById("previewEmpty"),
      apiKeyInput: document.getElementById("apiKeyInput"),
      modelInput: document.getElementById("modelInput"),
      extractJsonBtn: document.getElementById("extractJsonBtn"),
      classifyOnlyBtn: document.getElementById("classifyOnlyBtn"),
      runSimulationBtn: document.getElementById("runSimulationBtn"),
      resetBtn: document.getElementById("resetBtn"),
      loadInclineBtn: document.getElementById("loadInclineBtn"),
      loadProjectileBtn: document.getElementById("loadProjectileBtn"),
      loadCircuitBtn: document.getElementById("loadCircuitBtn"),
      loadSpringBtn: document.getElementById("loadSpringBtn"),
      loadLensBtn: document.getElementById("loadLensBtn"),
      playPauseBtn: document.getElementById("playPauseBtn"),
      showOverlayCheckbox: document.getElementById("showOverlayCheckbox"),
      showVectorsCheckbox: document.getElementById("showVectorsCheckbox"),
      jsonTextarea: document.getElementById("jsonTextarea"),
      messageBox: document.getElementById("messageBox"),
      statusDot: document.getElementById("statusDot"),
      statusText: document.getElementById("statusText"),
      controlsContainer: document.getElementById("controlsContainer"),
      simulationContainer: document.getElementById("simulationContainer"),
      activeSimulationLabel: document.getElementById("activeSimulationLabel")
    };

    this.enableSimulationPan();
  },

  enableSimulationPan() {
    const el = this.els.simulationContainer;
    const state = window.PhysicsApp.state;
  
    if (!el || el.dataset.panEnabled === "true") return;
  
    el.dataset.panEnabled = "true";
  
    let pointerDown = false;
    let startX = 0;
    let startY = 0;
    let startScrollLeft = 0;
    let startScrollTop = 0;
    let pointerStartedOnCanvas = false;
  
    const getCanvasWorldPoint = (event) => {
      const canvas = el.querySelector("canvas");
      const viewport = this.currentSimulationViewport;
  
      if (!canvas || !viewport) return null;
  
      const rect = canvas.getBoundingClientRect();
  
      const canvasX = event.clientX - rect.left;
      const canvasY = event.clientY - rect.top;
  
      return {
        x: canvasX - viewport.originX,
        y: canvasY - viewport.originY,
        canvasX,
        canvasY
      };
    };
  
    const endPan = (event) => {
      if (!pointerDown) return;
  
      const wasClick = !state.didPanSimulation;
  
      pointerDown = false;
      state.isPanningSimulation = false;
      el.classList.remove("dragging");
  
      // Important:
      // Do NOT check event.target here. Because the container uses pointer capture,
      // pointerup often targets the container instead of the canvas.
      if (
        wasClick &&
        pointerStartedOnCanvas &&
        typeof this.simulationClickHandler === "function"
      ) {
        const point = getCanvasWorldPoint(event);
        if (point) {
          this.simulationClickHandler(point, event);
        }
      }
  
      try {
        if (event?.pointerId !== undefined) {
          el.releasePointerCapture(event.pointerId);
        }
      } catch (err) {
        // Ignore release errors.
      }
  
      window.setTimeout(() => {
        state.didPanSimulation = false;
      }, 0);
    };
  
    el.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
  
      const interactive = event.target.closest(
        "button, input, textarea, select, label"
      );
  
      if (interactive) return;
  
      pointerStartedOnCanvas =
        event.target && event.target.tagName?.toLowerCase() === "canvas";
  
      pointerDown = true;
      state.isPanningSimulation = true;
      state.didPanSimulation = false;
  
      startX = event.clientX;
      startY = event.clientY;
      startScrollLeft = el.scrollLeft;
      startScrollTop = el.scrollTop;
  
      el.classList.add("dragging");
  
      try {
        el.setPointerCapture(event.pointerId);
      } catch (err) {
        // Ignore capture errors.
      }
    });
  
    el.addEventListener("pointermove", (event) => {
      if (!pointerDown) return;
  
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
  
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        state.didPanSimulation = true;
      }
  
      if (state.didPanSimulation) {
        el.scrollLeft = startScrollLeft - dx;
        el.scrollTop = startScrollTop - dy;
        this.updateSimulationHudPosition();
        event.preventDefault();
      }
    });
  
    el.addEventListener("scroll", () => {
      this.updateSimulationHudPosition();
    });
  
    el.addEventListener("pointerup", endPan);
    el.addEventListener("pointercancel", endPan);
    el.addEventListener("pointerleave", endPan);
  },

  createSimulationCanvas(p, options = {}) {
    const container = this.els.simulationContainer;

    const viewWidth = Math.max(container?.clientWidth || 900, 640);
    const viewHeight = options.viewHeight || 520;

    const padX = options.padX ?? 420;
    const padY = options.padY ?? 240;
    const extraRight = options.extraRight ?? 420;
    const extraBottom = options.extraBottom ?? 320;

    const canvasWidth = Math.round(viewWidth + padX + extraRight);
    const canvasHeight = Math.round(viewHeight + padY + extraBottom);

    const canvas = p.createCanvas(canvasWidth, canvasHeight);
    canvas.parent(container);

    const viewport = {
      width: viewWidth,
      height: viewHeight,
      originX: padX,
      originY: padY,
      canvasWidth,
      canvasHeight
    };
    
    this.currentSimulationViewport = viewport;
    
    window.requestAnimationFrame(() => {
      container.scrollLeft = viewport.originX;
      container.scrollTop = viewport.originY;
      this.updateSimulationHudPosition();
    });
    
    return { canvas, viewport };
  },

  beginSimulationWorld(p, viewport) {
    if (!viewport) return null;

    const previous = {
      width: p.width,
      height: p.height
    };

    p.push();
    p.translate(viewport.originX, viewport.originY);

    // Important: the canvas remains large, but the simulation code
    // sees the old logical viewport size.
    p.width = viewport.width;
    p.height = viewport.height;

    return previous;
  },

  endSimulationWorld(p, previous) {
    if (previous) {
      p.width = previous.width;
      p.height = previous.height;
    }

    p.pop();
  },

  withSimulationWorldSize(p, viewport, callback) {
    if (!viewport) return callback();

    const previous = {
      width: p.width,
      height: p.height
    };

    p.width = viewport.width;
    p.height = viewport.height;

    try {
      return callback();
    } finally {
      p.width = previous.width;
      p.height = previous.height;
    }
  },

  getSimulationWorldMouse(p, viewport) {
    if (!viewport) {
      return {
        x: p.mouseX,
        y: p.mouseY
      };
    }

    return {
      x: p.mouseX - viewport.originX,
      y: p.mouseY - viewport.originY
    };
  },

  setSimulationHud(html) {
    const container = this.els.simulationContainer;
    if (!container) return;

    let hud = container.querySelector(".simulation-hud");

    if (!html) {
      if (hud) hud.remove();
      return;
    }

    if (!hud) {
      hud = document.createElement("div");
      hud.className = "simulation-hud";
      container.prepend(hud);
    }

    hud.innerHTML = html;
    this.updateSimulationHudPosition();
  },

  updateSimulationHudPosition() {
    const container = this.els.simulationContainer;
    if (!container) return;

    const hud = container.querySelector(".simulation-hud");
    if (!hud) return;

    hud.style.transform = `translate(${container.scrollLeft}px, ${container.scrollTop}px)`;
  },

  setSimulationClickHandler(handler) {
    this.simulationClickHandler = typeof handler === "function" ? handler : null;
  },
  
  drawSimulationCanvasBackground(p, options = {}) {
    const bg = options.background || [248, 250, 253];
    const grid = options.grid || [236, 240, 246];
    const spacing = options.spacing || 32;
  
    p.background(...bg);
  
    p.push();
    p.stroke(...grid);
    p.strokeWeight(1);
  
    for (let x = 0; x < p.width; x += spacing) {
      p.line(x, 0, x, p.height);
    }
  
    for (let y = 0; y < p.height; y += spacing) {
      p.line(0, y, p.width, y);
    }
  
    p.pop();
  },

  setJSON(config) {
    this.els.jsonTextarea.value = JSON.stringify(config, null, 2);
  },

  getJSON() {
    const raw = this.els.jsonTextarea.value.trim();
    if (!raw) throw new Error("JSON textarea is empty.");
    return JSON.parse(raw);
  },

  setMessage(message, kind = "") {
    this.els.messageBox.textContent = message || "";
    this.els.messageBox.className = `message-box ${kind}`.trim();
  },

  setStatus(message, kind = "ok") {
    this.els.statusText.textContent = message;
    this.els.statusDot.className = "status-dot";
    if (kind === "busy") this.els.statusDot.classList.add("busy");
    if (kind === "error") this.els.statusDot.classList.add("error");
  },

  setBusy(isBusy, label = "Working...") {
    this.els.extractJsonBtn.disabled = isBusy;
    this.els.classifyOnlyBtn.disabled = isBusy;
    this.els.runSimulationBtn.disabled = isBusy;
    this.els.extractJsonBtn.textContent = isBusy ? label : "Classify + Extract JSON";
    this.setStatus(isBusy ? label : "Ready", isBusy ? "busy" : "ok");
  },

  setActiveSimulation(type) {
    this.els.activeSimulationLabel.textContent = type ? type.replaceAll("_", " ") : "No simulation loaded";
  },

  clearSimulationArea() {
    this.els.controlsContainer.innerHTML = "";
    this.els.simulationContainer.innerHTML = "";
    this.currentSimulationViewport = null;
    this.setSimulationClickHandler(null);
    this.setSimulationHud("");
  },

  showEmptySimulationMessage() {
    this.els.simulationContainer.innerHTML = `<div class="simulation-empty">Run a JSON config to start a simulation.</div>`;
  },

  createSliderControl({ id, label, min, max, step, value, onInput, onChange }) {
    const { getDecimalPlaces } = window.PhysicsApp.utils;
    const row = document.createElement("div");
    row.className = "control-row";

    const labelEl = document.createElement("label");
    labelEl.htmlFor = id;
    labelEl.textContent = label;

    const input = document.createElement("input");
    input.id = id;
    input.type = "range";
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(value);

    const valueEl = document.createElement("span");
    const places = getDecimalPlaces(step);
    valueEl.textContent = Number(value).toFixed(places);

    input.addEventListener("input", () => {
      const numericValue = Number(input.value);
      valueEl.textContent = numericValue.toFixed(places);
      if (onInput) onInput(numericValue);
    });

    input.addEventListener("change", () => {
      const numericValue = Number(input.value);
      if (onChange) onChange(numericValue);
    });

    row.appendChild(labelEl);
    row.appendChild(input);
    row.appendChild(valueEl);
    this.els.controlsContainer.appendChild(row);

    return input;
  },

  createCheckboxControl({ id, label, checked, onChange }) {
    const row = document.createElement("div");
    row.className = "control-row";

    const labelEl = document.createElement("label");
    labelEl.htmlFor = id;
    labelEl.textContent = label;

    const input = document.createElement("input");
    input.id = id;
    input.type = "checkbox";
    input.checked = Boolean(checked);

    const valueEl = document.createElement("span");
    valueEl.textContent = input.checked ? "on" : "off";

    input.addEventListener("change", () => {
      valueEl.textContent = input.checked ? "on" : "off";
      if (onChange) onChange(input.checked);
    });

    row.appendChild(labelEl);
    row.appendChild(input);
    row.appendChild(valueEl);
    this.els.controlsContainer.appendChild(row);

    return input;
  }
};
