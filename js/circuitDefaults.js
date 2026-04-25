window.PhysicsApp = window.PhysicsApp || {};

window.PhysicsApp.circuitDefaults = {
  applyCircuitDefaults(config, options = {}) {
    const repairGraph = options.repairGraph !== false;
    const normalized = {
      schema_version: config.schema_version || null,
      diagram_type: "circuit",
      circuit_kind: config.circuit_kind || "dc_resistive",
      coordinate_system: config.coordinate_system || {
        origin: "top_left",
        x_axis: "right",
        y_axis: "down",
        units: "px"
      },
      image: {
        width_px: this.numberOrDefault(config.image?.width_px, 800),
        height_px: this.numberOrDefault(config.image?.height_px, 500)
      },
      components: Array.isArray(config.components) ? config.components : [],
      wires: Array.isArray(config.wires) ? config.wires : [],
      nodes: Array.isArray(config.nodes) ? config.nodes : [],
      branches: Array.isArray(config.branches) ? config.branches : [],
      measurements: Array.isArray(config.measurements) ? config.measurements : [],
      ambiguities: Array.isArray(config.ambiguities) ? config.ambiguities : [],
      defaults: {
        resistance_ohm: this.numberOrDefault(config.defaults?.resistance_ohm, 100),
        bulb_resistance_ohm: this.numberOrDefault(config.defaults?.bulb_resistance_ohm, 50),
        voltage_V: this.numberOrDefault(config.defaults?.voltage_V, 9),
        current_A: this.numberOrDefault(config.defaults?.current_A, 0.1)
      },
      validity: {
        status: "unchecked",
        can_simulate: false,
        messages: []
      },
      extraction_debug: config.extraction_debug || null
    };

    normalized.components = normalized.components.map((component, index) => {
      return this.normalizeComponent(component, index, normalized.defaults);
    });

    normalized.nodes = normalized.nodes.map((node, index) => {
      return this.normalizeNode(node, index);
    });

    normalized.wires = normalized.wires.map((wire, index) => {
      return this.normalizeWire(wire, index);
    });

    normalized.branches = normalized.branches.map((branch) => {
      return this.normalizeBranch(branch);
    });

    if (repairGraph) {
      this.ensureGroundNode(normalized);
      this.ensureBranchesForSimpleComponents(normalized);
      this.ensureNodesForLooseBranches(normalized);
    }

    const validation = window.PhysicsApp.circuitValidator
      ? window.PhysicsApp.circuitValidator.validate(normalized)
      : {
        status: "unchecked",
        can_simulate: false,
        errors: [],
        warnings: ["Circuit validator not loaded."]
      };

    normalized.validity = {
      status: validation.status,
      can_simulate: validation.can_simulate,
      messages: [...validation.errors, ...validation.warnings]
    };

    return normalized;
  },

  normalizeComponent(component, index, defaults) {
    const type = this.normalizeType(component.type);
    const id = component.id || this.makeComponentId(type, index);
    const bbox = this.bboxOrDefault(component.bbox_px, index);

    const normalized = {
      id,
      type,
      label: component.label || id,
      value: this.normalizeValue(component.value, type, defaults),
      state: this.normalizeState(component.state, type),
      enabled: component.enabled !== false,
      polarity: component.polarity || {
        positive_terminal: null,
        negative_terminal: null
      },
      bbox_px: bbox,
      terminals: Array.isArray(component.terminals) ? component.terminals : [],
      orientation: component.orientation || this.inferOrientation(bbox)
    };

    normalized.terminals = this.normalizeTerminals(normalized);

    if (normalized.type === "voltage_source") {
      const positive =
        component.polarity?.positive_terminal ||
        normalized.terminals[0]?.id ||
        null;

      const negative =
        component.polarity?.negative_terminal ||
        normalized.terminals[1]?.id ||
        null;

      normalized.polarity = {
        positive_terminal: positive,
        negative_terminal: negative
      };
    }

    return normalized;
  },

  normalizeType(type) {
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

    if (type === "battery") return "voltage_source";
    if (type === "cell") return "voltage_source";
    if (type === "lamp") return "bulb";

    return "unknown";
  },

  normalizeValue(value, type, defaults) {
    if (value && typeof value === "object") {
      return {
        quantity: value.quantity || this.defaultQuantity(type),
        value: value.value === undefined ? null : value.value,
        unit: value.unit || this.defaultUnit(type),
        source:
          value.source ||
          (value.value === null || value.value === undefined
            ? "unknown"
            : "visible"),
        confidence:
          value.confidence === undefined || value.confidence === null
            ? null
            : Number(value.confidence)
      };
    }

    if (type === "resistor") {
      return {
        quantity: "resistance",
        value: defaults.resistance_ohm,
        unit: "ohm",
        source: "defaulted",
        confidence: null
      };
    }

    if (type === "bulb") {
      return {
        quantity: "resistance",
        value: defaults.bulb_resistance_ohm,
        unit: "ohm",
        source: "defaulted",
        confidence: null
      };
    }

    if (type === "voltage_source") {
      return {
        quantity: "voltage",
        value: defaults.voltage_V,
        unit: "V",
        source: "defaulted",
        confidence: null
      };
    }

    if (type === "current_source") {
      return {
        quantity: "current",
        value: defaults.current_A,
        unit: "A",
        source: "defaulted",
        confidence: null
      };
    }

    return {
      quantity: this.defaultQuantity(type),
      value: null,
      unit: this.defaultUnit(type),
      source: "unknown",
      confidence: null
    };
  },

  defaultQuantity(type) {
    if (type === "resistor" || type === "bulb") return "resistance";
    if (type === "voltage_source") return "voltage";
    if (type === "current_source") return "current";
    return null;
  },

  defaultUnit(type) {
    if (type === "resistor" || type === "bulb") return "ohm";
    if (type === "voltage_source") return "V";
    if (type === "current_source") return "A";
    return null;
  },

  normalizeState(state, type) {
    if (type !== "switch") return state ?? null;
    if (state === "open" || state === "closed") return state;
    return "closed";
  },

  normalizeTerminals(component) {
    const terminals = component.terminals.map((terminal, index) => {
      return {
        id: terminal.id || `${component.id}.${index === 0 ? "a" : "b"}`,
        point_px: this.pointOrDefault(
          terminal.point_px,
          this.defaultTerminalPoint(component.bbox_px, index)
        ),
        side: terminal.side || "unknown",
        confidence:
          terminal.confidence === undefined || terminal.confidence === null
            ? null
            : Number(terminal.confidence)
      };
    });

    const expectedTerminalCount = this.expectedTerminalCount(component.type);

    while (terminals.length < expectedTerminalCount) {
      const index = terminals.length;
      terminals.push({
        id: `${component.id}.${index === 0 ? "a" : "b"}`,
        point_px: this.defaultTerminalPoint(component.bbox_px, index),
        side: "unknown",
        confidence: null
      });
    }

    return terminals.slice(0, expectedTerminalCount);
  },

  expectedTerminalCount(type) {
    if (type === "wire_junction") return 2;
    return 2;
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

  normalizeNode(node, index) {
    return {
      id: node.id || `N${index}`,
      terminal_ids: Array.isArray(node.terminal_ids) ? node.terminal_ids : [],
      position_px: this.pointOrDefault(node.position_px, [120 + index * 60, 120]),
      is_ground: Boolean(node.is_ground),
      confidence:
        node.confidence === undefined || node.confidence === null
          ? null
          : Number(node.confidence)
    };
  },

  normalizeWire(wire, index) {
    return {
      id: wire.id || `W${index + 1}`,
      path_px: Array.isArray(wire.path_px) ? wire.path_px : [],
      connected_terminal_ids: Array.isArray(wire.connected_terminal_ids)
        ? wire.connected_terminal_ids
        : [],
      node_id: wire.node_id ?? null,
      confidence:
        wire.confidence === undefined || wire.confidence === null
          ? null
          : Number(wire.confidence)
    };
  },

  normalizeBranch(branch) {
    const fromTerminal = branch.from_terminal ?? null;
    const toTerminal = branch.to_terminal ?? null;
    const fromNode = branch.from_node;
    const toNode = branch.to_node;

    const terminalMap =
      branch.terminal_map ||
      (fromTerminal && toTerminal
        ? {
            [fromTerminal]: fromNode,
            [toTerminal]: toNode
          }
        : {});

    return {
      id: branch.id || `B_${branch.component_id || "unknown"}`,
      component_id: branch.component_id,
      from_terminal: fromTerminal,
      to_terminal: toTerminal,
      from_node: fromNode,
      to_node: toNode,
      role: branch.role || "unknown",
      confidence:
        branch.confidence === undefined || branch.confidence === null
          ? null
          : Number(branch.confidence),
      terminal_map: terminalMap
    };
  },

  ensureGroundNode(config) {
    if (config.nodes.some((node) => node.is_ground)) return;

    const voltageSource = config.components.find(
      (component) => component.type === "voltage_source"
    );

    if (voltageSource?.polarity?.negative_terminal) {
      const terminalId = voltageSource.polarity.negative_terminal;
      const node = config.nodes.find((candidate) =>
        candidate.terminal_ids.includes(terminalId)
      );

      if (node) {
        node.is_ground = true;
        return;
      }
    }

    if (config.nodes.length > 0) {
      config.nodes[0].is_ground = true;
    }
  },

  ensureBranchesForSimpleComponents(config) {
    const existing = new Set(config.branches.map((branch) => branch.component_id));

    for (const component of config.components) {
      if (existing.has(component.id)) continue;
      if (component.terminals.length < 2) continue;

      const nodeA = this.findNodeForTerminal(config.nodes, component.terminals[0].id);
      const nodeB = this.findNodeForTerminal(config.nodes, component.terminals[1].id);

      if (!nodeA || !nodeB) continue;

      config.branches.push({
        id: `B_${component.id}`,
        component_id: component.id,
        from_terminal: component.terminals[0].id,
        to_terminal: component.terminals[1].id,
        from_node: nodeA.id,
        to_node: nodeB.id,
        role: this.defaultBranchRole(component.type),
        confidence: null,
        terminal_map: {
          [component.terminals[0].id]: nodeA.id,
          [component.terminals[1].id]: nodeB.id
        }
      });
    }
  },

  ensureNodesForLooseBranches(config) {
    const nodeIds = new Set(config.nodes.map((node) => node.id));

    for (const branch of config.branches) {
      if (branch.from_node && !nodeIds.has(branch.from_node)) {
        config.nodes.push({
          id: branch.from_node,
          terminal_ids: [],
          position_px: [100, 100],
          is_ground: false
        });
        nodeIds.add(branch.from_node);
      }

      if (branch.to_node && !nodeIds.has(branch.to_node)) {
        config.nodes.push({
          id: branch.to_node,
          terminal_ids: [],
          position_px: [160, 100],
          is_ground: false
        });
        nodeIds.add(branch.to_node);
      }
    }

    this.ensureGroundNode(config);
  },

  findNodeForTerminal(nodes, terminalId) {
    return nodes.find((node) => node.terminal_ids.includes(terminalId));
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

    return `${prefixByType[type] || "X"}${index + 1}`;
  },

  bboxOrDefault(bbox, index) {
    if (
      Array.isArray(bbox) &&
      bbox.length >= 4 &&
      bbox.every((value) => Number.isFinite(Number(value)))
    ) {
      return bbox.map(Number);
    }

    return [140 + index * 90, 160, 70, 40];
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

  numberOrDefault(value, fallback) {
    if (value === null || value === undefined || value === "") {
      return fallback;
    }
  
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  },

  defaultBranchRole(type) {
    if (type === "voltage_source" || type === "current_source") return "source";
    if (type === "switch") return "switch";
    if (type === "ammeter" || type === "voltmeter") return "meter";
    if (type === "unknown" || type === "wire_junction") return "unknown";
    return "passive";
  },

  inferOrientation(bbox) {
    const [, , w, h] = bbox;
    return w >= h ? "horizontal" : "vertical";
  }
};