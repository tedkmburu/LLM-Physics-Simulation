// The electrical model owns currents and polarity. Paths always run from terminal a to b.
export const kinds = {
  V: "Battery",
  I: "Current source",
  B: "Light bulb",
  R: "Resistor",
  A: "Ammeter",
  M: "Voltmeter",
  S: "Switch",
};
export const demo = {
  type: "circuit",
  params: { parallel: 1, lamp1: 1, lamp2: 1, resistance: 48, r2: 120 },
};
export const mixed = {
  type: "network",
  branches: [
    { kind: "V", value: 12, a: 1, b: 0, at: [90, 350, 90, 650] },
    { kind: "S", value: 1, a: 1, b: 2, at: [230, 234, 330, 234] },
    { kind: "R", value: 18, a: 2, b: 3, at: [460, 234, 560, 234] },
    { kind: "B", value: 36, a: 3, b: 4, at: [650, 350, 650, 650] },
    { kind: "B", value: 72, a: 3, b: 4, at: [915, 350, 915, 650] },
    { kind: "A", a: 4, b: 0, at: [405, 766, 305, 766] },
  ],
};
export function simple(p) {
  const loads = ["resistance", "r2", "r3"]
    .map((key, i) => ({ key, r: p[key], lamp: "lamp" + (i + 1) }))
    .filter((d) => d.r);
  const req = p.parallel
    ? 1 / loads.reduce((s, d) => s + 1 / d.r, 0)
    : loads.reduce((s, d) => s + d.r, 0);
  const V = p.off ? 0 : p.voltage,
    I = p.open ? 0 : V / req;
  const first = p.parallel ? 700 - (loads.length - 1) * 174 : 365;
  const rows = [
    {
      kind: "V",
      name: "V1",
      key: "voltage",
      value: p.voltage,
      off: !!p.off,
      a: 1,
      b: 0,
      volts: V,
      amps: -I,
      at: [117, 146, 117, 234],
    },
    {
      kind: "S",
      name: "S1",
      key: "open",
      value: +!p.open,
      a: 1,
      b: 2,
      volts: p.open ? V : 0,
      amps: I,
      at: [199, 78, 287, 78],
    },
  ];
  loads.forEach(({ key, lamp, r }, i) => {
    const amps = p.parallel ? (p.open ? 0 : V / r) : I,
      kind = p[lamp] ? "B" : "R";
    const x = first + i * 174;
    const X = 350 + ((i + 0.5) * 358) / loads.length;
    rows.push({
      kind,
      key,
      lamp,
      name: kind + lamp.at(-1),
      a: p.parallel ? 2 : 2 + i,
      b: p.parallel || i === loads.length - 1 ? 0 : 3 + i,
      value: r,
      volts: amps * r,
      amps,
      at: p.parallel ? [x, 146, x, 234] : [X - 44, 78, X + 44, 78],
    });
  });
  const wires = [];
  const wire = (id, amps, ...path) => wires.push({ id, amps, path });
  wire(1, I, [117, 146], [117, 78], [199, 78]);
  if (p.parallel) {
    let remaining = I,
      prev = 287;
    for (const row of rows.slice(2)) {
      const x = row.at[0];
      wire(2, remaining, [prev, 78], [x, 78]);
      wire(2, row.amps, [x, 78], [x, 146]);
      wire(0, row.amps, [x, 234], [x, 302]);
      wire(0, remaining, [x, 302], [prev === 287 ? 117 : prev, 302]);
      remaining -= row.amps;
      prev = x;
    }
    wire(0, I, [117, 302], [117, 234]);
  } else {
    for (let i = 2; i < rows.length; i++)
      wire(i, I, [rows[i - 1].at[2], 78], [rows[i].at[0], 78]);
    wire(
      0,
      I,
      [rows.at(-1).at[2], 78],
      [735, 78],
      [735, 302],
      [117, 302],
      [117, 234],
    );
  }
  return {
    rows,
    wires,
    I,
    resistors: loads.map((d) => d.r),
    metrics: {
      "Voltage (V)": V,
      "Load (Ω)": req,
      "Current (A)": I,
      "Power (W)": V * I,
    },
  };
}
// Use terminal positions from the image. Older saves get a schematic grid.
export function layout(solution, branches) {
  const { rows } = solution;
  // The original four-branch example predates terminal coordinates.
  if (
    branches.map((b) => b.kind + b.a + b.b).join() === "V10,R12,R20,R20" &&
    branches.every((b) => !b.at)
  ) {
    branches = [
      { at: [70, 350, 70, 650] },
      { at: [260, 234, 360, 234] },
      { at: [590, 350, 590, 650] },
      { at: [915, 350, 915, 650] },
    ];
  }
  const located = branches.every((b) => b.at);
  const cols = Math.ceil(rows.length / (rows.length > 5 ? 2 : 1));
  const nodes = new Map();
  rows.forEach((row, i) => {
    const [ax, ay, bx, by] = located ? branches[i].at : [0, 0, 0, 0];
    const vertical = !located || Math.abs(ay - by) > Math.abs(ax - bx);
    const x = located
      ? 90 + (ax + bx) * 0.34
      : 430 +
        ((i % cols) - (cols - 1) / 2) *
          Math.min(220, 660 / Math.max(1, cols - 1));
    const y = located
      ? Math.min(302, Math.max(78, 51 + (ay + by) * 0.139))
      : rows.length <= 5
        ? 190
        : i < cols
          ? 97
          : 283;
    const dx = vertical ? 0 : Math.sign(bx - ax) * 40,
      dy = vertical ? (located ? Math.sign(by - ay) : 1) * 40 : 0;
    row.at = [x - dx, y - dy, x + dx, y + dy];
    for (const [id, X, Y, out] of [
      [row.a, x - dx, y - dy, row.amps],
      [row.b, x + dx, y + dy, -row.amps],
    ]) {
      if (!nodes.has(id)) nodes.set(id, []);
      nodes
        .get(id)
        .push({ pt: [X, Y], out, dx: Math.sign(X - x), dy: Math.sign(Y - y) });
    }
  });
  // Connect the terminals of each ideal node by a rectilinear tree. Summing
  // signed terminal currents gives the exact flow carried by each tree edge.
  const wires = [];
  for (const [id, ends] of nodes) {
    const hubs = ends.map(({ pt: [x, y], dx, dy, out }) => {
      const hub = [
        Math.max(18, Math.min(842, x + dx * 34)),
        Math.max(20, Math.min(360, y + dy * 34)),
      ];
      wires.push({ id, path: [hub, [x, y]], amps: out });
      return { pt: hub, out, dx, dy };
    });
    const tree = [hubs.shift()];
    while (hubs.length) {
      let best = Infinity,
        child,
        parent;
      for (const a of tree)
        for (const b of hubs) {
          const dist =
            Math.abs(a.pt[0] - b.pt[0]) + Math.abs(a.pt[1] - b.pt[1]);
          if (dist < best) {
            best = dist;
            child = b;
            parent = a;
          }
        }
      child.parent = parent;
      tree.push(child);
      hubs.splice(hubs.indexOf(child), 1);
    }
    for (const end of tree.reverse()) {
      const p = end.parent;
      if (!p) continue;
      p.out += end.out;
      const corner = p.dy ? [end.pt[0], p.pt[1]] : [p.pt[0], end.pt[1]];
      wires.push({ id, path: [p.pt, corner, end.pt], amps: end.out });
    }
  }
  solution.wires = wires;
  return solution;
}
export function hit(rows, x, y) {
  return rows.findIndex(
    ({ at: [a, b, c, d] }) =>
      Math.abs(x - (a + c) / 2) < (a === c ? 35 : 48) &&
      Math.abs(y - (b + d) / 2) < (b === d ? 35 : 48),
  );
}
const mint = "#008376",
  cold = "#8196aa",
  white = "#1a324f",
  gold = "#d75c17",
  bg = "#ffffff";
