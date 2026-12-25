(function initApp() {
  const app = window.PhysicsApp;
  const state = app.state;
  const ui = app.ui;
  const utils = app.utils;
  const testConfigs = app.testConfigs;
  const api = app.api;
  const dispatcher = app.dispatcher;
  const normalizers = app.normalizers;

  window.addEventListener("load", () => {
    ui.init();
    bindEvents();
    ui.setJSON(testConfigs.incline);
    ui.showEmptySimulationMessage();
    ui.setMessage("Loaded test incline JSON. Click Run Simulation or upload an image.");
  });

  function bindEvents() {
    ui.els.imageInput.addEventListener("change", handleImageUpload);

    ui.els.extractJsonBtn.addEventListener("click", async () => {
      try {
        ui.setMessage("");
        const config = await api.classifyAndExtract();
        ui.setJSON(config);
        ui.setMessage("JSON extracted. Review it, then click Run Simulation.", "ok");
      } catch (err) {
        ui.setMessage(err.message, "error");
        ui.setStatus("Error", "error");
      } finally {
        ui.setBusy(false);
      }
    });

    ui.els.classifyOnlyBtn.addEventListener("click", async () => {
      try {
        ui.setBusy(true, "Classifying...");
        ui.setMessage("");
        const classification = await api.classifyImage();
        ui.setJSON(classification);
        ui.setMessage("Classification complete.", "ok");
      } catch (err) {
        ui.setMessage(err.message, "error");
        ui.setStatus("Error", "error");
      } finally {
        ui.setBusy(false);
      }
    });

    ui.els.runSimulationBtn.addEventListener("click", () => {
      try {
        ui.setMessage("");
        const rawConfig = ui.getJSON();
        const normalized = normalizers.normalizeConfig(rawConfig);
        dispatcher.runSimulationFromJSON(normalized);
        ui.setStatus("Running", "ok");
      } catch (err) {
        ui.setMessage(err.message, "error");
        ui.setStatus("Error", "error");
      }
    });

    ui.els.resetBtn.addEventListener("click", () => {
      try {
        dispatcher.resetCurrentSimulation();
      } catch (err) {
        ui.setMessage(err.message, "error");
      }
    });

    ui.els.playPauseBtn.addEventListener("click", () => {
      state.isPaused = !state.isPaused;
      ui.els.playPauseBtn.textContent = state.isPaused ? "Play" : "Pause";
      ui.setStatus(state.isPaused ? "Paused" : "Running", "ok");
    });

    ui.els.showOverlayCheckbox.addEventListener("change", () => {
      state.showOverlay = ui.els.showOverlayCheckbox.checked;
    });

    ui.els.showVectorsCheckbox.addEventListener("change", () => {
      state.showVectors = ui.els.showVectorsCheckbox.checked;
    });

    ui.els.loadInclineBtn.addEventListener("click", () => {
      ui.setJSON(testConfigs.incline);
      ui.setMessage("Loaded incline test JSON.");
    });

    ui.els.loadProjectileBtn.addEventListener("click", () => {
      ui.setJSON(testConfigs.projectile);
      ui.setMessage("Loaded projectile test JSON.");
    });

    ui.els.loadSpringBtn.addEventListener("click", () => {
      ui.setJSON(testConfigs.spring);
      ui.setMessage("Loaded spring-mass test JSON.");
    });

    ui.els.loadCircuitBtn.addEventListener("click", () => {
      ui.setJSON(testConfigs.circuit);
      ui.setMessage("Loaded circuit test JSON.");
    });

    ui.els.loadLensBtn.addEventListener("click", () => {
      ui.setJSON(testConfigs.lens);
      ui.setMessage("Loaded lens test JSON.");
    });
  }

  async function handleImageUpload(event) {
    const file = event.target.files[0];

    if (!file) {
      state.uploadedImageBase64 = null;
      state.uploadedImageSize = null;
      ui.els.previewImage.src = "";
      ui.els.previewImage.style.display = "none";
      ui.els.previewEmpty.style.display = "grid";
      ui.setMessage("No image uploaded.");
      return;
    }

    try {
      ui.setStatus("Loading image", "busy");
      state.uploadedImageBase64 = await utils.fileToBase64(file);
      state.uploadedImageSize = await utils.getImageSize(state.uploadedImageBase64);

      ui.els.previewImage.src = state.uploadedImageBase64;
      ui.els.previewImage.style.display = "block";
      ui.els.previewEmpty.style.display = "none";
      ui.setStatus("Ready", "ok");
      ui.setMessage(`Image loaded: ${state.uploadedImageSize.width_px} × ${state.uploadedImageSize.height_px}px`, "ok");
    } catch (err) {
      ui.setMessage(`Could not load image: ${err.message}`, "error");
      ui.setStatus("Error", "error");
    }
  }
})();
