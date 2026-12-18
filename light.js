// WebGL-independent fallback. The sprite sheet comes from the same original 3D models.
function makeLightRenderer(canvas) {
  const c = canvas.getContext("2d"),
    atlas = new Image(),
    sky = new Image(),
    rng = rand(6745);
  const tinted = [];
  atlas.onload = () => {
    for (const filter of ["brightness(0.27) saturate(0.32)", "saturate(2.3)", "sepia(1) saturate(3.5)"]) {
      const buf = document.createElement("canvas");
      buf.width = 768;
      buf.height = 384;
      const ctx = buf.getContext("2d");
      ctx.filter = filter;
      ctx.drawImage(atlas, 768, 0, 1280, 640, 0, 0, 768, 384);
      tinted.push(buf);
    }
    if (light && (mode === "home" || mode === "paused") && !document.hidden) render(0);
  };
  sky.onload = () => {
    if (light && (mode === "home" || mode === "paused") && !document.hidden) render(0);
  };
  atlas.src = "sprites.webp";
  sky.src = skyAsset;
  const stops = [0, 0.18, 0.4, 0.63, 0.81, 1],
    roadColors = [
      ["#091e3a", "#126478", "#234b68", "#164969", "#318ca3", "#76bac2"],
      ["#3b2f40", "#be7833", "#60453f", "#8c5422", "#dc994a", "#ffdc94"],
    ];
  const flecks = Array.from({ length: 98 }, () => [rng(), rng(), rng()]);
  function ellipse(x, y, w, h, color) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, TAU);
    c.fill();
  }
  function line(x, y, u, v, w, color) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.stroke();
  }
  function whale(x, y, w, s, a, opacity = 1, variant = -1) {
    if (!atlas.naturalWidth) return;
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.scale(s, 1);
    c.globalAlpha = opacity;
    if (tinted[variant]) c.drawImage(tinted[variant], -w * 0.5, -w * 0.25, w, w * 0.5);
    else c.drawImage(atlas, 768, 0, 1280, 640, -w * 0.5, -w * 0.25, w, 0.5 * w);
    c.restore();
  }
  function fox(x, y, w, id) {
    if (!atlas.naturalWidth) return;
    let u = id ? ((id - 1) % 8) * 256 : 0,
      v = id ? 768 + floor((id - 1) / 8) * 256 : 0,
      h = id ? 256 : 768;
    c.drawImage(atlas, u, v, h, h, x - w * 0.5, y - w * 0.5, w, w);
  }
  function spark(x, y, r, col) {
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      let l = r * (i % 2 ? 0.274 : 1);
      c.lineTo(x + cos(i * 0.785398) * l, y + sin(i * 0.785398) * l);
    }
    c.closePath();
    c.fillStyle = col;
    c.fill();
  }
  function glow(x, y, size, color) {
    let g = c.createRadialGradient(x, y, 0, x, y, size);
    g.addColorStop(0, color);
    g.addColorStop(1, color + "00");
    c.fillStyle = g;
    c.fillRect(x - size, y - size, 2 * size, 2 * size);
  }
  return (g, t, home) => {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    let mid = W * 0.5 + shift,
      port = aspect < 1.1,
      flight = g.arc,
      classic = !g.flying;
    if (sky.naturalWidth) {
      const k = sky.naturalWidth,
        hw = clamp(0.154 * aspect, 0.155, 0.82);
      c.drawImage(
        sky,
        k * (0.516 - hw * 0.5 + 0.021 * sin(t * 0.16) + 0.027 * flight),
        k * 0.176,
        hw * k,
        k * 0.203,
        0,
        0,
        W,
        H
      );
    } else {
      c.fillStyle = "#285c81";
      c.fillRect(0, 0, W, H);
    }
    c.fillStyle = "rgba(7,30,81," + uniforms.sunset.value * 0.59 + ")";
    c.fillRect(0, 0, W, H);
    c.fillStyle = "rgba(22,13,61," + g.storm * 0.76 + ")";
    c.fillRect(0, 0, W, H);
    for (let s of [-1, 1]) {
      const q = t * 0.44 + s * 2.34;
      if (!g.pursuit || s > 0)
        whale(
          mid + s * H * (0.988 + 0.173 * sin(q)),
          H * (0.323 + 0.142 * cos(q)),
          H * 1.32,
          s,
          0.182 * cos(q),
          0.91
        );
      whale(
        mid + s * H * (0.591 + 0.19 * cos(q)),
        H * (0.184 + 0.145 * sin(q)),
        H * 0.49,
        s,
        0.15 * cos(q),
        0.62
      );
    }
    if (g.pursuit || g.escape > 0) {
      const emerge = g.pursuit ? smooth(244, 272, g.s) : g.escape;
      c.save();

      const eyeX = mid - min(W * 0.26, H * 0.536) + 0.114 * g.threat * H,
        eyeY = H * (0.33 + sin(t * 1.14) * 0.061 + 0.62 * (1 - emerge));
      whale(eyeX - 0.56 * H, eyeY, 1.85 * H, -1, 0.04, 0.99, 0);
      c.restore();
      glow(eyeX, eyeY, H * 0.083, "#ff491c");
      ellipse(eyeX, eyeY, H * 0.017, H * 0.011, "#ffb149");
    }
    if (g.dawn > 0) {
      for (let i = 0; i < 8; i++) {
        let side = i % 2 ? 1 : -1,
          k = i >> 1;
        let a = clamp((g.s - 1547 - i * 3) / 109);
        whale(
          mid + side * min(W * 0.33, H * (0.43 + 0.218 * k)),
          H * (0.832 - sin(PI * a) * (0.62 + 0.035 * k)),
          H * (0.65 - 0.051 * k),
          side,
          side * (1.22 * a - 0.66),
          g.dawn
        );
      }
    }
    for (let [a, b, p] of flecks) {
      c.globalAlpha = 0.44 + 0.38 * sin(a * 247 + t * 2);
      spark(
        W * ((a + 0.097 * flight + 1) % 1),
        H * ((b + 0.11 * p * t) % 1),
        H * (0.001 + p * 0.005),
        "#fff2b0"
      );
    }
    c.globalAlpha = 1;
    const zHome = home * (port ? 0 : 0.138 * stageW);
    function project(d, l) {
      const k = (H * (port ? 0.44 : 0.984)) / (5.43 + d);
      return [
        mid + zHome + (1.84 * sin(0.061 * d) * sin(t * 0.614) + l) * k,
        H * (0.238 + 0.038 * cos(t * 1.3) + ((port ? 0.47 : 0.555) * 5.43) / (5.43 + d)) -
          g.bank * l * k * 0.46,
        k,
      ];
    }
    c.save();
    c.translate(H * flight * (g.fork ? g.steer * 0.31 : (g.index % 2 ? -1 : 1) * 0.48), H * flight * 0.46);
    c.translate(mid, H * 0.75);
    c.rotate(-g.bank * 0.48);
    c.translate(-mid, -H * 0.75);
    c.globalAlpha = 1 - smooth(0.22, 0.74, flight);
    for (let i = 129, prev = 133; i >= -8; prev = i, i -= i > 40 ? 4 : i > 13 ? 2 : 1) {
      let d = i * 0.38 - (g.s % 0.38);
      if (g.progress + d > (g.launchAt || EDGE) && g.progress + d < 118) continue;
      let [x, y, k] = project(d, 0),
        [a, h, p] = project(d + 0.38 * (prev - i), 0);
      if (h > H * 1.64) continue;
      const grad = c.createLinearGradient(x - 4 * k, 0, x + 4 * k, 0);
      const colors = roadColors[g.route === 1 ? 1 : 0];
      for (let j = 0; j < 6; j++) grad.addColorStop(stops[j], colors[j]);
      c.fillStyle = grad;
      c.beginPath();
      c.moveTo(x - 4 * k, y + 2);
      c.lineTo(x + 4 * k, y + 2);
      c.lineTo(a + 4 * p, h - 1);
      c.lineTo(a - 4 * p, h - 1);
      c.fill();
      for (let s of [-1, 1]) {
        line(x + s * 2.75 * k, y, a + s * 2.75 * p, h, 0.015 * k, "#6ed3dd");
        let f = i + floor(g.s / 0.38);
        if (f % 2 === 0)
          ellipse(x + s * (2.19 + sin(f * 1.74 + s)) * k, y, 0.26 * k, 0.027 * k, "#80dcd93a");
      }
    }
    c.restore();
    if (g.fork && flight > 0) {
      for (let side of [-1, 1]) {
        const k = smooth(0.23, 0.95, g.leap),
          selected = side === g.choice;
        const x = mid + side * min(H * 0.58, W * 0.283) * (1 - k * (selected ? 0.85 : -1));
        const y = H * (0.46 + 0.34 * k);
        c.save();

        whale(
          x,
          y,
          min(0.49 * W, H * 0.87) * (1 + k * 0.49),
          -side,
          side * 0.11,
          clamp(flight * 2) * (selected ? 1 : 1 - k),
          side > 0 ? 2 : 1
        );
        c.restore();
        glow(x, y, 0.124 * H, side > 0 ? "#ffb732" : "#22e5ef");
      }
    }
    if (flight > 0 && !g.fork)
      whale(
        mid + (g.index % 2 ? -1 : 1) * H * 0.32,
        H * (0.91 - 0.19 * flight),
        H * 1.79,
        g.index % 2 ? 1 : -1,
        0.066 * sin(t * 2),
        flight
      );
    if (home < 0.3)
      for (let a of g.actors
        .filter((a) => !a.passed && a.z > g.s - 0.72 && a.z < g.s + 34)
        .sort((a, b) => b.z - a.z)) {
        let d = a.z - g.s,
          [x, y, k] = project(d, LANE * a.lane);
        if (a.type === "coin") {
          y -= a.h * k + flight * H * 0.153;
          glow(x, y, k * 0.75, "#ffab49");
          spark(x, y, 0.321 * k, "#ffebae");
          ellipse(x, y, 0.115 * k, 0.115 * k, "#fffbd7");
        } else if (a.type === "bolt") {
          ellipse(x, y, k * 0.76, k * 0.27, "#9562ff");
          ellipse(x, y, k * 0.68, k * 0.21, "#fcaf48");
          let u = x,
            v = y;
          for (let j = 1; j < 14; j++) {
            let a = x + sin(t * 10 + j * 7.91) * k * 0.29,
              b = y - j * k * (0.074 + 0.25 * smooth(14, 5, d));
            line(u, v, a, b, k * 0.17, "#ab7afa");
            line(u, v, a, b, k * 0.067, "#fffbee");
            u = a;
            v = b;
          }
        } else if (a.type === "vent") {
          ellipse(x, y, 0.79 * k, 0.29 * k, "#ff8355");
          ellipse(x, y, 0.74 * k, 0.26 * k, "#0095ad");
          for (let j = 0; j < 16; j++)
            line(
              x,
              y,
              x + sin(j * 5) * 0.52 * k,
              y - k * (0.16 + smooth(13, 8, d) * (1.71 + 0.56 * sin(t * 8 + j))),
              0.076 * k,
              j % 2 ? "#7ed9f6" : "#fafaff"
            );
        } else if (a.type === "arch") {
          for (let s of [-1, 1])
            line(x + 2.39 * k * s, y, x + 2.39 * k * s, y - 2.3 * k, k * 0.091, "#ffd687");
          line(x - 2.42 * k, y - 1.52 * k, x + 2.42 * k, y - 1.52 * k, k * 0.59, "#bb4334");
          for (let j of [-1, 0, 1])
            for (let s of [-1, 1])
              line(
                x + 1.61 * j * k,
                y - 1.32 * k,
                x + (1.61 * j + 0.31 * s) * k,
                y - 1.671 * k,
                k * 0.081,
                "#fff2bb"
              );
        } else {
          for (let j = -7; j <= 7; j++) {
            let a = x + j * 0.35 * k;
            line(a, y, a, y - 0.59 * k, k * 0.317, "#d74b31");
            spark(a, y - 0.63 * k, 0.172 * k, "#ffca7c");
          }
        }
      }
    const [x, y, k] = project(0, g.playerX);
    let sz = home > 0.5 ? min(H * (port ? 0.567 : 1.12), W * 0.77) : k * (3.62 - flight * 0.89);
    if (!g.flying) ellipse(x, y, sz * 0.167, sz * 0.054, "#09152770");
    let id =
      home > 0.5 || g.win
        ? 0
        : g.flying && flight > 0.22
        ? 19
        : g.slide > 0.43
        ? 18
        : g.jump > 0.01
        ? 17
        : 1 + (floor((g.phase * 16) / TAU) % 16);
    let center = home > 0.5 ? H * (port ? 0.582 : 0.453) : y - sz * 0.182 - k * g.jump - flight * H * 0.169;
    if (g.rush) glow(x, center, 0.816 * sz, "#ffe983");
    c.save();
    c.translate(x + home * sz * 0.085, center);
    if (g.fork && g.flying && g.steer < 0) c.scale(-1, 1);
    c.rotate(-g.bank * 0.4);
    fox(0, 0, sz, id);
    c.restore();
  };
}
