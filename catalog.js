import { experiments } from "./experiments.js";
import { fieldsFor, example, solve } from "./network.js";
export function fields(config) {
  return config.type === "network"
    ? fieldsFor(config.branches)
    : catalog[config.type][3];
}
// [initial value, minimum, maximum, unit, label]
const g = [9.81, 0.1, 100, "m/s²", "Gravity"],
  mass = [2, 0.1, 100, "kg", "Mass"],
  angle = [45, 1, 90, "°", "Angle"],
  speed = [20, 1, 200, "m/s", "Launch speed"],
  height = [0, 0, 200, "m", "Launch height"],
  radius = [3, 0.1, 50, "m", "Radius"],
  voltage = [12, 0.1, 240, "V", "Voltage"],
  resistance = [100, 1, 10000, "Ω", "Resistance"];
export const catalog = {
  projectile: [
    "Projectile motion",
    "Mechanics",
    "x = v₀ cos(θ) t    ·    y = h + v₀ sin(θ) t − ½gt²",
    { speed, angle, height, g },
  ],
  incline: [
    "Inclined plane",
    "Mechanics",
    "a = g(sin θ − μₖ cos θ)  ·  downhill positive",
    {
      angle: [30, 1, 80, "°", "Slope"],
      length: [10, 1, 100, "m", "Travel distance"],
      v: [0, 0, 50, "m/s", "Initial speed"],
      mass,
      staticMu: [0.35, 0, 2, "", "Static friction"],
      mu: [0.2, 0, 2, "", "Kinetic friction"],
      g,
      flip: [0, 0, 1, "", "Downhill left"],
    },
  ],
  pendulum: [
    "Pendulum",
    "Mechanics",
    "θ″ = −(g/L) sin θ  ·  rigid rod",
    {
      length: [2, 0.1, 20, "m", "Length"],
      angle: [35, -150, 150, "°", "Release angle"],
      mass,
      g,
    },
  ],
  spring: [
    "Spring & mass",
    "Mechanics",
    "mx″ + bx′ + kx = 0  ·  displacement from equilibrium",
    {
      mass,
      k: [18, 0.1, 500, "N/m", "Stiffness"],
      x: [0.5, -5, 5, "m", "Displacement"],
      v: [0, -10, 10, "m/s", "Initial velocity"],
      b: [0.4, 0, 50, "kg/s", "Damping"],
      vertical: [0, 0, 1, "", "Vertical"],
    },
  ],
  collision: [
    "Collision",
    "Mechanics",
    "m₁u₁ + m₂u₂ = m₁v₁ + m₂v₂  ·  head-on",
    {
      m1: [2, 0.1, 100, "kg", "Left mass"],
      m2: [3, 0.1, 100, "kg", "Right mass"],
      u1: [4, -30, 30, "m/s", "Left velocity"],
      u2: [-2, -30, 30, "m/s", "Right velocity"],
      e: [0.9, 0, 1, "", "Restitution"],
    },
  ],
  pulley: [
    "Atwood pulley",
    "Mechanics",
    "a = g(m₂ − m₁)/(m₁ + m₂)  ·  ideal pulley",
    {
      m1: [2, 0.1, 100, "kg", "Left mass"],
      m2: [3, 0.1, 100, "kg", "Right mass"],
      travel: [4, 0.1, 50, "m", "Travel limit"],
      g,
    },
  ],
  circular: [
    "Circular motion",
    "Mechanics",
    "a = v²/r  ·  constant speed",
    { radius, v: [4, 0.1, 40, "m/s", "Speed"], mass },
  ],
  fall: [
    "Free fall",
    "Mechanics",
    "F = mg − ½ρ Cᴅ A v²  ·  downhill positive",
    {
      height: [40, 1, 1000, "m", "Drop height"],
      mass,
      area: [0.1, 0, 5, "m²", "Area"],
      drag: [0, 0, 2, "", "Drag coefficient"],
      density: [1.225, 0, 5, "kg/m³", "Air density"],
      g,
    },
  ],
  bounce: [
    "Bouncing ball",
    "Mechanics",
    "v after = −e × v before  ·  no air resistance",
    {
      height: [5, 0.1, 100, "m", "Drop height"],
      e: [0.78, 0, 1, "", "Restitution"],
      mass,
      g,
    },
  ],
  wave: [
    "Traveling wave",
    "Waves",
    "y = A sin(2π(x/λ − ft))",
    {
      amplitude: [0.5, 0.01, 10, "m", "Amplitude"],
      frequency: [1, 0.01, 20, "Hz", "Frequency"],
      wavelength: [3, 0.1, 20, "m", "Wavelength"],
    },
  ],
  standing: [
    "Standing wave",
    "Waves",
    "y = A sin(nπx/L) cos(nπvt/L)  ·  fixed ends",
    {
      amplitude: [0.4, 0.01, 5, "m", "Amplitude"],
      length: [6, 0.1, 50, "m", "String length"],
      harmonic: [3, 1, 10, "", "Harmonic"],
      v: [4, 0.1, 100, "m/s", "Wave speed"],
    },
  ],
  lens: [
    "Thin lens",
    "Optics",
    "1/f = 1/dₒ + 1/dᵢ  ·  negative f for a diverging lens",
    {
      f: [10, -100, 100, "cm", "Focal length"],
      distance: [30, 1, 200, "cm", "Object distance"],
      height: [6, 0.1, 50, "cm", "Object height"],
    },
  ],
  refraction: [
    "Refraction",
    "Optics",
    "n₁ sin θ₁ = n₂ sin θ₂  ·  angles from normal",
    {
      n1: [1, 1, 3, "", "Index above"],
      n2: [1.5, 1, 3, "", "Index below"],
      angle: [45, 0, 89, "°", "Incidence"],
    },
  ],
  circuit: [
    "DC circuit",
    "Electricity",
    "V = IR  ·  Bulbs are modeled as resistive loads",
    {
      voltage,
      resistance,
      r2: [150, 0, 10000, "Ω", "R₂ (0 omits)"],
      r3: [0, 0, 10000, "Ω", "R₃ (0 omits)"],
      parallel: [0, 0, 1, "", "Parallel"],
      open: [0, 0, 1, "", "Open switch"],
      off: [0, 0, 1, "", "Battery off"],
      lamp1: [0, 0, 1, "", "First lamp"],
      lamp2: [0, 0, 1, "", "Second lamp"],
      lamp3: [0, 0, 1, "", "Third lamp"],
    },
  ],
  network: [
    "DC network",
    "Electricity",
    "Kirchhoff’s laws · current from a to b · switches and ammeters use 1 mΩ",
    {},
  ],
  capacitor: [
    "RC circuit",
    "Electricity",
    "τ = RC  ·  ideal capacitor charging or discharging",
    {
      voltage,
      resistance: [1000, 1, 100000, "Ω", "Resistance"],
      capacitance: [1000, 1, 10000, "μF", "Capacitance"],
      discharge: [0, 0, 1, "", "Discharge"],
    },
  ],
  buoyancy: [
    "Buoyancy",
    "Fluids",
    "Fᵦ = ρgV submerged  ·  static equilibrium in a tank",
    {
      density: [700, 1, 20000, "kg/m³", "Block density"],
      fluid: [1000, 1, 14000, "kg/m³", "Fluid density"],
      volume: [0.02, 0.001, 10, "m³", "Block volume"],
      g,
    },
  ],
  ...experiments,
};
export function normalize({ type, params = {}, branches = example }) {
  if (!Object.hasOwn(catalog, type) || typeof type !== "string")
    throw Error("Choose a supported simulation type.");
  const fields = type === "network" ? fieldsFor(branches) : catalog[type][3],
    values = {};
  for (const key of Object.keys(params))
    if (!Object.hasOwn(fields, key)) throw Error("Unknown parameter: " + key);
  for (const [key, [initial, min, max, unit, label]] of Object.entries(
    fields,
  )) {
    const value = Object.hasOwn(params, key) ? params[key] : initial;
    if (
      !Number.isFinite(value) ||
      value < min ||
      value > max ||
      ((/^S[0-9]/.test(key) ||
        [
          "harmonic",
          "turns",
          "parallel",
          "discharge",
          "open",
          "lamp1",
          "lamp2",
          "lamp3",
          "off",
          "vertical",
          "flip",
        ].includes(key)) &&
        !Number.isInteger(value))
    )
      throw Error(
        label + " must be between " + min + " and " + max + " " + unit,
      );
    values[key] = value;
  }
  if ((type === "lens" || type === "mirror") && values.f === 0)
    throw Error("Focal length must be nonzero.");
  if (type === "magnetic" && values.charge === 0)
    throw Error("Use a nonzero charge.");
  if (type === "incline" && values.mu > values.staticMu)
    throw Error("Static friction must be at least kinetic friction.");
  if (type === "network") {
    const topology = branches.map(({ kind, a, b, at, off }) => {
      const row = { kind, a, b };
      if (off === true && ["V", "I"].includes(kind)) row.off = true;
      if (
        Array.isArray(at) &&
        at.length === 4 &&
        at.every((n) => Number.isFinite(n) && n >= 0 && n <= 1000) &&
        (at[0] !== at[2] || at[1] !== at[3])
      )
        row.at = at;
      return row;
    });
    solve(topology, values);
    return { type, params: values, branches: topology };
  }
  return { type, params: values };
}
