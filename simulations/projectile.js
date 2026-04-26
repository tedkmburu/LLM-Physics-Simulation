window.PhysicsApp = window.PhysicsApp || {};
window.PhysicsApp.simulations = window.PhysicsApp.simulations || {};

window.PhysicsApp.simulations.runProjectileMotion = function runProjectileMotion(config) {
  const ui = window.PhysicsApp.ui;
  const state = window.PhysicsApp.state;
  const u = window.PhysicsApp.utils;

  const launch = config.detected_elements?.launch ?? {};
  const params = config.parameters ?? {};

  const sim = {
    launchPoint: u.pointOrDefault(launch.point_px, [110, 390]),

    angleDeg: u.numberOrDefault(
      launch.angle_deg ?? params.launch_angle_deg,
      40
    ),

    speed: Math.max(
      u.numberOrDefault(params.initial_velocity_m_s, 18),
      5
    ),

    launchHeight: u.numberOrDefault(
      params.launch_height_m ?? params.launch_height_m_s,
      4
    ),

    gravity: u.numberOrDefault(params.gravity_m_s2, 9.8),

    showTrail: true,
    time: 0,
    stopped: false,
    impactTime: null
  };

  function resetMotion() {
    sim.time = 0;
    sim.stopped = false;
    sim.impactTime = null;
  }

  ui.createSliderControl({
    id: "projAngle",
    label: "Angle",
    min: 0,
    max: 85,
    step: 1,
    value: sim.angleDeg,
    onInput: (v) => {
      sim.angleDeg = v;
    },
    onChange: resetMotion
  });

  ui.createSliderControl({
    id: "projSpeed",
    label: "Speed",
    min: 2,
    max: 50,
    step: 0.5,
    value: sim.speed,
    onInput: (v) => {
      sim.speed = Math.max(v, 5);
    },
    onChange: resetMotion
  });

  ui.createSliderControl({
    id: "projHeight",
    label: "Height m",
    min: 0,
    max: 20,
    step: 0.5,
    value: sim.launchHeight,
    onInput: (v) => {
      sim.launchHeight = v;
    },
    onChange: resetMotion
  });

  ui.createSliderControl({
    id: "projGravity",
    label: "Gravity",
    min: 0,
    max: 20,
    step: 0.1,
    value: sim.gravity,
    onInput: (v) => {
      sim.gravity = v;
    },
    onChange: resetMotion
  });

  ui.createCheckboxControl({
    id: "projTrail",
    label: "Trail dots",
    checked: sim.showTrail,
    onChange: (v) => {
      sim.showTrail = v;
    }
  });

  state.currentP5 = new p5((p) => {
    let originalImg = null;
    let lastTime = 0;
    let viewport = null;

    const ballRadius = 12;
    const platformHeightPx = 18;

    const colors = {
      ink: [28, 36, 52],
      muted: [93, 107, 128],
      guide: [170, 181, 199],
      grid: [236, 240, 246],
      panel: [255, 255, 255],
      ground: [60, 73, 94],
      platform: [230, 235, 244],
      platformStroke: [70, 84, 108],
      ball: [47, 91, 234],
      ballDark: [33, 63, 168],
      trajectory: [47, 91, 234],
      vx: [31, 132, 73],
      vy: [216, 92, 52],
      v: [123, 86, 210],
      height: [95, 108, 132],
      angle: [88, 101, 242]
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
        extraRight: 520,
        extraBottom: 340
      });
      
      viewport = created.viewport;
      lastTime = p.millis() / 1000;
    };

    p.draw = () => {
      const now = p.millis() / 1000;
      const dt = Math.min(now - lastTime, 0.04);
      lastTime = now;
    
      ui.drawSimulationCanvasBackground(p);
    
      let scene;
    
      const previous = ui.beginSimulationWorld(p, viewport);
    
      try {
        scene = getScene();
    
        if (!state.isPaused && !sim.stopped) {
          sim.time += dt;
        }
    
        const impactTime = getImpactTime();
        if (impactTime !== null && sim.time >= impactTime) {
          sim.time = impactTime;
          sim.stopped = true;
          sim.impactTime = impactTime;
        }
    
        drawOverlay();
        drawScene(scene);
      } finally {
        ui.endSimulationWorld(p, previous);
      }
    
      updateHud(scene);
    };

    function getScene() {
      const sourceWidth = config.image?.width_px || 800;
      const sourceHeight = config.image?.height_px || 500;

      const sx = p.width / sourceWidth;
      const sy = p.height / sourceHeight;

      let groundY = sim.launchPoint[1] * sy;
      groundY = p.constrain(groundY, 300, p.height - 58);

      const usableHeightPx = Math.max(150, groundY - 72);
      const pixelsPerMeter = usableHeightPx / Math.max(10, sim.launchHeight + 10);

      const launchX = p.constrain(sim.launchPoint[0] * sx, 70, p.width * 0.45);
      const launchY = groundY - sim.launchHeight * pixelsPerMeter;

      const launchPoint = p.createVector(launchX, launchY);

      return {
        groundY,
        launchPoint,
        pixelsPerMeter
      };
    }

    function getVelocityComponents() {
      const theta = p.radians(sim.angleDeg);

      return {
        vx: sim.speed * Math.cos(theta),
        vy0: sim.speed * Math.sin(theta)
      };
    }

    function getPositionAtTime(t, scene) {
      const { vx, vy0 } = getVelocityComponents();

      const xMeters = vx * t;
      const yMeters = sim.launchHeight + vy0 * t - 0.5 * sim.gravity * t * t;

      const x = scene.launchPoint.x + xMeters * scene.pixelsPerMeter;
      const y = scene.groundY - yMeters * scene.pixelsPerMeter;

      return p.createVector(x, y);
    }

    function getVelocityAtTime(t) {
      const { vx, vy0 } = getVelocityComponents();

      return {
        vx,
        vy: vy0 - sim.gravity * t
      };
    }

    function getImpactTime() {
      if (sim.gravity <= 0) return null;

      const { vy0 } = getVelocityComponents();
      const discriminant = vy0 * vy0 + 2 * sim.gravity * sim.launchHeight;

      if (discriminant < 0) return null;

      return (vy0 + Math.sqrt(discriminant)) / sim.gravity;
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
      const pos = getPositionAtTime(sim.time, scene);

      drawGround(scene);
      drawPlatform(scene);
      drawHeightMeasurement(scene);

      if (sim.showTrail) {
        drawTrail(scene);
      }

      drawTrajectoryPreview(scene);
      drawAngleMarker(scene);

      if (state.showVectors) {
        drawVelocityVectors(pos);
      }

      drawBall(pos);
    }

    function drawGround(scene) {
      p.push();

      p.stroke(...colors.ground);
      p.strokeWeight(2);
      p.line(28, scene.groundY, p.width - 28, scene.groundY);

      p.noStroke();
      p.fill(...colors.muted);
      p.textSize(12);
      p.textAlign(p.RIGHT, p.BOTTOM);
      p.text("ground", p.width - 34, scene.groundY - 7);

      p.pop();
    }

    function drawPlatform(scene) {
      const platformWidth = 96;
      const x = scene.launchPoint.x - platformWidth / 2;
      const y = scene.launchPoint.y + ballRadius;

      p.push();

      // Vertical support.
      p.stroke(...colors.platformStroke);
      p.strokeWeight(2);
      p.fill(245, 247, 251);

      p.rect(
        scene.launchPoint.x - 10,
        y + platformHeightPx,
        20,
        scene.groundY - y - platformHeightPx
      );

      // Platform top.
      p.fill(...colors.platform);
      p.stroke(...colors.platformStroke);
      p.strokeWeight(2);
      p.rect(x, y, platformWidth, platformHeightPx, 4);

      // Small top surface line.
      p.stroke(255, 255, 255, 180);
      p.line(x + 8, y + 4, x + platformWidth - 8, y + 4);

      p.noStroke();
      p.fill(...colors.muted);
      p.textAlign(p.CENTER, p.TOP);
      p.textSize(12);
      p.text("launch platform", scene.launchPoint.x, y + platformHeightPx + 8);

      p.pop();
    }

    function drawHeightMeasurement(scene) {
      const x = scene.launchPoint.x - 72;
      const yTop = scene.launchPoint.y;
      const yBottom = scene.groundY;

      p.push();

      p.stroke(...colors.height);
      p.strokeWeight(1.8);
      p.line(x, yTop, x, yBottom);

      drawSmallArrowHead(p.createVector(x, yTop), -p.HALF_PI, colors.height);
      drawSmallArrowHead(p.createVector(x, yBottom), p.HALF_PI, colors.height);

      p.stroke(...colors.guide);
      p.strokeWeight(1);
      p.line(x + 8, yTop, scene.launchPoint.x - 16, yTop);
      p.line(x + 8, yBottom, scene.launchPoint.x - 16, yBottom);

      p.noStroke();
      p.fill(...colors.height);
      p.textSize(12);
      p.textAlign(p.RIGHT, p.CENTER);
      p.text(`h₀ = ${sim.launchHeight.toFixed(1)} m`, x - 8, (yTop + yBottom) / 2);

      p.pop();
    }

    function drawAngleMarker(scene) {
      const radius = 42;
      const steps = 24;
      const theta = p.radians(sim.angleDeg);

      p.push();

      p.stroke(...colors.angle);
      p.strokeWeight(2);
      p.noFill();

      p.beginShape();
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * theta;
        const x = scene.launchPoint.x + Math.cos(a) * radius;
        const y = scene.launchPoint.y - Math.sin(a) * radius;
        p.vertex(x, y);
      }
      p.endShape();

      // Horizontal reference line.
      p.stroke(...colors.guide);
      p.strokeWeight(1.4);
      p.line(
        scene.launchPoint.x,
        scene.launchPoint.y,
        scene.launchPoint.x + radius + 18,
        scene.launchPoint.y
      );

      p.noStroke();
      p.fill(...colors.angle);
      p.textSize(12);
      p.textAlign(p.CENTER, p.CENTER);

      const labelAngle = theta / 2;
      const labelX = scene.launchPoint.x + Math.cos(labelAngle) * (radius + 22);
      const labelY = scene.launchPoint.y - Math.sin(labelAngle) * (radius + 22);

      p.text(`θ = ${sim.angleDeg.toFixed(0)}°`, labelX, labelY);

      p.pop();
    }

    function drawTrajectoryPreview(scene) {
      const impactTime = getImpactTime();
      const maxT = impactTime ?? 4;

      p.push();

      p.noFill();
      p.stroke(...colors.trajectory, 90);
      p.strokeWeight(2);

      p.beginShape();
      for (let t = 0; t <= maxT; t += 0.04) {
        const pt = getPositionAtTime(t, scene);
        if (pt.x > p.width - 20 || pt.y > p.height + 20) break;
        p.vertex(pt.x, pt.y);
      }
      p.endShape();

      p.pop();
    }

    function drawTrail(scene) {
      const impactTime = getImpactTime();
      const endTime = impactTime === null ? sim.time : Math.min(sim.time, impactTime);

      p.push();

      p.noStroke();

      for (let t = 0; t <= endTime; t += 0.16) {
        const pt = getPositionAtTime(t, scene);

        if (pt.x < -20 || pt.x > p.width + 20 || pt.y < -20 || pt.y > p.height + 20) {
          continue;
        }

        const age = endTime - t;
        const alpha = p.constrain(190 - age * 45, 45, 190);
        const size = p.constrain(7 - age * 0.4, 3.5, 7);

        p.fill(colors.trajectory[0], colors.trajectory[1], colors.trajectory[2], alpha);
        p.circle(pt.x, pt.y, size);
      }

      p.pop();
    }

    function drawBall(pos) {
      p.push();

      // Soft shadow on the ground.
      p.noStroke();
      p.fill(25, 35, 55, 35);
      p.ellipse(pos.x, pos.y + ballRadius + 10, 26, 8);

      // Ball.
      p.fill(...colors.ball);
      p.stroke(...colors.ballDark);
      p.strokeWeight(2);
      p.circle(pos.x, pos.y, ballRadius * 2);

      // Highlight.
      p.noStroke();
      p.fill(255, 255, 255, 150);
      p.circle(pos.x - 4, pos.y - 5, 7);

      p.pop();
    }

    function drawVelocityVectors(pos) {
      const velocity = getVelocityAtTime(sim.time);

      const scale = 3.0;
      const vxEnd = p.createVector(pos.x + velocity.vx * scale, pos.y);
      const vyEnd = p.createVector(pos.x, pos.y - velocity.vy * scale);
      const vEnd = p.createVector(pos.x + velocity.vx * scale, pos.y - velocity.vy * scale);

      drawArrow(pos, vxEnd, "vₓ", colors.vx);
      drawArrow(pos, vyEnd, "vᵧ", colors.vy);
      drawArrow(pos, vEnd, "v", colors.v);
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

    function updateHud(scene) {
      if (!scene) return;
    
      const impactTime = getImpactTime();
      const displayTime =
        sim.stopped && sim.impactTime !== null
          ? sim.impactTime
          : sim.time;
    
      const velocity = getVelocityAtTime(displayTime);
      const pos = getPositionAtTime(displayTime, scene);
    
      ui.setSimulationHud(`
        <strong>Projectile motion</strong>
        <div class="hud-row"><span>v₀</span><span class="hud-value">${sim.speed.toFixed(1)} m/s</span></div>
        <div class="hud-row"><span>θ</span><span class="hud-value">${sim.angleDeg.toFixed(0)}°</span></div>
        <div class="hud-row"><span>h₀</span><span class="hud-value">${sim.launchHeight.toFixed(1)} m</span></div>
        <div class="hud-row"><span>t</span><span class="hud-value">${displayTime.toFixed(2)} s</span></div>
        <div class="hud-row"><span>time in air</span><span class="hud-value">${impactTime !== null ? `${impactTime.toFixed(2)} s` : "no impact"}</span></div>
        <div class="hud-row"><span>vₓ</span><span class="hud-value">${velocity.vx.toFixed(1)} m/s</span></div>
        <div class="hud-row"><span>vᵧ</span><span class="hud-value">${velocity.vy.toFixed(1)} m/s</span></div>
        <div class="hud-row"><span>x</span><span class="hud-value">${pos.x.toFixed(0)} px</span></div>
      `);
    }

  });
};