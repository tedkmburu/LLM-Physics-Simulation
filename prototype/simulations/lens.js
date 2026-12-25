window.PhysicsApp = window.PhysicsApp || {};
window.PhysicsApp.simulations = window.PhysicsApp.simulations || {};

window.PhysicsApp.simulations.runLens = function runLens(config) {
    const ui = window.PhysicsApp.ui;
    const state = window.PhysicsApp.state;
    const u = window.PhysicsApp.utils;

    const lensElement = config.detected_elements?.lens ?? {};
    const objectElement = config.detected_elements?.object ?? {};
    const params = config.parameters ?? {};

    const sim = {
        lensType: lensElement.type === "concave" ? "concave" : "convex",

        objectDistance: u.clamp(
            u.numberOrDefault(params.object_distance_cm, 30),
            5,
            80
        ),

        objectHeight: u.clamp(
            u.numberOrDefault(params.object_height_cm, 8),
            1,
            20
        ),

        focalLength: u.clamp(
            u.numberOrDefault(params.focal_length_cm, 12),
            5,
            40
        ),

        showRays: true,
        showExtensions: true
    };

    createLensTypeControl();

    ui.createSliderControl({
        id: "lensObjectDistance",
        label: "Object d",
        min: 5,
        max: 80,
        step: 0.5,
        value: sim.objectDistance,
        onInput: (value) => {
            sim.objectDistance = value;
        }
    });

    ui.createSliderControl({
        id: "lensFocalLength",
        label: "Focal length",
        min: 5,
        max: 40,
        step: 0.5,
        value: sim.focalLength,
        onInput: (value) => {
            sim.focalLength = value;
        }
    });

    ui.createSliderControl({
        id: "lensObjectHeight",
        label: "Object h",
        min: 1,
        max: 20,
        step: 0.5,
        value: sim.objectHeight,
        onInput: (value) => {
            sim.objectHeight = value;
        }
    });

    ui.createCheckboxControl({
        id: "lensShowRays",
        label: "Rays",
        checked: sim.showRays,
        onChange: (checked) => {
            sim.showRays = checked;
        }
    });

    ui.createCheckboxControl({
        id: "lensShowExtensions",
        label: "Extensions",
        checked: sim.showExtensions,
        onChange: (checked) => {
            sim.showExtensions = checked;
        }
    });

    function createLensTypeControl() {
        const row = document.createElement("div");
        row.className = "control-row";

        const label = document.createElement("label");
        label.htmlFor = "lensType";
        label.textContent = "Lens type";

        const select = document.createElement("select");
        select.id = "lensType";
        select.innerHTML = `
      <option value="convex">convex</option>
      <option value="concave">concave</option>
    `;
        select.value = sim.lensType;

        select.addEventListener("change", () => {
            sim.lensType = select.value;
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

        const colors = {
            ink: [28, 36, 52],
            muted: [93, 107, 128],
            guide: [170, 181, 199],
            grid: [236, 240, 246],
            panel: [255, 255, 255],
            axis: [40, 50, 68],
            lensStroke: [47, 91, 234],
            lensFill: [221, 235, 255],
            object: [31, 41, 55],
            realImage: [216, 92, 52],
            virtualImage: [143, 82, 168],
            ray1: [47, 91, 234],
            ray2: [31, 132, 73],
            ray3: [216, 92, 52],
            extension: [120, 129, 148]
        };

        p.preload = () => {
            if (state.uploadedImageBase64) {
                originalImg = p.loadImage(state.uploadedImageBase64);
            }
        };

        let viewport = null;

        p.setup = () => {
            const created = ui.createSimulationCanvas(p, {
                viewHeight: 520,
                padX: 420,
                padY: 240,
                extraRight: 420,
                extraBottom: 340
            });

            viewport = created.viewport;
        };

        p.draw = () => {
            ui.drawSimulationCanvasBackground(p);
          
            const previous = ui.beginSimulationWorld(p, viewport);
          
            let scene;
          
            try {
              scene = getScene();
          
              drawOverlay();
              drawAxis(scene);
              drawFocalMarkers(scene);
              drawLens(scene);
              drawObject(scene);
          
              if (sim.showRays) {
                drawRays(scene);
              }
          
              drawImageArrow(scene);
            } finally {
              ui.endSimulationWorld(p, previous);
            }
          
            updateHud(scene);
          };

        function getScene() {
            const sourceWidth = config.image?.width_px || 800;
            const sourceHeight = config.image?.height_px || 500;

            const lensCenter = u.pointOrDefault(lensElement.center_px, [400, 250]);

            const rawLensX = lensCenter[0] * (p.width / sourceWidth);
            const rawAxisY = lensCenter[1] * (p.height / sourceHeight);

            const lensX = p.constrain(rawLensX, p.width * 0.46, p.width * 0.62);
            const axisY = p.constrain(rawAxisY, 180, p.height - 125);

            const solution = computeImage();

            const displayImageDistance = solution.atInfinity
                ? 80
                : p.constrain(solution.imageDistance, -80, 80);

            const leftNeedCm = Math.max(
                sim.objectDistance,
                sim.focalLength * 2,
                displayImageDistance < 0 ? Math.abs(displayImageDistance) : 0,
                20
            );

            const rightNeedCm = Math.max(
                sim.focalLength * 2,
                displayImageDistance > 0 ? displayImageDistance : 0,
                20
            );

            const pixelsPerCm = Math.min(
                (lensX - 70) / leftNeedCm,
                (p.width - lensX - 70) / rightNeedCm,
                8
            );

            const lensHeightPx = p.constrain(
                u.numberOrDefault(lensElement.height_px, 260) * (p.height / sourceHeight),
                170,
                290
            );

            const focalPx = sim.focalLength * pixelsPerCm;

            const objectBase = p.createVector(
                lensX - sim.objectDistance * pixelsPerCm,
                axisY
            );

            const objectTip = p.createVector(
                objectBase.x,
                axisY - sim.objectHeight * pixelsPerCm
            );

            let imageBase = null;
            let imageTip = null;

            if (!solution.atInfinity) {
                const imageHeightPx = p.constrain(
                    solution.imageHeight * pixelsPerCm,
                    -190,
                    190
                );

                imageBase = p.createVector(
                    lensX + displayImageDistance * pixelsPerCm,
                    axisY
                );

                imageTip = p.createVector(
                    imageBase.x,
                    axisY - imageHeightPx
                );
            }

            return {
                lensX,
                axisY,
                lensHeightPx,
                pixelsPerCm,
                focalPx,
                solution,
                objectBase,
                objectTip,
                imageBase,
                imageTip,
                leftF: p.createVector(lensX - focalPx, axisY),
                rightF: p.createVector(lensX + focalPx, axisY),
                left2F: p.createVector(lensX - 2 * focalPx, axisY),
                right2F: p.createVector(lensX + 2 * focalPx, axisY)
            };
        }

        function computeImage() {
            const signedFocalLength =
                sim.lensType === "convex" ? sim.focalLength : -sim.focalLength;

            const objectDistance = Math.max(sim.objectDistance, 0.001);
            const denominator = 1 / signedFocalLength - 1 / objectDistance;

            if (Math.abs(denominator) < 1e-6) {
                return {
                    atInfinity: true,
                    imageDistance: Infinity,
                    magnification: Infinity,
                    imageHeight: Infinity,
                    imageType: "at infinity",
                    orientation: "none"
                };
            }

            const imageDistance = 1 / denominator;
            const magnification = -imageDistance / objectDistance;
            const imageHeight = magnification * sim.objectHeight;

            return {
                atInfinity: false,
                imageDistance,
                magnification,
                imageHeight,
                imageType: imageDistance > 0 ? "real" : "virtual",
                orientation: magnification < 0 ? "inverted" : "upright"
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
            p.tint(255, 72);
            p.image(originalImg, 0, 0, p.width, p.height);
            p.noTint();
            p.pop();
        }

        function drawAxis(scene) {
            p.push();

            p.stroke(...colors.axis);
            p.strokeWeight(2);
            p.line(45, scene.axisY, p.width - 45, scene.axisY);

            drawSmallArrow(
                p.createVector(p.width - 45, scene.axisY),
                p.createVector(p.width - 18, scene.axisY),
                colors.axis
            );

            p.noStroke();
            p.fill(...colors.muted);
            p.textAlign(p.RIGHT, p.BOTTOM);
            p.textSize(12);
            p.text("principal axis", p.width - 52, scene.axisY - 8);

            p.pop();
        }

        function drawFocalMarkers(scene) {
            drawFocalPoint(scene.leftF, "F");
            drawFocalPoint(scene.rightF, "F");
            drawFocalPoint(scene.left2F, "2F");
            drawFocalPoint(scene.right2F, "2F");
        }

        function drawFocalPoint(point, label) {
            p.push();

            p.stroke(...colors.guide);
            p.strokeWeight(1.5);
            p.line(point.x, point.y - 8, point.x, point.y + 8);

            p.noStroke();
            p.fill(...colors.lensStroke);
            p.circle(point.x, point.y, 7);

            p.fill(...colors.muted);
            p.textAlign(p.CENTER, p.TOP);
            p.textSize(12);
            p.text(label, point.x, point.y + 12);

            p.pop();
        }

        function drawLens(scene) {
            const x = scene.lensX;
            const y = scene.axisY;
            const halfH = scene.lensHeightPx / 2;
            const width = sim.lensType === "convex" ? 46 : 54;

            p.push();

            p.stroke(...colors.lensStroke);
            p.strokeWeight(2.4);
            p.fill(colors.lensFill[0], colors.lensFill[1], colors.lensFill[2], 170);

            if (sim.lensType === "convex") {
                p.beginShape();
                p.vertex(x, y - halfH);
                p.bezierVertex(x + width / 2, y - halfH * 0.72, x + width / 2, y + halfH * 0.72, x, y + halfH);
                p.bezierVertex(x - width / 2, y + halfH * 0.72, x - width / 2, y - halfH * 0.72, x, y - halfH);
                p.endShape(p.CLOSE);
            } else {
                p.beginShape();
                p.vertex(x - width / 2, y - halfH);
                p.bezierVertex(x + 10, y - halfH * 0.42, x + 10, y + halfH * 0.42, x - width / 2, y + halfH);
                p.vertex(x + width / 2, y + halfH);
                p.bezierVertex(x - 10, y + halfH * 0.42, x - 10, y - halfH * 0.42, x + width / 2, y - halfH);
                p.endShape(p.CLOSE);
            }

            p.stroke(...colors.lensStroke);
            p.strokeWeight(1.2);
            p.line(x, y - halfH - 12, x, y + halfH + 12);

            p.noStroke();
            p.fill(...colors.ink);
            p.textAlign(p.CENTER, p.BOTTOM);
            p.textSize(13);
            p.text(sim.lensType === "convex" ? "convex lens" : "concave lens", x, y - halfH - 18);

            p.pop();
        }

        function drawObject(scene) {
            drawVerticalArrow({
                base: scene.objectBase,
                tip: scene.objectTip,
                color: colors.object,
                label: "object",
                dashed: false
            });
        }

        function drawImageArrow(scene) {
            if (scene.solution.atInfinity || !scene.imageBase || !scene.imageTip) {
                return;
            }

            const isVirtual = scene.solution.imageType === "virtual";

            drawVerticalArrow({
                base: scene.imageBase,
                tip: scene.imageTip,
                color: isVirtual ? colors.virtualImage : colors.realImage,
                label: `${scene.solution.imageType} image`,
                dashed: isVirtual
            });
        }

        function drawRays(scene) {
            if (scene.solution.atInfinity) {
                drawInfinityCaseRays(scene);
                return;
            }

            if (!scene.imageTip) return;

            const objectTip = scene.objectTip;
            const lensParallelPoint = p.createVector(scene.lensX, objectTip.y);
            const lensCenter = p.createVector(scene.lensX, scene.axisY);

            drawLine(objectTip, lensParallelPoint, colors.ray1, 2.2);
            drawLine(objectTip, lensCenter, colors.ray2, 2.2);

            if (scene.solution.imageType === "real") {
                drawLine(lensParallelPoint, scene.imageTip, colors.ray1, 2.2);
                drawLine(lensCenter, scene.imageTip, colors.ray2, 2.2);
            } else {
                drawVirtualRay(lensParallelPoint, scene.imageTip, colors.ray1);
                drawVirtualRay(lensCenter, scene.imageTip, colors.ray2);
            }

            const nearF = sim.lensType === "convex" ? scene.leftF : scene.rightF;
            const farParallelPoint = p.createVector(scene.lensX, scene.axisY);

            if (sim.lensType === "convex") {
                drawLine(objectTip, nearF, colors.ray3, 1.5);
                drawLine(farParallelPoint, p.createVector(p.width - 40, scene.axisY), colors.ray3, 1.5);
            } else {
                drawLine(objectTip, p.createVector(scene.lensX, objectTip.y), colors.ray3, 1.5);
            }
        }

        function drawInfinityCaseRays(scene) {
            const objectTip = scene.objectTip;
            const lensParallelPoint = p.createVector(scene.lensX, objectTip.y);
            const lensCenter = p.createVector(scene.lensX, scene.axisY);

            drawLine(objectTip, lensParallelPoint, colors.ray1, 2.2);
            drawLine(objectTip, lensCenter, colors.ray2, 2.2);

            const parallelDirection = p5.Vector.sub(scene.rightF, lensParallelPoint).normalize();
            const centerDirection = p5.Vector.sub(lensCenter, objectTip).normalize();

            drawLine(
                lensParallelPoint,
                p5.Vector.add(lensParallelPoint, parallelDirection.mult(1000)),
                colors.ray1,
                2.2
            );

            drawLine(
                lensCenter,
                p5.Vector.add(lensCenter, centerDirection.mult(1000)),
                colors.ray2,
                2.2
            );

            p.push();
            p.noStroke();
            p.fill(...colors.realImage);
            p.textAlign(p.CENTER, p.TOP);
            p.textSize(13);
            p.text("image at infinity", scene.lensX + scene.focalPx * 1.35, scene.axisY + 38);
            p.pop();
        }

        function drawVirtualRay(lensPoint, virtualImageTip, color) {
            const direction = p5.Vector.sub(lensPoint, virtualImageTip).normalize();
            const actualEnd = p5.Vector.add(lensPoint, direction.mult(1000));

            drawLine(lensPoint, actualEnd, color, 2.2);

            if (sim.showExtensions) {
                drawDashedLine(virtualImageTip, lensPoint, colors.extension, 1.5, 8, 6);
            }
        }

        function drawLine(start, end, color, weight = 2) {
            p.push();
            p.stroke(...color);
            p.strokeWeight(weight);
            p.line(start.x, start.y, end.x, end.y);
            p.pop();
        }

        function drawDashedLine(start, end, color, weight = 1.5, dash = 8, gap = 6) {
            const direction = p5.Vector.sub(end, start);
            const length = direction.mag();

            if (length < 0.001) return;

            direction.normalize();

            p.push();
            p.stroke(...color);
            p.strokeWeight(weight);

            let traveled = 0;

            while (traveled < length) {
                const a = p5.Vector.add(start, direction.copy().mult(traveled));
                const b = p5.Vector.add(start, direction.copy().mult(Math.min(traveled + dash, length)));

                p.line(a.x, a.y, b.x, b.y);
                traveled += dash + gap;
            }

            p.pop();
        }

        function drawVerticalArrow({ base, tip, color, label, dashed }) {
            p.push();

            if (dashed) {
                drawDashedLine(base, tip, color, 2.4, 8, 5);
            } else {
                p.stroke(...color);
                p.strokeWeight(3);
                p.line(base.x, base.y, tip.x, tip.y);
            }

            const angle = Math.atan2(tip.y - base.y, tip.x - base.x);

            p.translate(tip.x, tip.y);
            p.rotate(angle);
            p.noStroke();
            p.fill(...color);
            p.triangle(0, 0, -12, 6, -12, -6);

            p.pop();

            p.push();
            p.noStroke();
            p.fill(...color);
            p.textSize(13);
            p.textAlign(p.CENTER, tip.y < base.y ? p.BOTTOM : p.TOP);
            p.text(label, tip.x, tip.y + (tip.y < base.y ? -10 : 10));
            p.pop();
        }

        function drawSmallArrow(start, end, color) {
            const angle = Math.atan2(end.y - start.y, end.x - start.x);

            p.push();
            p.stroke(...color);
            p.strokeWeight(2);
            p.line(start.x, start.y, end.x, end.y);

            p.translate(end.x, end.y);
            p.rotate(angle);
            p.noStroke();
            p.fill(...color);
            p.triangle(0, 0, -8, 4, -8, -4);
            p.pop();
        }

        function updateHud(scene) {
            if (!scene) return;
          
            const solution = scene.solution;
            const signedFocalLength =
              sim.lensType === "convex" ? sim.focalLength : -sim.focalLength;
          
            const imageDistance = solution.atInfinity
              ? "∞"
              : `${formatNumber(solution.imageDistance)} cm`;
          
            const magnification = solution.atInfinity
              ? "∞"
              : formatNumber(solution.magnification);
          
            const imageText = solution.atInfinity
              ? "at infinity"
              : `${solution.imageType}, ${solution.orientation}`;
          
            ui.setSimulationHud(`
              <strong>Thin lens mode</strong>
              <div class="hud-row"><span>lens</span><span class="hud-value">${sim.lensType}</span></div>
              <div class="hud-row"><span>object distance do</span><span class="hud-value">${formatNumber(sim.objectDistance)} cm</span></div>
              <div class="hud-row"><span>focal length f</span><span class="hud-value">${formatNumber(signedFocalLength)} cm</span></div>
              <div class="hud-row"><span>image distance di</span><span class="hud-value">${imageDistance}</span></div>
              <div class="hud-row"><span>magnification m</span><span class="hud-value">${magnification}</span></div>
              <div class="hud-row"><span>image</span><span class="hud-value">${imageText}</span></div>
            `);
          }

        function formatNumber(value) {
            if (!Number.isFinite(value)) return "∞";
            return Number(value).toFixed(2);
        }
    });
};