import { catalog } from "./catalog.js";

export const runCode = (id) => "VL-" + String(id).padStart(6, "0");

// Standard service, default 30-minute cache. Output already includes reasoning.
export function estimate(usage) {
  const {
    input_tokens: input,
    output_tokens: output,
    input_tokens_details: details,
  } = usage || {};
  const { cached_tokens: read = 0, cache_write_tokens: write = 0 } =
    details || {};
  if (
    ![input, output, read, write].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) ||
    read + write > input
  )
    return null;
  const long = input > 272000;
  const rates = {
    input: long ? 2 : 1,
    cached: long ? 0.1 : 0.05,
    write: long ? 2.5 : 1.25,
    output: long ? 7.5 : 5,
  };
  const usd =
    ((input - read - write) * rates.input +
      read * rates.cached +
      write * rates.write +
      output * rates.output) /
    1e6;
  return { usd, ratesPerMillionUSD: rates };
}

// Recover unambiguous visual information even if no measurements were labelled.
export function resolveTraits(extraction, params) {
  const { type, note = "", lens_kind, spring_orientation } = extraction;
  const changes = {};
  function set(key, value, reason) {
    if (params[key] !== value) changes[key] = reason;
    params[key] = value;
  }
  const simple = !/\b(not|never|neither|instead|rather|except)\b/i.test(note);
  if (type === "lens") {
    let kind = lens_kind;
    if ((!kind || kind === "unknown") && simple && params.f == null) {
      const negative = /\b(diverging|concave)\b/i.test(note);
      const positive = /\b(converging|convex)\b/i.test(note);
      if (negative !== positive) kind = negative ? "diverging" : "converging";
    }
    if (["diverging", "converging"].includes(kind)) {
      const magnitude = Math.abs(params.f ?? catalog.lens[3].f[0]);
      set(
        "f",
        kind === "diverging" ? -magnitude : magnitude,
        kind +
          " lens" +
          (params.f == null ? " · default magnitude" : " · sign from shape"),
      );
    }
  }
  if (type === "spring") {
    let orientation = spring_orientation;
    if (
      (!orientation || orientation === "unknown") &&
      simple &&
      params.vertical == null
    ) {
      const vertical = /\b(vertical|hanging|suspended)\b/i.test(note);
      const horizontal = /\bhorizontal\b/i.test(note);
      if (vertical !== horizontal)
        orientation = vertical ? "vertical" : "horizontal";
    }
    if (["vertical", "horizontal"].includes(orientation))
      set(
        "vertical",
        Number(orientation === "vertical"),
        orientation + " spring",
      );
    if (params.b == null && simple && /\bundamped\b/i.test(note))
      set("b", 0, "undamped spring");
  }
  if (type === "incline") {
    if (params.mu != null && params.staticMu == null)
      set("staticMu", params.mu, "same as kinetic friction");
    if (params.staticMu != null && params.mu == null)
      set("mu", Math.min(0.2, params.staticMu), "limited by static friction");
  }
  return changes;
}

export function legacySuggestion(row) {
  if (row.details || !row.image || row.error || !row.config) return;
  const config = JSON.parse(row.config);
  if (!["spring", "lens"].includes(config?.type)) return;
  const [note, defaults] = row.note.split("Defaults used for ");
  if (!defaults) return;
  const inferred = {};
  const changes = resolveTraits({ type: config.type, note }, inferred);
  const reasons = [];
  for (const [key, value] of Object.entries(inferred)) {
    const [initial, , , , label] = catalog[config.type][3][key];
    if (
      defaults.includes(label) &&
      config.params[key] === initial &&
      value !== initial
    ) {
      config.params[key] = value;
      reasons.push(changes[key]);
    }
  }
  if (reasons.length)
    return {
      config,
      note:
        "Adjusted from the saved interpretation · " + reasons.join(", ") + ".",
    };
}
