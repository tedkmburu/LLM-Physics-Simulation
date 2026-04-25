window.PhysicsApp = window.PhysicsApp || {};

window.PhysicsApp.circuitCanonicalizer = {
    buildCanonical(componentExtraction = {}, connectivityExtraction = {}) {
        const componentIdMap = new Map();
        const terminalIdMap = new Map();
        const terminalOwner = new Map();
        const nodeIdMap = new Map();

        const rawComponents = Array.isArray(componentExtraction.components)
            ? componentExtraction.components
            : [];

        const rawNodes = Array.isArray(connectivityExtraction.nodes)
            ? connectivityExtraction.nodes
            : [];

        const rawBranches = Array.isArray(connectivityExtraction.branches)
            ? connectivityExtraction.branches
            : [];

        const rawWires = Array.isArray(connectivityExtraction.wires)
            ? connectivityExtraction.wires
            : [];

        const image = this.pickBestImage(
            componentExtraction.image,
            connectivityExtraction.image,
            window.PhysicsApp.state?.uploadedImageSize
        );

        const components = rawComponents.map((component, index) => {
            const originalComponentId = this.stringOrFallback(
                component.id,
                this.makeComponentId(component.type, index)
            );

            const componentId = this.normalizeId(
                originalComponentId,
                this.makeComponentId(component.type, index)
            );

            componentIdMap.set(originalComponentId, componentId);
            componentIdMap.set(componentId, componentId);

            return this.normalizeComponent(
                component,
                componentId,
                originalComponentId,
                terminalIdMap,
                terminalOwner
            );
        });

        const nodes = rawNodes.map((node, index) => {
            const originalNodeId = this.stringOrFallback(node.id, `N${index + 1}`);
            const nodeId = this.normalizeId(originalNodeId, `N${index + 1}`);

            nodeIdMap.set(originalNodeId, nodeId);
            nodeIdMap.set(nodeId, nodeId);

            return {
                id: nodeId,
                terminal_ids: Array.isArray(node.terminal_ids)
                    ? node.terminal_ids.map((terminalId) =>
                        this.mapTerminalId(terminalId, terminalIdMap)
                    )
                    : [],
                position_px: this.pointOrDefault(node.position_px, [120 + index * 60, 120]),
                is_ground: Boolean(node.is_ground),
                confidence: this.numberOrNull(node.confidence)
            };
        });

        const branches = rawBranches.map((branch, index) => {
            const branchId = this.normalizeId(branch.id, `B${index + 1}`);

            const componentId = this.mapComponentId(
                branch.component_id,
                componentIdMap
            );

            const fromTerminal = this.mapTerminalId(
                branch.from_terminal,
                terminalIdMap
            );

            const toTerminal = this.mapTerminalId(
                branch.to_terminal,
                terminalIdMap
            );

            const fromNode = this.mapNodeId(branch.from_node, nodeIdMap);
            const toNode = this.mapNodeId(branch.to_node, nodeIdMap);

            const component = components.find((candidate) => {
                return candidate.id === componentId;
            });

            return {
                id: branchId,
                component_id: componentId,
                from_terminal: fromTerminal,
                to_terminal: toTerminal,
                from_node: fromNode,
                to_node: toNode,
                role: this.normalizeBranchRole(branch.role, component?.type),
                confidence: this.numberOrNull(branch.confidence),
                terminal_map: {
                    [fromTerminal]: fromNode,
                    [toTerminal]: toNode
                }
            };
        });

        const wires = rawWires.map((wire, index) => {
            return {
                id: this.normalizeId(wire.id, `W${index + 1}`),
                path_px: Array.isArray(wire.path_px)
                    ? wire.path_px.map((point) => this.pointOrDefault(point, [0, 0]))
                    : [],
                connected_terminal_ids: Array.isArray(wire.connected_terminal_ids)
                    ? wire.connected_terminal_ids.map((terminalId) =>
                        this.mapTerminalId(terminalId, terminalIdMap)
                    )
                    : [],
                node_id:
                    wire.node_id == null
                        ? null
                        : this.mapNodeId(wire.node_id, nodeIdMap),
                confidence: this.numberOrNull(wire.confidence)
            };
        });

        const ambiguities = [
            ...(Array.isArray(componentExtraction.ambiguities)
                ? componentExtraction.ambiguities
                : []),
            ...(Array.isArray(connectivityExtraction.ambiguities)
                ? connectivityExtraction.ambiguities
                : [])
        ].map((ambiguity, index) => this.normalizeAmbiguity(ambiguity, index));

        const measurements = Array.isArray(connectivityExtraction.measurements)
            ? connectivityExtraction.measurements.map((measurement, index) =>
                this.normalizeMeasurement(measurement, index)
            )
            : [];

        const canonical = {
            schema_version: "circuit_v1",
            diagram_type: "circuit",
            circuit_kind: "dc_resistive",

            image,

            coordinate_system: {
                origin: "top_left",
                x_axis: "right",
                y_axis: "down",
                units: "px"
            },

            components,
            nodes,
            branches,
            wires,
            measurements,

            defaults: {
                resistance_ohm: 100,
                bulb_resistance_ohm: 50,
                voltage_V: 9,
                current_A: 0.1
            },

            ambiguities,

            validity: {
                schema_valid: true,
                graph_valid: false,
                can_solve: false,
                status: "unchecked",
                errors: [],
                warnings: []
            },

            extraction_debug: {
                component_extraction: componentExtraction,
                connectivity_extraction: connectivityExtraction
            }
        };

        this.removeNonSolvingWireJunctions(canonical);
        this.ensureGroundNode(canonical);

        return canonical;
    },

    normalizeComponent(
        component,
        componentId,
        originalComponentId,
        terminalIdMap,
        terminalOwner
    ) {
        const type = this.normalizeComponentType(component.type);
        const bbox = this.bboxOrDefault(component.bbox_px);
        const rawTerminals = Array.isArray(component.terminals)
            ? component.terminals
            : [];

        const terminals = rawTerminals.map((terminal, index) => {
            const originalTerminalId = this.stringOrFallback(
                terminal.id,
                `${originalComponentId}.${index === 0 ? "a" : "b"}`
            );

            const terminalId = this.normalizeTerminalId(
                originalTerminalId,
                componentId,
                index
            );

            terminalIdMap.set(originalTerminalId, terminalId);
            terminalIdMap.set(terminalId, terminalId);
            terminalOwner.set(terminalId, componentId);

            return {
                id: terminalId,
                point_px: this.pointOrDefault(
                    terminal.point_px,
                    this.defaultTerminalPoint(bbox, index)
                ),
                side: this.normalizeSide(terminal.side),
                confidence: this.numberOrNull(terminal.confidence)
            };
        });

        const expected = this.expectedTerminalCount(type);

        while (terminals.length < expected) {
            const index = terminals.length;
            const terminalId = `${componentId}.${index === 0 ? "a" : "b"}`;

            terminals.push({
                id: terminalId,
                point_px: this.defaultTerminalPoint(bbox, index),
                side: "unknown",
                confidence: null
            });

            terminalIdMap.set(terminalId, terminalId);
            terminalOwner.set(terminalId, componentId);
        }

        return {
            id: componentId,
            type,
            label: component.label || componentId,
            value: this.normalizeValue(component.value, type),
            state: this.normalizeState(component.state, type),
            enabled: component.enabled !== false,
            polarity: this.normalizePolarity(
                component.polarity,
                terminalIdMap,
                terminals
            ),
            bbox_px: bbox,
            terminals,
            orientation: this.normalizeOrientation(component.orientation, bbox),
            confidence: this.numberOrNull(component.confidence)
        };
    },

    normalizePolarity(polarity, terminalIdMap, terminals) {
        return {
            positive_terminal: this.resolvePolarityReference(
                polarity?.positive_terminal,
                terminalIdMap,
                terminals
            ),
            negative_terminal: this.resolvePolarityReference(
                polarity?.negative_terminal,
                terminalIdMap,
                terminals
            )
        };
    },

    resolvePolarityReference(ref, terminalIdMap, terminals) {
        if (ref === null || ref === undefined || ref === "") {
            return null;
        }

        const raw = String(ref).trim();
        const lower = raw.toLowerCase();

        if (terminalIdMap.has(raw)) {
            return terminalIdMap.get(raw);
        }

        const exactTerminal = terminals.find((terminal) => {
            return terminal.id === raw;
        });

        if (exactTerminal) {
            return exactTerminal.id;
        }

        const sideTerminal = terminals.find((terminal) => {
            return String(terminal.side || "").toLowerCase() === lower;
        });

        if (sideTerminal) {
            return sideTerminal.id;
        }

        if (lower === "plus" || lower === "+" || lower === "positive") {
            const plusTerminal = terminals.find((terminal) => {
                return terminal.id.toLowerCase().includes("plus");
            });

            if (plusTerminal) return plusTerminal.id;
        }

        if (lower === "minus" || lower === "-" || lower === "negative") {
            const minusTerminal = terminals.find((terminal) => {
                return terminal.id.toLowerCase().includes("minus");
            });

            if (minusTerminal) return minusTerminal.id;
        }

        return this.mapTerminalId(raw, terminalIdMap);
    },

    normalizeValue(value, type) {
        const rawValue = value?.value;

        return {
            quantity: value?.quantity || this.defaultQuantity(type),
            value: rawValue === undefined ? null : rawValue,
            unit: value?.unit || this.defaultUnit(type),
            source:
                value?.source ||
                (rawValue === null || rawValue === undefined ? "unknown" : "visible"),
            confidence: this.numberOrNull(value?.confidence)
        };
    },

    normalizeAmbiguity(ambiguity, index) {
        return {
            kind: ambiguity?.kind || "unknown",
            message: ambiguity?.message || `Ambiguity ${index + 1}`,
            location_px: Array.isArray(ambiguity?.location_px)
                ? this.pointOrDefault(ambiguity.location_px, null)
                : null,
            severity: this.normalizeSeverity(ambiguity?.severity),
            confidence: this.numberOrNull(ambiguity?.confidence)
        };
    },

    normalizeMeasurement(measurement, index) {
        return {
            id: measurement?.id || `M${index + 1}`,
            kind: measurement?.kind || "unknown",
            target_id: measurement?.target_id ?? null,
            value: measurement?.value ?? null,
            unit: measurement?.unit ?? null,
            confidence: this.numberOrNull(measurement?.confidence)
        };
    },

    removeNonSolvingWireJunctions(circuit) {
        if (!circuit || !Array.isArray(circuit.components)) return;
      
        const branches = Array.isArray(circuit.branches) ? circuit.branches : [];
        const nodes = Array.isArray(circuit.nodes) ? circuit.nodes : [];
        const wires = Array.isArray(circuit.wires) ? circuit.wires : [];
      
        const branchComponentIds = new Set(
          branches.map((branch) => branch.component_id)
        );
      
        const junctionsToRemove = circuit.components.filter((component) => {
          if (component.type !== "wire_junction") return false;
      
          // If some future version intentionally makes a junction branch, keep it.
          // For normal circuit extraction, junctions should not be branches.
          if (branchComponentIds.has(component.id)) return false;
      
          return true;
        });
      
        if (junctionsToRemove.length === 0) return;
      
        const removedTerminalIds = new Set();
      
        for (const junction of junctionsToRemove) {
          const terminals = Array.isArray(junction.terminals)
            ? junction.terminals
            : [];
      
          for (const terminal of terminals) {
            if (terminal.id) {
              removedTerminalIds.add(terminal.id);
            }
          }
        }
      
        for (const node of nodes) {
          node.terminal_ids = (node.terminal_ids || []).filter((terminalId) => {
            return !removedTerminalIds.has(terminalId);
          });
        }
      
        for (const wire of wires) {
          wire.connected_terminal_ids = (wire.connected_terminal_ids || []).filter((terminalId) => {
            return !removedTerminalIds.has(terminalId);
          });
        }
      
        const removedComponentIds = new Set(
          junctionsToRemove.map((component) => component.id)
        );
      
        circuit.components = circuit.components.filter((component) => {
          return !removedComponentIds.has(component.id);
        });
      
        circuit.ambiguities = [
          ...(circuit.ambiguities || []),
          ...junctionsToRemove.map((component) => {
            return {
              kind: "junction_component_removed",
              message: `Removed ${component.id} as a component. Junction dots are represented by nodes instead.`,
              location_px: Array.isArray(component.bbox_px)
                ? [
                    component.bbox_px[0] + component.bbox_px[2] / 2,
                    component.bbox_px[1] + component.bbox_px[3] / 2
                  ]
                : null,
              severity: "info",
              confidence: component.confidence ?? null
            };
          })
        ];
      },

    ensureGroundNode(circuit) {
        if (!Array.isArray(circuit.nodes) || circuit.nodes.length === 0) return;

        if (circuit.nodes.some((node) => node.is_ground)) return;

        const voltageSource = circuit.components.find((component) => {
            return component.type === "voltage_source";
        });

        const negativeTerminal = voltageSource?.polarity?.negative_terminal;

        if (negativeTerminal) {
            const node = circuit.nodes.find((candidate) => {
                return candidate.terminal_ids.includes(negativeTerminal);
            });

            if (node) {
                node.is_ground = true;
                return;
            }
        }

        circuit.nodes[0].is_ground = true;
    },

    pickBestImage(...candidates) {
        let width = null;
        let height = null;

        for (const candidate of candidates) {
            if (!candidate) continue;

            if (width === null) {
                const w = this.positiveNumberOrNull(candidate.width_px);
                if (w !== null) width = w;
            }

            if (height === null) {
                const h = this.positiveNumberOrNull(candidate.height_px);
                if (h !== null) height = h;
            }
        }

        return {
            width_px: width || 800,
            height_px: height || 500
        };
    },

    expectedTerminalCount(type) {
        if (type === "wire_junction") return 1;
        return 2;
    },

    normalizeId(value, fallback) {
        const raw = this.stringOrFallback(value, fallback);

        const cleaned = raw
            .trim()
            .replace(/\s+/g, "_")
            .replace(/[^A-Za-z0-9_.:-]/g, "_");

        return cleaned || fallback;
    },

    normalizeTerminalId(value, componentId, index) {
        const suffixFallback = index === 0 ? "a" : "b";
        const raw = this.stringOrFallback(value, `${componentId}.${suffixFallback}`);
        const cleaned = this.normalizeId(raw, `${componentId}.${suffixFallback}`);

        if (cleaned.startsWith(`${componentId}.`)) {
            return cleaned;
        }

        if (!cleaned.includes(".")) {
            return `${componentId}.${cleaned}`;
        }

        const parts = cleaned.split(".");
        return `${componentId}.${parts[parts.length - 1] || suffixFallback}`;
    },

    mapComponentId(value, componentIdMap) {
        if (componentIdMap.has(value)) return componentIdMap.get(value);
        return this.normalizeId(value, value || "unknown_component");
    },

    mapTerminalId(value, terminalIdMap) {
        if (terminalIdMap.has(value)) return terminalIdMap.get(value);

        const normalized = this.normalizeId(value, value || "unknown_terminal");

        if (terminalIdMap.has(normalized)) {
            return terminalIdMap.get(normalized);
        }

        return normalized;
    },

    mapNodeId(value, nodeIdMap) {
        if (nodeIdMap.has(value)) return nodeIdMap.get(value);
        return this.normalizeId(value, value || "unknown_node");
    },

    normalizeComponentType(type) {
        const allowed = new Set([
            "resistor",
            "bulb",
            "voltage_source",
            "current_source",
            "switch",
            "ammeter",
            "voltmeter",
            "wire_junction",
            "unknown"
        ]);

        if (allowed.has(type)) return type;
        if (type === "battery" || type === "cell") return "voltage_source";
        if (type === "lamp" || type === "light_bulb") return "bulb";
        return "unknown";
    },

    normalizeBranchRole(role, componentType) {
        const allowed = new Set(["passive", "source", "switch", "meter", "unknown"]);
        if (allowed.has(role)) return role;

        if (componentType === "voltage_source" || componentType === "current_source") {
            return "source";
        }

        if (componentType === "switch") return "switch";
        if (componentType === "ammeter" || componentType === "voltmeter") return "meter";
        if (componentType === "unknown" || componentType === "wire_junction") return "unknown";

        return "passive";
    },

    normalizeState(state, type) {
        if (type !== "switch") return state ?? null;
        if (state === "open" || state === "closed") return state;
        return "unknown";
    },

    normalizeOrientation(orientation, bbox) {
        if (orientation === "horizontal" || orientation === "vertical") {
            return orientation;
        }

        const [, , w, h] = bbox;
        return w >= h ? "horizontal" : "vertical";
    },

    normalizeSide(side) {
        if (["left", "right", "top", "bottom", "unknown"].includes(side)) {
            return side;
        }

        return "unknown";
    },

    normalizeSeverity(severity) {
        if (["info", "needs_review", "warning", "error"].includes(severity)) {
            return severity;
        }

        return "needs_review";
    },

    defaultQuantity(type) {
        if (type === "resistor" || type === "bulb") return "resistance";
        if (type === "voltage_source") return "voltage";
        if (type === "current_source") return "current";
        return "unknown";
    },

    defaultUnit(type) {
        if (type === "resistor" || type === "bulb") return "ohm";
        if (type === "voltage_source") return "V";
        if (type === "current_source") return "A";
        return null;
    },

    makeComponentId(type, index) {
        const prefixByType = {
            resistor: "R",
            bulb: "L",
            voltage_source: "V",
            current_source: "I",
            switch: "S",
            ammeter: "A",
            voltmeter: "VM",
            wire_junction: "J",
            unknown: "X"
        };

        const prefix = prefixByType[type] || "C";
        return `${prefix}${index + 1}`;
    },

    bboxOrDefault(bbox) {
        if (
            Array.isArray(bbox) &&
            bbox.length >= 4 &&
            bbox.every((value) => Number.isFinite(Number(value)))
        ) {
            return bbox.slice(0, 4).map(Number);
        }

        return [100, 100, 80, 40];
    },

    pointOrDefault(point, fallback) {
        if (
            Array.isArray(point) &&
            point.length >= 2 &&
            Number.isFinite(Number(point[0])) &&
            Number.isFinite(Number(point[1]))
        ) {
            return [Number(point[0]), Number(point[1])];
        }

        return fallback;
    },

    defaultTerminalPoint(bbox, index) {
        const [x, y, w, h] = bbox;

        if (w >= h) {
            return index === 0
                ? [x, y + h / 2]
                : [x + w, y + h / 2];
        }

        return index === 0
            ? [x + w / 2, y]
            : [x + w / 2, y + h];
    },

    stringOrFallback(value, fallback) {
        if (typeof value === "string" && value.trim()) return value;
        return fallback;
    },

    numberOrDefault(value, fallback) {
        if (value === null || value === undefined || value === "") {
            return fallback;
        }

        const n = Number(value);
        return Number.isFinite(n) ? n : fallback;
    },

    positiveNumberOrNull(value) {
        if (value === null || value === undefined || value === "") {
            return null;
        }

        const n = Number(value);
        return Number.isFinite(n) && n > 0 ? n : null;
    },

    numberOrNull(value) {
        if (value === null || value === undefined || value === "") {
            return null;
        }

        const n = Number(value);
        return Number.isFinite(n) ? n : null;
    }
};