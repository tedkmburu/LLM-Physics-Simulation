window.PhysicsApp = window.PhysicsApp || {};

window.PhysicsApp.circuitSolver = {
  solve(config) {
    const validation = window.PhysicsApp.circuitValidator.validate(config);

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
      result.messages.push("No unknown node voltages to solve.");
      return result;
    }

    const A = this.zeroMatrix(size, size);
    const z = new Array(size).fill(0);

    for (const branch of activeBranches) {
      const component = this.getComponent(config, branch.component_id);
      if (!component) continue;

      if (component.type === "resistor" || component.type === "bulb" || component.type === "switch" || component.type === "ammeter") {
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

    // Tiny conductance to ground for numerical stability with floating nodes.
    for (let i = 0; i < n; i++) {
      A[i][i] += 1e-9;
    }

    let solution;

    try {
      solution = this.solveLinearSystem(A, z);
    } catch (err) {
      result.ok = false;
      result.messages.push(`Circuit solve failed: ${err.message}`);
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

  getActiveBranches(config) {
    return config.branches.filter((branch) => {
      const component = this.getComponent(config, branch.component_id);
      if (!component) return false;

      if (component.type === "switch" && component.state === "open") {
        return false;
      }

      if (component.type === "voltage_source" && component.enabled === false) {
        return false;
      }

      if (component.type === "current_source" && component.enabled === false) {
        return false;
      }

      if (component.type === "voltmeter") {
        return false;
      }

      if (component.type === "unknown" || component.type === "wire_junction") {
        return false;
      }

      return true;
    });
  },

  getGroundNode(config) {
    return (
      config.nodes.find((node) => node.is_ground) ||
      config.nodes[0] ||
      { id: "N0", is_ground: true }
    );
  },

  getComponent(config, componentId) {
    return config.components.find((component) => component.id === componentId);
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

    if (component.type === "resistor" || component.type === "bulb" || component.type === "switch" || component.type === "ammeter") {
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