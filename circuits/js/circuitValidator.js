window.PhysicsApp = window.PhysicsApp || {};

window.PhysicsApp.circuitValidator = {
  validate(config) {
    const errors = [];
    const warnings = [];

    if (config.diagram_type !== "circuit") {
      errors.push("Circuit validator received a non-circuit config.");
    }

    if (!Array.isArray(config.components) || config.components.length === 0) {
      errors.push("No circuit components found.");
    }

    if (!Array.isArray(config.nodes) || config.nodes.length === 0) {
      errors.push("No circuit nodes found.");
    }

    if (!Array.isArray(config.branches) || config.branches.length === 0) {
      warnings.push("No circuit branches found. The circuit can be displayed but not solved.");
    }

    const componentIds = new Set(config.components.map((component) => component.id));
    const nodeIds = new Set(config.nodes.map((node) => node.id));

    for (const component of config.components) {
      if (!component.id) {
        errors.push("A component is missing an id.");
      }

      const expected = this.expectedTerminalCount(component.type);
      const actual = Array.isArray(component.terminals)
        ? component.terminals.length
        : 0;

      if (actual < expected) {
        errors.push(`${component.id || "component"} has ${actual} terminals but needs ${expected}.`);
      }

      if (component.type === "voltage_source") {
        if (!component.polarity?.positive_terminal || !component.polarity?.negative_terminal) {
          warnings.push(`${component.id} is a voltage source with unclear polarity.`);
        }
      }

      if (component.type === "unknown") {
        warnings.push(`${component.id} has unknown component type.`);
      }
    }

    for (const branch of config.branches) {
      if (!componentIds.has(branch.component_id)) {
        errors.push(`Branch references missing component: ${branch.component_id}.`);
      }

      if (!nodeIds.has(branch.from_node)) {
        errors.push(`Branch for ${branch.component_id} references missing from_node: ${branch.from_node}.`);
      }

      if (!nodeIds.has(branch.to_node)) {
        errors.push(`Branch for ${branch.component_id} references missing to_node: ${branch.to_node}.`);
      }

      if (branch.from_node === branch.to_node) {
        warnings.push(`Branch for ${branch.component_id} connects a node to itself.`);
      }
    }

    const terminalToNode = new Map();

    for (const node of config.nodes) {
      if (!Array.isArray(node.terminal_ids)) continue;

      for (const terminalId of node.terminal_ids) {
        if (terminalToNode.has(terminalId)) {
          warnings.push(`${terminalId} appears in more than one node.`);
        }

        terminalToNode.set(terminalId, node.id);
      }
    }

    for (const component of config.components) {
      if (!Array.isArray(component.terminals)) continue;

      for (const terminal of component.terminals) {
        if (!terminalToNode.has(terminal.id)) {
          warnings.push(`${terminal.id} is not assigned to any node.`);
        }
      }
    }

    if (!config.nodes.some((node) => node.is_ground)) {
      warnings.push("No ground node is marked. The solver will choose a reference node if needed.");
    }

    const enabledSources = config.components.filter((component) => {
      return (
        component.enabled !== false &&
        (component.type === "voltage_source" || component.type === "current_source")
      );
    });

    if (enabledSources.length === 0) {
      warnings.push("No enabled source found. The circuit may show zero current.");
    }

    const openSwitches = config.components.filter((component) => {
      return component.type === "switch" && component.state === "open";
    });

    if (openSwitches.length > 0) {
      warnings.push(`${openSwitches.length} open switch(es) detected. Some currents may be zero.`);
    }

    if (Array.isArray(config.ambiguities) && config.ambiguities.length > 0) {
      warnings.push(`${config.ambiguities.length} extraction ambiguities need review.`);
    }

    const idealShortWarnings = this.checkVoltageSourceShorts(config);
    warnings.push(...idealShortWarnings);

    const status =
      errors.length > 0
        ? "invalid"
        : warnings.length > 0
          ? "warning"
          : "valid";

    return {
      status,
      can_simulate: errors.length === 0 && config.branches.length > 0,
      errors,
      warnings
    };
  },

  expectedTerminalCount(type) {
    if (type === "wire_junction") return 1;
    return 2;
  },

  checkVoltageSourceShorts(config) {
    const warnings = [];

    for (const branch of config.branches) {
      const component = config.components.find((candidate) => {
        return candidate.id === branch.component_id;
      });

      if (!component) continue;
      if (component.type !== "voltage_source") continue;
      if (component.enabled === false) continue;

      if (branch.from_node === branch.to_node) {
        warnings.push(`${component.id} appears to be shorted across the same node.`);
      }
    }

    return warnings;
  }
};