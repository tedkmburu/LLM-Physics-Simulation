window.PhysicsApp = window.PhysicsApp || {};

window.PhysicsApp.dispatcher = {
  clearCurrentSimulation() {
    const state = window.PhysicsApp.state;
    const ui = window.PhysicsApp.ui;

    if (state.currentP5) {
      state.currentP5.remove();
      state.currentP5 = null;
    }

    ui.clearSimulationArea();
  },

  runSimulationFromJSON(rawConfig) {
    const state = window.PhysicsApp.state;
    const ui = window.PhysicsApp.ui;
    const normalizers = window.PhysicsApp.normalizers;
    const simulations = window.PhysicsApp.simulations;

    const config = normalizers.normalizeConfig(rawConfig);
    const validation = normalizers.validateConfig(config);

    if (validation.errors.length > 0) {
      throw new Error(validation.errors.join("\n"));
    }

    this.clearCurrentSimulation();

    state.currentConfig = config;
    state.activeSimulationType = config.diagram_type;
    state.isPaused = false;
    ui.els.playPauseBtn.textContent = "Pause";
    ui.setActiveSimulation(config.diagram_type);
    ui.setJSON(config);

    if (config.diagram_type === "incline_plane") {
      simulations.runInclinePlane(config);
    } else if (config.diagram_type === "projectile_motion") {
      simulations.runProjectileMotion(config);
    } else if (config.diagram_type === "spring_mass") {
      simulations.runSpringMass(config);
    } else if (config.diagram_type === "lens") {
      simulations.runLens(config);
    } else if (config.diagram_type === "circuit") {
      simulations.runCircuit(config);
    }

    if (validation.warnings.length) {
      ui.setMessage(validation.warnings.join("\n"), "");
    } else {
      ui.setMessage("Simulation running.", "ok");
    }
  },

  resetCurrentSimulation() {
    const state = window.PhysicsApp.state;
    if (!state.currentConfig) return;
    this.runSimulationFromJSON(state.currentConfig);
  }
};
