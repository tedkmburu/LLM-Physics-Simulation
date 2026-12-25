import { demo, mixed, hit, kinds } from "./circuit.js";
import { catalog, normalize, fields as getFields } from "./catalog.js";
import { model } from "./physics.js";
import { draw, fmt } from "./draw.js";
const $ = (id) => document.getElementById(id);
const icons = {
  camera: "M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  library: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  lab: "M9 3h6 M10 3v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3 M7 15h10",
  history: "M3 5v5h5 M3 10a9 9 0 1 1 2 8 M12 7v6l4 2",
  spark: "M10 4Q10 12 2 13Q10 14 10 22Q11 14 19 13Q11 12 10 4 M18 2v6M15 5h6",
  photo:
    "M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2 M3 17l6-6 4 4 3-3 5 5 M15 8a1.3 1.3 0 1 0 .1 0",
  upload: "M12 16V3m-6 6 6-6 6 6M4 15v4q0 2 2 2h12q2 0 2-2v-4",
  play: "M6 4L20 12L6 20Z",
  pause: "M6 5h4v14H6zM14 5h4v14h-4z",
  reset: "M4 4v6h6M4 10a8 8 0 1 1 1 7",
  sliders: "M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z",
  save: "M6 3h12v18l-6-4-6 4Z",
  expand: "M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5",
  close: "M5 5l14 14M5 19 19 5",
};
function icon(name, size = 18) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="${["play", "pause"].includes(name) ? "currentColor" : "none"}"><path d="${icons[name]}"/></svg>`;
}
document
  .querySelectorAll("[data-icon]")
  .forEach((el) =>
    el.insertAdjacentHTML(
      "afterbegin",
      icon(el.dataset.icon, el.dataset.icon === "upload" ? 26 : 18),
    ),
  );
const quick = [
  "circuit",
  "network",
  "orbit",
  "projectile",
  "coupled",
  "slits",
  "jet",
  "magnetic",
];
function preset(type) {
  return normalize(
    type === "circuit" ? demo : type === "network" ? mixed : { type },
  );
}
function node(tag, text, cls) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (cls) el.className = cls;
  return el;
}
for (const [id, keys] of [
  ["quick", quick],
  ["all", Object.keys(catalog)],
]) {
  keys.forEach((type) => {
    const button = node("button");
    button.dataset.type = type;
    const canvas = node("canvas");
    canvas.width = 430;
    canvas.height = 190;
    const preview = model(preset(type));
    draw(canvas, preview, preview.duration * 0.32, true, {
      labels: false,
      arrows: false,
    });
    button.append(canvas, node("span", catalog[type][0]));
    button.onclick = () => {
      $("library").close();
      if (location.hash === "#history") location.hash = "lab";
      openRun(preset(type), null, "", "Example");
      save("Example");
      focusViewer();
    };
    $(id).append(button);
  });
}
const total = Object.keys(catalog).length;
$("browseMore").textContent = "View all " + total + " ↗";
for (const topic of new Set(Object.values(catalog).map((v) => v[1]))) {
  const opt = node("option", topic);
  opt.value = topic;
  $("topic").append(opt);
}
function filter() {
  let count = 0;
  const query = $("search").value.toLowerCase().trim();
  for (const button of $("all").children) {
    const type = button.dataset.type,
      [title, topic, description] = catalog[type];
    button.hidden = !!(
      ($("topic").value && topic !== $("topic").value) ||
      ![type, title, topic, description].join(" ").toLowerCase().includes(query)
    );
    if (!button.hidden) count++;
  }
  $("none").hidden = count > 0;
}
$("search").oninput = $("topic").onchange = filter;
$("browseMore").onclick = $("browse").onclick = () => {
  $("library").showModal();
  $("search").focus();
};
$("close").onclick = () => $("library").close();
let resumed = false;
let scene,
  config,
  initial,
  upload = null,
  retryId = null,
  sourceId = null,
  sourceUpload = null,
  image = null,
  source = null,
  time = 0,
  playing = false,
  frame,
  last,
  toastTimer,
  busy = false;
function toast(message) {
  $("toast").textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").textContent = ""), 3500);
}
async function api(path, data, method = data ? "POST" : "GET") {
  const res = await fetch(path, {
    method,
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
  });
  const result = await res.json();
  if (!res.ok)
    throw Object.assign(
      Error(
        (result.code ? result.code + " · " : "") +
          (result.error || "Request failed."),
      ),
      { runId: result.id },
    );
  return result;
}
async function save(kind = "Edit") {
  try {
    const current = initial;
    const result = await api("/runs", {
      image: source,
      config,
      note: $("note").textContent,
      parentId: sourceId,
      kind,
    });
    if (initial === current && (sourceId == null || kind === "Correction"))
      sourceId = result.id;
    toast("Saved · " + result.code);
    if (location.hash === "#history") historyPage();
  } catch (err) {
    toast("Could not save: " + err.message);
  }
}
$("save").onclick = () => save("Bookmark");
$("compare").onchange = () => {
  $("overlay").hidden = !$("compare").checked;
};
function preview(value, meta = null, parent = null) {
  upload = meta;
  retryId = parent;
  image = value;
  $("preview").hidden = $("replace").hidden = !image;
  $("empty").hidden = !!image;
  if (value) $("preview").src = value;
  else $("preview").removeAttribute("src");
  $("run").disabled = !image || busy;
  $("message").textContent = "";
  $("welcomeTitle").textContent = value
    ? "Your sketch is ready"
    : "Turn a sketch into a simulation";
  $("welcomeText").textContent = value
    ? "Choose Run simulation to turn this photo into an interactive experiment."
    : "Draw a physics setup on paper. Upload a photo and choose Run simulation. Then drag the objects to see what changes.";
  $("startExample").hidden = !!value;
}
function lock(value) {
  busy = value;
  document
    .querySelectorAll(
      "#drop,#run,#file,#camera,#cameraFile,#startExample,#newSketch,.tiles button,#apply,#save,#browse",
    )
    .forEach((el) => (el.disabled = value));
  $("run").disabled = value || !image;
}
async function loadFile(file) {
  if (!file || busy) return;
  finish(true);
  lock(true);
  preview(null);
  const start = performance.now();
  try {
    if (
      ![
        "image/png",
        "image/jpeg",
        "image/webp",
        "image/heic",
        "image/heif",
      ].includes(file.type) ||
      file.size > 20 * 1024 * 1024
    )
      throw Error("Choose a PNG, JPG or WebP under 20 MB.");
    const bitmap = await createImageBitmap(file).catch(() => {
        throw Error("This photo could not be opened. Try a JPEG or PNG.");
      }),
      scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
    const canvas = node("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const { width, height } = bitmap;
    bitmap.close();
    preview(canvas.toDataURL("image/jpeg", 0.93), {
      name: file.name,
      type: file.type,
      bytes: file.size,
      width,
      height,
      sentWidth: canvas.width,
      sentHeight: canvas.height,
      prepareMs: Math.round(performance.now() - start),
    });
  } catch (err) {
    $("message").textContent = err.message;
  } finally {
    lock(false);
  }
}
$("drop").onclick = () => $("file").click();
$("camera").onclick = () => $("cameraFile").click();
$("cameraFile").onchange = $("file").onchange = (e) => {
  loadFile(e.target.files[0]);
  e.target.value = "";
};
$("drop").ondragover = (e) => {
  e.preventDefault();
  $("drop").classList.add("drag");
};
$("drop").ondragleave = () => $("drop").classList.remove("drag");
$("drop").ondrop = (e) => {
  e.preventDefault();
  $("drop").classList.remove("drag");
  loadFile(e.dataTransfer.files[0]);
};
document.onpaste = (e) => {
  if (e.clipboardData.files.length && location.hash !== "#history")
    loadFile(e.clipboardData.files[0]);
};
$("run").onclick = async () => {
  if (busy || !image) return;
  finish(true);
  lock(true);
  pause();
  $("message").textContent = "";
  $("run").textContent = "Reading sketch…";
  try {
    const result = await api("/simulate", { image, upload, parentId: retryId });
    openRun(result.config, image, result.note, result.code, result.id, upload);
    focusViewer();
  } catch (err) {
    if (err.runId) retryId = err.runId;
    $("message").textContent = err.message;
  } finally {
    lock(false);
    $("run").innerHTML = icon("play") + "Run simulation";
    if (location.hash === "#history") historyPage();
  }
};
function focusViewer() {
  if (window.innerWidth <= 900)
    document.querySelector(".viewer").scrollIntoView({ behavior: "smooth" });
}
function progress(el) {
  el.style.setProperty(
    "--pct",
    ((el.value - el.min) / (el.max - el.min)) * 100 + "%",
  );
}
const display = { selected: 2, hover: -1, hot: -1, handles: [] };
let syncControls = () => {};
for (const id of [
  "dots",
  "arrows",
  "labels",
  "boxes",
  "terminals",
  "branches",
  "nodes",
  "paths",
  "electrons",
]) {
  $(id).onchange = () => {
    display[id] = $(id).checked;
    paint();
  };
}
// Hit tests and the renderer use the same aspect-preserving transform.
const canvas = $("canvas");
let gesture = null,
  ignoreClick = false;
function pointer(e) {
  const box = canvas.getBoundingClientRect();
  const scale = Math.min(box.width / 860, box.height / 380);
  const x = (e.clientX - box.left - box.width / 2) / scale + 430,
    y = (e.clientY - box.top - box.height / 2) / scale + 190;
  const part = scene.flow ? hit(scene.sample(0).rows, x, y) : -1;
  let distance = Infinity,
    index = -1;
  display.handles.forEach((h, i) => {
    const d = Math.hypot(x - h.x, y - h.y);
    if (h.part !== part || d > Math.max(h.radius, 16 / scale) || d >= distance)
      return;
    distance = d;
    index = i;
  });
  return { x, y, index, part };
}
function hint() {
  const h = display.handles[display.hot] || display.handles[0];
  const text = scene.flow
    ? (h
        ? "Drag sources and loads vertically to change their values. "
        : "Select a component to see its measurements. ") +
      (scene.sample(0).rows.some((r) => r.kind === "S")
        ? "Tap a switch to flip it."
        : "")
    : h?.hint;
  if (text && $("tip").textContent !== text) $("tip").textContent = text;
}
canvas.onpointerdown = (e) => {
  if (!scene || busy || gesture || e.button !== 0) return;
  ignoreClick = false;
  const start = pointer(e),
    handle = display.handles[start.index];
  if (!handle) return;
  display.hot = start.index;
  hint();
  gesture = {
    start,
    handle,
    id: e.pointerId,
    config,
    time,
    playing,
    fraction: scene.duration ? time / scene.duration : 0,
    moved: false,
  };
  pause();
  if (start.part >= 0) selectPart(start.part);
  canvas.setPointerCapture(e.pointerId);
  canvas.style.cursor = "grabbing";
};
function drag(e) {
  const { handle, start, config: base, fraction } = gesture;
  const pt = pointer(e),
    dx = pt.x - start.x,
    dy = pt.y - start.y;
  if (!gesture.moved && Math.hypot(dx, dy) < 3) return;
  gesture.moved = true;
  // Use the original grab offset and parameters throughout the gesture, even
  // when the scene rescales or the object starts moving under the pointer.
  const changes = handle.change({ x: handle.x + dx, y: handle.y + dy, dx, dy });
  const fields = getFields(base),
    params = { ...base.params },
    values = [];
  for (const [key, raw] of Object.entries(changes)) {
    const [, low, high, unit, label] = fields[key];
    let v = Math.max(low, Math.min(high, Number(raw.toFixed(2))));
    if (base.type === "circuit" && (key === "r2" || key === "r3"))
      v = Math.max(0.01, v);
    if (v === 0 && (key === "f" || key === "charge"))
      v = raw < 0 ? -0.01 : 0.01;
    params[key] = v;
    values.push(label + " " + v + (unit ? " " + unit : ""));
  }
  try {
    config = normalize({ ...base, params });
    const progress =
      handle.mode === "launch" ? 0 : handle.mode === "end" ? 1 : fraction;
    rebuild(progress, false);
    syncControls();
    $("dragReadout").textContent = values.join(" · ");
    $("dragReadout").hidden = false;
  } catch (err) {
    toast(err.message);
  }
}
canvas.onpointermove = (e) => {
  if (!scene) return;
  if (gesture) {
    if (e.pointerId === gesture.id) drag(e);
    return;
  }
  const { index, part } = pointer(e);
  if (display.hover === part && display.hot === index) return;
  display.hot = index;
  display.hover = part;
  canvas.style.cursor = index >= 0 ? "grab" : part >= 0 ? "pointer" : "";
  if (!playing) paint();
};
canvas.onpointerleave = () => {
  if (gesture) return;
  display.hot = display.hover = -1;
  if (scene && !playing) paint();
};
function finish(cancel = false) {
  if (!gesture) return;
  const interaction = gesture;
  gesture = null;
  const { moved, handle, id } = interaction;
  if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  canvas.style.cursor = "";
  display.hot = display.hover = -1;
  $("dragReadout").hidden = true;
  ignoreClick = moved;
  if (cancel && moved) {
    config = interaction.config;
    time = interaction.time;
    rebuild(interaction.fraction, false);
    controls();
  } else if (moved) {
    // Only commit the released state. Hundreds of intermediate frames must
    // never create hundreds of history entries.
    if (JSON.stringify(config) !== JSON.stringify(interaction.config)) save();
    controls();
  }
  if (!cancel && moved && handle.mode === "end") paint();
  else if (
    interaction.playing ||
    (!cancel && moved && handle.mode === "launch")
  )
    play();
  else paint();
}
canvas.onpointerup = (e) => {
  if (gesture?.id !== e.pointerId) return;
  drag(e);
  finish();
};
canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
  if (gesture?.id === e.pointerId) finish(true);
};
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") finish(true);
});
window.addEventListener("blur", () => finish(true));
canvas.onclick = (e) => {
  if (!scene?.flow || ignoreClick || busy) return;
  const { part } = pointer(e);
  if (part < 0) return;
  selectPart(part);
  if (scene.sample(0).rows[part].kind === "S") togglePart();
};
function selectPart(index) {
  display.selected = index;
  inspect();
  controls();
  paint();
}
function editCircuit(change) {
  const next = structuredClone(config);
  change(next);
  try {
    config = normalize(next);
    rebuild(0, playing);
    controls();
    save();
  } catch (err) {
    toast(err.message);
    inspect();
  }
}
function togglePart() {
  const i = display.selected,
    row = scene.sample(0).rows[i];
  editCircuit(({ type, branches, params }) => {
    if (row.kind === "S") {
      params[row.key] = +!params[row.key];
      return;
    }
    if (["V", "I"].includes(row.kind)) {
      if (type === "network") branches[i].off = !branches[i].off;
      else params.off = +!params.off;
      return;
    }
    if (type === "network") {
      const kind = row.kind === "R" ? "B" : "R";
      branches[i].kind = kind;
      params[kind + (i + 1)] = row.value;
      delete params[row.key];
    } else params[row.lamp] = +!params[row.lamp];
  });
}
$("togglePart").onclick = togglePart;
$("connection").onchange = () =>
  editCircuit(({ params }) => {
    params.parallel = +$("connection").value;
  });
$("loads").onchange = () =>
  editCircuit(({ params }) => {
    const n = +$("loads").value;
    params.r2 = n >= 2 ? params.r2 || 150 : 0;
    params.r3 = n >= 3 ? params.r3 || 100 : 0;
  });
function inspect() {
  const { rows } = scene.sample(0);
  display.selected = Math.min(display.selected, rows.length - 1);
  const part = rows[display.selected],
    live = rows.some((r) => Math.abs(r.amps) > 1e-9);
  $("flowState").textContent = live
    ? "Conducting"
    : rows.some((r) => r.kind === "S" && !r.value)
      ? "Open circuit"
      : "No current";
  $("flowState").classList.toggle("idle", !live);

  $("connection").value = String(config.params.parallel);
  $("loads").value = String(rows.length - 2);
  const keys = rows.map((r) => r.name).join(",");
  if ($("parts").dataset.keys !== keys) {
    $("parts").dataset.keys = keys;
    $("parts").replaceChildren(
      ...rows.map((r, i) => {
        const button = node("button", r.name);
        button.title = kinds[r.kind] + " " + r.name;
        button.onclick = () => selectPart(i);
        return button;
      }),
    );
  }
  Array.from($("parts").children).forEach((button, i) => {
    button.classList.toggle("selected", i === display.selected);
    button.setAttribute("aria-pressed", String(i === display.selected));
  });
  $("partTitle").textContent = kinds[part.kind] + " " + part.name;
  const action = {
    S: part.value ? "Open switch" : "Close switch",
    V: part.off ? "Turn on" : "Turn off",
    I: part.off ? "Turn on" : "Turn off",
    R: "Use bulb",
    B: "Use resistor",
  }[part.kind];
  $("togglePart").hidden = !action;
  $("togglePart").textContent = action || "";
  $("branchStats").replaceChildren(
    ...[
      ["Voltage (V)", part.volts],
      ["Current (mA)", part.amps * 1000],
      ["Power (W)", part.volts * part.amps],
    ].map(([label, v]) => {
      const cell = node("div", label, "metric");
      cell.append(node("strong", fmt(Math.abs(v) < 1e-9 ? 0 : v)));
      return cell;
    }),
  );
  $("table").textContent = [
    "Part   a→b     V       mA      W",
    ...rows.map((r) =>
      [
        r.name.padEnd(5),
        r.a + "→" + r.b,
        ...[r.volts, r.amps * 1000, r.amps * r.volts].map((v) =>
          fmt(Math.abs(v) < 1e-9 ? 0 : v).padStart(7),
        ),
      ].join(" "),
    ),
  ].join("\n");
}

function paint() {
  if (!scene) return;
  const metrics = draw($("canvas"), scene, time, $("vectors").checked, display);
  hint();
  if (!scene.flow) {
    $("time").textContent = ["orbit", "binary"].includes(scene.type)
      ? fmt(time / 86400) + " d"
      : fmt(time) + " s";
    $("seek").value = scene.duration ? (time / scene.duration) * 10000 : 0;
    progress($("seek"));
  }
  Object.entries(metrics).forEach(([label, value], i) => {
    let cell = $("metrics").children[i];
    if (!cell) {
      cell = node("div", label, "metric");
      cell.append(node("strong"));
      $("metrics").append(cell);
    }
    const next = fmt(value);
    if (cell.lastChild.textContent !== next) cell.lastChild.textContent = next;
  });
}
function pause() {
  cancelAnimationFrame(frame);
  playing = false;
  $("play").innerHTML = icon("play");
  $("play").ariaLabel = "Play";
}
function tick(now) {
  time = Math.min(
    scene.flow ? Infinity : scene.duration,
    time + (Math.max(0, now - last) / 1000) * Number($("rate").value),
  );
  last = now;
  paint();
  if (!scene.flow && time >= scene.duration) pause();
  else frame = requestAnimationFrame(tick);
}
function play() {
  if ((!scene.duration && !scene.flow) || location.hash === "#history") return;
  if (!scene.flow && time >= scene.duration) time = 0;
  playing = true;
  last = performance.now();
  $("play").innerHTML = icon("pause");
  $("play").ariaLabel = "Pause";
  frame = requestAnimationFrame(tick);
}
$("play").onclick = () => (playing ? pause() : play());
$("reset").onclick = () => {
  pause();
  time = 0;
  paint();
};
$("seek").oninput = (e) => {
  pause();
  time = (scene.duration * e.target.value) / 10000;
  paint();
};
$("vectors").onchange = () => {
  legend();
  paint();
};
$("expand").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.querySelector(".viewer").requestFullscreen();
  } catch {
    toast("Full screen is unavailable in this browser.");
  }
};
function legend() {
  const entries = {
    projectile: ["Velocity", "Gravity"],
    incline: ["Friction", "Weight", "Normal"],
    spring: ["", "", "Spring force"],
    pendulum: ["Velocity"],
    collision: ["", "Left", "Right"],
    circular: ["Velocity", "", "Inward force"],
    fall: ["Velocity"],
    bounce: ["Velocity"],
    buoyancy: ["", "Weight", "Buoyancy"],
  }[config.type];
  $("vectorLabel").hidden = !entries;
  $("legend").replaceChildren();
  if ($("vectors").checked)
    entries?.forEach((name, i) => {
      if (name) {
        const el = node("span", name);
        el.style.setProperty("--color", ["#285fe3", "#e26924", "#008376"][i]);
        $("legend").append(el);
      }
    });
}
function rebuild(fraction = 0, auto = false) {
  pause();
  scene = model(config);
  if (!scene.flow) time = fraction * scene.duration;
  for (const id of [
    "flowLabel",
    "flowTools",
    "flowState",

    "advanced",
    "inspector",
  ])
    $(id).hidden = !scene.flow;
  $("tip").hidden = false;
  $("configuration").hidden = config.type !== "circuit";
  $("settingsTitle").textContent = scene.flow ? "Components" : "Parameters";
  $("time").hidden = $("seek").hidden = !!scene.flow;
  if (scene.flow) inspect();
  // Keep very short transients and long experiments watchable, with the actual rate visible.
  const rate = $("rate");
  const custom = rate.querySelector("[data-auto]");
  if (!scene.flow && ((!fraction && auto) || custom?.selected)) {
    custom?.remove();
    const duration = scene.duration;
    if (duration && (duration < 0.2 || duration > 40)) {
      const factor = Number(
        (duration / (duration < 0.2 ? 4 : 15)).toPrecision(2),
      );
      const option = node(
        "option",
        factor >= 86400 ? fmt(factor / 86400) + " d/s" : factor + "×",
      );
      option.value = String(factor);
      option.dataset.auto = "true";
      rate.append(option);
      rate.value = option.value;
    } else
      rate.value =
        duration > 0 && duration < 0.5
          ? ".1"
          : duration > 0 && duration < 1
            ? ".25"
            : "1";
  }
  document.querySelector(".transport").hidden =
    !scene.flow && !scene.duration && $("vectorLabel").hidden;
  for (const id of ["play", "seek", "rate", "reset"])
    $(id).disabled = !scene.duration && !scene.flow;
  $("json").value = JSON.stringify(config, null, 2);
  $("jsonError").textContent = "";
  paint();
  if (auto) play();
}
function openRun(raw, photo, note, badge, id = null, meta = null) {
  const next = normalize(raw);
  finish(true);
  pause();
  config = next;
  $("lab").classList.remove("starting");
  display.hot = -1;
  ignoreClick = false;
  resumed = false;
  initial = structuredClone(config);
  source = photo;
  sourceId = id;
  sourceUpload = meta;
  preview(photo, meta, id);
  $("overlayControl").hidden = !photo;
  $("compare").checked = false;
  $("overlay").hidden = true;
  if (photo) $("overlay").src = photo;
  else $("overlay").removeAttribute("src");
  $("metrics").replaceChildren();
  $("note").textContent = note;
  $("title").textContent = catalog[config.type][0];
  $("canvas").setAttribute(
    "aria-label",
    catalog[config.type][0] + " simulation",
  );
  document.querySelector("aside").scrollTop = 0;
  $("badge").textContent = badge;
  $("formula").textContent = catalog[config.type][2];
  document
    .querySelectorAll(".tiles button")
    .forEach((b) =>
      b.classList.toggle("selected", b.dataset.type === config.type),
    );
  $("jsonPanel").open = false;
  $("advanced").open = false;
  time = 0;
  $("rate").value = "1";
  display.selected =
    config.type === "network"
      ? Math.max(
          0,
          config.branches.findIndex((b) => b.kind === "B" || b.kind === "R"),
        )
      : 2;
  display.hover = -1;
  $("canvas").style.cursor = "";

  legend();
  rebuild(0, true);
  controls();
}
function controls() {
  $("params").replaceChildren();
  const fields = getFields(config),
    refs = {};
  const part = scene.flow ? scene.sample(0).rows[display.selected] : null;
  for (const [key, [, min, max, unit, label]] of Object.entries(fields)) {
    if (part && (key !== part.key || part.kind === "S")) continue;
    const cell = node("div", null, "control"),
      row = node("div", null, "row"),
      name = node(
        "label",
        part
          ? { R: "Resistance", B: "Resistance", V: "Voltage", I: "Current" }[
              part.kind
            ] || label
          : label,
      ),
      input = node("input"),
      slider = node("input");
    input.id = "param-" + key;
    name.htmlFor = input.id;
    row.append(name);
    cell.append(row);
    $("params").append(cell);
    refs[key] = { input, slider };
    const binary = min === 0 && max === 1 && key !== "e";
    if (binary) {
      input.type = "checkbox";
      row.append(input);
    } else {
      const holder = node("span", null, "value");
      input.type = "number";
      slider.type = "range";
      for (const el of [input, slider]) {
        el.min = min;
        el.max = max;
        el.step = ["harmonic", "turns"].includes(key) ? 1 : "any";
      }
      if (part && ["B", "R"].includes(part.kind)) {
        const r = config.params[key];
        slider.min = Math.min(1, r);
        slider.max = Math.min(max, Math.max(250, Math.ceil(r * 1.5)));
        slider.step = r < 1 ? 0.01 : 1;
      }
      if (part && part.kind === "V") {
        slider.min = Math.max(
          min,
          Math.min(config.type === "network" ? -24 : 0, config.params[key]),
        );
        slider.max = Math.min(max, Math.max(24, config.params[key]));
        slider.step = 0.1;
      }
      slider.setAttribute("aria-label", label + " slider");
      holder.append(input, unit);
      row.append(holder);
      cell.append(slider);
    }
    function update(value) {
      if (
        ["lens", "mirror"].includes(config.type) &&
        key === "f" &&
        value === 0
      )
        value = config.params.f > 0 ? -1 : 1;
      if (config.type === "magnetic" && key === "charge" && value === 0)
        value = config.params.charge > 0 ? -0.01 : 0.01;
      const params = { ...config.params, [key]: value };
      if (key === "mu" && value > params.staticMu) params.staticMu = value;
      if (key === "staticMu" && value < params.mu) params.mu = value;
      try {
        config = normalize({ ...config, params });
        sync();
        const ended = scene.duration > 0 && time >= scene.duration;
        rebuild(
          scene.duration && !ended ? time / scene.duration : 0,
          playing || ended || (!scene.duration && !scene.flow),
        );
      } catch (err) {
        toast(err.message);
        sync();
      }
    }
    let changed = false;
    slider.onchange = () => {
      if (changed) save();
      changed = false;
    };
    slider.oninput = () => {
      const before = config;
      update(
        ["harmonic", "turns"].includes(key)
          ? Number(slider.value)
          : Number(Number(slider.value).toFixed(min === 0.001 ? 3 : 2)),
      );
      changed ||= before !== config;
    };
    input.onchange = () => {
      const before = config;
      update(binary ? Number(input.checked) : input.valueAsNumber);
      if (config !== before) save();
    };
  }
  function sync() {
    for (const [key, { input, slider }] of Object.entries(refs)) {
      const value = config.params[key];
      if (input.type === "checkbox") input.checked = !!value;
      else {
        input.value = slider.value = value;
        progress(slider);
      }
    }
  }
  syncControls = sync;
  sync();
}
$("restore").onclick = () => {
  config = structuredClone(initial);
  time = 0;
  rebuild(0, true);
  controls();
};
$("apply").onclick = () => {
  try {
    openRun(
      JSON.parse($("json").value),
      source,
      "",
      "Edited",
      sourceId,
      sourceUpload,
    );
    save();
  } catch (err) {
    $("jsonError").textContent = err.message;
  }
};
function timing(ms) {
  return ms == null
    ? "Unavailable"
    : ms === 0
      ? "<1 ms"
      : ms < 1000
        ? ms + " ms"
        : (ms / 1000).toFixed(2) + " s";
}
function price(cost) {
  return cost == null
    ? "Unavailable"
    : cost === 0
      ? "$0.00"
      : cost < 0.000001
        ? "<$0.000001"
        : "$" + cost.toFixed(6).replace(/0{1,4}$/, "");
}
function stats(row) {
  const box = node("dl", null, "runStats");
  for (const [label, value] of [
    ["Est. cost", price(row.cost)],
    ["Processing", timing(row.elapsedMs)],
  ]) {
    const pair = node("div");
    pair.append(node("dt", label), node("dd", value));
    box.append(pair);
  }
  return box;
}
function runName(row) {
  const config = JSON.parse(row.config);
  return config
    ? catalog[config.type][0]
    : row.status === "Processing"
      ? "Reading sketch…"
      : "Could not simulate";
}
function previews(row, detail = false) {
  const box = node("div", null, "thumbs");
  if (row.photo || row.image) {
    const img = node("img");
    img.alt = "Uploaded diagram";
    img.loading = "lazy";
    img.src = row.image || "/runs/" + row.id + "/image";
    if (detail) {
      const zoom = node("button");
      zoom.title = "Enlarge sketch";
      zoom.append(img);
      zoom.onclick = () => {
        $("large").src = img.src;
        $("photo").showModal();
      };
      box.append(zoom);
    } else box.append(img);
  }
  const saved = JSON.parse(row.config);
  if (saved) {
    const canvas = node("canvas");
    canvas.width = 1032;
    canvas.height = 456;
    canvas.setAttribute("aria-label", "Simulation preview");
    const sim = model(saved);
    draw(canvas, sim, sim.duration * 0.34);
    box.append(canvas);
  }
  return box;
}
async function reopen(id, correct = false) {
  if (busy) return toast("Wait for the current run to finish.");
  lock(true);
  try {
    const row = await api("/runs/" + id);
    const saved = JSON.parse(row.config);
    $("runDetail").close();
    location.hash = "lab";
    if (correct && row.suggestion) {
      openRun(
        row.suggestion.config,
        row.image,
        row.suggestion.note,
        "Corrected",
        row.id,
        row.details?.upload,
      );
      await save("Correction");
    } else if (saved)
      openRun(saved, row.image, row.note, "Saved", row.id, row.details?.upload);
    else {
      $("newSketch").onclick();
      preview(row.image, row.details?.upload, row.id);
    }
  } catch (err) {
    toast(err.message);
  } finally {
    lock(false);
  }
}
function replayButton(row) {
  const button = node(
    "button",
    row.config === "null" ? "Load image to retry" : "Open simulation →",
    "link",
  );
  button.onclick = () => reopen(row.id);
  return button;
}
function dataBlock(label, value) {
  const section = node("details");
  section.append(
    node("summary", label),
    node(
      "pre",
      typeof value === "string" ? value : JSON.stringify(value, null, 2),
    ),
  );
  return section;
}
function parameterTable(saved, info) {
  const table = node("table");
  const head = table.createTHead().insertRow();
  const columns = ["Parameter", "Simulation", "Source"];
  if (info?.extraction) columns.splice(1, 0, "Extracted");
  for (const title of columns) head.append(node("th", title));
  const body = table.createTBody();
  for (const [key, [, , , unit, label]] of Object.entries(getFields(saved))) {
    const value = saved.params[key];
    let source = "Saved value",
      raw;
    if (info?.extraction) {
      const branch = info.extraction.branches?.[Number(key.slice(1)) - 1];
      raw =
        saved.type === "network"
          ? branch?.value
          : info.extraction.parameters.find((p) => p.key === key)?.value;
      source =
        info.adjustments?.[key] ??
        (info.defaults?.includes(label) ||
        (saved.type === "network" && branch?.value == null)
          ? "Default"
          : "Extracted");
    }
    const display =
      key === "vertical"
        ? value
          ? "Vertical"
          : "Horizontal"
        : value + " " + unit;
    body
      .insertRow()
      .append(
        node("td", key === "vertical" ? "Orientation" : label),
        ...(info?.extraction
          ? [node("td", raw == null ? "—" : raw + " " + unit)]
          : []),
        node("td", display),
        node("td", source),
      );
  }
  return table;
}
async function showDetails(id) {
  const dialog = $("runDetail"),
    body = $("runBody");
  try {
    const row = await api("/runs/" + id);
    const info = row.details,
      saved = JSON.parse(row.config);
    $("runHeading").textContent = runName(row);
    body.replaceChildren();
    const meta = node("div", null, "runMeta");
    const copy = node("button", "Copy code", "link");
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(row.code);
        copy.textContent = "Copied";
      } catch {
        copy.textContent = "Select the code to copy it";
      }
    };
    meta.append(
      node("code", row.code),
      copy,
      node("span", new Date(row.created).toLocaleString()),
    );
    meta.append(node("span", row.kind + " · " + row.status));
    body.append(meta, stats(row), previews(row, true));
    const controls = node("div", null, "runMeta");
    if (row.status !== "Processing") controls.append(replayButton(row));
    else {
      const refresh = node("button", "Refresh status", "link");
      refresh.onclick = () => showDetails(row.id);
      controls.append(refresh);
    }
    if (info?.parent) {
      const parent = node("button", "View source " + info.parent, "link");
      parent.onclick = () => showDetails(info.parent);
      controls.append(parent);
    }
    body.append(controls);
    if (row.error) body.append(node("p", row.error, "failure"));
    if (row.suggestion) {
      const fix = node("div", null, "fix");
      const apply = node("button", "Open corrected copy →", "link");
      apply.onclick = () => reopen(row.id, true);
      fix.append(
        node("strong", "Suggested correction"),
        node("p", row.suggestion.note),
        apply,
      );
      body.append(fix);
    }
    const extracted = info?.extraction;
    body.append(
      node(
        "h3",
        extracted
          ? "Sketch interpretation"
          : saved
            ? "Saved settings"
            : "Attempt details",
      ),
    );
    if (extracted) {
      const traits = [
        catalog[extracted.type]?.[0] || extracted.type,
        extracted.lens_kind,
        extracted.spring_orientation,
      ].filter((v) => v && v !== "unknown");
      body.append(node("strong", traits.join(" · ")));
    }
    if (row.note || (extracted?.note && extracted.note !== row.error))
      body.append(node("p", extracted?.note || row.note));
    if (!info)
      body.append(
        node(
          "p",
          "This run predates detailed logging. Only the original saved fields are available.",
        ),
      );
    if (saved) body.append(parameterTable(saved, info));
    if (extracted) body.append(dataBlock("Extracted data", extracted));
    if (saved) body.append(dataBlock("Simulation JSON", saved));
    if (info) {
      const { raw, extraction, ...diagnostics } = info;
      if (info.usage)
        body.append(
          node(
            "p",
            info.usage.input_tokens +
              " input tokens · " +
              info.usage.output_tokens +
              " output tokens · " +
              timing(info.requestMs) +
              " request time",
          ),
        );
      if (raw) body.append(dataBlock("Raw response text", raw));
      body.append(dataBlock("Run diagnostics", diagnostics));
      if (row.recipe)
        body.append(
          dataBlock("Extraction instructions and schema", row.recipe),
        );
    }
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  } catch (err) {
    if (dialog.open) body.prepend(node("p", err.message, "failure"));
    else toast(err.message);
  }
}
$("closeRun").onclick = () => $("runDetail").close();
let historyVersion = 0;
async function historyPage() {
  const list = $("records"),
    version = ++historyVersion;
  list.textContent = "Loading…";
  try {
    const all = await api("/runs");
    if (version !== historyVersion) return;
    function filterHistory() {
      const query = $("findRun").value.trim().toLowerCase(),
        status = $("runFilter").value;
      const rows = all.filter(
        (row) =>
          (!status || row.status === status || row.kind === status) &&
          [row.code, runName(row), row.error, row.note]
            .join(" ")
            .toLowerCase()
            .includes(query),
      );
      list.textContent = rows.length
        ? ""
        : all.length
          ? "No matching runs."
          : "No runs yet. Upload a sketch and click Run simulation.";
      let start = 0;
      const more = node("button", "Show older runs", "link");
      function page() {
        more.remove();
        for (const row of rows.slice(start, start + 18)) {
          const card = node("article", null, "record"),
            meta = node("div", null, "row"),
            actions = node("div", null, "row");
          const inspect = node("button", "Details ↗", "inspect link");
          inspect.setAttribute("aria-label", "View details for " + row.code);
          inspect.onclick = () => showDetails(row.id);
          meta.append(
            node("code", row.code),
            node(
              "span",
              row.status === "Completed" ? row.kind : row.status,
              row.error ? "failure" : "",
            ),
          );
          card.append(
            meta,
            node("h2", runName(row)),
            node("div", new Date(row.created).toLocaleString()),
            previews(row),
          );
          if (row.error) card.append(node("p", row.error, "failure"));
          const measurements = stats(row);
          measurements.append(inspect);
          card.append(measurements);
          if (row.status !== "Processing") {
            const del = node("button", "Delete");
            del.onclick = async () => {
              if (confirm("Delete " + row.code + " from history?")) {
                try {
                  await api("/runs/" + row.id, null, "DELETE");
                  historyPage();
                } catch (err) {
                  toast(err.message);
                }
              }
            };
            actions.append(replayButton(row), del);
            card.append(actions);
          }
          list.append(card);
        }
        start += 18;
        if (start < rows.length) list.append(more);
      }
      more.onclick = page;
      page();
    }
    $("findRun").oninput = $("runFilter").onchange = filterHistory;
    filterHistory();
    if (all.some((row) => row.status === "Processing"))
      setTimeout(() => {
        if (version === historyVersion && location.hash === "#history")
          historyPage();
      }, 3000);
  } catch (err) {
    list.textContent = err.message;
  }
}
function route() {
  const history = location.hash === "#history";
  if (!history) $("runDetail").close();
  $("lab").hidden = history;
  $("history").hidden = !history;
  document
    .querySelectorAll("nav a")
    .forEach((a) =>
      a.classList.toggle("active", a.hash === (history ? "#history" : "#lab")),
    );
  if (history) {
    finish(true);
    resumed = playing;
    pause();
    historyPage();
  } else if (resumed && !playing) {
    resumed = false;
    play();
  }
  window.scrollTo(0, 0);
}
$("closePhoto").onclick = () => $("photo").close();
window.onhashchange = route;
// Keep physical coordinates stable across full screen, portrait and split views.
if (typeof ResizeObserver !== "undefined") {
  const observer = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    if (!width || !height) return;
    const scale = Math.min(
      2,
      window.devicePixelRatio || 1,
      3200 / width,
      2400 / height,
    );
    const canvas = $("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    paint();
  });
  observer.observe($("canvas"));
}
$("startExample").onclick = () => {
  openRun(preset("pendulum"), null, "", "Example");
  save("Example");
  focusViewer();
};
$("newSketch").onclick = () => {
  finish(true);
  pause();
  if (document.fullscreenElement) document.exitFullscreen();
  config = scene = source = initial = null;
  resumed = false;
  time = 0;
  display.handles.length = 0;
  preview(null);
  $("lab").classList.add("starting");
  document.querySelector("aside").scrollTop = 0;
  document
    .querySelectorAll(".tiles .selected")
    .forEach((b) => b.classList.remove("selected"));
  $("drop").focus();
};
route();
