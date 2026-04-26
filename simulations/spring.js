window.PhysicsApp = window.PhysicsApp || {};
window.PhysicsApp.simulations = window.PhysicsApp.simulations || {};

window.PhysicsApp.simulations.runSpringMass = function runSpringMass(config) {
  const ui = window.PhysicsApp.ui;
  const state = window.PhysicsApp.state;
  const u = window.PhysicsApp.utils;

  const spring = config.detected_elements?.spring ?? {};
  const massElement = config.detected_elements?.mass ?? {};
  const params = config.parameters ?? {};

  const sim = {
    orientation: spring.orientation === "vertical" ? "vertical" : "horizontal",

    anchorPoint: u.pointOrDefault(
      spring.anchor_point_px,
      spring.orientation === "vertical" ? [400, 90] : [130, 260]
    ),

    springLength: u.numberOrDefault(spring.length_px, 230),

    massCenter: u.pointOrDefault(
      massElement.center_px,
      spring.orientation === "vertical" ? [400, 330] : [420, 260]
    ),

    mass: u.numberOrDefault(params.mass_kg, 1.0),
    k: u.numberOrDefault(params.spring_constant_N_m, 12),
    damping: u.numberOrDefault(params.damping_coefficient, 0.15),
    gravity: u.numberOrDefault(params.gravity_m_s2, 9.8),

    // x is displacement from the spring's natural length.
    // For vertical orientation, positive x means downward stretch.
    // For horizontal orientation, positive x means stretch to the right.
    x: u.numberOrDefault(params.initial_displacement_m, 0.6),
    initialX: u.numberOrDefault(params.initial_displacement_m, 0.6),

    v: u.numberOrDefault(params.initial_velocity_m_s, 0.5),
    initialV: u.numberOrDefault(params.initial_velocity_m_s, 0.5),

    time: 0,
    waveHistory: []
  };

  function resetMotion() {
    sim.x = sim.initialX;
    sim.v = sim.initialV;
    sim.time = 0;
    sim.waveHistory = [];
    recordWavePoint();
  }

  createOrientationControl();

  ui.createSliderControl({
    id: "springMass",
    label: "Mass kg",
    min: 0.2,
    max: 10,
    step: 0.1,
    value: sim.mass,
    onInput: (v) => {
      sim.mass = v;
    }
  });

  ui.createSliderControl({
    id: "springK",
    label: "k N/m",
    min: 1,
    max: 50,
    step: 1,
    value: sim.k,
    onInput: (v) => {
      sim.k = v;
    }
  });

  ui.createSliderControl({
    id: "springDamping",
    label: "Damping",
    min: 0,
    max: 3,
    step: 0.05,
    value: sim.damping,
    onInput: (v) => {
      sim.damping = v;
    }
  });

  ui.createSliderControl({
    id: "springGravity",
    label: "Gravity",
    min: 0,
    max: 20,
    step: 0.1,
    value: sim.gravity,
    onInput: (v) => {
      sim.gravity = v;
    }
  });

  ui.createSliderControl({
    id: "springInitialX",
    label: "Initial x",
    min: -2,
    max: 2,
    step: 0.05,
    value: sim.initialX,
    onInput: (v) => {
      sim.initialX = v;
    },
    onChange: resetMotion
  });

  ui.createSliderControl({
    id: "springInitialV",
    label: "Initial v",
    min: -5,
    max: 5,
    step: 0.1,
    value: sim.initialV,
    onInput: (v) => {
      sim.initialV = v;
    },
    onChange: resetMotion
  });

  function createOrientationControl() {
    const row = document.createElement("div");
    row.className = "control-row";

    const label = document.createElement("label");
    label.htmlFor = "springOrientation";
    label.textContent = "Orientation";

    const select = document.createElement("select");
    select.id = "springOrientation";
    select.innerHTML = `
      <option value="horizontal">horizontal</option>
      <option value="vertical">vertical</option>
    `;
    select.value = sim.orientation;

    select.addEventListener("change", () => {
      sim.orientation = select.value;
      resetMotion();
    });

    const value = document.createElement("span");
    value.textContent = "";

    row.appendChild(label);
    row.appendChild(select);
    row.appendChild(value);
    ui.els.controlsContainer.appendChild(row);
  }

  state.currentP5 = new p5((p) => {
    let originalImg = null;
    let lastTime = 0;
    let viewport = null;

    const pixelsPerMeter = 70;
    const blockSize = 58;
    const waveWindowSeconds = 6;

    const colors = {
      ink: [28, 36, 52],
      muted: [93, 107, 128],
      guide: [170, 181, 199],
      grid: [236, 240, 246],
      panel: [255, 255, 255],
      spring: [47, 91, 234],
      springDark: [34, 66, 170],
      massFill: [255, 246, 205],
      massStroke: [91, 70, 31],
      wall: [55, 68, 88],
      springForce: [216, 92, 52],
      gravity: [64, 92, 220],
      velocity: [31, 132, 73],
      wave: [123, 86, 210],
      equilibrium: [95, 108, 132],
      natural: [154, 164, 181]
    };

    p.preload = () => {
      if (state.uploadedImageBase64) {
        originalImg = p.loadImage(state.uploadedImageBase64);
      }
    };

    p.setup = () => {
      const created = ui.createSimulationCanvas(p, {
        viewHeight: 520,
        padX: 420,
        padY: 240,
        extraRight: 420,
        extraBottom: 340
      });
      
      viewport = created.viewport;
      lastTime = p.millis() / 1000;
      recordWavePoint();
    };

    p.draw = () => {
      p.draw = () => {
        const now = p.millis() / 1000;
        const dt = Math.min(now - lastTime, 0.04);
        lastTime = now;
      
        if (!state.isPaused) {
          updatePhysics(dt);
        }
      
        ui.drawSimulationCanvasBackground(p);
      
        let scene;
      
        const previous = ui.beginSimulationWorld(p, viewport);
      
        try {
          scene = getScene();
      
          drawOverlay();
          drawScene(scene);
          drawWavePanel(scene);
        } finally {
          ui.endSimulationWorld(p, previous);
        }
      
        updateHud(scene);
      };
    };

    function getScene() {
      const naturalLengthPx = u.clamp(sim.springLength, 165, 255);

      if (sim.orientation === "vertical") {
        const anchor = p.createVector(p.width * 0.46, 82);
        const naturalCenter = p5.Vector.add(
          anchor,
          p.createVector(0, naturalLengthPx)
        );

        return {
          anchor,
          naturalCenter,
          equilibriumCenter: getEquilibriumCenter(anchor, naturalCenter),
          direction: p.createVector(0, 1),
          perpendicular: p.createVector(1, 0),
          wallType: "ceiling"
        };
      }

      const anchor = p.createVector(92, p.height * 0.53);
      const naturalCenter = p5.Vector.add(
        anchor,
        p.createVector(naturalLengthPx, 0)
      );

      return {
        anchor,
        naturalCenter,
        equilibriumCenter: getEquilibriumCenter(anchor, naturalCenter),
        direction: p.createVector(1, 0),
        perpendicular: p.createVector(0, 1),
        wallType: "wall"
      };
    }

    function getGravityAlongSpring() {
      // Positive direction is the spring's stretch direction.
      // Horizontal spring has no gravity component along the spring.
      // Vertical spring stretches downward under gravity.
      return sim.orientation === "vertical" ? sim.gravity : 0;
    }

    function getEquilibriumDisplacement() {
      const safeK = Math.max(0.001, sim.k);
      return (sim.mass * getGravityAlongSpring()) / safeK;
    }

    function getEquilibriumCenter(anchor, naturalCenter) {
      const xEq = getEquilibriumDisplacement();
      const displacementPx = xEq * pixelsPerMeter;

      if (sim.orientation === "vertical") {
        return p5.Vector.add(naturalCenter, p.createVector(0, displacementPx));
      }

      return p5.Vector.add(naturalCenter, p.createVector(displacementPx, 0));
    }

    function getMassCenter(scene) {
      const displacementPx = sim.x * pixelsPerMeter;
      return p5.Vector.add(
        scene.naturalCenter,
        scene.direction.copy().mult(displacementPx)
      );
    }

    function updatePhysics(dt) {
      const safeMass = Math.max(0.1, sim.mass);
      const gravityAlongSpring = getGravityAlongSpring();

      // Coordinate convention:
      // x is stretch from natural length.
      // Vertical: positive x is downward, so gravity contributes +g.
      // Horizontal: gravityAlongSpring is 0.
      const acceleration =
        gravityAlongSpring -
        (sim.k / safeMass) * sim.x -
        sim.damping * sim.v;

      sim.v += acceleration * dt;
      sim.x += sim.v * dt;
      sim.time += dt;

      recordWavePoint();
    }

    function recordWavePoint() {
      sim.waveHistory.push({
        t: sim.time,
        x: sim.x
      });

      const cutoff = sim.time - waveWindowSeconds;
      sim.waveHistory = sim.waveHistory.filter((point) => point.t >= cutoff);
    }

    function getSpringStats() {
      const safeMass = Math.max(0.1, sim.mass);
      const safeK = Math.max(0.001, sim.k);

      const omega0 = Math.sqrt(safeK / safeMass);
      const dampingRate = sim.damping / 2;
      const omegaD = Math.sqrt(Math.max(0, omega0 * omega0 - dampingRate * dampingRate));

      const period = omegaD > 0 ? (2 * Math.PI) / omegaD : Infinity;
      const frequency = Number.isFinite(period) ? 1 / period : 0;

      const gravityAlongSpring = getGravityAlongSpring();

      const acceleration =
        gravityAlongSpring -
        (sim.k / safeMass) * sim.x -
        sim.damping * sim.v;

      const springForce = -sim.k * sim.x;
      const gravityForce = sim.mass * gravityAlongSpring;
      const netForce = springForce + gravityForce;

      return {
        omega0,
        omegaD,
        period,
        frequency,
        acceleration,
        springForce,
        gravityForce,
        netForce,
        equilibriumDisplacement: getEquilibriumDisplacement()
      };
    }

    function drawBackground() {
      p.background(248, 250, 253);

      p.push();
      p.stroke(...colors.grid);
      p.strokeWeight(1);

      for (let x = 0; x < p.width; x += 32) {
        p.line(x, 0, x, p.height);
      }

      for (let y = 0; y < p.height; y += 32) {
        p.line(0, y, p.width, y);
      }

      p.pop();
    }

    function drawOverlay() {
      if (!state.showOverlay || !originalImg) return;

      p.push();
      p.tint(255, 70);
      p.image(originalImg, 0, 0, p.width, p.height);
      p.noTint();
      p.pop();
    }

    function drawScene(scene) {
      const center = getMassCenter(scene);

      drawWall(scene);
      drawNaturalLengthMarker(scene);
      drawEquilibriumMarker(scene);
      drawSpring(scene, center);
      drawMass(center);
      drawDisplacementMeasurement(scene, center);

      if (state.showVectors) {
        drawVectors(scene, center);
      }
    }

    function drawWall(scene) {
      p.push();

      p.stroke(...colors.wall);
      p.strokeWeight(4);

      if (scene.wallType === "ceiling") {
        p.line(scene.anchor.x - 86, scene.anchor.y, scene.anchor.x + 86, scene.anchor.y);

        p.strokeWeight(1.5);
        for (let x = scene.anchor.x - 76; x <= scene.anchor.x + 76; x += 16) {
          p.line(x, scene.anchor.y, x - 9, scene.anchor.y - 12);
        }

        p.noStroke();
        p.fill(...colors.muted);
        p.textSize(12);
        p.textAlign(p.CENTER, p.BOTTOM);
        p.text("fixed support", scene.anchor.x, scene.anchor.y - 18);
      } else {
        p.line(scene.anchor.x, scene.anchor.y - 86, scene.anchor.x, scene.anchor.y + 86);

        p.strokeWeight(1.5);
        for (let y = scene.anchor.y - 76; y <= scene.anchor.y + 76; y += 16) {
          p.line(scene.anchor.x, y, scene.anchor.x - 12, y + 9);
        }

        p.noStroke();
        p.fill(...colors.muted);
        p.textSize(12);
        p.textAlign(p.CENTER, p.TOP);
        p.text("fixed wall", scene.anchor.x + 42, scene.anchor.y + 68);
      }

      p.pop();
    }

    function drawNaturalLengthMarker(scene) {
      p.push();

      p.stroke(...colors.natural);
      p.strokeWeight(1.3);
      p.drawingContext.setLineDash([3, 6]);

      if (sim.orientation === "vertical") {
        p.line(
          scene.naturalCenter.x - 76,
          scene.naturalCenter.y,
          scene.naturalCenter.x + 76,
          scene.naturalCenter.y
        );
      } else {
        p.line(
          scene.naturalCenter.x,
          scene.naturalCenter.y - 68,
          scene.naturalCenter.x,
          scene.naturalCenter.y + 68
        );
      }

      p.drawingContext.setLineDash([]);

      p.noStroke();
      p.fill(...colors.natural);
      p.textSize(11);
      p.textAlign(p.CENTER, p.CENTER);

      if (sim.orientation === "vertical") {
        p.text("natural length", scene.naturalCenter.x + 96, scene.naturalCenter.y);
      } else {
        p.text("natural length", scene.naturalCenter.x, scene.naturalCenter.y - 84);
      }

      p.pop();
    }

    function drawEquilibriumMarker(scene) {
      p.push();

      p.stroke(...colors.equilibrium);
      p.strokeWeight(1.6);
      p.drawingContext.setLineDash([6, 6]);

      if (sim.orientation === "vertical") {
        p.line(
          scene.equilibriumCenter.x - 78,
          scene.equilibriumCenter.y,
          scene.equilibriumCenter.x + 78,
          scene.equilibriumCenter.y
        );
      } else {
        p.line(
          scene.equilibriumCenter.x,
          scene.equilibriumCenter.y - 72,
          scene.equilibriumCenter.x,
          scene.equilibriumCenter.y + 72
        );
      }

      p.drawingContext.setLineDash([]);

      p.noStroke();
      p.fill(...colors.muted);
      p.textSize(12);
      p.textAlign(p.CENTER, p.CENTER);

      if (sim.orientation === "vertical") {
        p.text("equilibrium", scene.equilibriumCenter.x + 95, scene.equilibriumCenter.y);
      } else {
        p.text("equilibrium", scene.equilibriumCenter.x, scene.equilibriumCenter.y + 90);
      }

      p.pop();
    }

    function drawSpring(scene, center) {
      const springEnd = center.copy();

      if (sim.orientation === "vertical") {
        springEnd.y -= blockSize / 2;
      } else {
        springEnd.x -= blockSize / 2;
      }

      const start = scene.anchor.copy();
      const end = springEnd.copy();

      const coils = 11;
      const segments = coils * 2;
      const amplitude = 15;

      p.push();

      // Connector lines.
      p.stroke(...colors.springDark);
      p.strokeWeight(2);
      p.line(
        start.x,
        start.y,
        start.x + scene.direction.x * 18,
        start.y + scene.direction.y * 18
      );
      p.line(
        end.x,
        end.y,
        end.x - scene.direction.x * 18,
        end.y - scene.direction.y * 18
      );

      // Spring coil.
      p.noFill();
      p.stroke(...colors.spring);
      p.strokeWeight(2.8);
      p.beginShape();

      for (let i = 0; i <= segments; i++) {
        const t = i / segments;

        const baseX = p.lerp(
          start.x + scene.direction.x * 18,
          end.x - scene.direction.x * 18,
          t
        );

        const baseY = p.lerp(
          start.y + scene.direction.y * 18,
          end.y - scene.direction.y * 18,
          t
        );

        const offset =
          i === 0 || i === segments
            ? 0
            : i % 2 === 0
              ? amplitude
              : -amplitude;

        const x = baseX + scene.perpendicular.x * offset;
        const y = baseY + scene.perpendicular.y * offset;

        p.vertex(x, y);
      }

      p.endShape();

      p.pop();
    }

    function drawMass(center) {
      p.push();

      // Shadow.
      p.noStroke();
      p.fill(25, 35, 55, 38);
      p.rectMode(p.CENTER);
      p.rect(center.x + 7, center.y + 9, blockSize, blockSize, 10);

      // Mass block.
      p.stroke(...colors.massStroke);
      p.strokeWeight(2);
      p.fill(...colors.massFill);
      p.rect(center.x, center.y, blockSize, blockSize, 10);

      // Highlight.
      p.stroke(255, 255, 255, 170);
      p.strokeWeight(2);
      p.line(center.x - 17, center.y - 17, center.x + 14, center.y - 17);

      p.noStroke();
      p.fill(...colors.ink);
      p.textAlign(p.CENTER, p.CENTER);
      p.textSize(12);
      p.text(`${sim.mass.toFixed(1)} kg`, center.x, center.y);

      p.pop();
    }

    function drawDisplacementMeasurement(scene, center) {
      const labelOffset = sim.orientation === "vertical" ? 64 : 58;
      const start = scene.naturalCenter.copy();
      const end = center.copy();

      p.push();

      p.stroke(...colors.guide);
      p.strokeWeight(1.7);
      p.drawingContext.setLineDash([4, 5]);

      if (sim.orientation === "vertical") {
        p.line(start.x + labelOffset, start.y, end.x + labelOffset, end.y);
      } else {
        p.line(start.x, start.y + labelOffset, end.x, end.y + labelOffset);
      }

      p.drawingContext.setLineDash([]);

      if (Math.abs(sim.x) > 0.04) {
        if (sim.orientation === "vertical") {
          drawSmallArrowHead(
            p.createVector(end.x + labelOffset, end.y),
            sim.x > 0 ? p.HALF_PI : -p.HALF_PI,
            colors.guide
          );

          drawSmallArrowHead(
            p.createVector(start.x + labelOffset, start.y),
            sim.x > 0 ? -p.HALF_PI : p.HALF_PI,
            colors.guide
          );

          p.textAlign(p.LEFT, p.CENTER);
          p.textSize(12);
          p.noStroke();
          p.fill(...colors.muted);
          p.text(`x = ${sim.x.toFixed(2)} m`, end.x + labelOffset + 12, (start.y + end.y) / 2);
        } else {
          drawSmallArrowHead(
            p.createVector(end.x, end.y + labelOffset),
            sim.x > 0 ? 0 : p.PI,
            colors.guide
          );

          drawSmallArrowHead(
            p.createVector(start.x, start.y + labelOffset),
            sim.x > 0 ? p.PI : 0,
            colors.guide
          );

          p.textAlign(p.CENTER, p.TOP);
          p.textSize(12);
          p.noStroke();
          p.fill(...colors.muted);
          p.text(`x = ${sim.x.toFixed(2)} m`, (start.x + end.x) / 2, end.y + labelOffset + 10);
        }
      }

      p.pop();
    }

    function drawVectors(scene, center) {
      const stats = getSpringStats();

      // Spring force points back toward natural length.
      const springForceDirection =
        sim.x >= 0
          ? scene.direction.copy().mult(-1)
          : scene.direction.copy();

      // Velocity points in the direction of motion.
      const velocityDirection =
        sim.v >= 0
          ? scene.direction.copy()
          : scene.direction.copy().mult(-1);

      const springForceLength = u.clamp(Math.abs(stats.springForce) * 4.5, 18, 88);
      const velocityLength = u.clamp(Math.abs(sim.v) * 16, 18, 82);

      const springForceEnd = p5.Vector.add(
        center,
        springForceDirection.mult(springForceLength)
      );

      const velocityStart = p5.Vector.add(
        center,
        scene.perpendicular.copy().mult(-34)
      );

      const velocityEnd = p5.Vector.add(
        velocityStart,
        velocityDirection.mult(velocityLength)
      );

      drawArrow(center, springForceEnd, "Fₛ = -kx", colors.springForce);
      drawArrow(velocityStart, velocityEnd, "v", colors.velocity);

      if (sim.orientation === "vertical") {
        const gravityLength = u.clamp(stats.gravityForce * 3.5, 18, 90);
        const gravityEnd = p5.Vector.add(center, p.createVector(0, gravityLength));
        drawArrow(center, gravityEnd, "mg", colors.gravity);
      }
    }

    function drawArrow(start, end, label, color) {
      const length = p5.Vector.dist(start, end);
      if (length < 8) return;

      p.push();

      p.stroke(...color);
      p.strokeWeight(2.5);
      p.fill(...color);

      p.line(start.x, start.y, end.x, end.y);

      const angle = Math.atan2(end.y - start.y, end.x - start.x);

      p.push();
      p.translate(end.x, end.y);
      p.rotate(angle);
      p.triangle(0, 0, -9, 5, -9, -5);
      p.pop();

      p.noStroke();
      p.textSize(12);
      p.textAlign(p.LEFT, p.CENTER);
      p.text(label, end.x + 8, end.y - 8);

      p.pop();
    }

    function drawSmallArrowHead(point, angle, color) {
      p.push();

      p.fill(...color);
      p.noStroke();
      p.translate(point.x, point.y);
      p.rotate(angle);
      p.triangle(0, 0, -6, 4, -6, -4);

      p.pop();
    }

    function drawWavePanel(scene) {
      const stats = getSpringStats();

      const w = 260;
      const h = 126;
      const x = p.width - w - 18;
      const y = p.height - h - 18;

      const graphX = x + 18;
      const graphY = y + 82;
      const graphW = w - 36;
      const graphH = 48;

      const visible = sim.waveHistory.filter(
        (point) => point.t >= sim.time - waveWindowSeconds
      );

      const maxAbsX = Math.max(
        0.25,
        ...visible.map((point) => Math.abs(point.x))
      );

      const yScale = (graphH / 2 - 4) / maxAbsX;
      const minT = Math.max(0, sim.time - waveWindowSeconds);
      const maxT = Math.max(waveWindowSeconds, sim.time);

      p.push();

      // Panel.
      p.noStroke();
      p.fill(...colors.panel, 240);
      p.rect(x, y, w, h, 16);

      p.stroke(220, 226, 236);
      p.noFill();
      p.rect(x, y, w, h, 16);

      p.noStroke();
      p.fill(...colors.ink);
      p.textAlign(p.LEFT, p.TOP);
      p.textSize(13);
      p.text("Displacement history", x + 14, y + 12);

      // Axes.
      p.stroke(...colors.guide);
      p.strokeWeight(1);
      p.line(graphX, graphY, graphX + graphW, graphY);
      p.line(graphX, graphY - graphH / 2, graphX, graphY + graphH / 2);

      // Actual history curve.
      p.noFill();
      p.stroke(...colors.wave);
      p.strokeWeight(2.3);
      p.beginShape();

      for (const point of visible) {
        const tNorm = (point.t - minT) / Math.max(0.001, maxT - minT);
        const px = graphX + tNorm * graphW;
        const py = graphY - point.x * yScale;
        p.vertex(px, py);
      }

      p.endShape();

      // Current point.
      if (visible.length > 0) {
        const current = visible[visible.length - 1];
        const tNorm = (current.t - minT) / Math.max(0.001, maxT - minT);
        const markerX = graphX + tNorm * graphW;
        const markerY = graphY - current.x * yScale;

        p.noStroke();
        p.fill(...colors.wave);
        p.circle(markerX, markerY, 8);
      }

      p.fill(...colors.muted);
      p.textSize(11);
      p.textAlign(p.RIGHT, p.TOP);

      if (Number.isFinite(stats.period)) {
        p.text(`T = ${stats.period.toFixed(2)} s`, x + w - 14, y + 14);
        p.text(`f = ${stats.frequency.toFixed(2)} Hz`, x + w - 14, y + 32);
      } else {
        p.text("overdamped", x + w - 14, y + 14);
        p.text("no oscillation", x + w - 14, y + 32);
      }

      p.textAlign(p.LEFT, p.BOTTOM);
      p.text(`x range ±${maxAbsX.toFixed(2)} m`, graphX, y + h - 8);

      p.pop();
    }

    function updateHud(scene) {
      const stats = getSpringStats();
    
      const periodText = Number.isFinite(stats.period)
        ? `${stats.period.toFixed(2)} s`
        : "∞";
    
      const frequencyText = Number.isFinite(stats.frequency)
        ? `${stats.frequency.toFixed(2)} Hz`
        : "0.00 Hz";
    
      ui.setSimulationHud(`
        <strong>Spring-mass</strong>
        <div class="hud-row"><span>orientation</span><span class="hud-value">${sim.orientation}</span></div>
        <div class="hud-row"><span>mass</span><span class="hud-value">${sim.mass.toFixed(1)} kg</span></div>
        <div class="hud-row"><span>k</span><span class="hud-value">${sim.k.toFixed(1)} N/m</span></div>
        <div class="hud-row"><span>damping</span><span class="hud-value">${sim.damping.toFixed(2)}</span></div>
        <div class="hud-row"><span>x</span><span class="hud-value">${sim.x.toFixed(2)} m</span></div>
        <div class="hud-row"><span>v</span><span class="hud-value">${sim.v.toFixed(2)} m/s</span></div>
        <div class="hud-row"><span>period</span><span class="hud-value">${periodText}</span></div>
        <div class="hud-row"><span>frequency</span><span class="hud-value">${frequencyText}</span></div>
      `);
    }
  });
};