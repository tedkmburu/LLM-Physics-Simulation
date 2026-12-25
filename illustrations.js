const { PI, sin, cos, sqrt, abs, max, min } = Math,
  turn = 2 * PI;
export function illustrate(type, p, s, t, duration, tools) {
  const {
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
    white: ink,
    gray,
    dim,
    violet,
    grab,
  } = tools;
  const q = t / duration,
    a = (p.angle * PI) / 180;
  function oval(x, y, rx, ry, color = dim, fill, dashed = true) {
    path(
      curve((u) => [x + rx * cos(turn * u), y + ry * sin(turn * u)]),
      color,
      1.8,
      dashed ? [5, 6] : [],
      fill,
    );
  }
  function spring(x, X, y) {
    path(
      curve((u) => [x + (X - x) * u, y + 12 * sin(turn * 9 * u)], 144),
      mint,
      2.5,
    );
  }
  function axes(x, y, X, Y, xlabel, ylabel) {
    line(x, y, X, y, gray, 1.6);
    line(x, y, x, Y, gray, 1.6);
    label(xlabel, X, y + 26, gray, "right", 14);
    label(ylabel, x, Y - 12, gray, "left", 14);
  }
  function star(x, y, r, color) {
    for (let i = 0; i < 12; i++) {
      const u = (i * turn) / 12;
      line(
        x + (r + 5) * cos(u),
        y + (r + 5) * sin(u),
        x + (r + 11) * cos(u),
        y + (r + 11) * sin(u),
        color,
        2.5,
      );
    }
    ball(x, y, r, color);
  }
  switch (type) {
    case "orbit": {
      const rx = 170 + (110 * p.axis) / (p.axis + 0.4),
        ry = rx * 0.54 * sqrt(1 - p.ecc ** 2),
        X = 430 + rx * p.ecc;
      const pt = (u) => [430 + rx * cos(u), 190 - ry * sin(u)];
      oval(430, 190, rx, ry, sky);
      path(
        [[X, 190], ...curve((u) => pt(s.E - 0.6 + 0.6 * u)), [X, 190]],
        "#326deb50",
        1,
        [],
        "#326deb16",
      );
      line(X, 190, ...pt(s.E), gray, 1.5, [5, 5]);
      star(X, 190, 19, gold);
      grab(
        X,
        190,
        "Drag the star horizontally to reshape the orbit. Drag the planet vertically to change the orbital size.",
        ({ x }) => ({ ecc: (x - 430) / rx }),
        "live",
        27,
      );
      grab(
        ...pt(s.E),
        "Drag the planet vertically to change the semi-major axis.",
        ({ dy }) => ({ axis: p.axis * Math.exp(-dy / 100) }),
      );
      ball(...pt(s.E), 12, sky);
      label("Periapsis", 694, 228, gray);
      label("Apoapsis", 156, 228, gray);
      break;
    }
    case "binary": {
      const x = cos(s.theta),
        y = sin(s.theta),
        r = (234 * s.r1) / p.gap,
        R = 234 - r;
      for (const [u, color, mass] of [
        [r, sky, p.star1],
        [-R, gold, p.star2],
      ]) {
        oval(430, 190, abs(u), abs(u) * 0.6, color);
        line(430, 190, 430 + x * u, 190 + y * u * 0.6, dim, 2);
        grab(
          430 + x * u,
          190 + y * u * 0.6,
          "Drag either star up to add mass or down to remove it.",
          ({ dy }) => ({
            [u > 0 ? "star1" : "star2"]: mass * Math.exp(-dy / 80),
          }),
          "live",
          29,
        );
        star(430 + x * u, 190 + y * u * 0.6, 12 + 5 * sqrt(mass), color);
      }
      dot(430, 190, 5, ink);
      label("Center of mass", 430, 361, gray);
      break;
    }
    case "rolling": {
      const L = min(640 / cos(a), 230 / sin(a)),
        x = 430 - (L * cos(a)) / 2,
        y = 316 - L * sin(a);
      path(
        [
          [x, y],
          [x, 316],
          [860 - x, 316],
          [x, y],
        ],
        gray,
        2,
        [],
        "#4779f51a",
      );
      c.save();
      c.translate(x, y);
      c.rotate(a);
      grab(
        x,
        y,
        "Drag the high end of the ramp vertically to change its angle.",
        ({ dy }) => ({ angle: p.angle - dy / 3 }),
        "launch",
      );
      const radius = 12 + 35 * sqrt(p.radius / 2);
      grab(
        x + ((L * s.x) / p.length) * cos(a) + radius * sin(a),
        y + ((L * s.x) / p.length) * sin(a) - radius * cos(a),
        "Drag the cylinder vertically to change its radius.",
        ({ dy }) => ({ radius: p.radius * Math.exp(-dy / 70) }),
        "launch",
        30,
      );
      c.translate((L * s.x) / p.length, -radius);
      c.rotate(s.theta);
      dot(0, 0, radius, sky);
      line(0, 0, radius - 3, 0, "white", 4);
      dot(0, 0, 5, "white");
      c.restore();
      label(p.angle + "°", 430, 347);
      break;
    }
    case "lever": {
      const left = 394 - 58 * p.left,
        right = 466 + 58 * p.right;
      line(70, 225, 790, 225, ink, 8);
      path(
        [
          [430, 230],
          [386, 303],
          [474, 303],
          [430, 230],
        ],
        sky,
        2,
        [],
        "#4779f52a",
      );
      for (const [x, m, color, len] of [
        [left, p.m1, gold, p.left],
        [right, p.m2, mint, p.right],
      ]) {
        box(x, 192, 65, 56, color);
        const leftSide = x < 430;
        grab(
          x,
          192,
          "Slide the weights along the beam to balance it. Drag vertically to change mass.",
          ({ dx, dy }) =>
            abs(dx) >= abs(dy)
              ? {
                  [leftSide ? "left" : "right"]:
                    len + (dx * (leftSide ? -1 : 1)) / 58,
                }
              : { [leftSide ? "m1" : "m2"]: m * Math.exp(-dy / 70) },
          "live",
          36,
        );
        label(m + " kg", x, 197, "white");
        arrow(x, 80, x, 103 + (48 * m) / max(p.m1, p.m2), color);
        label(len + " m", (x + 430) / 2, 258, gray);
      }
      break;
    }
    case "wheel": {
      c.save();
      c.translate(430, 190);
      c.rotate(-s.theta);
      oval(0, 0, 120, 120, sky, "#4779f512", false);
      for (let i = 0; i < 6; i++) {
        c.rotate(PI / 3);
        line(0, 0, 115, 0, sky, 7);
      }
      dot(0, 0, 17, ink);
      ball(117, 0, 10, gold);
      c.restore();
      const tip = 163 - 32 * Math.log1p(p.torque * 4);
      arrow(560, 190, 560, tip, gold);
      grab(
        560,
        tip,
        "Pull the torque arrow up or down to change angular acceleration.",
        ({ y }) => ({ torque: Math.expm1((163 - y) / 32) / 4 }),
        "launch",
      );
      grab(
        430 + 117 * cos(s.theta),
        190 - 117 * sin(s.theta),
        "Drag the rim vertically to change the disk mass.",
        ({ dy }) => ({ mass: p.mass * Math.exp(-dy / 70) }),
        "launch",
      );
      label("Torque", 574, 130, gold, "left");
      break;
    }
    case "lift": {
      const y = 326 - (178 * s.x) / p.height;
      for (let i = 0; i < 2; i++)
        line(298 + 264 * i, 27, 298 + 264 * i, 345, dim, 4);
      line(430, 20, 430, y - 115, ink, 2);
      path(
        [
          [317, y],
          [317, y - 115],
          [543, y - 115],
          [543, y],
          [317, y],
        ],
        sky,
        3,
        [],
        "#4779f510",
      );
      box(430, y - 6, 88, 11, mint);
      grab(
        430,
        y - 60,
        "Drag the passenger up or down to change their mass. Drag the force arrow to adjust acceleration.",
        ({ dy }) => ({ mass: p.mass - dy * 0.5 }),
        "live",
        44,
      );
      grab(
        493,
        y - 12 - (48 * s.N) / (p.mass * 9.81),
        "Drag the arrow up for greater acceleration.",
        ({ dy }) => ({ acc: p.acc - dy / 15 }),
        "launch",
      );
      dot(430, y - 86, 13, ink);
      line(430, y - 70, 430, y - 40, ink, 8);
      for (const dir of [-1, 1]) {
        line(430, y - 40, 430 + dir * 14, y - 14, ink, 5);
        line(430, y - 65, 430 + dir * 23, y - 45, ink, 5);
      }
      arrow(493, y - 12, 493, y - 12 - (48 * s.N) / (p.mass * 9.81), mint);
      label(fmt(s.N) + " N", 570, y - 43, mint, "left");
      break;
    }
    case "coupled": {
      const x = 296 + s.x * 96,
        X = 564 + s.y * 96;
      for (const u of [90, 770]) line(u, 125, u, 246, ink, 7);
      line(90, 224, 770, 224, gray, 2);
      grab(
        x,
        190,
        "Pull the left block sideways and let go. Drag the middle spring vertically to change coupling.",
        ({ x }) => ({ offset: (x - 296) / 96 }),
        "launch",
        36,
      );
      grab(
        (x + X) / 2,
        190,
        "Drag up to stiffen the spring between the blocks.",
        ({ dy }) => ({ link: p.link * Math.exp(-dy / 65) }),
        "live",
        22,
      );
      grab(
        X,
        190,
        "Drag the right block up or down to change both masses.",
        ({ dy }) => ({ mass: p.mass * Math.exp(-dy / 80) }),
        "live",
        36,
      );
      spring(90, x - 33, 190);
      spring(x + 33, X - 33, 190);
      spring(X + 33, 770, 190);
      for (const [u, d, color] of [
        [x, s.x, sky],
        [X, s.y, gold],
      ]) {
        box(u, 190, 65, 65, color);
        label(p.mass + " kg", u, 195, "white");
        label(fmt(d) + " m", u, 267, color);
      }
      break;
    }
    case "conical": {
      const R = 220 * sin(a),
        y = 90 + 206 * cos(a),
        x = 430 + R * cos(s.theta),
        Y = y + R * 0.24 * sin(s.theta);
      oval(430, y, R, R * 0.24, mint);
      grab(
        x,
        Y,
        "Drag the bob up to widen the orbit or down to narrow it.",
        ({ dy }) => ({ angle: p.angle - dy / 3 }),
        "live",
        24,
      );
      line(430, 53, 430, y, gray, 1.6, [5, 5]);
      line(430, 53, x, Y, ink, 3);
      dot(430, 53, 6, sky);
      ball(x, Y, 17, gold);
      label(p.angle + "°", 477, 72);
      break;
    }
    case "track": {
      const pt = (u) => [430 + 227 * sin(u), 85 + 227 * cos(u)];
      path(
        curve((u) => pt((u - 0.5) * PI)),
        sky,
        6,
      );
      const [x, y] = pt(s.theta);
      line(x, 312, x, y, gray, 1.5, [4, 5]);
      ball(x - 16 * sin(s.theta), y - 16 * cos(s.theta), 15, gold);
      grab(
        x - 16 * sin(s.theta),
        y - 16 * cos(s.theta),
        "Pull the bead up either side of the track, then release.",
        ({ x, y }) => ({ angle: (Math.atan2(430 - x, y - 85) * 180) / PI }),
        "launch",
        22,
      );
      label("Kinetic", 130, 143, mint);
      label("Potential", 730, 143, sky);
      for (const [X, k, color] of [
        [130, "Kinetic (J)", mint],
        [730, "Potential (J)", sky],
      ]) {
        const h =
          (125 * s.metrics[k]) / (p.mass * p.g * p.radius * (1 - cos(a)) || 1);
        box(X, 222, 30, 130, "#e1e9ef");
        if (h > 1) box(X, 285 - h / 2, 24, h, color);
      }
      break;
    }
    case "vectors": {
      const scale = 138 / max(1, p.force1, p.force2, Math.hypot(s.X, s.Y)),
        x = 430 + s.x * scale,
        y = 190 - s.y * scale,
        X = 430 + s.X * scale,
        Y = 190 - s.Y * scale;
      line(160, 190, 700, 190, dim);
      line(430, 25, 430, 355, dim);
      line(x, y, X, Y, gray, 1.5, [5, 5]);
      line(X - x + 430, Y - y + 190, X, Y, gray, 1.5, [5, 5]);
      for (const [i, u, v] of [
        [1, x, y],
        [2, X - x + 430, Y - y + 190],
      ]) {
        grab(
          u,
          v,
          "Drag a blue or orange arrowhead to set force and direction.",
          ({ x, y }) => ({
            ["force" + i]: Math.hypot(x - 430, y - 190) / scale,
            ["angle" + i]:
              ((Math.atan2(190 - y, x - 430) * 180) / PI + 360) % 360,
          }),
        );
      }
      arrow(430, 190, x, y, sky, 4);
      arrow(430, 190, X - x + 430, Y - y + 190, gold, 4);
      arrow(430, 190, X, Y, mint, 4);
      dot(430, 190, 5, ink);
      label("Force A", 144, 95, sky);
      label("Force B", 144, 125, gold);
      label("Resultant", 144, 155, mint);
      break;
    }
    case "slits": {
      const pitch = (40 * s.spacing) / 4.32;
      const color =
        "hsl(" + max(0, 270 - (p.wavelength - 380) * 0.84) + " 75% 39%)";
      for (let x = 68; x < 246; x += 32) line(x, 77, x, 303, color, 2);
      const spacing = 14 + 116 * p.gap;
      for (const dir of [-1, 1])
        grab(
          256,
          190 + dir * spacing,
          "Drag the openings apart or together. Drag the light vertically to change its color.",
          ({ y }) => ({ gap: (abs(y - 190) - 14) / 116 }),
        );
      grab(132, 190, "Drag up or down to change the wavelength.", ({ dy }) => ({
        wavelength: p.wavelength - dy * 2,
      }));
      for (const [y, Y] of [
        [48, 183 - spacing],
        [197 - spacing, 183 + spacing],
        [197 + spacing, 332],
      ])
        line(256, y, 256, Y, ink, 7);
      c.save();
      c.beginPath();
      c.rect(260, 46, 345, 288);
      c.clip();
      for (const y of [190 - spacing, 190 + spacing])
        for (let i = 1; i <= 13; i++)
          oval(256, y, i * 28, i * 28, color, undefined, false);
      c.restore();
      for (let i = -144; i <= 144; i++) {
        const power = cos((PI * i) / pitch) ** 2;
        c.globalAlpha = power;
        line(613, 190 + i, 650, 190 + i, color, 2);
        c.globalAlpha = 1;
      }
      path(
        curve(
          (u) => [
            674 + 92 * cos((PI * (u - 0.5) * 288) / pitch) ** 2,
            46 + 288 * u,
          ],
          400,
        ),
        color,
        2.5,
      );
      label("Intensity", 716, 360);
      label("Bright spacing  " + fmt(s.spacing) + " mm", 430, 28);
      break;
    }
    case "beats": {
      const span = 3 / max(0.25, abs(p.f1 - p.f2)),
        window = min(span, 25 / max(p.f1, p.f2));
      line(70, 190, 790, 190, dim);
      for (const dir of [-1, 1])
        path(
          curve((u) => [
            70 + 720 * u,
            190 + dir * 108 * cos(PI * (p.f1 - p.f2) * (t + window * u)),
          ]),
          gold,
          1.6,
          [6, 6],
        );
      path(
        curve(
          (u) => [
            70 + 720 * u,
            190 - (54 * s.at(t + window * u)) / p.amplitude,
          ],
          720,
        ),
        sky,
        2.5,
      );
      label("Amplitude envelope", 430, 340, gold);
      for (let i = 0; i <= 80; i++) {
        const u = i / 80;
        grab(
          70 + 720 * u,
          190 - (54 * s.at(t + window * u)) / p.amplitude,
          "Drag the blue waveform sideways to tune the second frequency.",
          ({ dx }) => ({ f2: p.f2 + dx / 42 }),
          "live",
          23,
        ).marker = i === 40;
      }
      break;
    }
    case "doppler": {
      const scale = (33 * p.frequency) / p.sound,
        x = (u) => 270 + p.speed * u * scale;
      c.save();
      c.beginPath();
      c.rect(40, 35, 780, 300);
      c.clip();
      for (let i = 0; i <= t * p.frequency; i++) {
        const r = (t - i / p.frequency) * p.sound * scale;
        oval(x(i / p.frequency), 190, r, r, sky, undefined, false);
      }
      c.restore();
      ball(x(t), 190, 14, gold);
      grab(
        x(t),
        190,
        "Drag the wave source right to speed it up or left to slow it down.",
        ({ dx }) => ({ speed: p.speed + dx / 3 }),
      );
      if (p.speed) arrow(x(t) + 23, 190, x(t) + 65, 190, ink);
      label("Behind", 110, 354);
      label("Ahead", 750, 354);
      break;
    }
    case "reflection": {
      const X = 430 - 148 * sin(a),
        Y = 190 - 148 * cos(a);
      line(100, 190, 760, 190, sky, 6);
      line(430, 30, 430, 360, gray, 1.5, [5, 6]);
      arrow(X, Y, 430, 190, gold);
      arrow(430, 190, 860 - X, Y, mint);
      line(430, 190, X, 380 - Y, gray, 2, [6, 5]);
      dot(X, Y, 7, gold);
      grab(
        X,
        Y,
        "Drag the orange object around the mirror normal.",
        ({ x, y }) => ({ angle: (Math.atan2(430 - x, 190 - y) * 180) / PI }),
      );
      dot(X, 380 - Y, 7, violet);
      label("Object", X - 15, Y + 4, gold, "right");
      label("Virtual image", X - 15, 385 - Y, violet, "right");
      break;
    }
    case "mirror": {
      const d = p.distance,
        f = p.f,
        finite = Number.isFinite(s.di),
        H = finite ? (-p.height * s.di) / d : 0;
      const scale = min(
        332 / max(abs(f), d, finite ? abs(s.di) : 0),
        120 / max(p.height, abs(H)),
      );
      const x = 430 - d * scale,
        y = 190 - p.height * scale;
      line(50, 190, 810, 190, gray);
      path(
        curve((u) => [
          430 - Math.sign(f) * 18 * (2 * u - 1) ** 2,
          40 + 300 * u,
        ]),
        sky,
        5,
      );
      arrow(x, 190, x, y, gold, 4);
      grab(
        x,
        y,
        "Drag the object to move or resize it. Drag F to change the focal length.",
        ({ dx, dy }) => ({
          distance: d - dx / scale,
          height: p.height - dy / scale,
        }),
      );
      grab(
        430 - f * scale,
        190,
        "Drag F to change the focal length.",
        ({ dx }) => ({ f: f - dx / scale }),
      );
      line(x, y, 430, y, gold);
      line(x, y, 430, 190, mint);
      line(430, y, 50, y + (380 * p.height) / f, gold);
      line(430, 190, 50, 190 + (380 * p.height) / d, mint);
      dot(430 - f * scale, 190, 5, ink);
      label("F", 430 - f * scale, 215);
      if (finite) {
        const X = 430 - s.di * scale,
          Y = 190 - H * scale;
        if (s.di < 0) {
          line(430, y, X, Y, gold, 2, [4, 5]);
          line(430, 190, X, Y, mint, 2, [4, 5]);
        }
        arrow(X, 190, X, Y, violet, 4);
        label("Image", X, Y + (Y > 190 ? 22 : -12), violet);
      }
      break;
    }
    case "charges": {
      const dx = 80 + 16 * p.distance;
      for (const [dir, charge] of [
        [-1, p.q1],
        [1, p.q2],
      ]) {
        const x = 430 + dx * dir,
          color = charge > 0 ? gold : charge < 0 ? sky : gray;
        oval(x, 190, 51, 51, color, color + "12", false);
        dot(x, 190, 33, color);
        grab(
          x,
          190,
          "Drag charges apart or together. Drag up or down to change the charge, including its sign.",
          ({ dx, dy }) =>
            abs(dx) >= abs(dy)
              ? { distance: p.distance + (dx * dir) / 16 }
              : { [dir < 0 ? "q1" : "q2"]: charge - dy / 12 },
          "live",
          36,
        );
        label(
          charge > 0 ? "+" : charge < 0 ? "−" : "0",
          x,
          199,
          "white",
          "center",
          28,
        );
        label(charge + " μC", x, 282, color);
        if (s.F)
          arrow(
            x + dir * 38 * Math.sign(s.F),
            190,
            x + dir * min(141, dx - 8) * Math.sign(s.F),
            190,
            ink,
            3,
          );
      }
      label(p.distance + " m", 430, 117);
      break;
    }
    case "magnetic": {
      for (let x = 150; x < 750; x += 55)
        for (let y = 56; y < 350; y += 54) {
          line(x - 4, y - 4, x + 4, y + 4, dim);
          line(x - 4, y + 4, x + 4, y - 4, dim);
        }
      const R = 34 + (110 * p.speed) / (p.speed + 20);
      const x = 430 + R * sin(s.theta) * Math.sign(p.charge),
        y = 190 + R * cos(s.theta) * Math.sign(p.charge);
      oval(430, 190, R, R, sky);
      grab(
        x,
        y,
        "Pull the particle outward to increase launch speed and bending radius.",
        ({ x, y }) => {
          const r = min(143, Math.hypot(x - 430, y - 190));
          return { speed: (20 * (r - 34)) / (144 - r) };
        },
      );
      arrow(x, y, x + 53 * cos(s.theta), y - 53 * sin(s.theta), mint);
      arrow(x, y, x + (430 - x) * 0.55, y + (190 - y) * 0.55, gold);
      ball(x, y, 11, sky);
      label("Field into the page", 430, 350);
      break;
    }
    case "induction": {
      for (let y = 86; y < 316; y += 42) arrow(92, y, 370, y, dim, 2);
      const dx = 90 * sin(s.theta),
        dy = 33 * cos(s.theta);
      for (const dir of [-1, 1])
        grab(
          231 + dir * dx,
          98 + dir * dy,
          "Drag the coil horizontally to change its rotation rate, vertically to change field strength.",
          ({ dx, dy }) =>
            abs(dx) > abs(dy)
              ? { frequency: p.frequency * Math.exp(dx / 100) }
              : { field: p.field * Math.exp(-dy / 100) },
        );
      for (let i = -3; i <= 3; i += 3)
        path(
          [
            [231 - dx + i, 98 - dy],
            [231 + dx + i, 98 + dy],
            [231 + dx + i, 282 + dy],
            [231 - dx + i, 282 - dy],
            [231 - dx + i, 98 - dy],
          ],
          gold,
          2,
        );
      line(231, 40, 231, 335, gray, 2, [4, 4]);
      axes(435, 190, 795, 63, "Time", "EMF");
      path(
        curve((u) => [435 + 360 * u, 190 - 100 * sin(3 * turn * u)]),
        sky,
        2.5,
      );
      ball(435 + 360 * q, 190 - 100 * sin(s.theta), 8, mint);
      break;
    }
    case "hydraulic": {
      const scale = 155 / sqrt(max(p.a1, p.a2)),
        w = sqrt(p.a1) * scale,
        W = sqrt(p.a2) * scale;
      const rise = (min(120, (120 * p.a2) / p.a1) * q * p.stroke) / 25;
      const y = 130 + rise,
        Y = 253 - (rise * p.a1) / p.a2;
      c.fillStyle = "#b9e3fa";
      c.fillRect(206 - w / 2, y, w, 310 - y);
      c.fillRect(654 - W / 2, Y, W, 310 - Y);
      c.fillRect(206, 285, 448, 25);
      path(
        [
          [206 - w / 2, 105],
          [206 - w / 2, 310],
          [654 + W / 2, 310],
          [654 + W / 2, 105],
        ],
        ink,
        3,
      );
      path(
        [
          [206 + w / 2, 105],
          [206 + w / 2, 285],
          [654 - W / 2, 285],
          [654 - W / 2, 105],
        ],
        ink,
        3,
      );
      box(206, y, w, 14, sky);
      grab(
        206,
        y,
        "Push the left piston down to lift the right one. Drag the input arrow to change force.",
        ({ y }) => ({
          stroke: ((y - 130) * 25) / min(120, (120 * p.a2) / p.a1),
        }),
        "end",
        27,
      );
      grab(
        206,
        y - 82,
        "Drag the input arrow up or down to change force.",
        ({ dy }) => ({ force: p.force * Math.exp(-dy / 85) }),
      );
      grab(
        654,
        Y,
        "Drag sideways to change the output piston area.",
        ({ dx }) => ({ a2: p.a2 * Math.exp(dx / 90) }),
      );
      box(654, Y, W, 14, sky);
      arrow(206, y - 82, 206, y - 14, gold);
      arrow(654, Y - 14, 654, Y - 88, mint);
      label("Input", 206, 337);
      label("Output", 654, 337);
      break;
    }
    case "jet": {
      const y = 306 - (235 * p.height) / (p.head + p.height),
        right = 307 + 460 * Math.sqrt((p.height * p.head) / 40);
      c.fillStyle = "#b9e3fa";
      c.fillRect(130, 71, 177, 235);
      path(
        [
          [130, 43],
          [130, 306],
          [307, 306],
          [307, y + 4],
        ],
        ink,
        3,
      );
      line(307, 43, 307, y - 4, ink, 3);
      line(95, 306, 786, 306, gray);
      grab(
        307,
        y,
        "Drag the outlet up or down to redirect the jet. Drag the water surface to change the head.",
        ({ y }) => {
          const total = p.height + p.head,
            H = (total * (306 - y)) / 235;
          return { height: H, head: total - H };
        },
      );
      grab(
        218,
        71,
        "Raise or lower the water level above the outlet.",
        ({ dy }) => ({ head: p.head * Math.exp(-dy / 90) }),
      );
      const pt = (u) => [307 + (right - 307) * u, y + (306 - y) * u * u];
      path(curve(pt), sky, 4);
      for (let j = 0; j < 15; j++) dot(...pt((t / s.T + j / 15) % 1), 4, mint);
      label("Range  " + fmt(s.metrics["Range (m)"]) + " m", 508, 344);
      break;
    }
    case "pressure": {
      const water = c.createLinearGradient(0, 60, 0, 320);
      water.addColorStop(0, "#c7eeff");
      water.addColorStop(1, "#659cfa");
      c.fillStyle = water;
      c.fillRect(236, 60, 388, 260);
      path(
        [
          [236, 40],
          [236, 320],
          [624, 320],
          [624, 40],
        ],
        ink,
        3,
      );
      for (let i = 1; i <= 5; i++)
        arrow(645, 60 + i * 45, 645 + 20 * i, 60 + i * 45, sky);
      const y = 60 + 12 * p.depth;
      line(430, 35, 430, y, ink, 2);
      dot(430, y, 12, ink);
      grab(
        430,
        y,
        "Move the probe up and down to measure pressure at different depths.",
        ({ y }) => ({ depth: (y - 60) / 12 }),
      );
      dot(430, y, 6, "white");
      label(p.depth + " m", 406, y + 6, ink, "right");
      label(fmt(s.metrics["Gauge (kPa)"]) + " kPa", 430, 350);
      break;
    }
    case "cooling": {
      const u = expDecay(q);
      box(202, 209, 148, 139, "#d5e8fa");
      grab(
        202,
        209,
        "Drag the block up to heat it or down to cool it. Drag the green line to set room temperature.",
        ({ dy }) => ({ temp: p.temp - dy }),
        "launch",
        67,
      );
      grab(
        580,
        288 - (212 * p.room) / 200,
        "Drag the line to change the room temperature.",
        ({ y }) => ({ room: ((288 - y) * 200) / 212 }),
      );
      c.globalAlpha = u;
      box(202, 209, 148, 139, p.temp >= p.room ? gold : sky);
      c.globalAlpha = 1;
      label(fmt(s.at(t)) + " °C", 202, 215, ink);
      label("Room  " + p.room + " °C", 202, 316, gray);
      const y = (u) => 288 - (212 * s.at(u * duration)) / 200;
      axes(370, 295, 785, 66, "Time", "Temperature");
      line(
        370,
        288 - (212 * p.room) / 200,
        785,
        288 - (212 * p.room) / 200,
        mint,
        2,
        [4, 5],
      );
      path(
        curve((u) => [370 + 415 * u, y(u)]),
        sky,
        3,
      );
      ball(370 + 415 * q, y(q), 8, gold);
      break;
    }
    case "piston": {
      const h = 208 / s.ratio,
        y = 300 - h;
      path(
        [
          [118, 50],
          [118, 300],
          [344, 300],
          [344, 50],
        ],
        ink,
        4,
        [],
        "#4f8dff0a",
      );
      for (let i = 0; i < 41; i++)
        dot(
          131 + 200 * (0.5 + 0.49 * sin(5 * t + i * 141)),
          y + 10 + (h - 16) * (0.5 + 0.49 * cos(4 * t + i * 72)),
          4,
          sky,
        );
      line(231, 43, 231, y, gray, 12);
      box(231, y, 226, 15, ink);
      grab(
        231,
        y,
        "Push the piston down or draw it up to change the volume.",
        ({ y }) => ({ ratio: 208 / max(1, 300 - y) }),
        "end",
        30,
      );
      for (const d of [-1, 1])
        for (let i = 1; i <= 3; i++)
          grab(
            231 + d * i * 32,
            y,
            "Drag the piston vertically to compress the gas.",
            ({ y }) => ({ ratio: 208 / max(1, 300 - y) }),
            "end",
            20,
          ).marker = false;
      axes(445, 300, 790, 60, "Volume", "Pressure");
      path(
        curve((u) => [445 + 330 / (1 + 4 * u), 300 - 45 * (1 + 4 * u)]),
        mint,
        2.5,
      );
      ball(445 + 330 / s.ratio, 300 - 45 * s.ratio, 9, gold);
      break;
    }
  }
}
const expDecay = (q) => Math.exp(-5 * q);
