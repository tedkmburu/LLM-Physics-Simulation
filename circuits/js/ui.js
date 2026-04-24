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
