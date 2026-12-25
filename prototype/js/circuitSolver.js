window.PhysicsApp = window.PhysicsApp || {};

window.PhysicsApp.circuitSolver = {
  solve(config) {
    const graphValidation = this.runGraphValidation(config);
    const solverValidation = this.validateSolveReadiness(config, graphValidation);
    const validation = this.combineValidation(graphValidation, solverValidation);

    const result = {
      ok: validation.can_simulate,
      validation,
      node_voltages: {},
      branch_results: {},
      messages: [...validation.errors, ...validation.warnings]
    };

    if (!validation.can_simulate) {
      return result;
    }

    const activeBranches = this.getActiveBranches(config);
    const groundNode = this.getGroundNode(config);
    const nonGroundNodes = config.nodes.filter((node) => node.id !== groundNode.id);

    const nodeIndex = new Map();
    nonGroundNodes.forEach((node, index) => {
      nodeIndex.set(node.id, index);
    });

    const voltageBranches = activeBranches.filter((branch) => {
      const component = this.getComponent(config, branch.component_id);
      return component?.type === "voltage_source" && component.enabled !== false;
    });

    const n = nonGroundNodes.length;
    const m = voltageBranches.length;
    const size = n + m;

    if (size === 0) {
      result.ok = false;
      result.validation.status = "invalid";
      result.validation.can_simulate = false;
      result.validation.errors.push("No unknown node voltages to solve.");
      result.messages = [...result.validation.errors, ...result.validation.warnings];
      return result;
    }

    const A = this.zeroMatrix(size, size);
    const z = new Array(size).fill(0);

    for (const branch of activeBranches) {
      const component = this.getComponent(config, branch.component_id);
      if (!component) continue;

      if (
        component.type === "resistor" ||
        component.type === "bulb" ||
        component.type === "switch" ||
        component.type === "ammeter"
      ) {
        const resistance = this.getBranchResistance(component);
        this.stampResistor(A, nodeIndex, branch.from_node, branch.to_node, resistance);
      }

      if (component.type === "current_source") {
        const current = this.getComponentNumericValue(component, 0.1);
        this.stampCurrentSource(z, nodeIndex, branch.from_node, branch.to_node, current);
      }
    }

    voltageBranches.forEach((branch, sourceIndex) => {
      const component = this.getComponent(config, branch.component_id);
      const voltage = this.getComponentNumericValue(component, 9);
      const rowCol = n + sourceIndex;

      this.stampVoltageSource(
        A,
        z,
        nodeIndex,
        branch.from_node,
        branch.to_node,
        rowCol,
        voltage
      );
    });

    // Tiny conductance to ground for numerical stability.
    // This is still an approximation. Preflight checks catch most real graph problems.
    for (let i = 0; i < n; i++) {
      A[i][i] += 1e-9;
    }

    let solution;

    try {
      solution = this.solveLinearSystem(A, z);
    } catch (err) {
      const hints = this.getSingularMatrixHints(config, activeBranches, voltageBranches);

      result.ok = false;
      result.validation.status = "invalid";
      result.validation.can_simulate = false;
      result.validation.errors.push(`Circuit solve failed: ${err.message}`);
      result.validation.errors.push(...hints);
      result.messages = [...result.validation.errors, ...result.validation.warnings];

      return result;
    }

    result.node_voltages[groundNode.id] = 0;

    for (const node of nonGroundNodes) {
      result.node_voltages[node.id] = solution[nodeIndex.get(node.id)];
    }

    const sourceCurrentByComponent = new Map();

    voltageBranches.forEach((branch, sourceIndex) => {
      sourceCurrentByComponent.set(branch.component_id, solution[n + sourceIndex]);
    });

    for (const branch of config.branches) {
      const component = this.getComponent(config, branch.component_id);
      if (!component) continue;

      result.branch_results[component.id] = this.computeBranchResult(
        config,
        branch,
        component,
        result.node_voltages,
        sourceCurrentByComponent
      );
    }

    return result;
  },

  runGraphValidation(config) {
    const validator = window.PhysicsApp.circuitValidator;

    if (!validator) {
      return {
        layer: "graph",
        status: "invalid",
        can_simulate: false,
        errors: ["Circuit validator is not loaded."],
        warnings: [],
        details: {}
      };
    }

    if (typeof validator.validateGraph === "function") {
      return validator.validateGraph(config);
    }

    return validator.validate(config);
  },

  validateSolveReadiness(config, graphValidation) {
    const errors = [];
    const warnings = [];

    if (graphValidation.errors.length > 0) {
      errors.push("Graph validation failed. Solver validation was not attempted.");
      return this.makeSolverValidation(errors, warnings, {
        active_branch_count: 0,
        active_source_count: 0,
        passive_branch_count: 0,
        connected_subgraph_count: 0
      });
    }

    const nodes = Array.isArray(config.nodes) ? config.nodes : [];
    const branches = Array.isArray(config.branches) ? config.branches : [];
    const activeBranches = this.getActiveBranches(config);

    const activeComponents = activeBranches
      .map((branch) => this.getComponent(config, branch.component_id))
      .filter(Boolean);

    const activeSources = activeComponents.filter((component) => {
      return (
        component.enabled !== false &&
        (component.type === "voltage_source" || component.type === "current_source")
      );
    });

    const passiveBranches = activeBranches.filter((branch) => {
      const component = this.getComponent(config, branch.component_id);
      return (
        component?.type === "resistor" ||
        component?.type === "bulb" ||
        component?.type === "switch" ||
        component?.type === "ammeter"
      );
    });

    const groundNodes = nodes.filter((node) => node.is_ground);

    if (branches.length === 0) {
      errors.push("No branches exist. The circuit can be displayed but cannot be solved.");
    }

    if (activeBranches.length === 0) {
      errors.push("No active branches exist. Open switches, disabled sources, or unsupported components may be disconnecting the circuit.");
    }

    if (activeSources.length === 0) {
      errors.push("No active voltage or current source found.");
    }

    if (passiveBranches.length === 0) {
      warnings.push("No active passive branch found. A source with no load may produce limited or unhelpful results.");
    }

    if (groundNodes.length === 0) {
      errors.push("No ground/reference node is marked. Mark exactly one node with is_ground: true.");
    }

    if (groundNodes.length > 1) {
      errors.push(`Multiple ground/reference nodes are marked: ${groundNodes.map((node) => node.id).join(", ")}.`);
    }

    if (nodes.length < 2) {
      errors.push("At least two nodes are required for a meaningful circuit solve.");
    }

    for (const branch of activeBranches) {
      const component = this.getComponent(config, branch.component_id);
      if (!component) continue;

      if (component.type === "unknown") {
        errors.push(`${component.id} is unknown and connected to the active solve graph.`);
      }

      if (component.type === "voltage_source" && branch.from_node === branch.to_node) {
        errors.push(`${component.id} is a voltage source connected across the same node.`);
      }
    }

    const graph = this.analyzeActiveGraph(config, activeBranches);

    if (graph.subgraphs.length > 1) {
      warnings.push(`Active circuit has ${graph.subgraphs.length} disconnected subgraphs. This may indicate a floating or partially disconnected circuit.`);
    }

    const sourceSubgraphs = graph.subgraphs.filter((subgraph) => {
      return subgraph.some((nodeId) => graph.sourceNodeIds.has(nodeId));
    });

    if (graph.subgraphs.length > 0 && sourceSubgraphs.length === 0) {
      errors.push("No active source is connected to the active node graph.");
    }

    for (const warning of this.getVoltageSourcePathWarnings(config, activeBranches)) {
      warnings.push(warning);
    }

    warnings.push("Closed switches and ammeters are approximated as low-resistance elements.");

    return this.makeSolverValidation(errors, warnings, {
      active_branch_count: activeBranches.length,
      active_source_count: activeSources.length,
      passive_branch_count: passiveBranches.length,
      connected_subgraph_count: graph.subgraphs.length,
      source_subgraph_count: sourceSubgraphs.length
    });
  },

  combineValidation(graphValidation, solverValidation) {
    const errors = [
      ...graphValidation.errors,
      ...solverValidation.errors
    ];

    const warnings = [
      ...graphValidation.warnings,
      ...solverValidation.warnings
    ];

    const status =
      errors.length > 0
        ? "invalid"
        : warnings.length > 0
          ? "warning"
          : "valid";

    return {
      layer: "combined",
      status,
      can_simulate: errors.length === 0,
      errors,
      warnings,
      graph: graphValidation,
      solver: solverValidation
    };
  },

  makeSolverValidation(errors, warnings, details = {}) {
    const status =
      errors.length > 0
        ? "invalid"
        : warnings.length > 0
          ? "warning"
          : "valid";

    return {
      layer: "solver",
      status,
      can_simulate: errors.length === 0,
      errors,
      warnings,
      details
    };
  },

  analyzeActiveGraph(config, activeBranches) {
    const adjacency = new Map();
    const sourceNodeIds = new Set();

    const addNode = (nodeId) => {
      if (!nodeId) return;
      if (!adjacency.has(nodeId)) adjacency.set(nodeId, new Set());
    };

    const addEdge = (a, b) => {
      if (!a || !b) return;
      addNode(a);
      addNode(b);
      adjacency.get(a).add(b);
      adjacency.get(b).add(a);
    };

    for (const branch of activeBranches) {
      addEdge(branch.from_node, branch.to_node);

      const component = this.getComponent(config, branch.component_id);

      if (component?.type === "voltage_source" || component?.type === "current_source") {
        sourceNodeIds.add(branch.from_node);
        sourceNodeIds.add(branch.to_node);
      }
    }

    const visited = new Set();
    const subgraphs = [];

    for (const nodeId of adjacency.keys()) {
      if (visited.has(nodeId)) continue;

      const stack = [nodeId];
      const subgraph = [];
      visited.add(nodeId);

      while (stack.length > 0) {
        const current = stack.pop();
        subgraph.push(current);

        for (const neighbor of adjacency.get(current) || []) {
          if (visited.has(neighbor)) continue;
          visited.add(neighbor);
          stack.push(neighbor);
        }
      }

      subgraphs.push(subgraph);
    }

    return {
      adjacency,
      subgraphs,
      sourceNodeIds
    };
  },

  getVoltageSourcePathWarnings(config, activeBranches) {
    const warnings = [];

    const voltageSourceBranches = activeBranches.filter((branch) => {
      const component = this.getComponent(config, branch.component_id);
      return component?.type === "voltage_source" && component.enabled !== false;
    });

    for (const sourceBranch of voltageSourceBranches) {
      const component = this.getComponent(config, sourceBranch.component_id);
      if (!component) continue;

      const otherBranches = activeBranches.filter((branch) => {
        if (branch === sourceBranch) return false;
        const branchComponent = this.getComponent(config, branch.component_id);
        return branchComponent?.type !== "voltage_source";
      });

      const hasReturnPath = this.pathExistsBetweenNodes(
        sourceBranch.from_node,
        sourceBranch.to_node,
        otherBranches
      );

      if (!hasReturnPath) {
        warnings.push(`${component.id} may not have a return path from positive to negative through the non-source network.`);
      }
    }

    return warnings;
  },

  pathExistsBetweenNodes(startNode, endNode, branches) {
    if (!startNode || !endNode) return false;
    if (startNode === endNode) return true;

    const adjacency = new Map();

    const addEdge = (a, b) => {
      if (!adjacency.has(a)) adjacency.set(a, new Set());
      if (!adjacency.has(b)) adjacency.set(b, new Set());
      adjacency.get(a).add(b);
      adjacency.get(b).add(a);
    };

    for (const branch of branches) {
      if (!branch.from_node || !branch.to_node) continue;
      addEdge(branch.from_node, branch.to_node);
    }

    const stack = [startNode];
    const visited = new Set([startNode]);

    while (stack.length > 0) {
      const current = stack.pop();

      if (current === endNode) return true;

      for (const neighbor of adjacency.get(current) || []) {
        if (visited.has(neighbor)) continue;
        visited.add(neighbor);
        stack.push(neighbor);
      }
    }

    return false;
  },

  getSingularMatrixHints(config, activeBranches, voltageBranches) {
    const hints = [];
    const graph = this.analyzeActiveGraph(config, activeBranches);

    if (graph.subgraphs.length > 1) {
      hints.push("Likely cause: circuit contains a floating or disconnected subcircuit.");
    }

    if (voltageBranches.length > 1) {
      hints.push("Likely cause: circuit may contain an incompatible voltage-source loop.");
    }

    const noReturnPathWarnings = this.getVoltageSourcePathWarnings(config, activeBranches);
    if (noReturnPathWarnings.length > 0) {
      hints.push("Likely cause: no complete path from source positive to source negative.");
    }

    if (hints.length === 0) {
      hints.push("Likely cause: circuit is underconstrained, floating, or contains an unsupported ideal-source arrangement.");
    }

    return hints;
  },

  getActiveBranches(config) {
    const branches = Array.isArray(config.branches) ? config.branches : [];

    return branches.filter((branch) => {
      const component = this.getComponent(config, branch.component_id);
      if (!component) return false;

      if (component.type === "switch" && component.state === "open") return false;
      if (component.type === "voltage_source" && component.enabled === false) return false;
      if (component.type === "current_source" && component.enabled === false) return false;
      if (component.type === "voltmeter") return false;
      if (component.type === "unknown" || component.type === "wire_junction") return false;

      return true;
    });
  },

  getGroundNode(config) {
    const nodes = Array.isArray(config.nodes) ? config.nodes : [];

    return (
      nodes.find((node) => node.is_ground) ||
      nodes[0] ||
      { id: "N0", is_ground: true }
    );
  },

  getComponent(config, componentId) {
    const components = Array.isArray(config.components) ? config.components : [];
    return components.find((component) => component.id === componentId);
  },

  getBranchResistance(component) {
    if (component.type === "switch") return 0.001;
    if (component.type === "ammeter") return 0.001;

    const fallback = component.type === "bulb" ? 50 : 100;
    return Math.max(this.getComponentNumericValue(component, fallback), 0.001);
  },

  getComponentNumericValue(component, fallback) {
    const raw = component?.value?.value;

    if (raw === null || raw === undefined || raw === "") {
      return fallback;
    }

    const n = Number(raw);
    return Number.isFinite(n) ? n : fallback;
  },

  stampResistor(A, nodeIndex, nodeA, nodeB, resistance) {
    const g = 1 / Math.max(resistance, 1e-9);

    const a = nodeIndex.has(nodeA) ? nodeIndex.get(nodeA) : null;
    const b = nodeIndex.has(nodeB) ? nodeIndex.get(nodeB) : null;

    if (a !== null) A[a][a] += g;
    if (b !== null) A[b][b] += g;

    if (a !== null && b !== null) {
      A[a][b] -= g;
      A[b][a] -= g;
    }
  },

  stampCurrentSource(z, nodeIndex, fromNode, toNode, current) {
    const from = nodeIndex.has(fromNode) ? nodeIndex.get(fromNode) : null;
    const to = nodeIndex.has(toNode) ? nodeIndex.get(toNode) : null;

    if (from !== null) z[from] -= current;
    if (to !== null) z[to] += current;
  },

  stampVoltageSource(A, z, nodeIndex, fromNode, toNode, rowCol, voltage) {
    const from = nodeIndex.has(fromNode) ? nodeIndex.get(fromNode) : null;
    const to = nodeIndex.has(toNode) ? nodeIndex.get(toNode) : null;

    if (from !== null) {
      A[from][rowCol] += 1;
      A[rowCol][from] += 1;
    }

    if (to !== null) {
      A[to][rowCol] -= 1;
      A[rowCol][to] -= 1;
    }

    z[rowCol] = voltage;
  },

  computeBranchResult(config, branch, component, nodeVoltages, sourceCurrentByComponent) {
    const vFrom = nodeVoltages[branch.from_node] ?? 0;
    const vTo = nodeVoltages[branch.to_node] ?? 0;
    const voltage = vFrom - vTo;

    let current = 0;
    let resistance = null;

    if (
      component.type === "resistor" ||
      component.type === "bulb" ||
      component.type === "switch" ||
      component.type === "ammeter"
    ) {
      if (component.type === "switch" && component.state === "open") {
        current = 0;
        resistance = Infinity;
      } else {
        resistance = this.getBranchResistance(component);
        current = voltage / resistance;
      }
    } else if (component.type === "voltage_source") {
      current = sourceCurrentByComponent.get(component.id) ?? 0;
    } else if (component.type === "current_source") {
      current = this.getComponentNumericValue(component, 0.1);
    } else if (component.type === "voltmeter") {
      current = 0;
    }

    const power = voltage * current;

    const result = {
      current_A: current,
      voltage_V: voltage,
      power_W: power,
      resistance_ohm: resistance
    };

    if (component.type === "bulb") {
      result.brightness = this.computeBulbBrightness(power);
    }

    return result;
  },

  computeBulbBrightness(power) {
    const normalized = Math.max(0, power) / 2;
    return Math.max(0, Math.min(1, normalized));
  },

  zeroMatrix(rows, cols) {
    return Array.from({ length: rows }, () => new Array(cols).fill(0));
  },

  solveLinearSystem(A, b) {
    const n = A.length;
    const M = A.map((row, i) => [...row, b[i]]);

    for (let col = 0; col < n; col++) {
      let pivotRow = col;
      let maxAbs = Math.abs(M[col][col]);

      for (let row = col + 1; row < n; row++) {
        const value = Math.abs(M[row][col]);
        if (value > maxAbs) {
          maxAbs = value;
          pivotRow = row;
        }
      }

      if (maxAbs < 1e-12) {
        throw new Error("Matrix is singular or circuit is underconstrained.");
      }

      if (pivotRow !== col) {
        const temp = M[col];
        M[col] = M[pivotRow];
        M[pivotRow] = temp;
      }

      const pivot = M[col][col];

      for (let j = col; j <= n; j++) {
        M[col][j] /= pivot;
      }

      for (let row = 0; row < n; row++) {
        if (row === col) continue;

        const factor = M[row][col];

        for (let j = col; j <= n; j++) {
          M[row][j] -= factor * M[col][j];
        }
      }
    }

    return M.map((row) => row[n]);
  }
};