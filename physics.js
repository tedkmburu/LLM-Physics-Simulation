import { experiment } from "./experiments.js";
import { simple, layout } from "./circuit.js";
import { solve } from "./network.js";
const { sin, cos, sqrt, abs, PI, exp, acos, asin } = Math;
export const rad = PI / 180;
// All samples depend only on elapsed simulation time. Seeking and replay use the same solution.
export function model({ type, params: p, branches }) {
  const {
    speed,
    angle,
    g,
    mass: m,
    height: h,
    length: L,
    v,
    k,
    b,
    m1,
    m2,
    u1,
    u2,
    e,
    radius: r,
    frequency,
    amplitude: A,
    wavelength,
    voltage: V,
    resistance: R,
  } = p;
  const a = angle * rad;
  const scene = (duration, sample, extra = {}) => ({
    type,
    p,
    duration,
    sample,
    ...extra,
  });
  switch (type) {
    default:
      return experiment(type, p, scene);
    case "projectile": {
      const vx = angle === 90 ? 0 : speed * cos(a),
        vy = speed * sin(a),
        T = (vy + sqrt(vy * vy + 2 * g * h)) / g;
      const point = (t) => ({
        x: vx * t,
        y: Math.max(0, h + t * (vy - (g * t) / 2)),
      });
      return scene(
        T,
        (t) => {
          const { x, y } = point(t);
          return {
            x,
            y,
            vx,
            vy: vy - g * t,
            metrics: {
              "Distance (m)": x,
              "Height (m)": y,
              "Speed (m/s)": Math.hypot(vx, vy - g * t),
              "Range (m)": vx * T,
            },
          };
        },
        { point, peak: h + (vy * vy) / (2 * g), range: vx * T },
      );
    }
    case "incline": {
      const N = m * g * cos(a),
        drive = m * g * sin(a),
        stuck = v === 0 && drive <= p.staticMu * N + 1e-10,
        F = stuck ? drive : p.mu * N,
        acc = stuck ? 0 : (drive - F) / m;
      const finish = v * v + 2 * acc * L;
      const T = stuck
        ? 0
        : finish < 0
          ? -v / acc
          : (2 * L) / (v + sqrt(finish));
      return scene(
        T,
        (t) => ({
          fraction: (v * t + (acc * t * t) / 2) / L,
          metrics: {
            "Speed (m/s)": v + acc * t,
            "Accel. (m/s²)": acc,
            "Normal (N)": N,
            "Friction (N)": F,
          },
        }),
        { stuck },
      );
    }
    case "pendulum": {
      // Velocity Verlet, with the step scaled to the natural frequency.
      const w = sqrt(g / L),
        dt = 0.002 / w,
        states = [{ theta: a, omega: 0 }];
      return scene((8 * PI) / w, (t) => {
        const i = Math.round(t / dt);
        while (states.length <= i) {
          let { theta, omega } = states.at(-1);
          omega -= (dt * w * w * sin(theta)) / 2;
          theta += omega * dt;
          omega -= (dt * w * w * sin(theta)) / 2;
          states.push({ theta, omega });
        }
        const { theta, omega } = states[i];
        return {
          theta,
          omega,
          metrics: {
            "Angle (°)": theta / rad,
            "Speed (m/s)": abs(omega) * L,
            "Kinetic (J)": (m * (omega * L) ** 2) / 2,
            "Potential (J)": m * g * L * (1 - cos(theta)),
          },
        };
      });
    }
    case "spring": {
      const alpha = b / (2 * m),
        w2 = k / m,
        d = w2 - alpha * alpha,
        w = sqrt(abs(d)),
        x0 = p.x;
      return scene(
        (8 * PI) / sqrt(w2),
        (t) => {
          // Fundamental solutions, avoiding cosh overflow under heavy damping.
          let C, S;
          if (w < 1e-7) {
            C = exp(-alpha * t);
            S = t * C;
          } else if (d > 0) {
            C = exp(-alpha * t) * cos(w * t);
            S = (exp(-alpha * t) * sin(w * t)) / w;
          } else {
            const hi = exp((-alpha + w) * t),
              lo = exp((-alpha - w) * t);
            C = (hi + lo) / 2;
            S = (hi - lo) / (2 * w);
          }
          const x = x0 * C + (v + alpha * x0) * S,
            velocity = v * C - (w2 * x0 + alpha * v) * S;
          return {
            x,
            velocity,
            metrics: {
              "Offset (m)": x,
              "Velocity (m/s)": velocity,
              "Spring (N)": -k * x,
              "Energy (J)": (k * x * x + m * velocity ** 2) / 2,
            },
          };
        },
        { limit: Math.max(0.01, Math.hypot(x0, v / sqrt(w2))) },
      );
    }
    case "collision": {
      const hit = u1 > u2 ? 8 / (u1 - u2) : Infinity,
        T = Number.isFinite(hit) ? 2 * hit : 3,
        J = ((1 + e) * (u1 - u2)) / (1 / m1 + 1 / m2);
      const point = (t) => {
        const after = t >= hit,
          v1 = after ? u1 - J / m1 : u1,
          v2 = after ? u2 + J / m2 : u2;
        return {
          x1: -4 + u1 * Math.min(hit, t) + v1 * Math.max(0, t - hit),
          x2: 4 + u2 * Math.min(hit, t) + v2 * Math.max(0, t - hit),
          v1,
          v2,
        };
      };
      return scene(
        T,
        (t) => {
          const s = point(t);
          return {
            ...s,
            metrics: {
              "Left (m/s)": s.v1,
              "Right (m/s)": s.v2,
              "p (kg·m/s)": m1 * s.v1 + m2 * s.v2,
              "Kinetic (J)": (m1 * s.v1 ** 2 + m2 * s.v2 ** 2) / 2,
            },
          };
        },
        { limit: Math.max(4, abs(point(T).x1), abs(point(T).x2)) },
      );
    }
    case "pulley": {
      const acc = (g * (m2 - m1)) / (m1 + m2);
      return scene(acc ? sqrt((2 * p.travel) / abs(acc)) : 0, (t) => ({
        fraction: (acc * t * t) / (2 * p.travel),
        metrics: {
          "Travel (m)": (acc * t * t) / 2,
          "Speed (m/s)": abs(acc * t),
          "Accel. (m/s²)": acc,
          "Tension (N)": (2 * g * m1 * m2) / (m1 + m2),
        },
      }));
    }
    case "circular":
      return scene((4 * PI * r) / v, (t) => ({
        theta: (v * t) / r,
        metrics: {
          "Speed (m/s)": v,
          "Accel. (m/s²)": (v * v) / r,
          "Force (N)": (m * v * v) / r,
          "Period (s)": (2 * PI * r) / v,
        },
      }));
    case "fall": {
      const c = (p.density * p.area * p.drag) / (2 * m);
      const T = c
        ? sqrt(1 / (g * c)) *
          (c * h + Math.log1p(sqrt(-Math.expm1(-2 * c * h))))
        : sqrt((2 * h) / g);
      return scene(T, (t) => {
        const z = t * sqrt(g * c),
          speed = c ? sqrt(g / c) * Math.tanh(z) : g * t,
          y = Math.max(
            0,
            h -
              (c
                ? (z + Math.log1p(exp(-2 * z)) - Math.LN2) / c
                : (g * t * t) / 2),
          );
        return {
          y,
          speed,
          metrics: {
            "Height (m)": y,
            "Speed (m/s)": speed,
            "Weight (N)": m * g,
            "Drag (N)": m * c * speed ** 2,
          },
        };
      });
    }
    case "bounce": {
      const first = sqrt((2 * h) / g),
        impact = g * first;
      return scene(
        first *
          (1 + 2 * e ** 1 + 2 * e ** 2 + 2 * e ** 3 + 2 * e ** 4 + 2 * e ** 5),
        (t) => {
          let count = 0,
            y = h - (g * t * t) / 2,
            velocity = -g * t;
          if (t >= first) {
            let elapsed = t - first,
              u = impact * e;
            count = 1;
            while (u > 1e-9 && elapsed >= (2 * u) / g) {
              elapsed -= (2 * u) / g;
              u *= e;
              count++;
            }
            y = u ? elapsed * (u - (g * elapsed) / 2) : 0;
            velocity = u ? u - g * elapsed : 0;
          }
          return {
            y: Math.max(0, y),
            speed: -velocity,
            metrics: {
              "Height (m)": Math.max(0, y),
              "Velocity (m/s)": velocity,
              Bounces: count,
              "Energy (J)": m * (g * y + (velocity * velocity) / 2),
            },
          };
        },
      );
    }
    case "wave":
    case "standing": {
      const fixed = type === "standing",
        lambda = fixed ? (2 * L) / p.harmonic : wavelength,
        f = fixed ? v / lambda : frequency;
      return scene(4 / f, (t) => ({
        at: (x) =>
          A *
          (fixed
            ? sin(PI * x * p.harmonic) * cos(2 * PI * f * t)
            : sin(2 * PI * (x * 3 - f * t))),
        metrics: {
          "Frequency (Hz)": f,
          "Speed (m/s)": lambda * f,
          "Period (s)": 1 / f,
          "Length λ (m)": lambda,
        },
      }));
    }
    case "lens": {
      const { distance: d, f } = p,
        di = d === f ? Infinity : (d * f) / (d - f);
      return scene(0, () => ({
        di,
        metrics: {
          "Image (cm)": di,
          "Height (cm)": (-h * di) / d,
          Magnification: -di / d,
          "Image type": d === f ? "Infinity" : di < 0 ? "Virtual" : "Real",
        },
      }));
    }
    case "refraction": {
      const q = (p.n1 * sin(a)) / p.n2,
        theta = q > 1 ? null : asin(q);
      return scene(0, () => ({
        theta,
        metrics: {
          "Incident (°)": angle,
          "Reflected (°)": angle,
          "Refracted (°)": theta === null ? "TIR" : theta / rad,
          "Critical (°)": p.n1 > p.n2 ? asin(p.n2 / p.n1) / rad : "—",
        },
      }));
    }
    case "network": {
      const solution = layout(solve(branches, p), branches);
      return scene(0, () => solution, { flow: true });
    }
    case "circuit": {
      const solution = simple(p);
      return scene(0, () => solution, { flow: true });
    }
    case "capacitor": {
      const C = p.capacitance * 1e-6,
        tau = R * C;
      return scene(
        6 * tau,
        (t) => {
          const factor = exp(-t / tau),
            U = V * (p.discharge ? factor : 1 - factor),
            I = ((p.discharge ? -1 : 1) * V * factor) / R;
          return {
            U,
            I,
            metrics: {
              "Voltage (V)": U,
              "Current (mA)": 1000 * I,
              "Charge (mC)": 1000 * C * U,
              "τ (s)": tau,
            },
          };
        },
        { tau },
      );
    }
    case "buoyancy": {
      const fraction = Math.min(1, p.density / p.fluid),
        weight = p.density * g * p.volume,
        F = p.fluid * g * p.volume * fraction;
      return scene(0, () => ({
        fraction,
        metrics: {
          "Submerged (%)": fraction * 100,
          "Weight (N)": weight,
          "Buoyancy (N)": F,
          "Support (N)": weight - F,
        },
      }));
    }
  }
}
