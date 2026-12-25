window.PhysicsApp = window.PhysicsApp || {};

window.PhysicsApp.state = {
  uploadedImageBase64: null,
  uploadedImageSize: null,
  currentConfig: null,
  currentP5: null,
  isPaused: false,
  showOverlay: false,
  showVectors: true,
  activeSimulationType: null,

  // Shared pan state for the simulation viewport.
  isPanningSimulation: false,
  didPanSimulation: false
};
