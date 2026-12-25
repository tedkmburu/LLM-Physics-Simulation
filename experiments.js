// Definitions are shared by the extraction guide, numeric editor and example library.
const g = [9.81, 0.1, 30, "m/s²", "Gravity"],
  mass = [2, 0.1, 100, "kg", "Mass"],
  length = [3, 0.2, 20, "m", "Length"],
  radius = [0.4, 0.05, 2, "m", "Radius"],
  angle = [35, 5, 80, "°", "Angle"],
  m1 = [3, 0.1, 20, "kg", "Left mass"],
  m2 = [2, 0.1, 20, "kg", "Right mass"],
  distance = [2, 0.1, 10, "m", "Separation"],
  f1 = [4, 0.1, 25, "Hz", "Frequency A"],
  f2 = [5, 0.1, 25, "Hz", "Frequency B"],
  wavelength = [540, 380, 750, "nm", "Wavelength"],
  field = [0.5, 0.01, 2, "T", "Magnetic field"],
  density = [1000, 100, 14000, "kg/m³", "Fluid density"],
  temp = [90, 0, 200, "°C", "Initial temperature"];
export const experiments = {
  orbit: [
    "Elliptical orbit",
    "Astronomy",
    "Kepler orbit around a fixed star. Distances in AU.",
    {
      axis: [1, 0.2, 5, "AU", "Semi-major axis"],
      ecc: [0.45, 0, 0.85, "", "Eccentricity"],
      star: [1, 0.1, 5, "M☉", "Stellar mass"],
    },
  ],
  binary: [
    "Binary stars",
    "Astronomy",
    "Two circular orbits around the common center of mass.",
    {
      star1: [2, 0.1, 10, "M☉", "Star A"],
      star2: [1, 0.1, 10, "M☉", "Star B"],
      gap: [1, 0.1, 5, "AU", "Separation"],
    },
  ],
  rolling: [
    "Rolling cylinder",
    "Mechanics",
    "Solid cylinder rolling without slipping. a = ⅔ g sin θ",
    { angle, length, radius, mass, g },
  ],
  lever: [
    "Lever balance",
    "Mechanics",
    "Net torque about a fixed pivot on a horizontal beam.",
    {
      m1,
      m2,
      left: [2, 0.2, 5, "m", "Left arm"],
      right: [3, 0.2, 5, "m", "Right arm"],
      g,
    },
  ],
  wheel: [
    "Flywheel",
    "Mechanics",
    "Constant torque on a solid disk starting from rest. I = ½mr²",
    { mass, radius, torque: [1, 0.1, 20, "N·m", "Torque"] },
  ],
  lift: [
    "Elevator scale",
    "Mechanics",
    "From rest to rest with equal acceleration and braking intervals.",
    {
      mass: [65, 10, 150, "kg", "Passenger mass"],
      height: [10, 1, 60, "m", "Rise"],
      acc: [2, 0.1, 8, "m/s²", "Acceleration"],
    },
  ],
  coupled: [
    "Coupled springs",
    "Mechanics",
    "Equal masses and end springs. The left mass starts displaced.",
    {
      mass,
      k: [12, 1, 60, "N/m", "End springs"],
      link: [4, 0.1, 40, "N/m", "Middle spring"],
      offset: [0.4, -1, 1, "m", "Initial offset"],
    },
  ],
  conical: [
    "Conical pendulum",
    "Mechanics",
    "Steady rotation at a fixed angle from vertical.",
    { length, angle, mass, g },
  ],
  track: [
    "Energy on a track",
    "Mechanics",
    "Frictionless bead on a semicircle, released from rest.",
    { radius, angle: [35, -80, 80, "°", "Release angle"], mass, g },
  ],
  vectors: [
    "Force addition",
    "Mechanics",
    "Two forces at one point. Angles measured counterclockwise from +x.",
    {
      force1: [8, 0, 50, "N", "Force A"],
      force2: [6, 0, 50, "N", "Force B"],
      angle1: [25, 0, 360, "°", "Direction A"],
      angle2: [120, 0, 360, "°", "Direction B"],
    },
  ],
  slits: [
    "Double slit",
    "Optics",
    "Far-field interference from two narrow slits. Bright spacing ≈ λL/d.",
    {
      wavelength,
      gap: [0.25, 0.05, 1, "mm", "Slit spacing"],
      length: [2, 0.5, 5, "m", "Screen distance"],
    },
  ],
  beats: [
    "Wave beats",
    "Waves",
    "Two tones of equal amplitude. Beat frequency = |f₁ − f₂|.",
    { f1, f2, amplitude: [1, 0.1, 3, "cm", "Amplitude"] },
  ],
  doppler: [
    "Doppler effect",
    "Waves",
    "Stationary listeners and a moving, subsonic source.",
    {
      speed: [20, 0, 90, "m/s", "Source speed"],
      sound: [100, 100, 400, "m/s", "Wave speed"],
      frequency: [5, 1, 60, "Hz", "Frequency"],
    },
  ],
  reflection: [
    "Plane mirror",
    "Optics",
    "Equal angles measured from the mirror normal.",
    { angle, distance: [2, 0.1, 5, "m", "Object distance"] },
  ],
  mirror: [
    "Curved mirror",
    "Optics",
    "Paraxial mirror equation. Negative focal length for a convex mirror.",
    {
      f: [12, -80, 80, "cm", "Focal length"],
      distance: [30, 1, 120, "cm", "Object distance"],
      height: [5, 1, 25, "cm", "Object height"],
    },
  ],
  charges: [
    "Coulomb force",
    "Electricity",
    "F = k |q₁q₂| / r² in vacuum. Charges held fixed.",
    {
      q1: [4, -10, 10, "μC", "Left charge"],
      q2: [-3, -10, 10, "μC", "Right charge"],
      distance,
    },
  ],
  magnetic: [
    "Magnetic deflection",
    "Electricity",
    "Particle launched perpendicular to a uniform field into the page.",
    {
      field,
      charge: [1, -3, 3, "μC", "Charge"],
      mass: [1, 0.1, 10, "μg", "Particle mass"],
      speed: [40, 1, 200, "m/s", "Speed"],
    },
  ],
  induction: [
    "Rotating coil",
    "Electricity",
    "Open-circuit generator. EMF = NBAω sin(ωt).",
    {
      field,
      area: [0.2, 0.01, 1, "m²", "Coil area"],
      turns: [30, 1, 200, "", "Turns"],
      frequency: [1, 0.1, 10, "Hz", "Rotation rate"],
    },
  ],
  hydraulic: [
    "Hydraulic press",
    "Fluids",
    "Ideal incompressible fluid. Pressure is transmitted equally.",
    {
      force: [100, 1, 1000, "N", "Input force"],
      a1: [10, 1, 50, "cm²", "Input area"],
      a2: [60, 10, 200, "cm²", "Output area"],
      stroke: [5, 1, 25, "cm", "Input travel"],
    },
  ],
  jet: [
    "Water jet",
    "Fluids",
    "Steady water level. Torricelli outflow followed by free fall.",
    {
      head: [2, 0.1, 8, "m", "Water above outlet"],
      height: [1, 0.1, 5, "m", "Outlet height"],
      g,
    },
  ],
  pressure: [
    "Fluid pressure",
    "Fluids",
    "Gauge pressure increases linearly with depth.",
    { depth: [3, 0.1, 20, "m", "Probe depth"], density, g },
  ],
  cooling: [
    "Newton’s cooling",
    "Thermal",
    "Constant room temperature and a single thermal time constant.",
    {
      temp,
      room: [22, 0, 60, "°C", "Room temperature"],
      tau: [120, 5, 900, "s", "Time constant"],
    },
  ],
  piston: [
    "Gas compression",
    "Thermal",
    "Isothermal compression of a fixed amount of ideal gas. PV is constant.",
    {
      pressure: [100, 20, 500, "kPa", "Initial pressure"],
      volume: [4, 1, 20, "L", "Initial volume"],
      ratio: [2, 1, 5, "", "Compression ratio"],
    },
  ],
};
const { PI, cos, sin, sqrt, abs, exp } = Math,
  turn = 2 * PI,
  rad = PI / 180,
  year = 365.25 * 86400,
  AU = 149597870700;
