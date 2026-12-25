// Modified nodal analysis. Node zero is the reference. Positive current flows from a to b.
const components = {
  R: [100, 0.01, 1000000, "Ω", "Resistor"],
  B: [50, 0.01, 1000000, "Ω", "Bulb"],
  V: [9, -240, 240, "V", "Voltage source"],
  I: [0.1, -20, 20, "A", "Current source"],
  S: [1, 0, 1, "", "Closed switch"],
  A: [0.001, 0.001, 0.001, "Ω", "Ammeter"],
  M: [0, 0, 0, "", "Voltmeter"],
};
export const example = [
  ["V", 1, 0, 12],
  ["R", 1, 2, 100],
  ["R", 2, 0, 220],
  ["R", 2, 0, 330],
].map(([kind, a, b, value]) => ({ kind, a, b, value }));
export function fieldsFor(branches) {
  if (!Array.isArray(branches) || !branches.length || branches.length > 10)
    throw Error("Use 1 to 10 network branches.");
  const fields = {};
  branches.forEach(({ kind, a, b, value }, i) => {
    if (
      typeof kind !== "string" ||
      !Object.hasOwn(components, kind) ||
      ![a, b].every((n) => Number.isInteger(n) && n >= 0 && n <= 9) ||
      a === b
    )
      throw Error("Invalid branch " + (i + 1));
    const [initial, min, max, unit, label] = components[kind];
    if (min !== max)
      fields[kind + (i + 1)] = [
        value ?? initial,
        min,
        max,
        unit,
        label + " " + (i + 1),
      ];
  });
  return fields;
}
export function solve(branches, params) {
  const ids = [...new Set(branches.flatMap((b) => [b.a, b.b]))].sort(
    (a, b) => a - b,
  );
  if (ids[0] !== 0) throw Error("Include ground node 0.");
  const nodes = new Map(ids.slice(1).map((id, i) => [id, i]));
  const size = nodes.size + branches.filter((b) => b.kind === "V").length;
  const A = Array.from({ length: size }, () => Array(size).fill(0)),
    z = Array(size).fill(0);
  let next = nodes.size;
  const rows = branches.map(({ kind, a, b, off }, i) => {
    const name = kind + (i + 1),
      value = params[name] ?? components[kind][0],
      row = { kind, name, a, b, value, off, key: name };
    if (kind === "V") {
      row.source = next++;
      stampVoltageSource(A, z, nodes, a, b, row.source, off ? 0 : value);
    } else if (kind === "I")
      stampCurrentSource(z, nodes, a, b, off ? 0 : value);
    else if (kind !== "M" && !(kind === "S" && !value)) {
      row.r = kind === "S" ? 0.001 : value;
      stampResistor(A, nodes, a, b, row.r);
    }
    return row;
  });
  const result = solveLinearSystem(A, z),
    potential = (n) => (n === 0 ? 0 : result[nodes.get(n)]);
  let power = 0;
  for (const row of rows) {
    row.volts = potential(row.a) - potential(row.b);
    row.amps =
      row.kind === "V"
        ? result[row.source]
        : row.kind === "I"
          ? row.off
            ? 0
            : row.value
          : row.r
            ? row.volts / row.r
            : 0;
    if (row.r) power += row.volts * row.amps;
  }
  return {
    rows,
    ids,
    potential,
    metrics: {
      Nodes: ids.length,
      Branches: rows.length,
      "Load (W)": power,
      "Max |I| (A)": Math.max(...rows.map((r) => Math.abs(r.amps))),
    },
  };
}
// Adapted from the prototype circuit solver. Reject singular systems instead of leaking current to ground.
function stampResistor(A, nodeIndex, nodeA, nodeB, resistance) {
  const g = 1 / Math.max(resistance, 1e-9);

  const a = nodeIndex.has(nodeA) ? nodeIndex.get(nodeA) : null;
  const b = nodeIndex.has(nodeB) ? nodeIndex.get(nodeB) : null;

  if (a !== null) A[a][a] += g;
  if (b !== null) A[b][b] += g;

  if (a !== null && b !== null) {
    A[a][b] -= g;
    A[b][a] -= g;
  }
}
function stampVoltageSource(
  A,
  z,
  nodeIndex,
  fromNode,
  toNode,
  rowCol,
  voltage,
) {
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
}
function stampCurrentSource(z, nodeIndex, fromNode, toNode, current) {
  const from = nodeIndex.has(fromNode) ? nodeIndex.get(fromNode) : null;
  const to = nodeIndex.has(toNode) ? nodeIndex.get(toNode) : null;

  if (from !== null) z[from] -= current;
  if (to !== null) z[to] += current;
}
function solveLinearSystem(A, b) {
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
