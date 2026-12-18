// Stereo sound designer. All voices are original procedural instruments.
// All scheduling takes an audio-clock timestamp so a browser can also print
// exactly the same cues to an OfflineAudioContext.
const voicePositions = { hunter: -0.85, left: -0.78, right: 0.78 };
function skySound(ac) {
  const sr = ac.sampleRate,
    rng = rand(17119);
  const gain = (n = 1) => {
    let m = ac.createGain();
    m.gain.value = n;
    return m;
  };
  const filter = (type, f, q = 0.7) => {
    let b = ac.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  };
  const bus = gain(),
    master = gain(0.0001),
    wide = gain(),
    impact = gain(0.9);
  const cut = filter("highpass", 32),
    limit = ac.createDynamicsCompressor();
  limit.knee.value = 10;
  limit.ratio.value = 4;
  limit.threshold.value = -11;
  limit.attack.value = 0.008;
  limit.release.value = 0.23;
  const guard = ac.createWaveShaper();
  guard.curve = Float32Array.from({ length: 2049 }, (_, i) => 0.973 * Math.tanh((i - 1024) / 807));
  const bed = filter("lowshelf", 134);
  bed.gain.value = 1.4;
  bus.connect(cut);
  cut.connect(bed);
  bed.connect(limit);
  limit.connect(guard);
  guard.connect(master);
  master.connect(ac.destination);
  impact.connect(bus);
  wide.connect(bus);
  function pan(x) {
    if (!ac.createStereoPanner) return gain();
    let n = ac.createStereoPanner();
    n.pan.value = clamp(x, -1, 1);
    return n;
  }
  const echo = ac.createConvolver(),
    ir = ac.createBuffer(2, floor(sr * 1.02), sr);
  for (let s = 0; s < 2; s++) {
    let a = ir.getChannelData(s),
      v = 0;
    for (let i = 0; i < a.length; i++) {
      let t = i / sr;
      v += 0.44 * (rng() * 2 - 1 - v);
      a[i] = v * Math.exp(-t * 4.5) * smooth(0.016, 0.041, t);
    }
  }
  echo.buffer = ir;
  const wet = gain(0.205);
  wide.connect(echo);
  echo.connect(wet);
  wet.connect(bus);
  function sample(len, fun) {
    let b = ac.createBuffer(1, floor(sr * len), sr),
      x = b.getChannelData(0),
      white = 0,
      red = 0;
    for (let i = 0; i < x.length; i++) {
      let t = i / sr;
      white = 2 * rng() - 1;
      red += 0.048 * (white - red);
      x[i] = fun(t, white, red) * smooth(0, 0.0028, t) * smooth(len, len - 0.043, t);
    }
    return b;
  }
  const ex = Math.exp,
    tan = Math.tanh;
  // Drum membranes with an initial pitch drop, cavity tone and a short stick transient.
  const hit = sample(1.86, (t, w, r) => {
    const s = TAU * (48.95 * t + 0.921 * (1 - ex(-t * 45)) + 0.91 * (1 - ex(-t * 4)));
    return (
      0.76 * sin(s) * ex(-t * 3.24) +
      0.26 * sin(s * 1.671 + 0.04) * ex(-t * 6.8) +
      0.145 * sin(s * 2.455) * ex(-t * 9.9) +
      0.27 * (w * 0.45 + r * 3) * ex(-t * 61)
    );
  });
  const sub = sample(
    2.54,
    (t, w, r) => 0.79 * sin(TAU * (39 * t + 3.64 * (1 - ex(-4 * t)))) * ex(-2 * t) + 0.37 * r * ex(-3 * t)
  );
  const click = sample(
    0.315,
    (t, w, r) =>
      (0.29 * w + 1.74 * r) * ex(-t * 41) + 0.53 * sin(t * TAU * (119 + 21 * ex(-18 * t))) * ex(-t * 32)
  );
  const metal = sample(
    2.41,
    (t, w, r) =>
      0.36 * sin(269 * t * TAU) * ex(-t * 2.2) +
      0.21 * sin(398 * t * TAU) * ex(-t * 3.4) +
      0.053 * sin(695 * t * TAU) * ex(-t * 2.6) +
      0.055 * w * ex(-8 * t)
  );
  // Slowly bending baleen calls. Harmonics breathe and slide at different rates.
  let fundamental = 0,
    harmonic = 0,
    subcall = 0;
  const call = sample(3.61, (t, w, r) => {
    let a = smooth(0, 0.35, t) * smooth(3.51, 2.09, t);
    let d =
      143 +
      51 * smooth(0.03, 0.69, t) -
      95 * smooth(0.68, 2.5, t) +
      18 * sin(t * 2.71) +
      1.86 * sin(t * 15.8) +
      r * 2;
    fundamental += (TAU * d) / sr;
    harmonic += (TAU * (d * 2.006 + sin(t * 3) * 4)) / sr;
    subcall += (TAU * (53 + 18 * smooth(0.03, 0.51, t) - 12 * smooth(0.87, 1.91, t))) / sr;
    return (
      a *
      (0.46 * sin(fundamental) +
        0.167 * sin(harmonic) +
        0.059 * sin(3 * fundamental) * sin(t * 1.48) +
        0.25 * sin(subcall) +
        r * 0.058) *
      (0.84 + 0.135 * sin(8.3 * t))
    );
  });
  let windy = 0;
  const noise = sample(4.71, (t, w, r) => {
    windy += 0.009 * (w - windy);
    return w * 0.175 + r * 1.27 + windy * 2.62;
  });
  let lo = 0,
    crack = 0;
  const thunderRoll = sample(3.24, (t, w, r) => {
    lo += 0.008 * (w - lo);
    crack += 0.119 * (w - crack);
    const echo = (1 + 0.51 * sin(t * 18) + 0.37 * sin(t * 31.2)) * Math.exp(-t * 1.48);
    return (
      smooth(0, 0.013, t) *
      (lo * 6.21 * echo + crack * 0.46 * Math.exp(-t * 5.8) + w * 0.142 * Math.exp(-t * 18))
    );
  });
  // A resonant chest note with a separate second harmonic for smaller speakers.
  const swell = sample(2.31, (t, w, r) => {
    const phase = TAU * (46.25 * t + 4.7 * (1 - ex(-4.5 * t)));
    return (
      smooth(0, 0.037, t) * ex(-1.9 * t) * (0.71 * sin(phase) + 0.229 * sin(phase * 2.006) + 0.123 * r)
    );
  });
  const winds = [];
  for (let side of [-1, 1]) {
    const wind = ac.createBufferSource();
    wind.buffer = noise;
    wind.loop = true;
    wind.playbackRate.value = side === -1 ? 0.894 : 1.073;
    const level = gain(0.00001),
      f = filter("lowpass", 913);
    wind.connect(f);
    f.connect(level);
    let p = pan(side * 0.837);
    level.connect(p);
    p.connect(bus);
    wind.start(0, side < 0 ? 0.49 : 2.38);
    winds.push({ side, level, f });
  }
  // Preserve the two ambient loops across sessions, but never replay a suspended
  // score or pending thunder from the previous run when a new game starts.
  const voices = new Map();
  function trackVoice(source, ends) {
    voices.set(source, ends);
    source.addEventListener("ended", () => voices.delete(source), { once: true });
  }
  function stopVoices(t) {
    for (const [source, ends] of voices) if (t < ends) source.stop(t);
    voices.clear();
    moving.clear();
    nextWindUpdate = 0;
  }
  function play(buf, when, level, side = 0, rate = 1, last = side, duration = 0, to = wide) {
    const v = ac.createBufferSource(),
      g = gain(level),
      p = pan(side);
    v.buffer = buf;
    v.playbackRate.value = rate;
    if (p.pan && side !== last) {
      p.pan.setValueAtTime(clamp(side, -1, 1), when);
      p.pan.linearRampToValueAtTime(clamp(last, -1, 1), when + (duration || buf.duration / rate));
    }
    v.connect(g);
    g.connect(p);
    p.connect(to);
    v.start(when);
    trackVoice(v, when + buf.duration / rate);
    return v;
  }
  // The sub layer stays in the centre. Only the harmonics of the calls track the camera.
  const moving = new Set();
  function whaleVoice(t, key, vol, rate) {
    const body = filter("highpass", 94, 0.66),
      p = pan(voicePositions[key]);
    body.connect(p);
    p.connect(wide);
    const source = play(call, t, vol, 0, rate, 0, 0, body);
    const item = { p, key, from: t, until: t + call.duration / rate };
    if (p.pan) moving.add(item);
    source.onended = () => {
      moving.delete(item);
      body.disconnect();
      p.disconnect();
    };
  }
  function whoosh(t, len, vol, left, right, base = 1150, send = wide) {
    let n = ac.createBufferSource(),
      filterNode = filter("lowpass", 155);
    n.buffer = noise;
    let m = gain(0.00001),
      p = pan(left);
    if (p.pan) {
      p.pan.setValueAtTime(left, t);
      p.pan.linearRampToValueAtTime(right, t + len * 0.8);
    }
    filterNode.frequency.setValueAtTime(162, t);
    filterNode.frequency.exponentialRampToValueAtTime(base, t + len * 0.32);
    filterNode.frequency.exponentialRampToValueAtTime(185, t + len);
    m.gain.setValueAtTime(0.0001, t);
    m.gain.linearRampToValueAtTime(vol, t + len * 0.28);
    m.gain.exponentialRampToValueAtTime(0.0001, t + len);
    n.connect(filterNode);
    filterNode.connect(m);
    m.connect(p);
    p.connect(send);
    n.start(t, rng());
    n.stop(t + len + 0.02);
    trackVoice(n, t + len + 0.02);
  }
  function note(t, f, len, level, panAt = 0, shape = "sine", to = 0, attack = 0.009) {
    let o = ac.createOscillator(),
      g = gain(),
      p = pan(panAt);
    o.type = shape;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(level, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g);
    g.connect(p);
    p.connect(wide);
    o.start(t);
    o.stop(t + len + 0.01);
    trackVoice(o, t + len + 0.01);
  }
  function string(t, f, vol, x) {
    for (let [r, v, len] of [
      [1, 0.74, 1.61],
      [1.004, 0.32, 1.13],
      [2.003, 0.273, 1.33],
      [3.011, 0.16, 0.63],
      [4.017, 0.07, 0.45],
      [5.029, 0.08, 0.23],
    ])
      note(t, f * r, len, vol * v, x);
  }
  let beat = 0,
    next = 0,
    foot = 0,
    crossed = 0,
    until = 0;
  function accent(t, power = 1) {
    play(hit, t, 0.74 * power, 0.02, 0.946);
    play(sub, t + 0.029, 0.49 * power, 0, 1, 0, 0, impact);
    play(hit, t + 0.071, 0.33 * power, -0.44, 1.364);
  }
  function score(t, i) {
    const j = i % 64,
      b = floor(j / 8),
      k = j % 8;
    const hz = [73.416, 55, 61.735, 48.999, 73.416, 82.407, 48.999, 55][b];
    if (k === 0) {
      play(hit, t, 0.322, 0, 0.88);
      for (let side of [-1, 1]) {
        note(t, hz * (1 + side * 0.004), 4.15, 0.103, side * 0.38, "triangle", 0, 0.46);
        note(t, hz * 3 * (1 + side * 0.0021), 3.87, 0.042, side * 0.78, "sine", 0, 0.62);
        note(t, hz * 4 * (1 + side * 0.002), 3.19, 0.031, side * 0.59, "sine", 0, 0.49);
      }
    }
    if (k === 4 || (k === 6 && j > 30)) play(hit, t, 0.167, k === 4 ? 0.3 : -0.32, k === 4 ? 1.16 : 1.61);
    const phrase = [
      7, 12, 14, 19, 16, 14, 12, 7, 4, 9, 11, 16, 14, 11, 9, 4, 7, 11, 14, 16, 19, 14, 11, 7, 0, 7, 12, 14,
      12, 7, 5, 2,
    ];
    let f = 146.832 * 2 ** (phrase[(j + floor(i / 64) * 8) % 32] / 12);
    if (k !== 3 && k !== 7) string(t, f, 0.089, k % 2 ? -0.48 : 0.53);
    if (k === 2 || j % 16 === 12) {
      note(t, 2 * f, 2.89, 0.036, -0.34, "sine", 2.014 * f, 0.373);
      note(t, 3 * f, 2.31, 0.014, 0.48, "sine", 3.006 * f, 0.41);
    }
  }
  function cue(t, type, s = 0, x = 0) {
    let side = clamp(cos((s * PI) / 86) * 2.28, -1, 1);
    switch (type) {
      case "roll":
        whoosh(t, 0.83, 0.414, -x * 0.88, x * 0.49, 841);
        note(t, 82, 0.62, 0.123, -x * 0.61, "triangle", 53);
        break;
      case "balance":
        string(t, 784, 0.119, x * 0.51);
        string(t + 0.073, 1046, 0.083, x * 0.4);
        break;
      case "perfect":
        play(metal, t, 0.229, 0.22, 1.68);
        break;
      case "select":
        string(t, x > 0 ? 880 : 587, 0.151, 0.78 * x);
        break;
      case "commit":
        note(t, x > 0 ? 587 : 440, 0.77, 0.101, x * 0.78, "sine", x > 0 ? 1174 : 880);
        break;
      case "hunter":
      case "alarm":
        whaleVoice(t, "hunter", 0.674, 0.616);
        play(swell, t + 0.052, 0.45, 0, 0.934, 0, 0, impact);
        break;
      case "catch":
        play(thunderRoll, t, 0.49, -0.76, 0.82, 0.61, 1.63);
        break;
      case "thunder":
        play(thunderRoll, t + 0.17, 0.41, x * 0.88, 0.824 + side * 0.07, -x * 0.33, 2.38);
        play(swell, t + 0.3, 0.365, 0, 0.907, 0, 0, impact);
        play(thunderRoll, t + 0.623, 0.128, -x * 0.91, 1.047, x * 0.37, 1.94);
        break;
      case "chargeBolt":
        whoosh(t, 0.95, 0.433, x * 0.74, -0.3, 4516);
        play(metal, t, 0.195, x * 0.65, 1.47);
        break;
      case "free":
        whoosh(t, 1.45, 0.54, -0.97, 0.29, 1480);
        break;
      case "dawn":
        [293.66, 440, 587.33, 740, 880, 1174].forEach((f, i) => {
          note(t + i * 0.225, f, 4.15, 0.121, (i % 2 ? 1 : -1) * 0.61, "sine", 0, 0.187);
          string(t + i * 0.22, f, 0.096, (i - 3) * 0.18);
        });
        whaleVoice(t + 0.65, "left", 0.53, 0.723);
        whaleVoice(t + 1.15, "right", 0.397, 1.112);
        whaleVoice(t + 3.47, "right", 0.393, 0.941);
        whaleVoice(t + 4.08, "left", 0.327, 1.417);
        play(swell, t + 0.23, 0.317, 0, 1.185, 0, 0, impact);
        accent(t + 0.45, 0.92);
        break;
      case "begin":
        beat = 0;
        next = t + 0.036;
        foot = 0;
        crossed = 0;
        until = t + 0.34;
        play(metal, t, 0.23, 0.41, 1.096);
        whaleVoice(t + 0.218, "right", 0.502, 0.91);
        whoosh(t, 1.31, 0.447, -0.77, 0.7, 2600);
        accent(t + 0.42, 0.76);
        break;
      case "warn":
        whoosh(t, 1.36, 0.442, x * 0.69, x * 0.34, 2028);
        break;
      case "soar": {
        let side = floor(s / SPAN) % 2 ? -1 : 1;
        whoosh(t, 1.77, 0.537, side * 0.84, -side * 0.86, 2184);
        const reveal = [2, 5, 8].includes(floor(s / SPAN));
        whaleVoice(
          t + 0.077,
          reveal ? "hunter" : side === 1 ? "left" : "right",
          reveal ? 0.654 : 0.548,
          reveal ? 0.682 : 0.86
        );
        if (reveal) play(swell, t + 0.915, 0.354, 0, 1, 0, 0, impact);
        play(sub, t + 0.057, 0.33, 0.012, 0.93);
        [440, 587, 740, 881, 1175].forEach((p, i) => string(t + 0.23 * i, p, 0.084, (i - 2) * 0.34));
        break;
      }
      case "alight":
        accent(t, 0.924);
        whoosh(t, 0.884, 0.289, 0.65, -0.64, 1051);
        play(metal, t + 0.123, 0.157, -0.32, 1.086);
        break;
      case "scratch":
        play(hit, t, 0.49, x * 0.43, 0.73);
        note(t, 177, 0.62, 0.128, x * 0.61, "triangle", 69);
        break;
      case "heal":
        string(t, 523, 0.16, 0);
        string(t + 0.138, 787, 0.112, 0.37);
        break;
      case "coin":
        const pitch = 523.25 * 2 ** ([0, 2, 4, 7, 9, 12][floor(s * 0.5) % 6] / 12);
        note(t, pitch, 0.34, 0.071, x * 0.64);
        note(t, pitch * 2.01, 0.16, 0.022, x * 0.5);
        break;
      case "charged":
        [440, 587, 881, 1174].forEach((f, i) => string(t + 0.056 * i, f, 0.061, i * 0.38 - 0.59));
        break;
      case "dash":
        whoosh(t, 1.67, 0.725, -0.97, 0.91, 3540);
        whoosh(t + 0.145, 1.41, 0.51, 0.96, -0.92, 1720);
        accent(t + 0.278, 1.12);
        play(metal, t + 0.286, 0.38, 0.26, 0.537);
        break;
      case "jump":
      case "double":
      case "bounce":
        whoosh(t, 0.525, 0.34, x * 0.51, -x * 0.35, 1725);
        note(t, 221, 0.31, 0.079, 0, "sine", type === "bounce" ? 890 : 622);
        break;
      case "switch":
      case "slide":
        whoosh(t, 0.429, 0.31, -x * 0.67, x * 0.76, 1415);
        break;
      case "land":
        play(hit, t, 0.244, x * 0.43, 1.86);
        play(click, t, 0.238, x * 0.4, 1.11);
        break;
      case "smash":
        play(hit, t, 0.28, x * 0.36, 1.81);
        whoosh(t, 0.39, 0.32, -x, x, 2750);
        break;
      case "fail":
        accent(t, 0.987);
        play(metal, t, 0.28, -0.21, 0.36);
        break;
      case "win":
        accent(t, 1);
        play(metal, t, 0.41, 0.36, 1.12);
        [294, 440, 587, 740, 881, 1175].forEach((p, i) => string(t + 0.09 * i, p, 0.185, 0.61 - i * 0.246));
        break;
    }
  }
  let nextWindUpdate = 0;
  function move(t, s, phase, speed, feet, rush, clock, threat = 0, storm = 0) {
    if (next < t - 0.25) next = t + 0.011;
    if (t + 0.082 >= next) {
      if (threat > 0.06 && beat % 2 === 0) play(hit, max(t, next), 0.08 + threat * 0.225, -0.62, 0.92);
      if (threat > 0.66 && beat % 2 === 0) play(sub, max(t, next) + 0.154, 0.176, -0.22, 1.09);
      score(max(t, next), beat++);
      next += 0.319149;
    }
    let dive = -cos(0.078 * s + clock * 0.91 - 1.46),
      bank = sin(0.082 * s + clock * 0.63 + 0.29);
    if (dive < -0.36 && crossed === 1 && t > until) {
      play(hit, t, 0.437, 0, 0.81);
      whoosh(t, 0.94, 0.255, 0.63, -0.31, 2368);
      crossed = 0;
      until = t + 2;
    }
    if (dive > 0.38) crossed = 1;
    let step = floor(phase / PI);
    if (step !== foot && feet) play(click, t, 0.142, step % 2 ? 0.25 : -0.25, step % 2 ? 1.32 : 1.17);
    foot = step;
    if (t < nextWindUpdate) return;
    nextWindUpdate = t + 0.065;
    for (const item of moving) {
      if (item.until < t) moving.delete(item);
      else if (item.from <= t) item.p.pan.setTargetAtTime(voicePositions[item.key], t, 0.071);
    }
    for (let w of winds) {
      let speedFactor = clamp((speed - 8) / 12);
      w.level.gain.setTargetAtTime(
        (0.085 + 0.035 * dive + 0.096 * speedFactor + 0.093 * rush + 0.121 * storm) *
          (1 + 0.431 * bank * w.side),
        t,
        0.091
      );
      w.f.frequency.setTargetAtTime(
        882 + 370 * dive + 1070 * speedFactor + 334 * rush + storm * 1657,
        t,
        0.113
      );
    }
  }
  function state(t, active, soft) {
    master.gain.setTargetAtTime(active ? (soft ? 0.364 : 0.81) : 0, t, active ? 0.038 : 0.013);
    bed.gain.setTargetAtTime(soft ? -4.5 : 1.4, t, 0.064);
  }
  function release(t) {
    for (let w of winds) w.level.gain.setTargetAtTime(0.00001, t, 0.062);
  }
  function audition(t) {
    const out = gain(0.93);
    out.connect(bus);
    whoosh(t + 0.068, 1.25, 0.613, -0.995, -0.9, 2460, out);
    play(call, t + 1.21, 0.419, 0.996, 1.51, 0.98, 1.9, out);
    play(hit, t + 3.61, 0.712, 0, 1.03, 0, 0, out);
    play(sub, t + 3.64, 0.394, 0, 1, 0, 0, out);
    return () => {
      out.gain.setTargetAtTime(0.00001, ac.currentTime, 0.009);
      setTimeout(() => out.disconnect(), 85);
    };
  }
  return { cue, move, state, release, master, audition, stopVoices };
}