// Each sample is evaluated directly at simulated time so that replay and seeking agree.
export function experiment(type, p, scene) {
  const {
      mass: m,
      g,
      length: L,
      radius: r,
      m1,
      m2,
      distance: d,
      field: B,
      frequency: f,
      speed: v,
      height: h,
    } = p,
    a = p.angle * rad;
  const still = (data) => scene(0, () => data);
  switch (type) {
    case "orbit": {
      const e = p.ecc,
        T = year * sqrt(p.axis ** 3 / p.star);
      return scene(T, (t) => {
        const mean = (turn * t) / T;
        let E = mean;
        for (let i = 0; i < 10; i++)
          E -= (E - e * sin(E) - mean) / (1 - e * cos(E));
        const dist = p.axis * (1 - e * cos(E));
        return {
          E,
          metrics: {
            "Radius (AU)": dist,
            "Speed (km/s)":
              ((turn * AU) / year / 1000) *
              sqrt(p.star * (2 / dist - 1 / p.axis)),
            "Period (days)": T / 86400,
            "Periapsis (AU)": p.axis * (1 - e),
          },
        };
      });
    }
    case "binary": {
      const total = p.star1 + p.star2,
        T = year * sqrt(p.gap ** 3 / total),
        r1 = (p.gap * p.star2) / total,
        r2 = p.gap - r1;
      return scene(T, (t) => ({
        theta: (turn * t) / T,
        r1,
        r2,
        metrics: {
          "Orbit A (AU)": r1,
          "Orbit B (AU)": r2,
          "Period (days)": T / 86400,
          "Relative km/s": (turn * p.gap * AU) / T / 1000,
        },
      }));
    }
    case "rolling": {
      const acc = (2 * g * sin(a)) / 3;
      return scene(sqrt((2 * L) / acc), (t) => {
        const x = (acc * t * t) / 2,
          u = acc * t;
        return {
          x,
          theta: x / r,
          metrics: {
            "Travel (m)": x,
            "Speed (m/s)": u,
            "Spin (rad/s)": u / r,
            "Rotation (J)": (m * u * u) / 4,
          },
        };
      });
    }
    case "lever": {
      const left = p.left * m1 * g,
        right = p.right * m2 * g;
      return still({
        left,
        right,
        metrics: {
          "Left (N·m)": left,
          "Right (N·m)": right,
          "Net (N·m)": left - right,
          "Tips toward":
            abs(left - right) < 1e-9
              ? "Balanced"
              : left > right
                ? "Left"
                : "Right",
        },
      });
    }
    case "wheel": {
      const I = 0.5 * m * r * r,
        alpha = p.torque / I;
      return scene(sqrt((8 * turn) / alpha), (t) => ({
        theta: 0.5 * alpha * t * t,
        metrics: {
          "Inertia (kg·m²)": I,
          "α (rad/s²)": alpha,
          "ω (rad/s)": alpha * t,
          "Kinetic (J)": 0.5 * I * (alpha * t) ** 2,
        },
      }));
    }
    case "lift": {
      const half = sqrt(h / p.acc),
        T = 2 * half;
      return scene(T, (t) => {
        const acc = t >= T ? 0 : t < half ? p.acc : -p.acc,
          x = t < half ? 0.5 * p.acc * t * t : h - 0.5 * p.acc * (T - t) ** 2,
          N = m * (9.81 + acc);
        return {
          x,
          N,
          metrics: {
            "Height (m)": x,
            "Speed (m/s)": p.acc * Math.min(t, T - t),
            "Scale (N)": N,
            "Weight (N)": m * 9.81,
          },
        };
      });
    }
    case "coupled": {
      const w = sqrt(p.k / m),
        u = sqrt((p.k + 2 * p.link) / m);
      return scene((6 * turn) / w, (t) => {
        const x = (p.offset * (cos(w * t) + cos(u * t))) / 2,
          y = (p.offset * (cos(w * t) - cos(u * t))) / 2;
        return {
          x,
          y,
          metrics: {
            "Left (m)": x,
            "Right (m)": y,
            "Slow (Hz)": w / turn,
            "Fast (Hz)": u / turn,
          },
        };
      });
    }
    case "conical": {
      const R = L * sin(a),
        T = turn * sqrt((L * cos(a)) / g);
      return scene(2 * T, (t) => ({
        theta: (turn * t) / T,
        metrics: {
          "Radius (m)": R,
          "Period (s)": T,
          "Speed (m/s)": (turn * R) / T,
          "Tension (N)": (m * g) / cos(a),
        },
      }));
    }
    case "track": {
      // Integrate angular motion once per configuration using velocity Verlet.
      const w = sqrt(g / r),
        dt = 0.002 / w,
        states = [[-a, 0]];
      return scene(14 / w, (t) => {
        const n = Math.round(t / dt);
        while (states.length <= n) {
          let [q, u] = states.at(-1);
          u -= (w * w * sin(q) * dt) / 2;
          q += dt * u;
          u -= (w * w * sin(q) * dt) / 2;
          states.push([q, u]);
        }
        const [theta, u] = states[n],
          y = r * (1 - cos(theta));
        return {
          theta,
          metrics: {
            "Height (m)": y,
            "Speed (m/s)": abs(r * u),
            "Potential (J)": m * g * y,
            "Kinetic (J)": (m * (r * u) ** 2) / 2,
          },
        };
      });
    }
    case "vectors": {
      const x = p.force1 * cos(p.angle1 * rad),
        y = p.force1 * sin(p.angle1 * rad),
        X = x + p.force2 * cos(p.angle2 * rad),
        Y = y + p.force2 * sin(p.angle2 * rad),
        net = Math.hypot(X, Y);
      return still({
        x,
        y,
        X,
        Y,
        metrics: {
          "Net force (N)": net,
          "Horizontal (N)": X,
          "Vertical (N)": Y,
          "Angle (°)": net < 1e-9 ? "—" : (Math.atan2(Y, X) / rad + 360) % 360,
        },
      });
    }
    case "slits": {
      const spacing = (p.wavelength * 0.001 * L) / p.gap;
      return still({
        spacing,
        metrics: {
          "Fringe (mm)": spacing,
          "Light (nm)": p.wavelength,
          "Slits (mm)": p.gap,
          "Screen (m)": L,
        },
      });
    }
    case "beats": {
      const beat = abs(p.f1 - p.f2);
      return scene(
        beat ? Math.min(3 / beat, 20 / Math.max(p.f1, p.f2)) : 4 / p.f1,
        (t) => ({
          at: (x) =>
            p.amplitude * (sin(turn * p.f1 * x) + sin(turn * p.f2 * x)),
          metrics: {
            "Beat (Hz)": beat,
            "Mean (Hz)": (p.f1 + p.f2) / 2,
            "Period (s)": beat ? 1 / beat : "—",
            "Peak (cm)": 2 * p.amplitude,
          },
        }),
      );
    }
    case "doppler": {
      return scene(10 / f, (t) => ({
        metrics: {
          "Ahead (Hz)": (f * p.sound) / (p.sound - v),
          "Behind (Hz)": (f * p.sound) / (p.sound + v),
          "Ahead λ (m)": (p.sound - v) / f,
          "Behind λ (m)": (p.sound + v) / f,
        },
      }));
    }
    case "reflection":
      return still({
        metrics: {
          "Incident (°)": p.angle,
          "Reflected (°)": p.angle,
          "Image (m)": d,
          "Separation (m)": 2 * d,
        },
      });
    case "mirror": {
      const di = d === p.f ? Infinity : (p.f * d) / (d - p.f);
      return still({
        di,
        metrics: {
          "Image (cm)": di,
          "Height (cm)": (-di * h) / d,
          Magnification: -di / d,
          "Image type": !Number.isFinite(di)
            ? "Infinity"
            : di < 0
              ? "Virtual"
              : "Real",
        },
      });
    }
    case "charges": {
      const F = (8.9875517923e-3 * p.q1 * p.q2) / d ** 2;
      return still({
        F,
        metrics: {
          "Force (N)": abs(F),
          "Potential (J)": F * d,
          "Distance (m)": d,
          Interaction: !F ? "None" : F < 0 ? "Attract" : "Repel",
        },
      });
    }
    case "magnetic": {
      const w = (1000 * p.charge * B) / m,
        T = turn / abs(w);
      return scene(T, (t) => ({
        theta: w * t,
        metrics: {
          "Radius (m)": v / abs(w),
          "Period (ms)": 1000 * T,
          "Force (μN)": abs(p.charge * B * v),
          "Speed (m/s)": v,
        },
      }));
    }
    case "induction": {
      const peak = B * p.area * p.turns * turn * f;
      return scene(3 / f, (t) => ({
        theta: turn * f * t,
        metrics: {
          "EMF (V)": peak * sin(turn * f * t),
          "Peak (V)": peak,
          "Flux (Wb)": B * p.area * cos(turn * f * t),
          "Period (s)": 1 / f,
        },
      }));
    }
    case "hydraulic": {
      const ratio = p.a2 / p.a1;
      return scene(4, (t) => ({
        metrics: {
          "Output (N)": p.force * ratio,
          "Pressure (kPa)": (p.force * 10) / p.a1,
          "Rise (cm)": ((t / 4) * p.stroke) / ratio,
          "Work (J)": (p.force * p.stroke * t) / 400,
        },
      }));
    }
    case "jet": {
      const u = sqrt(2 * g * p.head),
        T = sqrt((2 * h) / g);
      return scene(4 * T, (t) => ({
        T,
        metrics: {
          "Exit (m/s)": u,
          "Flight (s)": T,
          "Range (m)": u * T,
          "Impact (m/s)": sqrt(u * u + 2 * g * h),
        },
      }));
    }
    case "pressure": {
      const gauge = (p.density * g * p.depth) / 1000;
      return still({
        metrics: {
          "Gauge (kPa)": gauge,
          "Absolute (kPa)": gauge + 101.325,
          "Depth (m)": p.depth,
          "Density (kg/m³)": p.density,
        },
      });
    }
    case "cooling": {
      const at = (t) => p.room + (p.temp - p.room) * exp(-t / p.tau);
      return scene(5 * p.tau, (t) => ({
        at,
        metrics: {
          "Object (°C)": at(t),
          "Room (°C)": p.room,
          "Rate (°C/s)": (p.room - at(t)) / p.tau,
          "Time (s)": t,
        },
      }));
    }
    case "piston": {
      return scene(5, (t) => {
        const ratio = 1 + ((p.ratio - 1) * t) / 5;
        return {
          ratio,
          metrics: {
            "Pressure (kPa)": p.pressure * ratio,
            "Volume (L)": p.volume / ratio,
            "Work in (J)": p.pressure * p.volume * Math.log(ratio),
            "PV (J)": p.pressure * p.volume,
          },
        };
      });
    }
  }
}