const active = (i) => Math.abs(i) > 1e-9;
export function renderCircuit(c, s, t, opts, fmt) {
  const {
    selected = -1,
    hover = -1,
    dots = true,
    arrows = true,
    labels = true,
    boxes,
    terminals,
    nodes,
    paths,
    branches,
    electrons,
  } = opts;
  function line(points, color, w = 2) {
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke();
  }
  function dot(x, y, r, color, stroke) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = 2;
      c.stroke();
    }
  }
  function text(str, x, y, color = white, size = 14, align = "center") {
    c.font = "600 " + size + "px system-ui";
    c.textAlign = align;
    c.fillStyle = color;
    c.fillText(str, x, y);
  }
  function flow(points, amps, showArrow = false) {
    if (!active(amps)) return;
    const speed = 32 + 75 * Math.log1p(12 * Math.abs(amps));
    const sign = Math.sign(amps) * (electrons ? -1 : 1);
    let offset = (((t * speed * sign) % 32) + 32) % 32;
    for (let j = 1; j < points.length; j++) {
      const [a, b] = points[j - 1],
        [x, y] = points[j],
        L = Math.hypot(x - a, y - b);
      if (!L) continue;
      const dx = (x - a) / L,
        dy = (y - b) / L;
      if (dots)
        for (; offset < L; offset += 32) {
          const X = a + dx * offset,
            Y = b + dy * offset;
          dot(X, Y, 6, "#ffffff88");
          dot(X, Y, 3.2, electrons ? "#2962e2" : "#007a70");
        }
      offset -= L;
      if (arrows && showArrow && L > 58) {
        const X = (a + x) / 2,
          Y = (b + y) / 2;
        c.save();
        c.translate(X, Y);
        c.rotate(Math.atan2(dy * sign, dx * sign));
        line(
          [
            [-7, -6],
            [0, 0],
            [-7, 6],
          ],
          white,
          2.5,
        );
        c.restore();
      }
    }
  }
  const points = new Map();
  for (const { path, id, amps } of s.wires) {
    line(path, "#e4edf4", 8);
    line(path, active(amps) ? "#189e91" : cold, 4);
    if (paths) {
      c.setLineDash([4, 6]);
      line(path, "#8f5aba", 2);
      c.setLineDash([]);
    }
    for (const pt of [path[0], path.at(-1)]) {
      const key = pt.join(",");
      points.set(key, (points.get(key) || 0) + 1);
    }
  }
  for (const { path, id, amps } of s.wires) {
    flow(path, amps, true);
    if (points.get(path[0].join(",")) >= 3) dot(...path[0], 5, mint);
    if (nodes)
      text("N" + id, path[0][0] + 7, path[0][1] - 9, "#2455b1", 12, "left");
  }
  s.rows.forEach((r, i) => {
    const {
      kind,
      at: [ax, ay, bx, by],
      amps,
      value,
    } = r;
    const x = (ax + bx) / 2,
      y = (ay + by) / 2,
      vertical = ax === bx;
    const on = active(amps),
      color = on ? mint : cold;
    const half = Math.hypot(bx - ax, by - ay) / 2;
    const focus = i === selected || i === hover;
    c.save();
    c.translate(x, y);
    c.rotate(Math.atan2(by - ay, bx - ax));
    if (focus || boxes) {
      c.beginPath();
      c.roundRect(-half - 7, -35, 2 * half + 14, 70, 12);
      c.fillStyle = focus ? "#ffbf5518" : "#ffffff06";
      c.fill();
      c.strokeStyle = focus ? gold : cold;
      c.lineWidth = 1.5;
      c.setLineDash(focus ? [] : [4, 5]);
      c.stroke();
      c.setLineDash([]);
    }
    const lead = kind === "S" ? 29 : kind === "R" ? 32 : kind === "V" ? 12 : 25;
    for (const d of [-1, 1])
      line(
        [
          [d * half, 0],
          [d * lead, 0],
        ],
        color,
        4,
      );
    if (kind === "R") {
      const zig = [
        [-32, 0],
        ...Array.from({ length: 9 }, (_, j) => [j * 7 - 28, j % 2 ? 12 : -12]),
        [32, 0],
      ];
      line(zig, "#fff", 7);
      line(zig, gold, 3);
    } else if (kind === "V") {
      for (const d of [-1, 1]) {
        const h = d < 0 ? 28 : 15;
        line(
          [
            [12 * d, -h],
            [12 * d, h],
          ],
          r.off ? cold : d < 0 ? gold : white,
          5,
        );
      }
    } else if (kind === "S") {
      line(
        [
          [-29, 0],
          [29, value ? 0 : -27],
        ],
        gold,
        5,
      );
      for (const d of [-1, 1]) dot(d * 29, 0, 6, bg, gold);
    } else if (kind === "B") {
      const light = 1 - Math.exp(-Math.abs(r.volts * amps) / 2.3);
      if (on) {
        c.save();
        c.globalAlpha = light;
        const g = c.createRadialGradient(0, 0, 0, 0, 0, 106);
        g.addColorStop(0, "#fff8a9");
        g.addColorStop(0.27, "#ffb02acf");
        g.addColorStop(0.55, "#ff9d183d");
        g.addColorStop(1, "#ff971100");
        c.fillStyle = g;
        c.fillRect(-106, -106, 212, 212);
        c.restore();
      }
      dot(
        0,
        0,
        25,
        on ? "rgba(255,190,66," + light + ")" : bg,
        on ? "#e18815" : cold,
      );
      if (on) {
        c.save();
        c.globalAlpha = light;
        for (let j = 0; j < 12; j++) {
          c.rotate(Math.PI / 6);
          if ((j + 1) % 6)
            line(
              [
                [32, 0],
                [33 + 8 * light, 0],
              ],
              "#ec9414",
              1.6,
            );
        }
        c.restore();
      }
      c.save();
      c.shadowColor = "#ffffa8";
      c.shadowBlur = light * 18;
      for (const d of [-1, 1])
        line(
          [
            [-17, 17 * d],
            [17, -17 * d],
          ],
          on ? "#a75307" : cold,
          3,
        );
      c.restore();
    } else {
      dot(0, 0, 25, bg, white);
      if (kind === "I")
        line(
          [
            [-13, 0],
            [13, 0],
            [4, -8],
            [13, 0],
            [4, 8],
          ],
          white,
          2,
        );
    }
    if (kind === "A" || kind === "M" || kind === "I") {
      flow(
        [
          [-half, 0],
          [-26, 0],
        ],
        amps,
      );
      flow(
        [
          [26, 0],
          [half, 0],
        ],
        amps,
      );
    } else
      flow(
        [
          [-half, 0],
          [half, 0],
        ],
        amps,
      );
    if (branches) {
      line(
        [
          [-half, 31],
          [half, 31],
        ],
        "#7a49a6",
      );
      text(r.a + " → " + r.b, 0, 28, "#7a49a6", 12);
    }
    if (terminals) for (const d of [-1, 1]) dot(d * half, 0, 5, bg, "#ff8383");
    c.restore();
    if (kind === "A" || kind === "M")
      text(kind === "A" ? "A" : "V", x, y + 6, white, 18);
    if (kind === "V") {
      const dx = Math.sign(bx - ax),
        dy = Math.sign(by - ay);
      for (const side of [-1, 1])
        text(
          side < 0 ? "+" : "−",
          x + dx * side * 26 - (vertical ? 28 : 0),
          y + dy * side * 26 + (vertical ? 5 : -27),
          side < 0 ? gold : white,
          16,
        );
    }
    if (!labels) return;
    const unit = { V: " V", I: " A", R: " Ω", B: " Ω" };
    const label =
      kind === "S"
        ? value
          ? "Closed"
          : "Open"
        : r.off
          ? "Off"
          : kind === "A"
            ? fmt(amps * 1000) + " mA"
            : kind === "M"
              ? fmt(r.volts) + " V"
              : fmt(value) + unit[kind];
    const left = x > 730,
      X = vertical ? x + (left ? -48 : 48) : x,
      Y = vertical
        ? y - 3
        : y > 285
          ? y - 69
          : y > 95 && y < 150
            ? y - 69
            : y + 57,
      align = vertical ? (left ? "right" : "left") : "center";
    text(r.name + "  " + label, X, Y, focus ? gold : white, 15, align);
    if (kind !== "S" && kind !== "A" && kind !== "M")
      text(
        fmt(Math.abs(amps) * 1000) + " mA",
        X,
        Y + 21,
        on ? mint : cold,
        13,
        align,
      );
  });
}
