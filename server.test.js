import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { application } from "./server.js";
const image = "data:image/jpeg;base64,/9j/AA==";
async function start(t, key, request) {
  const app = application(":memory:", key, request);
  app.listen(0, "127.0.0.1");
  await once(app, "listening");
  t.after(() => app.close());
  return (path, body, method = body ? "POST" : "GET") =>
    fetch("http://127.0.0.1:" + app.address().port + path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
}
test("one vision call, defaults, restore image, save variation, delete, no secret exposure", async (t) => {
  let calls = 0;
  const api = await start(t, "fake-key", async (url, options) => {
    calls++;
    const body = JSON.parse(options.body);
    assert.equal(body.model, "gpt-6.1-terra");
    assert.equal(body.store, false);
    assert.equal(body.input[0].content[1].image_url, image);
    assert.equal(body.text.format.strict, true);
    return Response.json({
      output: [
        {
          content: [
            {
              type: "output_text",
              text: JSON.stringify({
                type: "pendulum",
                parameters: [{ key: "length", value: 4 }],
                branches: [],
                note: "",
              }),
            },
          ],
        },
      ],
    });
  });
  for (const path of [
    "/.env",
    "/.data/history.sqlite",
    "/server.js",
    "/prototype/index.html",
    "/allClassData.csv",
  ])
    assert.equal((await api(path)).status, 404);
  for (const path of [
    "/",
    "/styles.css",
    "/app.js",
    "/catalog.js",
    "/physics.js",
    "/draw.js",
    "/network.js",
    "/experiments.js",
    "/illustrations.js",
  ])
    assert.equal((await api(path)).status, 200);
  const result = await (await api("/simulate", { image })).json();
  assert.equal(result.config.params.length, 4);
  assert.match(result.note, /Defaults/);
  assert.equal((await (await api("/runs/1")).json()).image, image);
  assert.equal(
    (await api("/runs/1/image")).headers.get("Content-Type"),
    "image/jpeg",
  );
  result.config.params.length = 5;
  await api("/runs", { config: result.config, image });
  const rows = await (await api("/runs")).json();
  assert.equal(rows.length, 2);
  assert.equal(JSON.parse(rows[1].config).params.length, 4);
  await api("/runs/1", undefined, "DELETE");
  assert.equal((await api("/runs/1")).status, 404);
  assert.equal((await (await api("/runs/2")).json()).image, image);
  assert.equal(calls, 1);
});
test("failed runs remain in history for retry without exposing credentials", async (t) => {
  const api = await start(t, "");
  assert.equal((await api("/simulate", { image })).status, 422);
  const rows = await (await api("/runs")).json();
  assert.match(rows[0].error, /OPENAI_API_KEY/);
  assert.equal(rows[0].photo, 1);
  assert.equal(
    (await api("/runs", { config: { type: "banana" } })).status,
    400,
  );
});
test("image extraction saves DC terminal geometry and reopens mixed networks", async (t) => {
  const { mixed } = await import("./circuit.js");
  const api = await start(t, "fake", async (url, options) => {
    const schema = JSON.parse(options.body).text.format.schema;
    assert.ok(schema.properties.branches.items.required.includes("at"));
    return Response.json({
      output: [
        {
          content: [
            {
              type: "output_text",
              text: JSON.stringify({ ...mixed, parameters: [], note: "" }),
            },
          ],
        },
      ],
    });
  });
  assert.equal((await api("/circuit.js")).status, 200);
  const { config, id } = await (await api("/simulate", { image })).json();
  assert.deepEqual(config.branches[2].at, mixed.branches[2].at);
  const restored = JSON.parse((await (await api("/runs/" + id)).json()).config);
  assert.deepEqual(config, restored);
});
test("an unlabelled sketch can select a new model and replay with defaults", async (t) => {
  const api = await start(t, "fake", async (url, options) => {
    const request = JSON.parse(options.body);
    assert.equal(request.text.format.schema.properties.type.enum.length, 41);
    assert.match(request.input[0].content[0].text, /hand-drawn/);
    return Response.json({
      output: [
        {
          content: [
            {
              type: "output_text",
              text: JSON.stringify({
                type: "coupled",
                parameters: [],
                branches: [],
                note: "Example values.",
              }),
            },
          ],
        },
      ],
    });
  });
  const page = await (await api("/")).text();
  assert.match(page, /Upload a hand-drawn sketch/);
  assert.doesNotMatch(page, /gpt-6/i);
  const { config, id, note } = await (await api("/simulate", { image })).json();
  assert.equal(config.type, "coupled");
  assert.equal(config.params.link, 4);
  assert.match(note, /Defaults/);
  assert.deepEqual(
    JSON.parse((await (await api("/runs/" + id)).json()).config),
    config,
  );
});

const respond = (extraction, usage) =>
  Response.json(
    {
      id: "resp_1",
      usage,
      output: [
        {
          content: [
            {
              type: "output_text",
              text: JSON.stringify({
                parameters: [],
                branches: [],
                note: "",
                ...extraction,
              }),
            },
          ],
        },
      ],
    },
    { headers: { "x-request-id": "req_test" } },
  );
test("shape and orientation survive absent measurements and retain raw evidence", async (t) => {
  const cases = [
    { type: "lens", lens_kind: "diverging" },
    { type: "spring", spring_orientation: "vertical" },
    { type: "lens", note: "A thin diverging lens is assumed." },
    { type: "spring", note: "The vertical spring is idealized." },
    { type: "spring", note: "The horizontal spring is undamped." },
    {
      type: "lens",
      lens_kind: "diverging",
      parameters: [{ key: "f", value: 15 }],
    },
  ];
  const api = await start(t, "fake", async () =>
    respond(cases.shift(), {
      input_tokens: 1000,
      input_tokens_details: { cached_tokens: 200, cache_write_tokens: 100 },
      output_tokens: 80,
      output_tokens_details: { reasoning_tokens: 10 },
    }),
  );
  for (const [i, [k, v]] of [
    ["f", -10],
    ["vertical", 1],
    ["f", -10],
    ["vertical", 1],
    ["b", 0],
    ["f", -15],
  ].entries()) {
    const result = await (
      await api("/simulate", {
        image,
        upload: { name: "photo.jpg", width: 400 },
      })
    ).json();
    assert.equal(result.config.params[k], v);
    assert.equal(result.code, "VL-00000" + (i + 1));
    const row = await (await api("/runs/" + result.code)).json();
    assert.equal(row.cost, 0.001235);
    assert.ok(row.elapsedMs >= 0);
    assert.equal(row.details.requestId, "req_test");
    assert.equal(row.details.upload.width, 400);
    assert.ok(row.details.adjustments[k]);
    assert.deepEqual(row.details.extraction, JSON.parse(row.details.raw));
    assert.equal(row.suggestion, undefined);
  }
  const rows = await (await api("/runs")).json();
  assert.equal(rows[0].cost, 0.001235);
  assert.equal(rows[0].details, undefined);
  assert.equal(rows[0].status, "Completed");
});
test("processing attempt persists before extraction, validation and API failures retain evidence", async (t) => {
  let release;
  const pending = new Promise((r) => {
    release = r;
  });
  let received;
  const started = new Promise((r) => {
    received = r;
  });
  let calls = 0;
  const api = await start(t, "fake-key", async () => {
    calls++;
    if (calls === 1) {
      received();
      await pending;
      return respond(
        { type: "unsupported", note: "No sketch" },
        { input_tokens: 100, output_tokens: 30 },
      );
    }
    if (calls === 2)
      return respond({ type: "lens", parameters: [{ key: "f", value: 0 }] });
    return Response.json(
      { error: { code: "invalid_api_key", message: "fake-key" } },
      { status: 401 },
    );
  });
  const first = api("/simulate", { image });
  await started;
  const processing = await (await api("/runs")).json();
  release();
  assert.equal(processing[0].status, "Processing");
  assert.equal((await first).status, 422);
  const row = await (await api("/runs/1")).json();
  assert.equal(row.status, "Failed");
  assert.equal(row.cost, 0.00025);
  assert.equal(row.details.extraction.note, "No sketch");
  await api("/simulate", { image, parentId: 1 });
  const invalid = await (await api("/runs/2")).json();
  assert.equal(invalid.details.stage, "validation");
  assert.equal(invalid.details.parent, row.code);
  assert.equal(invalid.details.extraction.parameters[0].value, 0);
  await api("/simulate", { image });
  const rejected = await (await api("/runs/3")).json();
  assert.equal(rejected.cost, null);
  assert.equal(rejected.details.httpStatus, 401);
  assert.doesNotMatch(JSON.stringify(rejected), /fake-key/);
});
test("legacy correction preserves original and respects manually selected values", async () => {
  const { legacySuggestion } = await import("./run-info.js");
  const lens = {
    note: "A thin diverging lens is assumed. Defaults used for Focal length.",
    image,
    config: JSON.stringify({ type: "lens", params: { f: 10 } }),
  };
  assert.equal(legacySuggestion(lens).config.params.f, -10);
  assert.equal(JSON.parse(lens.config).params.f, 10);
  assert.equal(
    legacySuggestion({
      ...lens,
      config: JSON.stringify({ type: "lens", params: { f: 25 } }),
    }),
    undefined,
  );
  const spring = {
    note: "The vertical spring is idealized. Defaults used for Mass, Vertical.",
    image,
    config: JSON.stringify({ type: "spring", params: { vertical: 0 } }),
  };
  assert.equal(legacySuggestion(spring).config.params.vertical, 1);
});
