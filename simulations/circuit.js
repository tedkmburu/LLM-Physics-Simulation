window.PhysicsApp = window.PhysicsApp || {};
window.PhysicsApp.simulations = window.PhysicsApp.simulations || {};

window.PhysicsApp.simulations.runCircuit = function runCircuit(config) {
    const ui = window.PhysicsApp.ui;
    const state = window.PhysicsApp.state;

    const defaults = window.PhysicsApp.circuitDefaults;
    const solver = window.PhysicsApp.circuitSolver;

    let circuit = defaults.applyCircuitDefaults(config, {
        repairGraph: config.schema_version !== "circuit_v1"
    });
    let solution = solver.solve(circuit);
    let selectedComponentId = null;

    // Animation state for moving current dots.
    let currentDotTime = 0;

    const colors = {
        ink: [28, 36, 52],
        muted: [93, 107, 128],
        guide: [170, 181, 199],
        grid: [236, 240, 246],
        panel: [255, 255, 255],
        wire: [45, 55, 75],
        wireActive: [47, 91, 234],
        currentDot: [255, 210, 64],
        currentDotGlow: [255, 210, 64, 80],
        resistor: [216, 92, 52],
        source: [31, 132, 73],
        switchColor: [143, 82, 168],
        meter: [47, 91, 234],
        selected: [255, 188, 66],
        warning: [180, 110, 0],
        error: [170, 30, 45],
    };

    renderCircuitControls();

    state.currentP5 = new p5((p) => {
        let originalImg = null;
        let viewport = null;

        p.preload = () => {
            if (state.uploadedImageBase64) {
                originalImg = p.loadImage(state.uploadedImageBase64);
            }
        };

        p.setup = () => {
            const created = ui.createSimulationCanvas(p, {
                viewHeight: 640,
                padX: 420,
                padY: 240,
                extraRight: 520,
                extraBottom: 340
            });
        
            viewport = created.viewport;
        
            ui.setSimulationClickHandler((point) => {
                console.log("Circuit click point:", point);
                
                ui.withSimulationWorldSize(p, viewport, () => {
                    handleMousePressed(p, point.x, point.y);
                });
            });
        };

        p.draw = () => {
            if (!state.isPaused) {
                currentDotTime += 1 / 60;
            }
        
            ui.drawSimulationCanvasBackground(p, {
                background: [248, 250, 253],
                grid: colors.grid,
                spacing: 32
            });
        
            const previous = ui.beginSimulationWorld(p, viewport);
        
            try {
                drawOverlay(p, originalImg);
                drawCircuit(p);
            } finally {
                ui.endSimulationWorld(p, previous);
            }
        
            updateHud();
        };
    });

    function recompute() {
        circuit = normalizeCircuitVisuals(
            defaults.applyCircuitDefaults(circuit, {
                repairGraph: circuit.schema_version !== "circuit_v1"
            })
        );

        solution = solver.solve(circuit);

        // Keep the JSON textarea synchronized with slider/toggle edits.
        ui.setJSON(circuit);
    }

    function renderCircuitControls() {
        ui.els.controlsContainer.innerHTML = "";

        const selected = getSelectedComponent();

        if (!selected) {
            const box = document.createElement("div");
            box.className = "control-row";
            box.style.gridTemplateColumns = "1fr";
            box.innerHTML = `
        <div>
          <strong>Circuit controls</strong><br>
          <span style="color: var(--muted); font-size: 13px;">
            Click a resistor, battery, bulb, or switch to edit it.
          </span>
        </div>
      `;
            ui.els.controlsContainer.appendChild(box);
            return;
        }

        const title = document.createElement("div");
        title.className = "control-row";
        title.style.gridTemplateColumns = "1fr";
        title.innerHTML = `
      <div>
        <strong>${selected.label || selected.id}</strong>
        <span style="color: var(--muted); font-size: 13px;">
          ${selected.type}
        </span>
      </div>
    `;
        ui.els.controlsContainer.appendChild(title);

        if (selected.type === "resistor" || selected.type === "bulb") {
            ui.createCheckboxControl({
                id: `bulb_toggle_${selected.id}`,
                label: "Light bulb",
                checked: selected.type === "bulb",
                onChange: (checked) => {
                    updateComponentType(selected.id, checked ? "bulb" : "resistor");
                    renderCircuitControls();
                }
            });

            ui.createSliderControl({
                id: `resistance_${selected.id}`,
                label: selected.type === "bulb" ? "Bulb Ω" : "Resistance Ω",
                min: 1,
                max: 1000,
                step: 1,
                value: getComponentValue(selected, selected.type === "bulb" ? 50 : 100),
                onInput: (value) => {
                    updateComponentValue(selected.id, {
                        quantity: "resistance",
                        value,
                        unit: "ohm"
                    });
                }
            });
        }

        if (selected.type === "voltage_source") {
            ui.createSliderControl({
                id: `voltage_${selected.id}`,
                label: "Voltage V",
                min: 0,
                max: 24,
                step: 0.1,
                value: getComponentValue(selected, 9),
                onInput: (value) => {
                    updateComponentValue(selected.id, {
                        quantity: "voltage",
                        value,
                        unit: "V"
                    });
                }
            });

            ui.createCheckboxControl({
                id: `enabled_${selected.id}`,
                label: "Enabled",
                checked: selected.enabled !== false,
                onChange: (checked) => {
                    updateComponentEnabled(selected.id, checked);
                }
            });
        }

        if (selected.type === "switch") {
            ui.createCheckboxControl({
                id: `switch_${selected.id}`,
                label: "Closed",
                checked: selected.state !== "open",
                onChange: (checked) => {
                    updateSwitchState(selected.id, checked ? "closed" : "open");
                }
            });
        }

        const results = solution.branch_results[selected.id];

        if (results) {
            const readout = document.createElement("div");
            readout.className = "control-row";
            readout.style.gridTemplateColumns = "1fr";
            readout.innerHTML = `
        <div style="font-size: 13px; line-height: 1.5;">
          <strong>Results</strong><br>
          I = ${formatNumber(results.current_A)} A<br>
          V = ${formatNumber(results.voltage_V)} V<br>
          P = ${formatNumber(results.power_W)} W
        </div>
      `;
            ui.els.controlsContainer.appendChild(readout);
        }
    }

    function drawBackground(p) {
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

    function drawOverlay(p, originalImg) {
        if (!state.showOverlay || !originalImg) return;

        p.push();
        p.tint(255, 70);
        p.image(originalImg, 0, 0, p.width, p.height);
        p.noTint();
        p.pop();
    }

    function drawCircuit(p) {
        drawWires(p);
        drawCurrentDotsOnWires(p);

        for (const component of circuit.components) {
            drawComponent(p, component);
        }

        drawCurrentDotsOnComponents(p);
        drawCurrentArrows(p);
        drawDebugOverlay(p);
    }

    function drawWires(p) {
        p.push();

        p.stroke(...colors.wire);
        p.strokeWeight(3);
        p.noFill();

        for (const wire of circuit.wires) {
            if (!Array.isArray(wire.path_px) || wire.path_px.length < 2) continue;

            p.beginShape();
            for (const point of wire.path_px) {
                const scaled = scalePoint(p, point);
                p.vertex(scaled.x, scaled.y);
            }
            p.endShape();
        }

        p.pop();
    }

    function drawComponent(p, component) {
        const terminals = getScaledTerminals(p, component);
        const selected = component.id === selectedComponentId;

        if (selected) {
            drawSelectionBox(p, component);
        }

        if (component.type === "resistor") {
            drawResistor(p, component, terminals);
        } else if (component.type === "bulb") {
            drawBulb(p, component, terminals);
        } else if (component.type === "voltage_source") {
            drawVoltageSource(p, component, terminals);
        } else if (component.type === "switch") {
            drawSwitch(p, component, terminals);
        } else if (component.type === "ammeter") {
            drawMeter(p, component, terminals, "A");
        } else if (component.type === "voltmeter") {
            drawMeter(p, component, terminals, "V");
        } else if (component.type === "current_source") {
            drawCurrentSource(p, component, terminals);
        } else {
            drawUnknown(p, component, terminals);
        }

        drawComponentLabel(p, component);
    }

    function drawSelectionBox(p, component) {
        const [x, y, w, h] = scaleBbox(p, getComponentBbox(component));

        p.push();
        p.noFill();
        p.stroke(...colors.selected);
        p.strokeWeight(3);
        p.rect(x - 8, y - 8, w + 16, h + 16, 10);
        p.pop();
    }

    function drawResistor(p, component, terminals) {
        const a = terminals[0];
        const b = terminals[1];
        const axis = p5.Vector.sub(b, a);
        const length = axis.mag();

        if (length < 10) return;

        const unit = axis.copy().normalize();
        const normal = p.createVector(-unit.y, unit.x);

        const lead = Math.min(28, length * 0.22);
        const start = p5.Vector.add(a, unit.copy().mult(lead));
        const end = p5.Vector.sub(b, unit.copy().mult(lead));

        const zigCount = 7;
        const amp = 10;

        p.push();
        p.stroke(...colors.wire);
        p.strokeWeight(2.5);
        p.line(a.x, a.y, start.x, start.y);
        p.line(end.x, end.y, b.x, b.y);

        p.stroke(...colors.resistor);
        p.strokeWeight(2.5);
        p.noFill();
        p.beginShape();

        for (let i = 0; i <= zigCount; i++) {
            const t = i / zigCount;
            const base = p5.Vector.lerp(start, end, t);
            const offset = i === 0 || i === zigCount ? 0 : i % 2 === 0 ? amp : -amp;
            const point = p5.Vector.add(base, normal.copy().mult(offset));
            p.vertex(point.x, point.y);
        }

        p.endShape();
        p.pop();
    }

    function drawBulb(p, component, terminals) {
        const a = terminals[0];
        const b = terminals[1];
        const center = p5.Vector.lerp(a, b, 0.5);

        const result = solution.branch_results[component.id];

        const voltage = Math.abs(result?.voltage_V ?? 0);
        const resistance = Math.max(getComponentValue(component, 50), 1);

        // Brightness scales with voltage across the bulb.
        // The square relationship makes low voltages dim and high voltages visibly bright.
        const brightness = p.constrain((voltage * voltage) / (9 * 9), 0, 1);

        const axis = p5.Vector.sub(b, a);
        const unit = axis.copy().normalize();

        const leadLength = 30;
        const leftLeadEnd = p5.Vector.sub(center, unit.copy().mult(leadLength));
        const rightLeadEnd = p5.Vector.add(center, unit.copy().mult(leadLength));

        p.push();

        // Leads.
        p.stroke(...colors.wire);
        p.strokeWeight(2.5);
        p.line(a.x, a.y, leftLeadEnd.x, leftLeadEnd.y);
        p.line(rightLeadEnd.x, rightLeadEnd.y, b.x, b.y);

        // Glow behind bulb.
        if (brightness > 0.02) {
            p.noStroke();
            p.fill(255, 214, 64, 35 + brightness * 130);
            p.circle(center.x, center.y, 58 + brightness * 36);
        }

        // Glass.
        p.stroke(190, 142, 42);
        p.strokeWeight(2.4);
        p.fill(
            255,
            247 - brightness * 18,
            205 - brightness * 70
        );
        p.circle(center.x, center.y, 48);

        // Filament.
        p.stroke(120, 85, 34);
        p.strokeWeight(2);
        p.noFill();
        p.beginShape();
        p.vertex(center.x - 14, center.y + 3);
        p.vertex(center.x - 8, center.y - 6);
        p.vertex(center.x, center.y + 5);
        p.vertex(center.x + 8, center.y - 6);
        p.vertex(center.x + 14, center.y + 3);
        p.endShape();

        // Base contacts.
        p.stroke(...colors.wire);
        p.strokeWeight(2);
        p.line(leftLeadEnd.x, leftLeadEnd.y, center.x - 24, center.y);
        p.line(center.x + 24, center.y, rightLeadEnd.x, rightLeadEnd.y);

        // Small brightness label.
        p.noStroke();
        p.fill(...colors.muted);
        p.textAlign(p.CENTER, p.TOP);
        p.textSize(10);
        p.text(`${Math.round(brightness * 100)}% bright`, center.x, center.y + 30);

        p.pop();
    }

    function drawVoltageSource(p, component, terminals) {
        const terminalObjects = component.terminals || [];

        const positiveId = component.polarity?.positive_terminal;
        const negativeId = component.polarity?.negative_terminal;

        let positiveIndex = terminalObjects.findIndex((terminal) => {
            return terminal.id === positiveId;
        });

        let negativeIndex = terminalObjects.findIndex((terminal) => {
            return terminal.id === negativeId;
        });

        // Fallback if polarity was not extracted.
        if (positiveIndex < 0) positiveIndex = 1;
        if (negativeIndex < 0) negativeIndex = 0;

        const positiveTerminal = terminals[positiveIndex];
        const negativeTerminal = terminals[negativeIndex];

        if (!positiveTerminal || !negativeTerminal) return;

        const center = p5.Vector.lerp(negativeTerminal, positiveTerminal, 0.5);
        const axis = p5.Vector.sub(positiveTerminal, negativeTerminal);

        if (axis.mag() < 8) return;

        const unit = axis.copy().normalize();
        const normal = p.createVector(-unit.y, unit.x);

        const plateGap = 12;
        const longPlate = 34;
        const shortPlate = 18;

        // Long plate is positive. Short plate is negative.
        const positivePlate = p5.Vector.add(center, unit.copy().mult(plateGap));
        const negativePlate = p5.Vector.sub(center, unit.copy().mult(plateGap));

        p.push();

        // Leads from terminals into plates.
        p.stroke(...colors.wire);
        p.strokeWeight(2.5);
        p.line(
            negativeTerminal.x,
            negativeTerminal.y,
            negativePlate.x,
            negativePlate.y
        );
        p.line(
            positivePlate.x,
            positivePlate.y,
            positiveTerminal.x,
            positiveTerminal.y
        );

        // Battery plates.
        p.stroke(...colors.source);
        p.strokeWeight(3);

        // Positive long plate.
        p.line(
            positivePlate.x - normal.x * longPlate / 2,
            positivePlate.y - normal.y * longPlate / 2,
            positivePlate.x + normal.x * longPlate / 2,
            positivePlate.y + normal.y * longPlate / 2
        );

        // Negative short plate.
        p.line(
            negativePlate.x - normal.x * shortPlate / 2,
            negativePlate.y - normal.y * shortPlate / 2,
            negativePlate.x + normal.x * shortPlate / 2,
            negativePlate.y + normal.y * shortPlate / 2
        );

        // Polarity labels.
        p.noStroke();
        p.fill(...colors.source);
        p.textSize(13);
        p.textAlign(p.CENTER, p.CENTER);

        p.text(
            "+",
            positivePlate.x + normal.x * 22,
            positivePlate.y + normal.y * 22
        );

        p.text(
            "-",
            negativePlate.x - normal.x * 22,
            negativePlate.y - normal.y * 22
        );

        if (component.enabled === false) {
            p.stroke(...colors.muted);
            p.strokeWeight(3);
            p.line(center.x - 20, center.y - 20, center.x + 20, center.y + 20);
        }

        p.pop();
    }

    function drawSwitch(p, component, terminals) {
        const a = terminals[0];
        const b = terminals[1];
        const axis = p5.Vector.sub(b, a);
        const unit = axis.copy().normalize();
        const normal = p.createVector(-unit.y, unit.x);
        const open = component.state === "open";

        const contactA = p5.Vector.lerp(a, b, 0.35);
        const contactB = p5.Vector.lerp(a, b, 0.70);

        const bladeEnd = open
            ? p5.Vector.add(contactB, normal.copy().mult(-24))
            : contactB;

        p.push();

        p.stroke(...colors.wire);
        p.strokeWeight(2.5);
        p.line(a.x, a.y, contactA.x, contactA.y);
        p.line(contactB.x, contactB.y, b.x, b.y);

        p.fill(...colors.switchColor);
        p.noStroke();
        p.circle(contactA.x, contactA.y, 8);
        p.circle(contactB.x, contactB.y, 8);

        p.stroke(...colors.switchColor);
        p.strokeWeight(3);
        p.line(contactA.x, contactA.y, bladeEnd.x, bladeEnd.y);

        p.noStroke();
        p.fill(...colors.switchColor);
        p.textSize(12);
        p.textAlign(p.CENTER, p.CENTER);
        p.text(open ? "open" : "closed", p5.Vector.lerp(a, b, 0.5).x, p5.Vector.lerp(a, b, 0.5).y - 24);

        p.pop();
    }

    function drawMeter(p, component, terminals, label) {
        const geometry = getComponentGeometry(p, component);
        if (!geometry) return;

        const { a, b, center, unit } = geometry;
        const radius = 23;

        const leadAEnd = p5.Vector.sub(center, unit.copy().mult(radius));
        const leadBEnd = p5.Vector.add(center, unit.copy().mult(radius));

        p.push();

        p.stroke(...colors.wire);
        p.strokeWeight(2.5);
        p.line(a.x, a.y, leadAEnd.x, leadAEnd.y);
        p.line(leadBEnd.x, leadBEnd.y, b.x, b.y);

        p.stroke(...colors.meter);
        p.strokeWeight(2.5);
        p.fill(255);
        p.circle(center.x, center.y, 46);

        p.noStroke();
        p.fill(...colors.meter);
        p.textSize(18);
        p.textAlign(p.CENTER, p.CENTER);
        p.text(label, center.x, center.y);

        p.pop();
    }

    function drawCurrentSource(p, component, terminals) {
        const geometry = getComponentGeometry(p, component);
        if (!geometry) return;

        const { a, b, center, unit } = geometry;
        const radius = 22;

        const leadAEnd = p5.Vector.sub(center, unit.copy().mult(radius));
        const leadBEnd = p5.Vector.add(center, unit.copy().mult(radius));

        const arrowStart = p5.Vector.sub(center, unit.copy().mult(13));
        const arrowEnd = p5.Vector.add(center, unit.copy().mult(13));

        p.push();

        p.stroke(...colors.wire);
        p.strokeWeight(2.5);
        p.line(a.x, a.y, leadAEnd.x, leadAEnd.y);
        p.line(leadBEnd.x, leadBEnd.y, b.x, b.y);

        p.stroke(...colors.source);
        p.strokeWeight(2.5);
        p.fill(255);
        p.circle(center.x, center.y, 44);

        drawArrow(p, arrowStart, arrowEnd, "", colors.source);

        p.pop();
    }

    function drawUnknown(p, component, terminals) {
        const a = terminals[0];
        const b = terminals[1];
        const center = p5.Vector.lerp(a, b, 0.5);

        p.push();

        p.stroke(...colors.muted);
        p.strokeWeight(2);
        p.line(a.x, a.y, b.x, b.y);

        p.fill(255);
        p.stroke(...colors.muted);
        p.rectMode(p.CENTER);
        p.rect(center.x, center.y, 42, 30, 6);

        p.noStroke();
        p.fill(...colors.muted);
        p.textAlign(p.CENTER, p.CENTER);
        p.text("?", center.x, center.y);

        p.pop();
    }

    function drawComponentLabel(p, component) {
        const geometry = getComponentGeometry(p, component);
        const result = solution.branch_results[component.id];

        if (!geometry) return;

        const { center, normal } = geometry;
        const labelPoint = p5.Vector.add(center, normal.copy().mult(-34));
        const resultPoint = p5.Vector.add(center, normal.copy().mult(42));

        p.push();

        p.noStroke();
        p.fill(...colors.ink);
        p.textSize(12);
        p.textAlign(p.CENTER, p.BOTTOM);

        const displayLabel =
            component.type === "bulb"
                ? `${component.label || component.id} bulb`
                : component.label || component.id;

        p.text(displayLabel, labelPoint.x, labelPoint.y);

        if (result) {
            p.fill(...colors.muted);
            p.textAlign(p.CENTER, p.TOP);
            p.textSize(11);

            const line1 = `I=${formatNumber(result.current_A)} A`;
            const line2 = `V=${formatNumber(result.voltage_V)} V`;
            const line3 = `P=${formatNumber(result.power_W)} W`;

            p.text(line1, resultPoint.x, resultPoint.y);
            p.text(line2, resultPoint.x, resultPoint.y + 14);
            p.text(line3, resultPoint.x, resultPoint.y + 28);
        }

        p.pop();
    }

    function drawCurrentArrows(p) {
        for (const branch of circuit.branches) {
            const component = getComponent(branch.component_id);
            const result = solution.branch_results[branch.component_id];

            if (!component || !result) continue;
            if (Math.abs(result.current_A) < 1e-6) continue;
            if (component.type === "voltmeter") continue;

            const terminals = getScaledTerminals(p, component);
            let start = terminals[0];
            let end = terminals[1];

            if (result.current_A < 0) {
                const temp = start;
                start = end;
                end = temp;
            }

            const mid = p5.Vector.lerp(start, end, 0.5);
            const direction = p5.Vector.sub(end, start).normalize();
            const arrowStart = p5.Vector.sub(mid, direction.copy().mult(18));
            const arrowEnd = p5.Vector.add(mid, direction.copy().mult(18));

            drawArrow(p, arrowStart, arrowEnd, "", colors.wireActive);
        }
    }

    function drawCurrentDotsOnWires(p) {
        if (!solution.ok) return;

        for (const wire of circuit.wires) {
            if (!Array.isArray(wire.path_px) || wire.path_px.length < 2) continue;

            const current = estimateWireCurrent(wire);
            if (Math.abs(current) < 1e-6) continue;

            const scaledPath = wire.path_px.map((point) => scalePoint(p, point));

            const direction = current >= 0 ? 1 : -1;
            drawMovingDotsAlongPath(p, scaledPath, current, direction);
        }
    }

    function drawCurrentDotsOnComponents(p) {
        if (!solution.ok) return;

        for (const branch of circuit.branches) {
            const component = getComponent(branch.component_id);
            const result = solution.branch_results[branch.component_id];

            if (!component || !result) continue;
            if (Math.abs(result.current_A) < 1e-6) continue;
            if (component.type === "voltmeter") continue;
            if (component.type === "switch" && component.state === "open") continue;

            const terminals = getScaledTerminals(p, component);
            if (terminals.length < 2) continue;

            let path = [terminals[0], terminals[1]];

            if (result.current_A < 0) {
                path = [terminals[1], terminals[0]];
            }

            drawMovingDotsAlongPath(p, path, result.current_A, 1);
        }
    }

    function drawMovingDotsAlongPath(p, path, current, direction = 1) {
        const totalLength = getPathLength(path);
        if (totalLength < 8) return;

        const absCurrent = Math.abs(current);

        // Visual speed is scaled so normal classroom values are visible.
        const speed = p.constrain(absCurrent * 180, 25, 170);
        const spacing = 34;

        const offset = (currentDotTime * speed * direction) % spacing;

        for (let distance = offset; distance < totalLength; distance += spacing) {
            const point = pointAlongPath(path, distance);
            if (!point) continue;

            p.push();

            // Glow.
            p.noStroke();
            p.fill(...colors.currentDotGlow);
            p.circle(point.x, point.y, 14);

            // Dot.
            p.fill(...colors.currentDot);
            p.circle(point.x, point.y, 7);

            p.pop();
        }
    }

    function getPathLength(path) {
        let total = 0;

        for (let i = 0; i < path.length - 1; i++) {
            total += p5.Vector.dist(path[i], path[i + 1]);
        }

        return total;
    }

    function pointAlongPath(path, distance) {
        let remaining = distance;

        for (let i = 0; i < path.length - 1; i++) {
            const start = path[i];
            const end = path[i + 1];
            const segmentLength = p5.Vector.dist(start, end);

            if (segmentLength <= 0) continue;

            if (remaining <= segmentLength) {
                const t = remaining / segmentLength;
                return p5.Vector.lerp(start, end, t);
            }

            remaining -= segmentLength;
        }

        return path[path.length - 1];
    }

    function estimateWireCurrent(wire) {
        if (!Array.isArray(wire.connected_terminal_ids)) return 0;

        const connectedComponents = [];

        for (const terminalId of wire.connected_terminal_ids) {
            const component = findComponentByTerminalId(terminalId);
            if (!component) continue;

            const result = solution.branch_results[component.id];
            if (!result) continue;

            connectedComponents.push({
                component,
                current: result.current_A
            });
        }

        if (connectedComponents.length === 0) return 0;

        // Use the largest nearby branch current as a visual approximation.
        // This is enough for animation; the solver values remain authoritative.
        connectedComponents.sort((a, b) => Math.abs(b.current) - Math.abs(a.current));

        return connectedComponents[0].current;
    }

    function findComponentByTerminalId(terminalId) {
        return circuit.components.find((component) => {
            return component.terminals?.some((terminal) => terminal.id === terminalId);
        });
    }

    function updateHud() {
        const status = solution?.ok ? "solved" : "not solved";
        const nodeCount = Array.isArray(circuit.nodes) ? circuit.nodes.length : 0;
        const branchCount = Array.isArray(circuit.branches) ? circuit.branches.length : 0;
        const componentCount = Array.isArray(circuit.components) ? circuit.components.length : 0;
    
        const messages = Array.isArray(solution?.messages)
            ? solution.messages.slice(0, 2)
            : [];
    
        const selected = getSelectedComponent();
    
        const selectedText = selected
            ? `${selected.label || selected.id} (${selected.type})`
            : "none";
    
        ui.setSimulationHud(`
            <strong>Circuit</strong>
            <div class="hud-row"><span>status</span><span class="hud-value">${status}</span></div>
            <div class="hud-row"><span>components</span><span class="hud-value">${componentCount}</span></div>
            <div class="hud-row"><span>nodes</span><span class="hud-value">${nodeCount}</span></div>
            <div class="hud-row"><span>branches</span><span class="hud-value">${branchCount}</span></div>
            <div class="hud-row"><span>selected</span><span class="hud-value">${selectedText}</span></div>
            ${
                messages.length
                    ? `<div style="margin-top: 6px;">${messages.map((m) => `<div>${m}</div>`).join("")}</div>`
                    : ""
            }
        `);
    }

    function drawArrow(p, start, end, label, color) {
        const length = p5.Vector.dist(start, end);
        if (length < 8) return;

        p.push();

        p.stroke(...color);
        p.strokeWeight(2.4);
        p.fill(...color);
        p.line(start.x, start.y, end.x, end.y);

        const angle = Math.atan2(end.y - start.y, end.x - start.x);

        p.push();
        p.translate(end.x, end.y);
        p.rotate(angle);
        p.triangle(0, 0, -8, 4.5, -8, -4.5);
        p.pop();

        if (label) {
            p.noStroke();
            p.textSize(12);
            p.textAlign(p.LEFT, p.CENTER);
            p.text(label, end.x + 8, end.y - 8);
        }

        p.pop();
    }

    function handleMousePressed(p, mouseX = p.mouseX, mouseY = p.mouseY) {
        const clicked = findClickedComponent(mouseX, mouseY);

        if (!clicked) {
            selectedComponentId = null;
            renderCircuitControls();
            return;
        }

        selectedComponentId = clicked.id;

        if (clicked.type === "switch") {
            updateSwitchState(
                clicked.id,
                clicked.state === "open" ? "closed" : "open"
            );
        }

        renderCircuitControls();
    }

    function findClickedComponent(mouseX, mouseY) {
        for (let i = circuit.components.length - 1; i >= 0; i--) {
            const component = circuit.components[i];
            const [x, y, w, h] = scaleBboxFromNumbers(getComponentBbox(component));

            if (
                mouseX >= x - 12 &&
                mouseX <= x + w + 12 &&
                mouseY >= y - 12 &&
                mouseY <= y + h + 12
            ) {
                return component;
            }
        }

        return null;
    }

    function getSelectedComponent() {
        if (!selectedComponentId) return null;
        return getComponent(selectedComponentId);
    }

    function getComponent(componentId) {
        return circuit.components.find((component) => component.id === componentId);
    }

    function getComponentValue(component, fallback) {
        const raw = component?.value?.value;
        if (raw === null || raw === undefined || raw === "") return fallback;
        const n = Number(raw);
        return Number.isFinite(n) ? n : fallback;
    }

    function getScaledTerminals(p, component) {
        const terminals = Array.isArray(component.terminals)
            ? component.terminals
            : [];

        return terminals.map((terminal) => {
            return scalePoint(p, terminal.point_px);
        });
    }

    function scalePoint(p, point) {
        const t = getCircuitTransform(p);

        return p.createVector(
            t.offsetX + Number(point[0]) * t.scale,
            t.offsetY + Number(point[1]) * t.scale
        );
    }

    function scaleBbox(p, bbox) {
        const t = getCircuitTransform(p);

        return [
            t.offsetX + Number(bbox[0]) * t.scale,
            t.offsetY + Number(bbox[1]) * t.scale,
            Number(bbox[2]) * t.scale,
            Number(bbox[3]) * t.scale
        ];
    }

    function scaleBboxFromNumbers(bbox) {
        const p = state.currentP5;
        const t = getCircuitTransform(p);

        return [
            t.offsetX + Number(bbox[0]) * t.scale,
            t.offsetY + Number(bbox[1]) * t.scale,
            Number(bbox[2]) * t.scale,
            Number(bbox[3]) * t.scale
        ];
    }

    function getCircuitTransform(p) {
        const bounds = getCircuitDrawingBounds();

        const topReserved = 170;
        const marginX = 42;
        const marginBottom = 42;

        const availableWidth = Math.max(200, p.width - marginX * 2);
        const availableHeight = Math.max(200, p.height - topReserved - marginBottom);

        const rawWidth = Math.max(1, bounds.maxX - bounds.minX);
        const rawHeight = Math.max(1, bounds.maxY - bounds.minY);

        let scale = Math.min(
            availableWidth / rawWidth,
            availableHeight / rawHeight
        );

        scale = Math.max(0.6, Math.min(scale, 2.25));

        const drawnWidth = rawWidth * scale;
        const drawnHeight = rawHeight * scale;

        const offsetX =
            marginX +
            (availableWidth - drawnWidth) / 2 -
            bounds.minX * scale;

        const offsetY =
            topReserved +
            (availableHeight - drawnHeight) / 2 -
            bounds.minY * scale;

        return {
            scale,
            offsetX,
            offsetY
        };
    }

    function getCircuitDrawingBounds() {
        const xs = [];
        const ys = [];

        function addPoint(point) {
            if (!Array.isArray(point) || point.length < 2) return;

            const x = Number(point[0]);
            const y = Number(point[1]);

            if (!Number.isFinite(x) || !Number.isFinite(y)) return;

            xs.push(x);
            ys.push(y);
        }

        function addBbox(bbox) {
            if (!Array.isArray(bbox) || bbox.length < 4) return;

            const x = Number(bbox[0]);
            const y = Number(bbox[1]);
            const w = Number(bbox[2]);
            const h = Number(bbox[3]);

            if (
                !Number.isFinite(x) ||
                !Number.isFinite(y) ||
                !Number.isFinite(w) ||
                !Number.isFinite(h)
            ) {
                return;
            }

            xs.push(x, x + w);
            ys.push(y, y + h);
        }

        for (const component of circuit.components || []) {
            addBbox(component.bbox_px);

            for (const terminal of component.terminals || []) {
                addPoint(terminal.point_px);
            }
        }

        for (const wire of circuit.wires || []) {
            for (const point of wire.path_px || []) {
                addPoint(point);
            }
        }

        for (const node of circuit.nodes || []) {
            addPoint(node.position_px);
        }

        if (xs.length === 0 || ys.length === 0) {
            return {
                minX: 0,
                minY: 0,
                maxX: 800,
                maxY: 500
            };
        }

        const padding = 28;

        return {
            minX: Math.min(...xs) - padding,
            minY: Math.min(...ys) - padding,
            maxX: Math.max(...xs) + padding,
            maxY: Math.max(...ys) + padding
        };
    }

    function normalizeCircuitVisuals(circuitConfig) {
        if (!circuitConfig || !Array.isArray(circuitConfig.components)) {
            return circuitConfig;
        }

        for (const component of circuitConfig.components) {
            component.bbox_px = normalizeComponentBbox(component);
        }

        return circuitConfig;
    }

    function normalizeComponentBbox(component) {
        const bbox = Array.isArray(component.bbox_px)
            ? component.bbox_px.map(Number)
            : [100, 100, 80, 40];

        const terminals = Array.isArray(component.terminals) ? component.terminals : [];

        if (terminals.length < 2) {
            return bbox;
        }

        const p0 = terminals[0].point_px;
        const p1 = terminals[1].point_px;

        if (!isPointUsable(p0) || !isPointUsable(p1)) {
            return bbox;
        }

        const x0 = Number(p0[0]);
        const y0 = Number(p0[1]);
        const x1 = Number(p1[0]);
        const y1 = Number(p1[1]);

        const dx = x1 - x0;
        const dy = y1 - y0;
        const terminalDistance = Math.sqrt(dx * dx + dy * dy);

        if (!Number.isFinite(terminalDistance) || terminalDistance < 8) {
            return bbox;
        }

        const centerX = (x0 + x1) / 2;
        const centerY = (y0 + y1) / 2;

        let [x, y, w, h] = bbox;

        const horizontal = Math.abs(dx) >= Math.abs(dy);

        if (horizontal) {
            if (w > terminalDistance * 1.8) {
                w = Math.max(44, terminalDistance * 1.25);
            }

            if (h > 90) {
                h = 70;
            }

            w = Math.max(w, 44);
            h = Math.max(h, 36);
        } else {
            if (h > terminalDistance * 1.8) {
                h = Math.max(44, terminalDistance * 1.25);
            }

            if (w > 90) {
                w = 70;
            }

            w = Math.max(w, 36);
            h = Math.max(h, 44);
        }

        x = centerX - w / 2;
        y = centerY - h / 2;

        return [
            Math.round(x),
            Math.round(y),
            Math.round(w),
            Math.round(h)
        ];
    }

    function getComponentBbox(component) {
        return Array.isArray(component.bbox_px)
            ? component.bbox_px
            : [100, 100, 80, 40];
    }

    function getComponentGeometry(p, component) {
        const terminals = getScaledTerminals(p, component);

        if (terminals.length >= 2) {
            const a = terminals[0];
            const b = terminals[1];
            const axis = p5.Vector.sub(b, a);
            const length = axis.mag();

            if (length >= 8) {
                const unit = axis.copy().normalize();
                const normal = p.createVector(-unit.y, unit.x);
                const center = p5.Vector.lerp(a, b, 0.5);

                return {
                    a,
                    b,
                    center,
                    axis,
                    unit,
                    normal,
                    length,
                    angle: Math.atan2(axis.y, axis.x)
                };
            }
        }

        const [x, y, w, h] = scaleBbox(p, getComponentBbox(component));
        const center = p.createVector(x + w / 2, y + h / 2);
        const a = p.createVector(x, y + h / 2);
        const b = p.createVector(x + w, y + h / 2);
        const axis = p5.Vector.sub(b, a);
        const unit = axis.copy().normalize();
        const normal = p.createVector(-unit.y, unit.x);

        return {
            a,
            b,
            center,
            axis,
            unit,
            normal,
            length: axis.mag(),
            angle: 0
        };
    }

    function drawDebugOverlay(p) {
        if (isDebugChecked("debugWirePathsCheckbox")) {
            drawDebugWirePaths(p);
        }

        if (isDebugChecked("debugComponentBoxesCheckbox")) {
            drawDebugComponentBoxes(p);
        }

        if (isDebugChecked("debugTerminalsCheckbox")) {
            drawDebugTerminals(p);
        }

        if (isDebugChecked("debugNodesCheckbox")) {
            drawDebugNodes(p);
        }

        if (isDebugChecked("debugBranchesCheckbox")) {
            drawDebugBranches(p);
        }
    }

    function drawDebugComponentBoxes(p) {
        p.push();
        p.noFill();
        p.stroke(...colors.selected);
        p.strokeWeight(1.5);

        for (const component of circuit.components) {
            const [x, y, w, h] = scaleBbox(p, getComponentBbox(component));
            p.rect(x, y, w, h, 6);

            p.noStroke();
            p.fill(...colors.selected);
            p.textSize(10);
            p.textAlign(p.LEFT, p.BOTTOM);
            p.text(component.id, x, y - 3);

            p.noFill();
            p.stroke(...colors.selected);
        }

        p.pop();
    }

    function drawDebugTerminals(p) {
        p.push();

        for (const component of circuit.components) {
            const terminals = Array.isArray(component.terminals) ? component.terminals : [];

            for (const terminal of terminals) {
                if (!isPointUsable(terminal.point_px)) continue;

                const point = scalePoint(p, terminal.point_px);

                p.noStroke();
                p.fill(...colors.currentDot);
                p.circle(point.x, point.y, 8);

                p.fill(...colors.ink);
                p.textSize(10);
                p.textAlign(p.LEFT, p.CENTER);
                p.text(terminal.id, point.x + 7, point.y);
            }
        }

        p.pop();
    }

    function drawDebugNodes(p) {
        p.push();

        for (const node of circuit.nodes) {
            if (!isPointUsable(node.position_px)) continue;

            const point = scalePoint(p, node.position_px);

            p.noStroke();
            p.fill(node.is_ground ? colors.source[0] : colors.meter[0],
                node.is_ground ? colors.source[1] : colors.meter[1],
                node.is_ground ? colors.source[2] : colors.meter[2]);

            p.circle(point.x, point.y, 12);

            p.fill(...colors.ink);
            p.textSize(11);
            p.textAlign(p.LEFT, p.CENTER);
            p.text(node.is_ground ? `${node.id} GND` : node.id, point.x + 9, point.y);
        }

        p.pop();
    }

    function drawDebugBranches(p) {
        p.push();

        p.stroke(...colors.warning);
        p.strokeWeight(1.5);
        p.drawingContext.setLineDash([6, 5]);
        p.noFill();

        for (const branch of circuit.branches) {
            const fromNode = getNode(branch.from_node);
            const toNode = getNode(branch.to_node);

            if (!fromNode || !toNode) continue;
            if (!isPointUsable(fromNode.position_px) || !isPointUsable(toNode.position_px)) continue;

            const a = scalePoint(p, fromNode.position_px);
            const b = scalePoint(p, toNode.position_px);
            const mid = p5.Vector.lerp(a, b, 0.5);

            p.line(a.x, a.y, b.x, b.y);

            p.drawingContext.setLineDash([]);

            p.noStroke();
            p.fill(...colors.warning);
            p.textSize(10);
            p.textAlign(p.CENTER, p.CENTER);
            p.text(branch.id || branch.component_id, mid.x, mid.y - 10);

            p.stroke(...colors.warning);
            p.drawingContext.setLineDash([6, 5]);
        }

        p.drawingContext.setLineDash([]);
        p.pop();
    }

    function drawDebugWirePaths(p) {
        p.push();

        p.stroke(...colors.selected);
        p.strokeWeight(1.5);
        p.drawingContext.setLineDash([4, 5]);
        p.noFill();

        for (const wire of circuit.wires) {
            if (!Array.isArray(wire.path_px) || wire.path_px.length < 2) continue;

            const scaledPath = wire.path_px
                .filter((point) => isPointUsable(point))
                .map((point) => scalePoint(p, point));

            if (scaledPath.length < 2) continue;

            p.beginShape();
            for (const point of scaledPath) {
                p.vertex(point.x, point.y);
            }
            p.endShape();

            const labelPoint = scaledPath[Math.floor(scaledPath.length / 2)];

            p.drawingContext.setLineDash([]);
            p.noStroke();
            p.fill(...colors.selected);
            p.textSize(10);
            p.textAlign(p.CENTER, p.BOTTOM);
            p.text(wire.id || "wire", labelPoint.x, labelPoint.y - 4);

            p.stroke(...colors.selected);
            p.drawingContext.setLineDash([4, 5]);
        }

        p.drawingContext.setLineDash([]);
        p.pop();
    }

    function isDebugChecked(id) {
        const el = document.getElementById(id);
        return Boolean(el && el.checked);
    }

    function getNode(nodeId) {
        return circuit.nodes.find((node) => node.id === nodeId);
    }

    function isPointUsable(point) {
        return (
            Array.isArray(point) &&
            point.length >= 2 &&
            Number.isFinite(Number(point[0])) &&
            Number.isFinite(Number(point[1]))
        );
    }

    function formatNumber(value) {
        if (!Number.isFinite(value)) return "0";

        const abs = Math.abs(value);

        if (abs >= 100) return value.toFixed(0);
        if (abs >= 10) return value.toFixed(1);
        if (abs >= 1) return value.toFixed(2);
        if (abs >= 0.1) return value.toFixed(3);
        if (abs >= 0.01) return value.toFixed(3);
        if (abs >= 0.001) return `${(value * 1000).toFixed(2)} m`;
        if (abs >= 0.000001) return `${(value * 1e6).toFixed(2)} µ`;
        return value.toExponential(2);
    }

    function updateComponentValue(componentId, valueObject) {
        const component = getComponent(componentId);
        if (!component) return;

        component.value = valueObject;
        recompute();
    }

    function updateComponentEnabled(componentId, enabled) {
        const component = getComponent(componentId);
        if (!component) return;

        component.enabled = enabled;
        recompute();
    }

    function updateSwitchState(componentId, state) {
        const component = getComponent(componentId);
        if (!component) return;

        component.state = state;
        recompute();
    }

    function updateComponentType(componentId, newType) {
        const component = getComponent(componentId);
        if (!component) return;

        if (newType !== "resistor" && newType !== "bulb") return;

        const currentValue = getComponentValue(
            component,
            newType === "bulb" ? 50 : 100
        );

        component.type = newType;
        component.value = {
            quantity: "resistance",
            value: currentValue,
            unit: "ohm"
        };

        recompute();
    }
};