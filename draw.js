import { illustrate } from "./illustrations.js";
import { renderCircuit } from "./circuit.js";
import { rad } from "./physics.js";
const { PI, sin, cos, abs } = Math;
const mint = "#008376",
  gold = "#e26924",
  sky = "#285fe3",
  white = "#192f4b",
  gray = "#586f89",
  dim = "#b8cbdd",
  violet = "#8a53ce";
export function fmt(n) {
  return typeof n === "string"
    ? n
    : !Number.isFinite(n)
      ? "∞"
      : abs(n) > 0 && abs(n) < 0.005
        ? n.toExponential(1)
        : String(+n.toFixed(2));
}
export function draw(canvas, scene, t, vectors = true, options = {}) {
  const c = canvas.getContext("2d"),
    { type, p, duration } = scene,
    s = scene.sample(t);
  const scale = Math.min(canvas.width / 860, canvas.height / 380);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = "#f9fbfe";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
  c.lineCap = "round";
  c.lineJoin = "round";
  if (canvas.width > 500) {
    const W = canvas.width / scale / 2,
      H = canvas.height / scale / 2;
    c.fillStyle = "#c9d8e8";
    for (let x = 0; x <= W; x += 22)
      for (let y = 0; y <= H; y += 22) {
        for (const dx of [-1, 1])
          for (const dy of [-1, 1])
            c.fillRect(x * dx - 0.8, y * dy - 0.8, 1.6, 1.6);
      }
  }
  c.translate(-430, -190);
  function path(points, color = gray, width = 2, dash = [], fill) {
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    c.strokeStyle = color;
    c.lineWidth = width;
    c.setLineDash(dash);
    c.stroke();
    c.setLineDash([]);
  }
  const line = (x, y, X, Y, ...args) =>
    path(
      [
        [x, y],
        [X, Y],
      ],
      ...args,
    );
  function label(str, x, y, color = white, align = "center", size = 16) {
    c.font = "500 " + size + "px system-ui";
    c.fillStyle = color;
    c.textAlign = align;
    c.fillText(str, x, y);
  }
  function dot(x, y, r, color = gold, glow = false) {
    c.save();
    c.beginPath();
    c.arc(x, y, r, 0, 2 * PI);
    c.fillStyle = color;
    if (glow) {
      c.shadowColor = color;
      c.shadowBlur = 18;
    }
    c.fill();
    c.restore();
  }
  function ball(x, y, r = 14, color = gold) {
    dot(x + 1, y + 3, r + 1, "#2744661c");
    dot(x, y, r + 2, "#fff");
    dot(x, y, r, color);
    dot(x - r * 0.25, y - r * 0.35, r * 0.28, "#ffffff80");
  }
  function box(x, y, w, h, color = sky) {
    c.beginPath();
    c.roundRect(x - w / 2, y - h / 2, w, h, 6);
    c.fillStyle = color;
    c.shadowOffsetY = 3;
    c.shadowColor = "#1c3f6e26";
    c.fill();
    c.shadowOffsetY = 0;
    c.shadowColor = "transparent";
    c.strokeStyle = "#15336d2a";
    c.lineWidth = 2;
    c.stroke();
  }
  function arrow(x, y, X, Y, color = gold, width = 3) {
    const a = Math.atan2(Y - y, X - x),
      r = Math.min(12, Math.hypot(Y - y, X - x) * 0.5);
    line(x, y, X, Y, color, width);
    path(
      [
        [X - r * cos(a - 0.45), Y - r * sin(a - 0.45)],
        [X, Y],
        [X - r * cos(a + 0.45), Y - r * sin(a + 0.45)],
      ],
      color,
      width,
    );
  }
  const curve = (fn, n = 140) =>
    Array.from({ length: n + 1 }, (_, i) => fn(i / n));
  const floor = (y = 318) => {
    line(60, y, 800, y, gray);
    for (let x = 60; x < 800; x += 16) line(x, y, x - 8, y + 9, dim, 1);
  };
  // A shared elapsed-time trace keeps the chart and moving object in sync.
  function trace(title, value, bipolar = true) {
    const y = bipolar ? 192 : 298,
      amp = bipolar ? 96 : 200;
    line(469, 86, 469, 302, dim, 1.5);
    line(469, y, 794, y, dim, 1.5);
    label(title, 469, 66, gray, "left", 15);
    label("Time (s)", 792, 330, gray, "right", 14);
    const point = (u) => [
      469 + 325 * u,
      y - amp * value(scene.sample(duration * u)),
    ];
    const f = t / duration;
    path(
      curve((u) => point(u * f), 220),
      mint,
      3,
    );
    const [x, Y] = point(f);
    line(x, y, x, Y, sky, 1.5, [4, 5]);
    ball(x, Y, 7, gold);
  }
  // Interactive views collect handles at the exact positions used for painting.
  // Preview canvases and history thumbnails don't request any handles.
  const handles = options.handles;
  if (handles) handles.length = 0;
  function grab(x, y, hint, change, mode = "live", radius = 20, part = -1) {
    const handle = { x, y, hint, change, mode, radius, part, marker: true };
    handles?.push(handle);
    return handle;
  }
  const a = p.angle * rad;
  switch (type) {
    default:
      illustrate(type, p, s, t, duration, {
        c,
        line,
        path,
        dot,
        ball,
        box,
        arrow,
        label,
        curve,
        fmt,
        mint,
        gold,
        sky,
        white,
        gray,
        dim,
        violet,
        grab,
      });
      break;
    case "projectile": {
      const sy = 235 / scene.peak,
        sx = Math.min(695 / scene.range, sy * 2),
        start = (780 - scene.range * sx) / 2 + 42.5;
      const point = (u) => {
        const { x, y } = scene.point(u * duration);
        return [start + x * sx, 315 - y * sy];
      };
      const [x, y] = point(t / duration),
        [X, Y] = point(0);
      for (let i = 0; i <= 4; i++) {
        const y = 315 - (i * 235) / 4,
          x = 85 + (i * 695) / 4;
        line(80, y, 780, y, "#738fb735", 1, [3, 6]);
        line(x, 315, x, 75, "#738fb735", 1, [3, 6]);
        label(fmt((scene.peak * i) / 4), 69, y + 5, gray, "right", 14);
        if (
          scene.range * sx >= 260 ||
          i === 0 ||
          (i === 4 && scene.range * sx > 65)
        )
          label(
            fmt((scene.range * i) / 4),
            start + (scene.range * sx * i) / 4,
            342,
            gray,
            "center",
            14,
          );
      }
      line(85, 56, 85, 315, dim);
      line(85, 315, 805, 315, gray);
      label("y (m)", 85, 38, gray);
      label("x (m)", 818, 320, gray);
      const route = curve(point),
        end = start + scene.range * sx;
      path(
        [[start, 315], ...route, [end, 315]],
        "transparent",
        0,
        [],
        "#40dfbc0c",
      );
      path(route, mint, 2, [6, 8]);
      path(
        curve((u) => point((u * t) / duration)),
        mint,
        3,
      );
      const [px, py] = point((p.speed * sin(a)) / p.g / duration);
      dot(px, py, 5, mint);
      label(
        "Peak  " + fmt(scene.peak) + " m",
        Math.max(150, px),
        py - 18,
        mint,
      );
      dot(X, Y, 7, mint);
      dot(end, 315, 6, mint);
      if (vectors) {
        const scale = 65 / Math.max(p.speed, Math.hypot(s.vx, s.vy));
        arrow(x, y, x + s.vx * scale, y - s.vy * scale, sky);
        label("v", x + s.vx * scale + 13, y - s.vy * scale + 4, sky);
        arrow(x - 12, y, x - 12, y + 43, gold);
        label("g", x - 24, y + 42, gold);
      }
      ball(x, y, 11);
      if (handles) {
        const length = 35 + (95 * p.speed) / (p.speed + 20);
        const aim = ({ x, y }) => {
          const dx = Math.max(0, x - X),
            dy = Math.max(0, Y - y);
          const r = Math.min(121, Math.max(36, Math.hypot(dx, dy)));
          return {
            angle: Math.atan2(dy, dx) / rad,
            speed: (20 * (r - 35)) / (130 - r),
          };
        };
        const u = X + length * cos(a),
          v = Y - length * sin(a);
        arrow(X, Y, u, v, violet, 3);
        grab(
          u,
          v,
          "Drag the purple arrow to aim. Pull farther for more speed, then release.",
          aim,
          "launch",
        );
        grab(x, y, "Drag the ball to aim a new launch.", aim, "launch");
        grab(
          X,
          Y,
          "Drag from the launch point to set speed and angle.",
          aim,
          "launch",
        );
      }
      break;
    }
    case "incline": {
      const len = Math.min(660 / cos(a), 230 / sin(a)),
        dx = len * cos(a),
        dy = len * sin(a);
      c.save();
      if (p.flip) {
        c.translate(860, 0);
        c.scale(-1, 1);
      }
      const x = 430 - dx / 2,
        y = 318 - dy;
      path(
        [
          [x, y],
          [x, 318],
          [x + dx, 318],
          [x, y],
        ],
        sky,
        2,
        [],
        "#83baff25",
      );
      const ramp = ({ dy }) => ({ angle: p.angle - dy / 3 });
      grab(
        p.flip ? 860 - x : x,
        y,
        "Drag the high end of the ramp up or down to change the slope.",
        ramp,
        "launch",
      );
      const blockX = x + dx * s.fraction + 23 * sin(a);
      grab(
        p.flip ? 860 - blockX : blockX,
        y + dy * s.fraction - 23 * cos(a),
        "Drag the block up or down to change its mass.",
        ({ dy }) => ({ mass: p.mass * Math.exp(-dy / 70) }),
        "launch",
        32,
      );
      c.translate(x, y);
      c.rotate(a);
      c.translate(len * s.fraction, -23);
      box(0, 0, 56, 44, gold);
      if (vectors) {
        arrow(0, 0, 0, -54, mint);
        arrow(0, 0, 65 * sin(a), 65 * cos(a), gold);
        if (s.metrics["Friction (N)"]) arrow(0, 0, -55, 0, sky);
      }
      c.restore();
      label(
        p.angle +
          "°  ·  " +
          (scene.stuck
            ? "Static equilibrium"
            : fmt(p.length * s.fraction) + " m traveled"),
        430,
        353,
      );
      break;
    }
    case "pendulum": {
      trace("Angle (°)", (sample) => sample.theta / (abs(a) || 1));
      c.save();
      c.translate(235, 190);
      c.scale(0.81, 0.81);
      c.translate(-430, -190);
      const length = 230 / (1 - Math.min(0, cos(a))),
        y = 310 - length,
        x = 430 + length * sin(s.theta),
        Y = y + length * cos(s.theta);
      path(
        curve((u) => [
          430 + length * sin((2 * u - 1) * a),
          y + length * cos((2 * u - 1) * a),
        ]),
        mint,
        2,
        [4, 6],
      );
      line(430, y, 430, 325, dim, 2, [5, 5]);
      path(
        [
          [430, y],
          ...curve((u) => [
            430 + 56 * sin(s.theta * u),
            y + 56 * cos(s.theta * u),
          ]),
          [430, y],
        ],
        sky,
        1.5,
        [],
        "#285fe310",
      );
      for (let j = 10; j >= 1; j--) {
        const past = scene.sample(Math.max(0, t - (duration * j) / 260));
        dot(
          430 + length * sin(past.theta),
          y + length * cos(past.theta),
          10 - j * 0.65,
          "#e269242f",
        );
      }
      line(430, y, x, Y, white, 3);
      dot(430, y, 7, gray);
      if (vectors)
        arrow(
          x,
          Y,
          x + 45 * cos(s.theta) * Math.sign(s.omega),
          Y - 45 * sin(s.theta) * Math.sign(s.omega),
          sky,
        );
      ball(x, Y, 19);
      label(p.length + " m", 465, y - 15);
      const pivot = 190 + 0.81 * (y - 190);
      grab(
        235 + 0.81 * (x - 430),
        190 + 0.81 * (Y - 190),
        "Pull the bob to either side and release it to swing.",
        ({ x, y }) => ({ angle: Math.atan2(x - 235, y - pivot) / rad }),
        "launch",
        24,
      );
      c.restore();
      break;
    }
    case "spring": {
      c.save();
      c.translate(430, 190);
      if (p.vertical) {
        c.rotate(PI / 2);
        c.scale(0.5, 0.8);
      }
      // Fixed scale around equilibrium keeps small oscillations proportional.
      const offset =
        abs(s.x) <= 1
          ? 130 * s.x
          : Math.sign(s.x) * (130 + 40 * (1 - 1 / abs(s.x)));
      const x = 100 + offset;
      grab(
        p.vertical ? 430 : 430 + x,
        p.vertical ? 190 + x / 2 : 190,
        "Pull the mass along the spring and release it.",
        ({ x, y }) => {
          const pixels = p.vertical ? 2 * (y - 190) - 100 : x - 530;
          return {
            x:
              abs(pixels) <= 130
                ? pixels / 130
                : (Math.sign(pixels) * 40) / Math.max(8, 170 - abs(pixels)),
            v: 0,
          };
        },
        "launch",
        36,
      );
      line(-310, -60, -310, 60, gray, 6);
      line(100, -95, 100, 95, dim, 2, [5, 5]);
      path(
        curve((u) => [-310 + (x + 275) * u, 22 * sin(u * PI * 24)], 240),
        mint,
        3,
      );
      box(x, 0, 70, 70, gold);
      if (!p.vertical) {
        line(-310, 36, 318, 36, gray, 2);
        label("Equilibrium", 100, 117, gray);
        label(p.mass + " kg", x, 6, "white");
      }
      if (vectors) arrow(x, -55, x - (100 * s.x) / scene.limit, -55, mint);
      c.restore();
      label(
        p.vertical ? p.mass + " kg" : "Offset  " + fmt(s.x) + " m",
        430,
        348,
      );
      break;
    }
    case "collision": {
      floor(236);
      for (const [x, v, m, dir, color] of [
        [s.x1, s.v1, p.m1, -1, gold],
        [s.x2, s.v2, p.m2, 1, mint],
      ]) {
        const X = 430 + (290 * x) / scene.limit + dir * 34;
        box(X, 201, 68, 68, color);
        const key = dir < 0 ? "u1" : "u2";
        grab(
          X,
          201,
          "Drag either cart horizontally to set its launch velocity. Drag up to add mass.",
          ({ dx, dy }) =>
            abs(dx) >= abs(dy)
              ? { [key]: p[key] + dx / 12 }
              : { [dir < 0 ? "m1" : "m2"]: m * Math.exp(-dy / 75) },
          "launch",
          40,
        );
        label(m + " kg", X, 206, "#ffffff");
        if (vectors && v)
          arrow(
            X,
            143,
            X + Math.sign(v) * Math.min(70, 20 + abs(v) * 8),
            143,
            color,
          );
      }
      break;
    }
    case "pulley": {
      const dy = 90 * s.fraction;
      dot(430, 70, 45, sky);
      dot(430, 70, 36, "#f8fbff");
      for (let j = 0; j < 6; j++) {
        const u = (j * PI) / 3 + dy / 45;
        line(430, 70, 430 + 34 * cos(u), 70 + 34 * sin(u), sky, 3);
      }
      dot(430, 70, 6, white);
      for (const dir of [-1, 1]) {
        const x = 430 + 45 * dir,
          y = 207 + dir * dy;
        line(x, 70, x, y, white);
        box(x, y, 65, 54, dir === 1 ? mint : gold);
        const key = dir === 1 ? "m2" : "m1";
        grab(
          x,
          y,
          "Pull either weight down to increase its mass or up to lighten it.",
          ({ dy }) => ({ [key]: p[key] * Math.exp(dy / 75) }),
          "launch",
          37,
        );
        label((dir === 1 ? p.m2 : p.m1) + " kg", x, y + 5, "#ffffff");
      }
      break;
    }
    case "circular": {
      const radius = 40 + (110 * p.radius) / (p.radius + 1.5);
      const X = cos(s.theta),
        Y = -sin(s.theta),
        x = 430 + radius * X,
        y = 190 + radius * Y;
      path(
        curve((u) => [
          430 + radius * cos(2 * PI * u),
          190 + radius * sin(2 * PI * u),
        ]),
        mint,
        2,
        [4, 6],
      );
      path(
        [
          [430, 190],
          ...curve((u) => [
            430 + radius * cos(s.theta - u * 1.05),
            190 - radius * sin(s.theta - u * 1.05),
          ]),
          [430, 190],
        ],
        "transparent",
        1,
        [],
        "#00837616",
      );
      for (let j = 0; j < 24; j++) {
        const u = (j * PI) / 12;
        line(
          430 + (radius + 7) * cos(u),
          190 + (radius + 7) * sin(u),
          430 + (radius + 13) * cos(u),
          190 + (radius + 13) * sin(u),
          dim,
          2,
        );
      }
      line(430, 190, x, y, gray);
      dot(430, 190, 4, white);
      if (vectors) {
        arrow(x, y, x + 65 * Y, y - 65 * X, sky);
        arrow(x, y, x - 66 * X, y - 66 * Y, mint);
      }
      ball(x, y);
      grab(
        x,
        y,
        "Drag the ball toward or away from the center to resize the orbit.",
        ({ x, y }) => {
          const r = Math.min(149, Math.hypot(x - 430, y - 190));
          return { radius: (1.5 * (r - 40)) / (150 - r) };
        },
      );
      break;
    }
    case "fall":
    case "bounce": {
      trace("Height (m)", (sample) => sample.y / p.height, false);
      c.save();
      c.translate(-203, 0);
      const reference = type === "fall" ? 30 : 4;
      const span = (274 * p.height) / (p.height + reference);
      line(302, 318, 548, 318, gray, 2);
      for (let j = 0; j < 5; j++) {
        const Y = 303 - (span * j) / 4;
        line(333, Y, 344, Y, dim, 2);
        label(fmt((p.height * j) / 4), 324, Y + 4, gray, "right", 13);
      }
      line(344, 303 - span, 344, 303, dim, 1.5);
      for (let j = 9; j >= 1; j--) {
        const past = scene.sample(Math.max(0, t - (duration * j) / 200));
        dot(430, 303 - (span * past.y) / p.height, 9 - j * 0.65, "#e269242f");
      }
      const y = 303 - (span * s.y) / p.height;
      grab(
        227,
        y,
        "Lift the ball and release to drop it from a new height.",
        ({ y }) => {
          const h = Math.max(0, Math.min(273, 303 - y));
          return { height: (reference * h) / (274 - h) };
        },
        "launch",
      );
      line(430, 303 - span, 430, 303, mint, 2, [4, 7]);
      if (vectors && s.speed)
        arrow(430, y, 430, y + 48 * Math.sign(s.speed), sky);
      ball(430, y);
      label(fmt(s.y) + " m", 463, y + 5, mint, "left");
      c.restore();
      break;
    }
    case "wave":
    case "standing": {
      line(58, 190, 802, 190, gray);
      const amp = (115 * p.amplitude) / (0.5 + p.amplitude);
      path(
        curve((u) => [60 + 740 * u, 190 - (amp * s.at(u)) / p.amplitude], 450),
        mint,
        4,
      );
      for (let j = 0; j <= 36; j++) {
        const u = j / 36,
          y = 190 - (amp * s.at(u)) / p.amplitude;
        line(60 + 740 * u, 190, 60 + 740 * u, y, "#00837633", 2);
        dot(60 + 740 * u, y, 3, mint);
      }
      if (p.harmonic)
        for (let i = 0; i <= p.harmonic; i++)
          dot(60 + (i * 740) / p.harmonic, 190, 6, sky);
      else arrow(360, 55, 500, 55, sky);
      ball(325, 190 - (amp * s.at(265 / 740)) / p.amplitude, 9);
      label(fmt(p.amplitude) + " m amplitude", 430, 347);
      const adjust = ({ dy, dx }) =>
        abs(dy) >= abs(dx)
          ? { amplitude: p.amplitude * Math.exp(-dy / 70) }
          : p.harmonic
            ? { harmonic: Math.round(p.harmonic + dx / 38) }
            : { frequency: p.frequency * Math.exp(dx / 95) };
      const hint = p.harmonic
        ? "Drag the wave up or down for amplitude, sideways for the harmonic."
        : "Drag the wave up or down for amplitude, sideways for frequency.";
      grab(325, 190 - (amp * s.at(265 / 740)) / p.amplitude, hint, adjust);
      for (let i = 0; i <= 60; i++)
        grab(
          60 + (740 * i) / 60,
          190 - (amp * s.at(i / 60)) / p.amplitude,
          hint,
          adjust,
          "live",
          15,
        ).marker = false;
      break;
    }
    case "lens": {
      const d = p.distance,
        f = p.f,
        D = s.di,
        H = (-p.height * D) / d,
        finite = Number.isFinite(D);
      const scale = Math.min(
        355 / Math.max(d, abs(f), finite ? abs(D) : 0),
        116 / Math.max(p.height, finite ? abs(H) : 0),
      );
      const x = 430 - d * scale,
        y = 190 - p.height * scale,
        X = 430 + D * scale,
        Y = 190 - H * scale;
      line(38, 190, 822, 190, gray);
      path(
        f > 0
          ? curve((u) => [
              430 + 17 * sin(2 * PI * u),
              190 + 145 * cos(2 * PI * u),
            ])
          : [
              ...curve((u) => [436 + 14 * (2 * u - 1) ** 2, 45 + 290 * u]),
              ...curve((u) => [424 - 14 * (2 * u - 1) ** 2, 335 - 290 * u]),
              [450, 45],
            ],
        sky,
        2,
        [],
        "#8abaff45",
      );
      for (const dir of [-1, 1]) {
        dot(430 + dir * f * scale, 190, 4, white);
        label("F", 430 + dir * f * scale, 214);
      }
      line(x, y, 430, y, gold);
      line(x, y, 430, 190, mint);
      line(430, y, 850, y + (420 * p.height) / f, gold);
      line(430, 190, 850, 190 + (420 * p.height) / d, mint);
      if (D < 0) {
        line(430, y, X, Y, gold, 2, [5, 5]);
        line(430, 190, X, Y, mint, 2, [5, 5]);
      }
      arrow(x, 190, x, y, gold, 4);
      if (finite) arrow(X, 190, X, Y, mint, 4);
      label("Object", x, y - 14, gold);
      grab(
        x,
        y,
        "Drag the orange object to change its position and height. Drag F to refocus.",
        ({ dx, dy }) => ({
          distance: d - dx / scale,
          height: p.height - dy / scale,
        }),
      );
      for (const sign of [-1, 1])
        grab(
          430 + sign * f * scale,
          190,
          "Drag the focal point to change the focal length.",
          ({ dx }) => ({ f: f + (sign * dx) / scale }),
        );
      if (finite) label("Image", X, Y + (Y > 190 ? 24 : -14), mint);
      break;
    }
    case "refraction": {
      c.fillStyle = "#67adff24";
      c.fillRect(0, 190, 860, 190);
      line(0, 190, 860, 190, sky);
      line(430, 20, 430, 360, gray, 2, [4, 6]);
      arrow(430 - 155 * sin(a), 190 - 155 * cos(a), 430, 190, gold);
      arrow(
        430,
        190,
        430 + 155 * sin(a),
        190 - 155 * cos(a),
        s.theta === null ? gold : violet,
      );
      if (s.theta !== null)
        arrow(
          430,
          190,
          430 + 155 * sin(s.theta),
          190 + 155 * cos(s.theta),
          mint,
        );
      grab(
        430 - 155 * sin(a),
        190 - 155 * cos(a),
        "Drag the incoming ray to change its angle.",
        ({ x, y }) => ({ angle: Math.atan2(430 - x, 190 - y) / rad }),
      );
      label("n₁ = " + p.n1, 96, 160);
      label("n₂ = " + p.n2, 96, 235);
      if (s.theta === null) label("Total internal reflection", 430, 300);
      break;
    }
    case "network":
    case "circuit":
      renderCircuit(c, s, t, options, fmt);
      s.rows.forEach(({ at: [x, y, X, Y], key, kind, value }, i) => {
        if (!["R", "B", "V", "I"].includes(kind)) return;
        grab(
          (x + X) / 2,
          (y + Y) / 2,
          "Drag a source or load vertically to adjust its value. Tap a switch to flip it.",
          ({ dy }) => ({
            [key]: ["R", "B"].includes(kind)
              ? value * Math.exp(-dy / 70)
              : value - (dy * Math.max(1, abs(value))) / 95,
          }),
          "live",
          39,
          i,
        ).marker = false;
      });
      break;
    case "capacitor": {
      // The particle phase integrates the exponential current. Charges move
      // toward opposite plates without ever crossing the dielectric.
      const f = s.U / p.voltage;
      for (const [x, y, key] of [
        [240, 75, "resistance"],
        [370, 190, "capacitance"],
        [110, 190, "voltage"],
      ]) {
        grab(
          x,
          y,
          "Drag the resistor, capacitor or source up or down to change its value.",
          ({ dy }) => ({ [key]: p[key] * Math.exp(-dy / 70) }),
          "live",
          34,
        );
      }
      const parts = [
        [
          [370, 179],
          [370, 75],
          [110, 75],
          [110, 180],
        ],
        [
          [110, 200],
          [110, 300],
          [370, 300],
          [370, 201],
        ],
      ];
      for (const points of parts) {
        path(points, mint, 3);
        let phase = ((1 - f) * 295) % 29;
        for (let i = 1; i < points.length; i++) {
          const [x, y] = points[i - 1],
            [X, Y] = points[i];
          const length = Math.hypot(X - x, Y - y);
          for (; phase < length; phase += 29)
            dot(
              x + ((X - x) * phase) / length,
              y + ((Y - y) * phase) / length,
              3,
              white,
            );
          phase -= length;
        }
      }
      if (p.discharge) line(110, 180, 110, 200, mint, 3);
      else {
        line(85, 180, 135, 180, gold, 5);
        line(97, 200, 123, 200, gold, 5);
        label(p.voltage + " V", 67, 195, gold);
      }
      c.fillStyle = "#f8fbff";
      c.fillRect(196, 55, 88, 40);
      path(
        curve((u) => [199 + 82 * u, 75 + 12 * sin(10 * PI * u)], 20),
        gold,
        3,
      );
      label(p.resistance + " Ω", 240, 45);
      label(fmt(s.I * 1000) + " mA", 240, 113, mint);
      for (const y of [180, 200]) line(342, y, 398, y, sky, 5);
      for (let i = 0; i < Math.round(f * 5); i++) {
        label("+", 346 + i * 12, 172, gold);
        label("−", 346 + i * 12, 220, sky);
      }
      label(p.capacitance + " μF", 316, 195, sky, "right");
      label(p.discharge ? "Discharging" : "Charging", 240, 340, white);
      line(475, 300, 800, 300, gray);
      line(475, 300, 475, 68, gray);
      label("V", 475, 52);
      label("6τ", 800, 324, gray);
      label(fmt(p.voltage), 460, 85, gray, "right");
      line(475, 80, 795, 80, dim, 1, [4, 5]);
      path(
        curve((u) => [
          475 + 320 * u,
          300 - 220 * (p.discharge ? expDecay(u) : 1 - expDecay(u)),
        ]),
        mint,
        3,
      );
      ball(475 + (320 * t) / duration, 300 - 220 * f, 8);
      break;
    }
    case "buoyancy": {
      const y = p.density > p.fluid ? 270 : 171 + 100 * (s.fraction - 0.5);
      box(430, y, 100, 100, gold);
      grab(
        430,
        y,
        "Drag the block deeper to make it denser or raise it to make it lighter.",
        ({ y }) => ({ density: (p.fluid * (y - 121)) / 100 }),
        "live",
        54,
      );
      c.fillStyle = "#66adff65";
      c.fillRect(185, 171, 490, 149);
      path(
        [
          [185, 55],
          [185, 320],
          [675, 320],
          [675, 55],
        ],
        sky,
        4,
      );
      line(185, 171, 675, 171, mint);
      if (vectors) {
        arrow(410, y, 410, y + 52, gold);
        arrow(450, y, 450, y - 52, mint);
      }
      label(
        p.density > p.fluid
          ? "Sunk"
          : p.density === p.fluid
            ? "Neutral"
            : "Floating",
        430,
        42,
      );
      break;
    }
  }
  if (handles) {
    c.save();
    for (const handle of handles) {
      if (!handle.marker) continue;
      const active = options.hot === handles.indexOf(handle);
      c.beginPath();
      c.arc(handle.x, handle.y, Math.min(handle.radius + 4, 42), 0, 2 * PI);
      c.strokeStyle = active ? "#2054cf" : "#285ce18c";
      c.lineWidth = active ? 2.5 : 1.6;
      c.setLineDash(active ? [] : [4, 5]);
      c.stroke();
    }
    c.restore();
  }
  return s.metrics;
}
const expDecay = (u) => Math.exp(-6 * u);
