import test from "node:test";
import assert from "node:assert/strict";
import { catalog, fields, normalize } from "./catalog.js";
import { model } from "./physics.js";
import { draw } from "./draw.js";

// Render through the actual scene code without a native graphics dependency.
// The tests examine the interactive geometry registered during each draw.
const noop = () => {};
const context = Object.fromEntries(
  "setTransform fillRect translate rotate scale save restore beginPath moveTo lineTo arc stroke fill roundRect fillText setLineDash rect clip"
    .split(" ")
    .map((name) => [name, noop]),
);
context.createLinearGradient = context.createRadialGradient = () => ({
  addColorStop: noop,
});
const canvas = { width: 860, height: 380, getContext: () => context };
function handlesAt(config, fraction = 0) {
  const scene = model(config),
    handles = [];
  draw(canvas, scene, scene.duration * fraction, true, { handles });
  return handles;
}
test("all scenes have reachable direct controls tied to their physical inputs", () => {
  for (const type of Object.keys(catalog)) {
    const config = normalize({ type }),
      data = fields(config);
    for (const fraction of [0, 0.37, 1]) {
      const handles = handlesAt(config, fraction);
      assert.ok(handles.length, type);
      let changed = false;
      for (const handle of handles) {
        const { x, y, hint, radius } = handle;
        assert.ok(
          x >= 0 && x <= 860 && y >= 0 && y <= 380 && radius > 0 && hint,
          type,
        );
        for (const [dx, dy] of [
          [42, -14],
          [-20, 57],
        ]) {
          const changes = handle.change({ x: x + dx, y: y + dy, dx, dy });
          for (const [key, value] of Object.entries(changes)) {
            assert.ok(Object.hasOwn(data, key), type + " " + key);
            assert.ok(Number.isFinite(value), type + " " + key);
            if (value !== config.params[key]) changed = true;
          }
        }
      }
      assert.ok(changed, type);
    }
  }
});
test("pendulum and track can be pulled to either side, including equilibrium", () => {
  for (const type of ["pendulum", "track"]) {
    const config = normalize({ type });
    const [h] = handlesAt(config);
    const a = h.change({ x: h.x, y: h.y }).angle;
    const pivot = type === "pendulum" ? 235 : 430;
    const b = h.change({ x: 2 * pivot - h.x, y: h.y }).angle;
    assert.ok(Math.abs(a + b) < 1e-6);
    for (const angle of [a, 0, b]) {
      const moved = normalize({ type, params: { angle } });
      const [handle] = handlesAt(moved);
      assert.ok(Number.isFinite(handle.y));
    }
  }
});
test("spring release starts at the dragged offset with zero velocity", () => {
  const [h] = handlesAt(normalize({ type: "spring", params: { v: 3 } }), 0.5);
  const params = h.change({ x: 455, y: 190 });
  const next = normalize({ type: "spring", params });
  assert.ok(params.x < 0);
  assert.equal(model(next).sample(0).velocity, 0);
  assert.equal(handlesAt(next)[0].x, 455);
});
test("dragging the pressure probe deeper increases pressure", () => {
  const [probe] = handlesAt(normalize({ type: "pressure" }));
  const gauge = (y) =>
    model(normalize({ type: "pressure", params: probe.change({ y }) })).sample(
      0,
    ).metrics["Gauge (kPa)"];
  assert.ok(gauge(250) > gauge(130));
});
