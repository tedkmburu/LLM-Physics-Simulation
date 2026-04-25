window.PhysicsApp = window.PhysicsApp || {};

window.PhysicsApp.circuitValidator = {
  validate(config) {
    return this.validateGraph(config);
  },

  validateGraph(config) {
    const errors = [];
    const warnings = [];

    const isStrictCanonical = config?.schema_version === "circuit_v1";

    if (!config || typeof config !== "object") {
      return this.makeResult(["Circuit config must be an object."], [], "graph");
    }

    if (config.diagram_type !== "circuit") {
      errors.push("Circuit validator received a non-circuit config.");
    }

    if (config.circuit_kind && config.circuit_kind !== "dc_resistive") {
      errors.push(`Unsupported circuit_kind: ${config.circuit_kind}.`);
    }

    const components = Array.isArray(config.components) ? config.components : [];
    const nodes = Array.isArray(config.nodes) ? config.nodes : [];
    const branches = Array.isArray(config.branches) ? config.branches : [];
    const wires = Array.isArray(config.wires) ? config.wires : [];

    if (components.length === 0) {
      errors.push("No circuit components found.");
    }

    if (nodes.length === 0) {
      errors.push("No circuit nodes found.");
    }

    if (branches.length === 0) {
      warnings.push("No circuit branches found. The circuit can be displayed but not solved.");
    }

    this.checkUniqueIds(
      components.map((component) => component.id),
      "component id",
      errors,
      warnings,
      { strict: true }
    );

    this.checkUniqueIds(
      nodes.map((node) => node.id),
      "node id",
      errors,
      warnings,
      { strict: true }
    );

    this.checkUniqueIds(
      branches.map((branch) => branch.id),
      "branch id",
      errors,
      warnings,
      { strict: isStrictCanonical }
    );

    this.checkUniqueIds(
      wires.map((wire) => wire.id),
      "wire id",
      errors,
      warnings,
      { strict: isStrictCanonical }
    );

    const componentById = new Map();
    const nodeById = new Map();
    const terminalById = new Map();
    const terminalOwnerById = new Map();

    for (const component of components) {
      if (!component.id) {
        errors.push("A component is missing an id.");
        continue;
      }

      componentById.set(component.id, component);

      const componentType = component.type || "unknown";
      const expected = this.expectedTerminalCount(componentType);
      const terminals = Array.isArray(component.terminals) ? component.terminals : [];

      if (!this.isAllowedComponentType(componentType)) {
        errors.push(`${component.id} has unsupported component type: ${componentType}.`);
      }

      if (terminals.length < expected) {
        errors.push(`${component.id} has ${terminals.length} terminals but needs ${expected}.`);
      }

      if (terminals.length > expected && componentType !== "wire_junction") {
        warnings.push(`${component.id} has ${terminals.length} terminals but usually needs ${expected}.`);
      }

      for (const terminal of terminals) {
        if (!terminal.id) {
          errors.push(`${component.id} has a terminal with no id.`);
          continue;
        }

        if (terminalById.has(terminal.id)) {
          errors.push(`Duplicate terminal id: ${terminal.id}.`);
        }

        terminalById.set(terminal.id, terminal);
        terminalOwnerById.set(terminal.id, component.id);

        if (!Array.isArray(terminal.point_px) || terminal.point_px.length < 2) {
          warnings.push(`${terminal.id} is missing a usable point_px.`);
        }
      }

      if (componentType === "voltage_source") {
        if (!component.polarity?.positive_terminal || !component.polarity?.negative_terminal) {
          warnings.push(`${component.id} is a voltage source with unclear polarity.`);
        } else {
          if (!terminalById.has(component.polarity.positive_terminal)) {
            errors.push(`${component.id} polarity references missing positive terminal ${component.polarity.positive_terminal}.`);
          }

          if (!terminalById.has(component.polarity.negative_terminal)) {
            errors.push(`${component.id} polarity references missing negative terminal ${component.polarity.negative_terminal}.`);
          }
        }
      }

      if (componentType === "unknown") {
        warnings.push(`${component.id} has unknown component type.`);
      }
    }

    for (const node of nodes) {
      if (!node.id) {
        errors.push("A node is missing an id.");
        continue;
      }

      nodeById.set(node.id, node);

      if (!Array.isArray(node.terminal_ids)) {
        errors.push(`${node.id} is missing terminal_ids.`);
      }

      if (!Array.isArray(node.position_px) || node.position_px.length < 2) {
        warnings.push(`${node.id} is missing a usable position_px.`);
      }
    }

    const terminalToNode = new Map();

    for (const node of nodes) {
      if (!Array.isArray(node.terminal_ids)) continue;

      for (const terminalId of node.terminal_ids) {
        if (!terminalById.has(terminalId)) {
          errors.push(`Node ${node.id} references missing terminal ${terminalId}.`);
          continue;
        }

        if (terminalToNode.has(terminalId)) {
          errors.push(`${terminalId} appears in more than one node: ${terminalToNode.get(terminalId)} and ${node.id}.`);
        }

        terminalToNode.set(terminalId, node.id);
      }
    }

    for (const [terminalId, terminal] of terminalById.entries()) {
      const ownerId = terminalOwnerById.get(terminalId);
      const owner = componentById.get(ownerId);

      if (!terminalToNode.has(terminalId)) {
        const message = `${terminalId} is not assigned to any node.`;

        if (this.isSolvableComponentType(owner?.type)) {
          errors.push(message);
        } else {
          warnings.push(message);
        }
      }
    }

    const branchCountByComponent = new Map();

    for (const branch of branches) {
      const branchLabel = branch.id || `branch for ${branch.component_id || "unknown component"}`;

      if (isStrictCanonical && !branch.id) {
        errors.push("A canonical circuit branch is missing an id.");
      } else if (!branch.id) {
        warnings.push(`A branch for ${branch.component_id || "unknown component"} is missing an id.`);
      }

      if (!branch.component_id) {
        errors.push(`${branchLabel} is missing component_id.`);
        continue;
      }

      const component = componentById.get(branch.component_id);

      if (!component) {
        errors.push(`${branchLabel} references missing component: ${branch.component_id}.`);
        continue;
      }

      branchCountByComponent.set(
        branch.component_id,
        (branchCountByComponent.get(branch.component_id) || 0) + 1
      );

      if (!nodeById.has(branch.from_node)) {
        errors.push(`${branchLabel} references missing from_node: ${branch.from_node}.`);
      }

      if (!nodeById.has(branch.to_node)) {
        errors.push(`${branchLabel} references missing to_node: ${branch.to_node}.`);
      }

      if (branch.from_node === branch.to_node) {
        warnings.push(`${branchLabel} connects ${branch.from_node} to itself.`);
      }

      const refs = this.getBranchTerminalRefs(branch);

      if (!refs.from_terminal || !refs.to_terminal) {
        const message = `${branchLabel} is missing explicit from_terminal/to_terminal references.`;

        if (isStrictCanonical) {
          errors.push(message);
        } else {
          warnings.push(message);
        }
      }

      this.checkBranchTerminal({
        branch,
        branchLabel,
        terminalId: refs.from_terminal,
        expectedNodeId: branch.from_node,
        component,
        terminalById,
        terminalOwnerById,
        terminalToNode,
        errors,
        warnings
      });

      this.checkBranchTerminal({
        branch,
        branchLabel,
        terminalId: refs.to_terminal,
        expectedNodeId: branch.to_node,
        component,
        terminalById,
        terminalOwnerById,
        terminalToNode,
        errors,
        warnings
      });
    }

    for (const component of components) {
      if (!this.requiresSolveBranch(component.type)) continue;

      const count = branchCountByComponent.get(component.id) || 0;

      if (count === 0) {
        errors.push(`${component.id} is a solvable two-terminal component but has no branch.`);
      }

      if (count > 1) {
        errors.push(`${component.id} has ${count} branches. Expected exactly one branch.`);
      }
    }

    for (const component of components) {
      if (component.type !== "voltmeter") continue;

      const count = branchCountByComponent.get(component.id) || 0;
      if (count > 0) {
        warnings.push(`${component.id} is a voltmeter. It will be treated as a visual/no-current element.`);
      }
    }

    for (const wire of wires) {
      const wireLabel = wire.id || "wire";

      if (wire.node_id && !nodeById.has(wire.node_id)) {
        errors.push(`${wireLabel} references missing node_id ${wire.node_id}.`);
      }

      if (Array.isArray(wire.connected_terminal_ids)) {
        for (const terminalId of wire.connected_terminal_ids) {
          if (!terminalById.has(terminalId)) {
            errors.push(`${wireLabel} references missing terminal ${terminalId}.`);
          }
        }
      }

      if (!Array.isArray(wire.path_px)) {
        warnings.push(`${wireLabel} is missing path_px.`);
      }
    }

    const groundNodes = nodes.filter((node) => node.is_ground);

    if (groundNodes.length === 0) {
      warnings.push("No ground node is marked. Solver validation will require a reference node.");
    }

    if (groundNodes.length > 1) {
      errors.push(`Multiple ground nodes found: ${groundNodes.map((node) => node.id).join(", ")}.`);
    }

    if (nodes.length > 0 && nodes.length < 2) {
      warnings.push("Circuit has fewer than two nodes. It is unlikely to be solvable.");
    }

    if (Array.isArray(config.ambiguities) && config.ambiguities.length > 0) {
      warnings.push(`${config.ambiguities.length} extraction ambiguities need review.`);
    }

    return this.makeResult(errors, warnings, "graph", {
      component_count: components.length,
      node_count: nodes.length,
      branch_count: branches.length,
      wire_count: wires.length
    });
  },

  checkBranchTerminal({
    branch,
    branchLabel,
    terminalId,
    expectedNodeId,
    component,
    terminalById,
    terminalOwnerById,
    terminalToNode,
    errors,
    warnings
  }) {
    if (!terminalId) return;

    if (!terminalById.has(terminalId)) {
      errors.push(`${branchLabel} references missing terminal ${terminalId}.`);
      return;
    }

    const actualOwnerId = terminalOwnerById.get(terminalId);

    if (actualOwnerId !== component.id) {
      errors.push(`${branchLabel} uses terminal ${terminalId}, but that terminal belongs to ${actualOwnerId}, not ${component.id}.`);
    }

    const actualNodeId = terminalToNode.get(terminalId);

    if (!actualNodeId) {
      errors.push(`${branchLabel} uses terminal ${terminalId}, but that terminal is not assigned to any node.`);
      return;
    }

    if (actualNodeId !== expectedNodeId) {
      errors.push(`${branchLabel} says ${terminalId} is on ${expectedNodeId}, but node membership says it is on ${actualNodeId}.`);
    }
  },

  getBranchTerminalRefs(branch) {
    if (branch.from_terminal || branch.to_terminal) {
      return {
        from_terminal: branch.from_terminal || null,
        to_terminal: branch.to_terminal || null
      };
    }

    if (branch.terminal_map && typeof branch.terminal_map === "object") {
      const entries = Object.entries(branch.terminal_map);

      const fromEntry = entries.find(([, nodeId]) => nodeId === branch.from_node);
      const toEntry = entries.find(([, nodeId]) => nodeId === branch.to_node);

      return {
        from_terminal: fromEntry ? fromEntry[0] : entries[0]?.[0] || null,
        to_terminal: toEntry ? toEntry[0] : entries[1]?.[0] || null
      };
    }

    return {
      from_terminal: null,
      to_terminal: null
    };
  },

  checkUniqueIds(values, label, errors, warnings, options = {}) {
    const strict = options.strict === true;
    const seen = new Set();

    for (const value of values) {
      if (!value) {
        const message = `Missing ${label}.`;
        if (strict) errors.push(message);
        else warnings.push(message);
        continue;
      }

      if (seen.has(value)) {
        errors.push(`Duplicate ${label}: ${value}.`);
      }

      seen.add(value);
    }
  },

  expectedTerminalCount(type) {
    if (type === "wire_junction") return 1;
    return 2;
  },

  isAllowedComponentType(type) {
    return [
      "resistor",
      "bulb",
      "voltage_source",
      "current_source",
      "switch",
      "ammeter",
      "voltmeter",
      "wire_junction",
      "unknown"
    ].includes(type);
  },

  requiresSolveBranch(type) {
    return [
      "resistor",
      "bulb",
      "switch",
      "ammeter",
      "voltage_source",
      "current_source"
    ].includes(type);
  },

  isSolvableComponentType(type) {
    return this.requiresSolveBranch(type);
  },

  makeResult(errors, warnings, layer = "graph", details = {}) {
    const status =
      errors.length > 0
        ? "invalid"
        : warnings.length > 0
          ? "warning"
          : "valid";

    return {
      layer,
      status,
      can_simulate: errors.length === 0,
      errors,
      warnings,
      details
    };
  }
};