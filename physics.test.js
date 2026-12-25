import test from "node:test";
import assert from "node:assert/strict";
import { catalog, normalize } from "./catalog.js";
import { model } from "./physics.js";
const sim = (type, params) => model(normalize({ type, params }));
const near = (a, b, tol = 1e-8) =>
  assert.ok(Math.abs(a - b) < tol, a + " ≠ " + b);
test("all templates produce four readouts, including at slider limits", () => {
  for (const type of Object.keys(catalog)) {
    for (const index of [0, 1, 2]) {
      const scene = sim(
        type,
        Object.fromEntries(
          Object.entries(catalog[type][3]).map(([k, field]) => [
            k,
            field[index],
          ]),
        ),
      );
      assert.ok(Number.isFinite(scene.duration) && scene.duration >= 0);
      for (const f of [0, 0.5, 1]) {
        const metrics = Object.values(scene.sample(scene.duration * f).metrics);
        assert.equal(metrics.length, 4);
        for (const value of metrics)
          assert.ok(typeof value === "string" || Number.isFinite(value), type);
      }
    }
  }
});
test("projectile landing and vertical launch", () => {
  const p = sim("projectile", { speed: 10, g: 10 });
  near(p.range, 10);
  near(p.peak, 2.5);
  near(p.sample(p.duration).y, 0);
  near(sim("projectile", { angle: 90 }).range, 0);
});
test("static friction, stopping and a balanced pulley", () => {
  assert.equal(sim("incline", { angle: 5 }).duration, 0);
  const moving = sim("incline", { angle: 5, v: 1 });
  near(moving.sample(moving.duration).metrics["Speed (m/s)"], 0);
  near(sim("pulley", { m1: 2, m2: 2 }).sample(0).metrics["Tension (N)"], 19.62);
});
test("pendulum energy and all three damping regimes", () => {
  const pendulum = sim("pendulum", { angle: 115 });
  const energy = (t) => {
    const s = pendulum.sample(t).metrics;
    return s["Kinetic (J)"] + s["Potential (J)"];
  };
  near(energy(0), energy(3.1), 0.0002);
  for (const b of [0, 4, 10]) {
    const spring = sim("spring", { mass: 1, k: 4, b, v: 2 });
    near(spring.sample(0).velocity, 2);
    assert.ok(spring.sample(2).metrics["Energy (J)"] <= 2.500001);
  }
});
test("collision conserves momentum and applies restitution", () => {
  const c = sim("collision", { e: 0.6 }),
    end = c.sample(c.duration);
  near(end.v2 - end.v1, 3.6);
  near(end.metrics["p (kg·m/s)"], 2);
});
test("drag slows a fall and remains stable at high drag", () => {
  const free = sim("fall"),
    drag = sim("fall", { drag: 1, area: 5, mass: 0.1, height: 1000 });
  assert.ok(sim("fall", { drag: 1 }).duration > free.duration);
  near(drag.sample(drag.duration).y, 0);
});
test("virtual images, focal singularity and total internal reflection", () => {
  near(sim("lens", { distance: 5 }).sample(0).di, -10);
  assert.equal(sim("lens", { distance: 10 }).sample(0).di, Infinity);
  assert.equal(sim("refraction", { n1: 1.5, n2: 1 }).sample(0).theta, null);
});
test("series, parallel, mixed branches, RC time constant", () => {
  near(sim("circuit").sample(0).I, 12 / 250);
  near(sim("circuit", { parallel: 1 }).sample(0).I, 12 / 60);
  const { rows } = sim("network").sample(0);
  near(rows[1].amps, 12 / 232);
  near(rows[1].amps, rows[2].amps + rows[3].amps);
  const cap = sim("capacitor");
  near(cap.sample(cap.tau).U, 12 * (1 - 1 / Math.E));
});
test("reject unsafe, unknown and singular configurations", () => {
  assert.throws(() => sim("spring", { mass: 0 }));
  assert.throws(() => sim("constructor"));
  assert.throws(() => sim("wave", { frequency: NaN }));
  assert.throws(() => sim("lens", { f: 0 }));
  assert.throws(() =>
    normalize({ type: "network", branches: [{ kind: "M", a: 1, b: 0 }] }),
  );
});

