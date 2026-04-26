window.PhysicsApp = window.PhysicsApp || {};
window.PhysicsApp.simulations = window.PhysicsApp.simulations || {};

window.PhysicsApp.simulations.runInclinePlane = function runInclinePlane(config) {
  const ui = window.PhysicsApp.ui;
  const state = window.PhysicsApp.state;
  const u = window.PhysicsApp.utils;

  const ramp = config.detected_elements?.ramp ?? {};
  const block = config.detected_elements?.block ?? {};
  const params = config.parameters ?? {};

  const sim = {
    angleDeg: u.numberOrDefault(ramp.angle_deg, 24),
    downhillDirection:
      ramp.downhill_direction === "right_to_left" ? "right_to_left" : "left_to_right",

    lengthPx: u.numberOrDefault(ramp.length_px, 610),
    bottomPoint: u.pointOrDefault(
      ramp.bottom_point_px,
      ramp.downhill_direction === "right_to_left" ? [120, 405] : [680, 405]
    ),

    position: u.clamp(u.numberOrDefault(block.position_along_ramp_0_to_1, 0.42), 0, 1),
    startPosition: u.clamp(u.numberOrDefault(block.position_along_ramp_0_to_1, 0.42), 0, 1),

    velocity: u.numberOrDefault(params.initial_velocity_m_s, 1.5),
    initialVelocity: u.numberOrDefault(params.initial_velocity_m_s, 1.5),

    mass: u.numberOrDefault(params.mass_kg, 1.0),
    mu: u.numberOrDefault(params.friction_coefficient, 0.10),
    gravity: u.numberOrDefault(params.gravity_m_s2, 9.8)
  };

  function resetMotion() {
    sim.position = sim.startPosition;
    sim.velocity = sim.initialVelocity;
  }

  ui.createSliderControl({
    id: "inclineAngle",
    label: "Angle",
    min: 0,
    max: 60,
    step: 1,
    value: sim.angleDeg,
    onInput: (v) => {
      sim.angleDeg = v;
    }
  });

  createDirectionControl();

  ui.createSliderControl({
    id: "inclineFriction",
    label: "Friction μ",
    min: 0,
    max: 1,
    step: 0.01,
    value: sim.mu,
    onInput: (v) => {
      sim.mu = v;
    }
  });

  ui.createSliderControl({
    id: "inclineMass",
    label: "Mass kg",
    min: 0.1,
    max: 10,
    step: 0.1,
    value: sim.mass,
    onInput: (v) => {
      sim.mass = v;
    }
  });

  ui.createSliderControl({
    id: "inclineVelocity",
    label: "Initial v",
    min: -5,
    max: 10,
    step: 0.1,
    value: sim.initialVelocity,
    onInput: (v) => {
      sim.initialVelocity = v;
    },
    onChange: resetMotion
  });

  ui.createSliderControl({
    id: "inclineStart",
    label: "Start pos",
    min: 0,
    max: 1,
    step: 0.01,
    value: sim.startPosition,
    onInput: (v) => {
      sim.startPosition = v;
    },
    onChange: resetMotion
  });

  ui.createSliderControl({
    id: "inclineGravity",
    label: "Gravity",
    min: 0,
    max: 20,
    step: 0.1,
    value: sim.gravity,
    onInput: (v) => {
      sim.gravity = v;
    }
  });

  function createDirectionControl() {
    const row = document.createElement("div");
    row.className = "control-row";

    const label = document.createElement("label");
    label.htmlFor = "inclineDirection";
    label.textContent = "Downhill";

    const select = document.createElement("select");
    select.id = "inclineDirection";
    select.innerHTML = `
      <option value="left_to_right">left to right</option>
      <option value="right_to_left">right to left</option>
    `;
    select.value = sim.downhillDirection;

    select.addEventListener("change", () => {
      sim.downhillDirection = select.value;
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

    const blockSize = 48;
    const metersPerPixel = 0.02;

    const colors = {
      ink: [28, 36, 52],
      muted: [93, 107, 128],
      guide: [170, 181, 199],
      triangleFill: [238, 242, 249],
      triangleStroke: [55, 68, 88],
      blockFill: [255, 246, 205],
      blockStroke: [91, 70, 31],
      gravity: [64, 92, 220],
      normal: [30, 137, 83],
      downhill: [216, 92, 52],
      friction: [143, 82, 168],
      panel: [255, 255, 255]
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
    };

    p.draw = () => {
      const now = p.millis() / 1000;
      const dt = Math.min(now - lastTime, 0.04);
      lastTime = now;
    
      if (!state.isPaused) {
        updatePhysics(dt);
      }
    
      ui.drawSimulationCanvasBackground(p);
    
      let g;
    
      const previous = ui.beginSimulationWorld(p, viewport);
    
      try {
        drawOverlay();
    
        g = getGeometry();
    
        drawTextbookIncline(g);
        drawBlock(g);
    
        if (state.showVectors) {
          drawForces(g);
        }
      } finally {
        ui.endSimulationWorld(p, previous);
      }
    
      updateHud(g);
    };

    function getGeometry() {
      const sourceWidth = config.image?.width_px || 800;
      const sourceHeight = config.image?.height_px || 500;

      const scaleX = p.width / sourceWidth;
      const scaleY = p.height / sourceHeight;
      const theta = p.radians(sim.angleDeg);

      let bottom = p.createVector(sim.bottomPoint[0] * scaleX, sim.bottomPoint[1] * scaleY);
      let length = sim.lengthPx * Math.min(scaleX, scaleY);

      const maxByWidth = (p.width - 150) / Math.max(0.2, Math.cos(theta));
      const maxByHeight = (p.height - 190) / Math.max(0.2, Math.sin(theta));

      length = Math.min(length, maxByWidth, maxByHeight);
      length = Math.max(240, length);

      let top;

      if (sim.downhillDirection === "right_to_left") {
        top = p.createVector(
          bottom.x + length * Math.cos(theta),
          bottom.y - length * Math.sin(theta)
        );
      } else {
        top = p.createVector(
          bottom.x - length * Math.cos(theta),
          bottom.y - length * Math.sin(theta)
        );
      }

      let foot = p.createVector(top.x, bottom.y);

      const fitted = fitTriangleToCanvas(top, bottom, foot, 64);
      top = fitted.top;
      bottom = fitted.bottom;
      foot = fitted.foot;

      length = p5.Vector.dist(top, bottom);

      const rampVector = p5.Vector.sub(bottom, top);
      const unit = rampVector.copy().normalize();

      let normal = p.createVector(-unit.y, unit.x);
      if (normal.y > 0) {
        normal.mult(-1);
      }

      const tangentUpRamp = unit.copy().mult(-1);

      const blockCenter = p5.Vector.add(
        top,
        unit.copy().mult(sim.position * length)
      ).add(normal.copy().mult(blockSize / 2 + 2));

      return {
        top,
        bottom,
        foot,
        length,
        unit,
        normal,
        tangentUpRamp,
        theta,
        blockCenter
      };
    }

    function fitTriangleToCanvas(top, bottom, foot, margin) {
      const minX = Math.min(top.x, bottom.x, foot.x);
      const maxX = Math.max(top.x, bottom.x, foot.x);
      const minY = Math.min(top.y, bottom.y, foot.y);
      const maxY = Math.max(top.y, bottom.y, foot.y);

      let shiftX = 0;
      let shiftY = 0;

      if (minX < margin) {
        shiftX = margin - minX;
      }

      if (maxX > p.width - margin) {
        shiftX = (p.width - margin) - maxX;
      }

      if (minY < margin + 20) {
        shiftY = margin + 20 - minY;
      }

      if (maxY > p.height - margin) {
        shiftY = (p.height - margin) - maxY;
      }

      top.add(shiftX, shiftY);
      bottom.add(shiftX, shiftY);
      foot.add(shiftX, shiftY);

      return { top, bottom, foot };
    }

    function updatePhysics(dt) {
      const theta = p.radians(sim.angleDeg);

      const gravityAlongRamp = sim.gravity * Math.sin(theta);
      const maxFrictionAccel = sim.mu * sim.gravity * Math.cos(theta);

      let acceleration = 0;

      if (Math.abs(sim.velocity) > 0.015) {
        const kineticDirection = sim.velocity > 0 ? -1 : 1;
        acceleration = gravityAlongRamp + kineticDirection * maxFrictionAccel;
      } else {
        if (gravityAlongRamp <= maxFrictionAccel) {
          acceleration = 0;
          sim.velocity = 0;
        } else {
          acceleration = gravityAlongRamp - maxFrictionAccel;
        }
      }

      sim.velocity += acceleration * dt;

      const rampMeters = Math.max(1, sim.lengthPx * metersPerPixel);
      sim.position += (sim.velocity * dt) / rampMeters;

      if (sim.position >= 1) {
        sim.position = 1;
        sim.velocity = 0;
      }

      if (sim.position <= 0) {
        sim.position = 0;
        sim.velocity = 0;
      }
    }

    function getFrictionState() {
      const theta = p.radians(sim.angleDeg);
      const gravityAlongRamp = sim.mass * sim.gravity * Math.sin(theta);
      const maxFriction = sim.mu * sim.mass * sim.gravity * Math.cos(theta);

      if (Math.abs(sim.velocity) < 0.015 && gravityAlongRamp <= maxFriction) {
        return {
          type: "static",
          magnitudeN: gravityAlongRamp,
          label: "static friction"
        };
      }

      return {
        type: "kinetic",
        magnitudeN: maxFriction,
        label: "kinetic friction"
      };
    }

    function drawBackground() {
      p.background(248, 250, 253);

      p.push();
      p.stroke(236, 240, 246);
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

    function drawTextbookIncline(g) {
      p.push();

      // Filled right triangle.
      p.noStroke();
      p.fill(...colors.triangleFill);
      p.triangle(
        g.top.x,
        g.top.y,
        g.bottom.x,
        g.bottom.y,
        g.foot.x,
        g.foot.y
      );

      // Triangle outline.
      p.stroke(...colors.triangleStroke);
      p.strokeWeight(2.5);
      p.line(g.top.x, g.top.y, g.bottom.x, g.bottom.y); // incline
      p.line(g.bottom.x, g.bottom.y, g.foot.x, g.foot.y); // base
      p.line(g.foot.x, g.foot.y, g.top.x, g.top.y); // height

      // Ground baseline extension, subtle.
      p.stroke(...colors.guide);
      p.strokeWeight(1.5);
      const extension = 56;

      if (sim.downhillDirection === "left_to_right") {
        p.line(g.bottom.x, g.bottom.y, g.bottom.x + extension, g.bottom.y);
        p.line(g.foot.x - extension, g.foot.y, g.foot.x, g.foot.y);
      } else {
        p.line(g.bottom.x - extension, g.bottom.y, g.bottom.x, g.bottom.y);
        p.line(g.foot.x, g.foot.y, g.foot.x + extension, g.foot.y);
      }

      drawRightAngleMarker(g);
      drawAngleMarker(g);

      // Small labels on the triangle, textbook style.
      p.noStroke();
      p.fill(...colors.muted);
      p.textSize(12);
      p.textAlign(p.CENTER, p.CENTER);

      const baseMid = p5.Vector.lerp(g.bottom, g.foot, 0.5);
      const heightMid = p5.Vector.lerp(g.foot, g.top, 0.5);

      p.text("base", baseMid.x, baseMid.y + 18);
      p.text("height", heightMid.x + (sim.downhillDirection === "left_to_right" ? -22 : 22), heightMid.y);

      p.pop();
    }

    function drawRightAngleMarker(g) {
      const size = 16;

      p.push();
      p.stroke(...colors.guide);
      p.strokeWeight(1.8);
      p.noFill();

      if (sim.downhillDirection === "left_to_right") {
        p.beginShape();
        p.vertex(g.foot.x + size, g.foot.y);
        p.vertex(g.foot.x + size, g.foot.y - size);
        p.vertex(g.foot.x, g.foot.y - size);
        p.endShape();
      } else {
        p.beginShape();
        p.vertex(g.foot.x - size, g.foot.y);
        p.vertex(g.foot.x - size, g.foot.y - size);
        p.vertex(g.foot.x, g.foot.y - size);
        p.endShape();
      }

      p.pop();
    }

    function drawAngleMarker(g) {
      const radius = 42;
      const labelRadius = 64;
      const steps = 28;

      // The angle marker should always be drawn at the downhill/lower corner.
      // That corner is g.bottom.
      //
      // We compute the two rays that form the angle:
      // 1. the horizontal base ray pointing into the triangle
      // 2. the ramp ray pointing up the incline into the triangle
      const baseAngle =
        sim.downhillDirection === "left_to_right"
          ? Math.PI
          : 0;

      const rampAngle =
        sim.downhillDirection === "left_to_right"
          ? Math.PI + g.theta
          : -g.theta;

      p.push();

      p.stroke(88, 101, 242);
      p.strokeWeight(2);
      p.noFill();

      p.beginShape();

      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const a = p.lerp(baseAngle, rampAngle, t);

        const x = g.bottom.x + Math.cos(a) * radius;
        const y = g.bottom.y + Math.sin(a) * radius;

        p.vertex(x, y);
      }

      p.endShape();

      // Label halfway between the base ray and the ramp ray.
      const midAngle = (baseAngle + rampAngle) / 2;
      const labelX = g.bottom.x + Math.cos(midAngle) * labelRadius;
      const labelY = g.bottom.y + Math.sin(midAngle) * labelRadius;

      p.noStroke();
      p.fill(88, 101, 242);
      p.textSize(12);
      p.textAlign(p.CENTER, p.CENTER);
      p.text(`${sim.angleDeg.toFixed(0)}°`, labelX, labelY);

      p.pop();
    }

    function drawBlock(g) {
      const center = g.blockCenter;

      p.push();

      // Simple shadow along the plane.
      const shadowCenter = p5.Vector.add(center, g.normal.copy().mult(5));
      p.translate(shadowCenter.x, shadowCenter.y);
      p.rotate(g.unit.heading());
      p.rectMode(p.CENTER);
      p.noStroke();
      p.fill(30, 39, 56, 40);
      p.rect(0, 0, blockSize, blockSize, 7);

      p.pop();

      p.push();
      p.translate(center.x, center.y);
      p.rotate(g.unit.heading());
      p.rectMode(p.CENTER);

      p.stroke(...colors.blockStroke);
      p.strokeWeight(2);
      p.fill(...colors.blockFill);
      p.rect(0, 0, blockSize, blockSize, 7);

      p.pop();

      // Label stays unrotated.
      p.push();
      p.noStroke();
      p.fill(...colors.ink);
      p.textAlign(p.CENTER, p.CENTER);
      p.textSize(12);
      p.text(`${sim.mass.toFixed(1)} kg`, center.x, center.y);
      p.pop();
    }

    function drawForces(g) {
      const center = g.blockCenter;
      const friction = getFrictionState();

      const forceScale = 70;

      const gravityEnd = p5.Vector.add(center, p.createVector(0, forceScale));
      const normalEnd = p5.Vector.add(center, g.normal.copy().mult(forceScale * 0.82));
      const downhillEnd = p5.Vector.add(center, g.unit.copy().mult(forceScale * 0.86));

      let frictionDirection;

      if (friction.type === "static") {
        frictionDirection = g.tangentUpRamp.copy();
      } else if (Math.abs(sim.velocity) > 0.015) {
        frictionDirection = sim.velocity > 0 ? g.tangentUpRamp.copy() : g.unit.copy();
      } else {
        frictionDirection = g.tangentUpRamp.copy();
      }

      const frictionEnd = p5.Vector.add(center, frictionDirection.mult(forceScale * 0.7));

      drawArrow(center, gravityEnd, "mg", colors.gravity);
      drawArrow(center, normalEnd, "N", colors.normal);
      drawArrow(center, downhillEnd, "mg sinθ", colors.downhill);
      drawArrow(center, frictionEnd, friction.type === "static" ? "fₛ" : "fₖ", colors.friction);

      drawForceLegend(friction);
    }

    function drawArrow(start, end, label, color) {
      p.push();

      p.stroke(...color);
      p.strokeWeight(2.5);
      p.fill(...color);

      p.line(start.x, start.y, end.x, end.y);

      const angle = Math.atan2(end.y - start.y, end.x - start.x);
      const arrowSize = 9;

      p.push();
      p.translate(end.x, end.y);
      p.rotate(angle);
      p.triangle(0, 0, -arrowSize, arrowSize * 0.55, -arrowSize, -arrowSize * 0.55);
      p.pop();

      p.noStroke();
      p.textSize(12);
      p.textAlign(p.LEFT, p.CENTER);
      p.text(label, end.x + 8, end.y - 8);

      p.pop();
    }

    function drawForceLegend(friction) {
      p.push();

      const x = p.width - 170;
      const y = 18;
      const w = 148;
      const h = 84;

      p.noStroke();
      p.fill(...colors.panel, 238);
      p.rect(x, y, w, h, 14);

      p.stroke(220, 226, 236);
      p.noFill();
      p.rect(x, y, w, h, 14);

      p.noStroke();
      p.fill(...colors.ink);
      p.textAlign(p.LEFT, p.TOP);
      p.textSize(12);
      p.text("Vectors", x + 14, y + 11);

      legendItem(x + 14, y + 33, colors.gravity, "mg");
      legendItem(x + 76, y + 33, colors.normal, "N");
      legendItem(x + 14, y + 55, colors.downhill, "mg sinθ");
      legendItem(x + 76, y + 55, colors.friction, friction.type === "static" ? "fₛ" : "fₖ");

      p.pop();
    }

    function legendItem(x, y, color, label) {
      p.push();
      p.stroke(...color);
      p.strokeWeight(3);
      p.line(x, y + 6, x + 18, y + 6);

      p.noStroke();
      p.fill(...colors.ink);
      p.textSize(11);
      p.textAlign(p.LEFT, p.CENTER);
      p.text(label, x + 24, y + 6);
      p.pop();
    }

    function updateHud(g) {
      if (!g) return;
    
      const theta = p.radians(sim.angleDeg);
      const gravityAlongRamp = sim.gravity * Math.sin(theta);
      const normalAccel = sim.gravity * Math.cos(theta);
      const frictionAccel = sim.mu * normalAccel;
    
      ui.setSimulationHud(`
        <strong>Incline plane</strong>
        <div class="hud-row"><span>angle</span><span class="hud-value">${sim.angleDeg.toFixed(0)}°</span></div>
        <div class="hud-row"><span>downhill</span><span class="hud-value">${sim.downhillDirection.replaceAll("_", " ")}</span></div>
        <div class="hud-row"><span>mass</span><span class="hud-value">${sim.mass.toFixed(1)} kg</span></div>
        <div class="hud-row"><span>μ</span><span class="hud-value">${sim.mu.toFixed(2)}</span></div>
        <div class="hud-row"><span>v</span><span class="hud-value">${sim.velocity.toFixed(2)} m/s</span></div>
        <div class="hud-row"><span>g sin θ</span><span class="hud-value">${gravityAlongRamp.toFixed(2)} m/s²</span></div>
        <div class="hud-row"><span>μg cos θ</span><span class="hud-value">${frictionAccel.toFixed(2)} m/s²</span></div>
      `);
    }
  });
};