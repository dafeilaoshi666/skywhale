// A branching flash is held in place for the duration of one thunderclap.
// Draw the rain on the transparent foreground canvas so both modes share the weather.
function weather(g, t) {
  if (g.storm <= 0) return;
  fx.save();
  const r = rand(341),
    short = min(W, H);
  const x0 = W * 0.5 + shift;
  const rainCount = light
    ? 72
    : still
    ? 440
    : cinema
    ? [278, 177, 112, 62][budget.step]
    : [154, 124, 92, 58][budget.step];
  // A single stroke for each depth band.
  for (let k = 0; k < 3; k++) {
    const v = 0.17 + 0.323 * k;
    fx.lineWidth = max(1, short * (0.00065 + v * 0.0014));
    fx.strokeStyle = "rgba(172,218,255," + g.storm * (0.06 + 0.28 * v) + ")";
    fx.beginPath();
    for (let j = k; j < rainCount; j += 3) {
      const phase = (t * (1.41 + 1.3 * v) + r()) % 1.28;
      const x = r() * (W + H * 0.2) - phase * H * 0.157,
        y = (phase - 0.18) * H;
      fx.moveTo(x, y);
      fx.lineTo(x - 4 * v, y + H * (0.014 + 0.058 * v));
    }
    fx.stroke();
  }
  const strength = g.thunder * g.thunder * g.storm;
  if (strength > 0.01) {
    const a = rand(g.index * 331 + g.flashSide * 473 + floor(g.nextFlash));
    fx.globalCompositeOperation = "lighter";
    const root = x0 + g.flashSide * min(stageW * 0.38, W * 0.36);
    function fork(x, y, len, w, n) {
      const pts = [[x, y]];
      for (let i = 0; i < 18; i++) {
        x += (a() - 0.54) * len * 0.139;
        y += len * (a() * 0.071 + 0.014);
        if (n && i > 1 && a() > 0.77) fork(x, y, len * 0.32, w * 0.63, n - 1);
        pts.push([x, y]);
      }
      for (let [k, c] of [
        [8, "#432582"],
        [3, "#727bfc"],
        [1, "#f0fcff"],
      ]) {
        fx.strokeStyle = c;
        fx.globalAlpha = strength * (n === 2 ? 0.89 : 0.45);
        fx.lineWidth = max(0.64, w * k);
        fx.beginPath();
        for (const pt of pts) fx.lineTo(...pt);
        fx.stroke();
      }
    }
    fork(root, -H * 0.03, H * 0.74, H * 0.004, 2);
    if (!light && (still || (cinema && budget.step < 2)) && aspect > 2.1) {
      fork(W * (g.flashSide > 0 ? 0.92 : 0.08), -H * 0.06, H * 0.58, H * 0.002, 1);
    }
  }
  fx.restore();
}
function boltField() {
  const bolts = Array.from({ length: 3 }, (_, j) => {
    const obj = group(),
      r = rand(444 + j),
      wire = group(obj);
    const mat = (color, opacity = 1) =>
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        blending: T.AdditiveBlending,
        depthWrite: false,
      });
    for (let i = 0; i < 3; i++) {
      let hoop = new T.Mesh(
        new T.TorusGeometry(0.64 + i * 0.073, 0.049, 5, 28),
        mat(i === 1 ? 0xff571b : 0xffce8e)
      );
      hoop.rotation.x = PI * 0.5;
      hoop.position.y = 0.066 + i * 0.042;
      obj.add(hoop);
    }
    for (let i = 0; i < 3; i++) {
      const points = [V(0, 0, 0)];
      for (let n = 1; n < 30; n++)
        points.push(V((r() - 0.5) * (0.6 + n * 0.025), n * 0.51, (r() - 0.5) * 0.49));
      const curve = new T.CatmullRomCurve3(points);
      wire.add(
        new T.Mesh(new T.TubeGeometry(curve, 33, i ? 0.018 : 0.071, 5, false), mat(i ? 0x987aff : 0xd0deff))
      );
    }
    glow(wire, 4.9, 0x8b63ff, 0.86).position.y = 1.36;
    glow(obj, 3, 0xffa548, 0.56).position.y = 0.32;
    return { obj, wire };
  });
  return (g, t) => {
    let i = 0;
    for (const a of g.actors) {
      const d = a.z - g.s;
      if (a.type !== "bolt" || d > 42 || d < -0.72 || a.passed) continue;
      const { obj, wire } = bolts[i++];
      obj.visible = true;
      place(obj, frameAt(d, a.lane * LANE), 0.081);
      wire.scale.y = 0.05 + 0.95 * smooth(12, 5, d);
      wire.rotation.y = sin(t * 12) * 1.12;
    }
    while (i < bolts.length) bolts[i++].obj.visible = false;
  };
}