import { demo, mixed, hit } from "./circuit.js";
test("parallel lamps split current and dissipate the supplied power", () => {
  const { rows, wires, I } = model(normalize(demo)).sample(0);
  near(I, 0.35);
  near(rows[2].amps, 0.25);
  near(rows[3].amps, 0.1);
  near(
    rows.reduce((sum, r) => sum + r.volts * r.amps, 0),
    0,
  );
  near(
    wires.find(
      (w) => w.id === 2 && w.path[0][0] === 526 && w.path[1][0] === 700,
    ).amps,
    0.1,
  );
  assert.equal(hit(rows, 243, 78), 1);
  assert.equal(hit(rows, 526, 190), 2);
  assert.equal(hit(rows, 330, 200), -1);
});
test("open switch and disabled battery stop every current, with distinct voltages", () => {
  for (const property of ["off", "open"]) {
    const state = model(
      normalize({ type: "circuit", params: { ...demo.params, [property]: 1 } }),
    ).sample(0);
    for (const row of [...state.wires, ...state.rows]) near(row.amps, 0);
    near(state.rows[1].volts, property === "open" ? 12 : 0);
  }
});
test("mixed circuit retains terminals and component state through JSON replay", () => {
  const config = normalize(mixed);
  const live = model(config).sample(0);
  near(live.rows[0].amps, -live.rows[5].amps);
  near(live.rows[2].amps, live.rows[3].amps + live.rows[4].amps);
  near(live.rows[3].amps, 2 * live.rows[4].amps);
  config.params.S2 = 0;
  const saved = normalize(JSON.parse(JSON.stringify(config)));
  assert.deepEqual(saved, config);
  const stopped = model(saved).sample(0);
  for (const row of [...stopped.rows, ...stopped.wires]) near(row.amps, 0);
  near(stopped.rows[1].volts, 12);
  config.params.S2 = 1;
  config.branches[0].off = true;
  const disabled = model(normalize(config)).sample(0);
  near(disabled.rows[0].volts, 0);
  near(disabled.rows[0].amps, 0);
});
test("replay legacy circuit parameters without converting resistors to lamps", () => {
  const state = sim("circuit", {
    voltage: 12,
    resistance: 100,
    r2: 150,
    r3: 0,
    parallel: 0,
    open: 0,
  }).sample(0);
  assert.deepEqual(
    state.rows.map((r) => r.kind),
    ["V", "S", "R", "R"],
  );
  near(state.I, 0.048);
});

test("the expanded library round-trips all 40 templates", () => {
  assert.equal(Object.keys(catalog).length, 40);
  for (const type of Object.keys(catalog)) {
    const config = normalize({ type });
    assert.deepEqual(normalize(JSON.parse(JSON.stringify(config))), config);
    const scene = model(config);
    const initial = scene.sample(0).metrics;
    scene.sample(scene.duration);
    assert.deepEqual(scene.sample(0).metrics, initial);
  }
});
test("orbital periods and barycentric distances", () => {
  const earth = sim("orbit", { ecc: 0 });
  near(earth.duration / 86400, 365.25);
  near(earth.sample(0).metrics["Radius (AU)"], 1);
  const pair = sim("binary").sample(0);
  near(pair.r1 + pair.r2, 1);
  near(pair.r1 * 2, pair.r2);
});
test("mechanical energies, coupled modes, and elevator scale", () => {
  const track = sim("track");
  const energy = (t) => {
    const m = track.sample(t).metrics;
    return m["Potential (J)"] + m["Kinetic (J)"];
  };
  near(energy(0), energy(0.27), 0.00002);
  const rolling = sim("rolling"),
    end = rolling.sample(rolling.duration).metrics;
  near(end["Travel (m)"], 3);
  near(end["Rotation (J)"] * 3, 2 * 9.81 * 3 * Math.sin((35 * Math.PI) / 180));
  const pair = sim("coupled").sample(0);
  near(pair.x, 0.4);
  near(pair.y, 0);
  const lift = sim("lift");
  near(lift.sample(lift.duration).N, 65 * 9.81);
});
test("optics, fields and moving sources", () => {
  near(sim("slits").sample(0).spacing, 4.32);
  near(sim("mirror").sample(0).di, 20);
  near(sim("magnetic").sample(0).metrics["Radius (m)"], 0.08);
  assert.throws(() => sim("magnetic", { charge: 0 }));
  assert.throws(() => sim("induction", { turns: 1.5 }));
  near(sim("doppler").sample(0).metrics["Ahead (Hz)"], 6.25);
  near(sim("beats").sample(0).metrics["Beat (Hz)"], 1);
});
test("hydraulic work, cooling and gas compression", () => {
  const press = sim("hydraulic").sample(4).metrics;
  near((press["Output (N)"] * press["Rise (cm)"]) / 100, press["Work (J)"]);
  const gas = sim("piston").sample(5).metrics;
  near(gas["Pressure (kPa)"] * gas["Volume (L)"], 400);
  near(sim("cooling").sample(120).metrics["Object (°C)"], 22 + 68 / Math.E);
});
