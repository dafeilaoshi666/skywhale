let mode = "home",
  clockTime = 0,
  transition = 0,
  accumulator = 0,
  last = 0,
  oldStage = 0;
let W,
  H,
  aspect,
  dpr,
  seat = 0,
  shift = 0,
  stageW = 0,
  pendingFrame = null,
  nextDraw = 0,
  homeUntil = 0,
  dirtyEffects = false,
  sleepReason = "";
try {
  seat = clamp(Number(localStorage.getItem("wf-seat")) || 0, -1, 1);
} catch {}
function setSeat(v) {
  seat = v;
  try {
    localStorage.setItem("wf-seat", String(seat));
  } catch {}
  stageW = min(W, H * 1.94);
  shift = aspect >= 2.1 ? seat * (W - stageW) * 0.5 : 0;
  document.documentElement.style.setProperty("--mid", W * 0.5 + shift + "px");
  document.querySelectorAll("[data-seat]").forEach((el) => {
    let on = +el.dataset.seat === seat;
    el.classList.toggle("selected", on);
    el.setAttribute("aria-pressed", String(on));
  });
  cam.setViewOffset(W, H, -shift, 0, W, H);
}
document.querySelectorAll("[data-seat]").forEach(
  (el) =>
    (el.onclick = () => {
      setSeat(+el.dataset.seat);
      render(0);
      wake();
    })
);
let steady = false;
try {
  steady = localStorage.getItem("wf-camera") === "calm";
} catch {}
function labelCamera() {
  $("camera").textContent = steady ? "平稳" : "追风";
}
labelCamera();
$("camera").onclick = () => {
  steady = !steady;
  labelCamera();
  try {
    localStorage.setItem("wf-camera", steady ? "calm" : "flight");
  } catch {}
};
$("fullscreen").hidden = !document.fullscreenEnabled;
$("fullscreen").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    $("fullscreen").hidden = true;
  }
};

const glCanvas = $("game"),
  fx = $("effects").getContext("2d");
let rendered = glCanvas,
  renderer,
  spirit,
  fox,
  valley,
  props,
  drawLight,
  flatCanvas;
const runner = new Runner(eventCue);
let immersive = false,
  still = false,
  cinema = true;
let light = new URLSearchParams(location.search).has("lite"),
  can3D = !!window.WebGL2RenderingContext;
try {
  const choice = localStorage.getItem("wf-panorama");
  if (choice === "lite") light = true;
  cinema = choice !== "balanced";
} catch {}
function rememberQuality() {
  try {
    localStorage.setItem("wf-panorama", light ? "lite" : cinema ? "cinema" : "balanced");
  } catch {}
}
function labelQuality() {
  $("quality").textContent = light ? "2D · 省电" : cinema ? "全景影院" : "3D · 均衡";
  $("detail").hidden = light;
  $("detail").textContent = cinema ? "切换均衡" : "切换影院";
  $("modeSwitch").textContent = light ? (cinema ? "切换 3D 影院" : "切换 3D 均衡") : "切换 2D 省电";
  $("photo").hidden = $("photoHint").hidden = light;
}
function setMode(lite) {
  if (!can3D) lite = true;
  if (!lite && !renderer)
    try {
      renderer = new T.WebGLRenderer({
        canvas: glCanvas,
        antialias: false,
        powerPreference: "low-power",
        alpha: false,
      });
      fox = makeFox();
      valley = makeSky();
      props = buildProps();
      spirit = pod();
      glCanvas.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
        clearStill();
        can3D = false;
        const was3D = !light;
        if (was3D && mode === "running") pause();
        if (was3D) budget.reset();
        setMode(true);
        resize();
        bindSwipe();
        render(0);
        if (mode === "paused") {
          if (was3D) sleepReason = "图形服务中断，已切换到省电模式。";
          metrics();
        }
      });
    } catch (e) {
      console.error(e.stack);
      can3D = false;
      lite = true;
    }
  if (lite && renderer && can3D) renderer.setDrawingBufferSize(1, 1, 1);
  if (!lite && flatCanvas) flatCanvas.width = flatCanvas.height = 1;
  if (lite && !drawLight) {
    flatCanvas = document.createElement("canvas");
    glCanvas.after(flatCanvas);
    drawLight = makeLightRenderer(flatCanvas);
  }
  light = lite;
  glCanvas.hidden = light;
  glCanvas.id = light ? "offscreen" : "game";
  if (flatCanvas) {
    flatCanvas.hidden = !light;
    flatCanvas.id = light ? "game" : "offscreen";
  }
  rendered = light ? flatCanvas : glCanvas;
  labelQuality();
  $("modeSwitch").disabled = !can3D;
  $("quality").disabled = !can3D;
  $("camera").hidden = light || mode !== "home";
}
setMode(light);
budget.reset(cinema && !light);
function toggleGraphics(auto = false) {
  cancelGesture();
  setMode(!light);
  budget.reset(cinema && !light);
  resize();
  bindSwipe();
  render(0);
  if (mode === "home") wake();
  else if (mode === "paused") {
    if (!auto) sleepReason = "";
    metrics();
  }
  if (!auto) rememberQuality();
}
function changeDetail() {
  if (light) return;
  cinema = !cinema;
  budget.reset(cinema);
  rememberQuality();
  labelQuality();
  fitBuffers();
  render(0);
  if (mode === "paused") metrics();
  else wake();
}
$("modeSwitch").onclick = () => toggleGraphics();
$("detail").onclick = changeDetail;
$("quality").onclick = () => {
  if (!light && cinema) return changeDetail();
  if (light) cinema = true;
  toggleGraphics();
};
function clearStill() {
  still = false;
  document.body.classList.remove("still");
  $("exitStill").hidden = true;
}
function endStill() {
  if (!still) return;
  clearStill();
  fitBuffers();
  render(0);
  metrics();
}
$("exitStill").onclick = endStill;
$("photo").onclick = () => {
  if (light || mode !== "paused" || !can3D || still) return;
  const gl = renderer.getContext();
  const dim = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
  const cap = min(6144, renderer.capabilities.maxTextureSize, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
  const factor = min(
    devicePixelRatio || 1,
    cap / max(W, H),
    dim[0] / W,
    dim[1] / H,
    sqrt(10616832 / (W * H))
  );
  if (!Number.isFinite(factor) || factor <= 0) return;
  still = true;
  document.body.classList.add("still");
  $("exitStill").hidden = false;
  try {
    renderer.setDrawingBufferSize(W, H, factor);
    render(0);
  } catch {
    sleepReason = "当前设备无法放大全景，已返回暂停页。";
    endStill();
  }
};
function metrics() {
  const r = budget.report;
  const modeText = light ? "2D 省电" : cinema ? "全景影院" : "3D 均衡";
  const stats = r
    ? "最近 " + r.fps.toFixed(1) + " 帧/秒　·　P95 " + Math.round(r.p95) + " 毫秒"
    : "目标 " + budget.rate + " 帧/秒";
  $("readout").textContent = modeText + "　" + rendered.width + " × " + rendered.height + "　·　" + stats;
  $("reason").textContent = sleepReason;
  $("reason").hidden = !sleepReason;
  $("modeSwitch").hidden = !can3D;
}
const bursts = [];
function emitBurst(a, col, n) {
  if (light || bursts.length >= 68) return;
  n = min(68 - bursts.length, Math.ceil(n * (budget.step ? 0.42 : 0.73)));
  const b = frameAt(a ? a.z - runner.s : 0, a ? a.lane * LANE : runner.playerX);
  const p = b.p.addScaledVector(b.localUp, a?.h || 0.42).project(cam);
  if (p.z > 1) return;
  for (let i = 0; i < n; i++) {
    let t = (TAU * i) / n,
      r = (0.05 + Math.random() * 0.25) * H;
    bursts.push({
      x: (p.x + 1) * 0.5 * W,
      y: (1 - p.y) * 0.5 * H,
      vx: cos(t) * r,
      vy: sin(t) * r - H * 0.18,
      t: 0,
      l: 0.33 + Math.random() * 0.36,
      col,
    });
  }
}
function eventCue(k, a) {
  soundCue(k, a);
  switch (k) {
    case "perfect":
      notifyPlayer("完美起跳  +250", 0.88);
      break;
    case "rescue":
      notifyPlayer("错过起跳 · 护佑 −1", 1.28);
      break;
    case "commit":
      notifyPlayer(runner.choice === 1 ? "落向金鲸" : "落向青鲸", 1.1);
      break;
    case "balance":
      notifyPlayer("稳住了  +" + (runner.route === 1 ? 160 : 110), 0.71);
      break;
    case "hunter":
      notifyPlayer("黑鲸逼近 · 长按冲刺拉开距离", 2.3);
      break;
    case "catch":
      notifyPlayer("黑鲸追上了 · 护佑 −1", 1.34);
      break;
    case "alarm":
      notifyPlayer(runner.energy >= POWER ? "黑鲸逼近 · 长按冲刺" : "黑鲸逼近 · 收集星光", 1.4);
      break;
    case "gold":
      notifyPlayer("金鲸 · 星光分 ×2", 1.3);
      break;
    case "aqua":
      notifyPlayer("青鲸 · 护佑 " + runner.hearts + "/3", 1.3);
      break;
    case "free":
      notifyPlayer("甩开黑鲸  +800", 1.17);
      break;
    case "dawn":
      notifyPlayer("终章　鲸群破晓", 2.45);
      break;
    case "soar":
      $("pop").textContent = "";
      popupEnd = 0;
      break;
    case "scratch":
      emitBurst(null, "#ff7b42", 14);
      notifyPlayer("护佑 −1", 0.9);
      break;
    case "heal":
      notifyPlayer("护佑 +1", 0.8);
      break;
    case "alight":
      emitBurst(null, "#9feaff", 23);
      break;
    case "coin":
      emitBurst(a, "#ffef41", 7);
      break;
    case "charged":
      notifyPlayer(runner.show ? "星光已满" : "按住画面 · 冲刺");
      break;
    case "dash":
      notifyPlayer("逐光冲刺", 0.91);
      break;
    case "smash":
      emitBurst(a, "#ffcc42", 18);
      break;
    case "fail":
    case "win":
      cancelGesture();
      if (k === "fail") emitBurst(null, "#fe9c35", 24);
      mode = k === "fail" ? "crash" : "celebrate";
      if (soundscape) soundscape.release(audioTime());
      if (!runner.show && !runner.practice) record = max(record, runner.score);
      storePrefs();
      $("hint").hidden = true;
      $("tray").hidden = true;
      break;
  }
}
function fitBuffers() {
  if (budget.warming && max(W, H) * devicePixelRatio <= 3200 && W * H * devicePixelRatio ** 2 <= 2880000)
    budget.warming = false;
  const plan = bufferPlan(W, H, devicePixelRatio, light, budget.step, cinema, budget.warming);
  dpr = plan.pixelRatio;
  const w = floor(W * dpr),
    h = floor(H * dpr);
  if (rendered.width !== w || rendered.height !== h) {
    if (light) {
      rendered.width = w;
      rendered.height = h;
    } else renderer.setDrawingBufferSize(W, H, dpr);
  }
  const e = $("effects"),
    ew = floor(W * plan.effects),
    eh = floor(H * plan.effects);
  if (e.width !== ew || e.height !== eh) {
    e.width = ew;
    e.height = eh;
    fx.setTransform(ew / W, 0, 0, eh / H, 0, 0);
    dirtyEffects = false;
  }
}
function resize() {
  W = max(1, innerWidth);
  H = max(1, innerHeight);
  aspect = W / H;
  setSeat(seat);
  fitBuffers();
  cam.aspect = aspect;
  cam.updateProjectionMatrix();
}
function clearEffects() {
  if (dirtyEffects) fx.clearRect(0, 0, W, H);
  dirtyEffects = false;
}
function paintFx(dt) {
  clearEffects();
  dirtyEffects = !!(
    bursts.length ||
    runner.rush ||
    runner.arc > 0.14 ||
    runner.storm ||
    runner.hurt > 0.43
  );
  for (let i = bursts.length - 1; i >= 0; i--) {
    const a = bursts[i];
    a.t += dt;
    if (a.t > a.l) {
      bursts.splice(i, 1);
      continue;
    }
    let x = a.x + a.vx * a.t,
      y = a.y + a.vy * a.t + H * 0.51 * a.t * a.t,
      t = a.t / a.l;
    fx.save();
    fx.translate(x, y);
    fx.rotate(t * 3.14);
    fx.fillStyle = a.col;
    fx.globalAlpha = 1 - t * t;
    let r = H * (0.013 - 0.011 * t);
    fx.beginPath();
    for (let k = 0; k < 8; k++) {
      let d = k % 2 ? r * 0.31 : r;
      fx.lineTo(d * cos((k * PI) / 4), d * sin((k * PI) / 4));
    }
    fx.closePath();
    fx.fill();
    fx.restore();
  }
  if (runner.rush > 0 || runner.arc > 0.14) {
    fx.strokeStyle = "#ffffbd";
    fx.lineWidth = 2.5;
    for (let j = 0; j < (budget.step > 1 ? 17 : 34); j++) {
      let a = j * 2.4,
        u = 0.28 + 0.46 * ((clockTime * 1.5 + j * 0.654) % 1);
      fx.globalAlpha = clamp((u - 0.25) * 0.39) * (runner.rush ? 1 : runner.arc);
      fx.beginPath();
      fx.moveTo(W * 0.5 + shift + stageW * cos(a) * u, H * (0.45 + sin(a) * u));
      fx.lineTo(W * 0.5 + shift + stageW * cos(a) * (u + 0.19), H * (0.45 + sin(a) * (u + 0.19)));
      fx.stroke();
    }
    fx.globalAlpha = 1;
  }
}
function render(dt) {
  const g = runner,
    menu = mode === "home" || mode === "help" || mode === "practice",
    portrait = aspect <= 1.1;
  let home = menu ? 1 : 1 - smooth(0, 0.8, transition),
    turn = menu ? 1 : 1 - smooth(0, 0.59, transition),
    won = smooth(0.15, 0.88, g.win);
  uniforms.menu.value = home;
  oceanTime(g, clockTime);
  if (light) {
    voicePositions.hunter = -0.85;
    voicePositions.left = -0.78;
    voicePositions.right = 0.78;
    drawLight(g, clockTime, home);
    clearEffects();
    dirtyEffects = g.storm > 0;
    weather(g, clockTime);
    if (!menu) showHUD();
    return;
  }
  uniforms.film.value = still ? 1 : cinema ? [1, 0.78, 0.29, 0][budget.step] : 0;
  uniforms.pixels.value = rendered.height;
  valley(g, clockTime);
  fox.pose(g, clockTime, home, turn, won);
  props(g, clockTime, menu || transition < 0.39);
  let t = clockTime;
  const jump = g.arc;
  const movie = steady ? 0.24 : 1,
    side = g.index % 2 ? -1 : 1;
  const orbit = pow(jump, 1.56),
    ease = smooth(0, 1, jump),
    kick = clamp(g.rush * 2.61);
  const branch = g.fork ? orbit : 0;
  const radius =
    (portrait ? 5.59 : 5.11) +
    orbit * (5.13 + 2.48 * movie) +
    branch * 4.75 +
    g.dawn * 2.23 +
    abs(g.bank) * 1.77 +
    movie * (0.163 * sin(g.t * 1.36) + 0.37 * kick);
  let az =
    (steady ? 0.056 : 0.172) * sin(t * 0.76) * (1 - branch) +
    (g.fork
      ? -g.steer * movie * 0.36 * smooth(0.43, 0.77, g.leap) * orbit
      : -side * movie * (portrait ? 0.626 : 1.141) * orbit);
  if (g.pursuit && [2, 5, 8].includes(g.index) && !steady && !portrait)
    az = 0.085 * sin(t * 0.76) + orbit * 1.68;
  const startZ = portrait ? 7.37 : 5.68;
  const fov = mix(
    (portrait ? 61 : 48) +
      2.5 * g.jump +
      4 * movie * kick +
      orbit * 3.4 +
      branch * (portrait ? 28 : 7.4) +
      g.dawn * 6,
    portrait ? 50 : 39,
    home
  );
  cam.fov = fov;
  cam.setViewOffset(W, H, -shift, 0, W, H);
  const off = portrait ? 0 : ((-0.144 * stageW) / H) * startZ * 2 * Math.tan((fov * PI) / 360);
  let moving = drift(g.index);
  let tilt = V(0, 0, -1).applyQuaternion(moving.q).y;
  let first = skin(g.index + 1, 4).sub(skin(g.index + 1, 0));
  const front = g.flying
    ? V(0, 0, -4).lerp(first, smooth(0.63, 1, g.leap))
    : skin(g.index, g.progress + 4).sub(origin);
  const slope = g.flying
    ? mix(tilt, clamp(first.y * 0.25, -0.28, 0.27), smooth(0.59, 1, g.leap))
    : mix(clamp(front.y * 0.25, -0.28, 0.27), tilt, smooth(65, 76, g.progress));
  const height = 2.83 + 0.19 * g.jump + movie * 0.113 * sin(g.t * 1.29) - 0.69 * slope * radius;
  cam.position.set(
    radius * sin(az) + g.playerX * 0.39,
    mix(height, 4.81 + 1.32 * cos(PI * g.leap) + branch * 2.35, ease),
    radius * cos(az)
  );
  cam.position.lerp(V(off, portrait ? 2.04 : 1.73, startZ), home);
  const aim = V(0.315 * g.playerX + 0.3 * front.x, 0.919 + 0.19 * g.jump + 2.38 * slope, -2.26);
  aim.lerp(V(g.playerX * 0.58, 0.676, -0.24 - branch * 3.6), ease);
  aim.lerp(V(off, portrait ? 1.18 : 1.23, 0), home);
  cam.lookAt(aim);
  let roll = g.flying
    ? mix(drift(g.index).q.z, drift(g.index + 1).q.z, smooth(0.15, 0.82, g.leap))
    : drift(g.index).q.z;
  cam.rotateZ(
    (1 - home) * movie * ((1 - ease) * roll * 0.7 + side * 0.105 * sin(g.leap * TAU) * ease + 0.021 * g.dx)
  );
  cam.updateMatrixWorld();
  const ground = frameAt(0, g.playerX).p.project(cam);
  const footY = 0.5 - 0.5 * ground.y;
  const screenY = mix((portrait ? 0.732 : 0.765) + 0.055 * g.jump, 0.595, orbit);
  const adjust = (1 - home) * clamp(footY - screenY, -0.33, 0.29) * 0.86;
  const ears = V(0, 2.2, 0).applyQuaternion(fox.root.quaternion).add(fox.root.position).project(cam);
  let gap = 0.5 - ears.y * 0.5 - adjust - 0.132;
  let reserve = 0.5 * (sqrt(gap * gap + 0.0016) - gap) * smooth(0.36, 1.16, g.jump);
  cam.setViewOffset(W, H, -shift, (adjust - reserve) * H, W, H);
  spirit(g, t, home, off);
  renderer.render(scene, cam);
  paintFx(dt);
  weather(g, t);
  if (g.hurt > 0.43) {
    const glow = fx.createRadialGradient(
      0.5 * W + shift,
      H * 0.49,
      H * 0.24,
      0.5 * W + shift,
      H * 0.49,
      H * 0.977
    );
    glow.addColorStop(0, "#fa402100");
    glow.addColorStop(1, "#fa4624");
    fx.globalAlpha = 0.35 * (g.hurt - 0.43);
    fx.fillStyle = glow;
    fx.fillRect(0, 0, W, H);
    fx.globalAlpha = 1;
  }
  if (!menu) showHUD();
}
function setImmersive(on) {
  immersive = !!on;
  document.body.classList.toggle("immersive", immersive);
  $("viewTip").hidden = true;
  if (!immersive && mode === "running") showHUD();
}
function reflectUI() {
  setImmersive(false);
  $("tray").hidden = false;
  $("layer").hidden = true;
  let menu = mode === "home";
  $("welcome").hidden = !menu;
  $("demo").hidden = !menu;
  $("practice").hidden = !menu;
  $("leave").hidden = menu || !runner.show;

  $("dash").disabled = runner.show;

  $("play").hidden = menu;
  if (!menu) showHUD();
  $("pause").hidden = menu;
  $("help").hidden = !menu;
  $("quality").hidden = !menu;
  $("camera").hidden = !menu || light;
  $("best").textContent = record;
  $("sound").innerHTML = icon(audioOn ? "music" : "mute");
}
function start(demo = false, section = 0) {
  cancelGesture();
  if (soundscape) soundscape.stopVoices(audioTime());
  audioInit();
  if (demo === true) runner.startShow();
  else if (section) runner.startAt(section);
  else runner.reset();
  mode = "running";
  transition = section ? 0.8 : 0;
  oldStage = section > 1220 ? 2 : 0;
  accumulator = 0;
  bursts.length = 0;
  popupEnd = 0;
  reflectUI();
  $("viewTip").hidden = !runner.show;
  sleepReason = "";
  budget.clear();
  wake();
  soundCue("begin");
}
function toHome() {
  finishCheck();
  if (soundscape) soundscape.stopVoices(audioTime() + 0.075);
  mixState(false);
  cancelGesture();
  mode = "home";
  runner.reset();
  transition = 0;
  bursts.length = 0;
  reflectUI();
  render(0);
  wake();
}
function pause(reason = "") {
  cancelGesture();
  if (mode === "running") {
    mixState(false);
    mode = "paused";
    setImmersive(false);
    sleepReason = typeof reason === "string" ? reason : "";
    stopFrames();
    showPanel("paused");
  } else if (mode === "paused") resume();
}
function resume() {
  mode = "running";
  accumulator = 0;
  reflectUI();
  budget.clear();
  wake();
  audioInit();
}
function accept() {
  if (mode === "help" || mode === "practice") toHome();
  else if (mode === "paused") resume();
  else if (mode === "win" && runner.practice) start(false, runner.practice);
  else if (mode === "win") {
    runner.win = 0;
    runner.endless = true;
    runner.jump = runner.vy = runner.jumps = 0;
    runner.extend();
    runner.commands = [];
    resume();
    notifyPlayer("无尽模式");
  } else if (mode === "fail") start(false, runner.practice);
}
$("practice").onclick = () => {
  stopFrames();
  mode = "practice";
  showPanel(mode);
};
document
  .querySelectorAll("[data-chapter]")
  .forEach((el) => (el.onclick = () => start(false, +el.dataset.chapter)));
$("start").onclick = () => start();
$("demo").onclick = () => {
  if (mode === "home") start(true);
  else if (runner.show) toHome();
};
$("home").onclick = toHome;
$("leave").onclick = toHome;
$("ok").onclick = accept;
$("pause").onclick = pause;
$("help").onclick = () => {
  stopFrames();
  mode = "help";
  showPanel("help");
};
$("sound").onclick = () => {
  audioOn = !audioOn;
  if (audioOn) {
    if (mode === "running") {
      audioInit();
      soundCue("coin");
    }
  } else {
    mixState(false);
    if (soundscape) soundscape.stopVoices(audioTime() + 0.075);
  }
  storePrefs();
  $("sound").innerHTML = icon(audioOn ? "music" : "mute");
};
$("dash").onclick = () => {
  if (mode === "running" && !runner.show) {
    if (runner.energy < POWER && !runner.rush)
      notifyPlayer("还差 " + (POWER - runner.energy) + " 枚星光", 1);
    else runner.command("dash");
  }
};
const keys = {
  ArrowLeft: "left",
  ArrowRight: "right",
  KeyA: "left",
  KeyD: "right",
  ArrowDown: "down",
  KeyS: "down",
  ArrowUp: "jump",
  Space: "jump",
  KeyW: "jump",
  ShiftLeft: "dash",
  ShiftRight: "dash",
};
addEventListener("keydown", (e) => {
  if (still) {
    e.preventDefault();
    if (!e.repeat) endStill();
    return;
  }
  if (e.metaKey || e.altKey || e.ctrlKey || e.repeat) return;
  if (
    e.code === "Enter" &&
    document.activeElement?.tagName === "BUTTON" &&
    document.activeElement.matches(":focus-visible")
  )
    return;
  if (keys[e.code] || ["Enter", "KeyP", "Escape", "KeyR", "KeyM"].includes(e.code)) e.preventDefault();
  if (e.code === "KeyM") {
    $("sound").click();
    return;
  }
  if (e.code === "Escape" || e.code === "KeyP") {
    if (mode === "help" || mode === "practice") toHome();
    else pause();
    return;
  }
  if (mode === "home" && (e.code === "Enter" || e.code === "Space")) start();
  else if (mode === "running") {
    if (e.code === "KeyR") start(false, runner.practice);
    else if (keys[e.code] && !runner.show) runner.command(keys[e.code]);
  } else if (e.code === "Enter" || e.code === "Space" || e.code === "KeyR") accept();
});
let finger = null;
const cancelGesture = () => {
  if (finger) clearTimeout(finger.timer);
  finger = null;
};
function bindSwipe() {
  rendered.oncontextmenu = (e) => e.preventDefault();
  rendered.onpointerdown = (e) => {
    if (!e.isPrimary || mode !== "running" || e.button > 0) return;
    if (runner.show) {
      setImmersive(!immersive);
      return;
    }
    cancelGesture();
    const p = { x: e.clientX, y: e.clientY, id: e.pointerId, start: performance.now(), done: false };
    finger = p;
    try {
      rendered.setPointerCapture(p.id);
    } catch {}
    p.timer = setTimeout(() => {
      if (finger !== p || p.done || mode !== "running" || runner.show || runner.energy < POWER) return;
      if (runner.gate || runner.flying || runner.rollDir) return;
      p.done = true;
      runner.command("dash");
    }, 350);
  };
  function swipe(e, ended) {
    let p = finger;
    if (!p || p.id !== e.pointerId || !e.isPrimary) return;
    if (mode !== "running" || runner.show) {
      cancelGesture();
      return;
    }
    let x = e.clientX - p.x,
      y = e.clientY - p.y;
    const limit = clamp(min(W, H) * 0.032, 14, 36);
    if (!p.done && max(abs(x), abs(y)) >= limit) {
      p.done = true;
      runner.command(abs(x) > abs(y) ? (x < 0 ? "left" : "right") : y < 0 ? "jump" : "down");
    }
    if (ended) {
      if (!p.done && (performance.now() - p.start < 350 || runner.gate)) runner.command("jump");
      cancelGesture();
    }
  }
  rendered.onpointermove = (e) => swipe(e, false);
  rendered.onpointerup = (e) => swipe(e, true);
  rendered.onpointercancel = rendered.onlostpointercapture = (e) => {
    if (finger?.id === e.pointerId) cancelGesture();
  };
}
bindSwipe();
addEventListener("resize", () => {
  if (still) clearStill();
  resize();
  render(0);
  if (mode === "paused") metrics();
});
function stopFrames() {
  if (pendingFrame != null) cancelAnimationFrame(pendingFrame);
  pendingFrame = null;
  last = 0;
  nextDraw = 0;
}
function schedule() {
  if (document.hidden || pendingFrame != null) return;
  if (
    mode === "running" ||
    mode === "crash" ||
    mode === "celebrate" ||
    (mode === "home" && performance.now() < homeUntil)
  ) {
    pendingFrame = requestAnimationFrame(frame);
  }
}
function wake() {
  stopFrames();
  if (mode === "home") homeUntil = performance.now() + 6000;
  schedule();
}
function background() {
  if (still) endStill();
  cancelGesture();
  finishCheck();
  if (mode === "running") pause("页面已离开前台，旅程已暂停。");
  stopFrames();
  parkAudio();
}
function foreground() {
  if (!document.hidden && mode !== "paused") wake();
}
document.addEventListener("visibilitychange", () => (document.hidden ? background() : foreground()));
addEventListener("pagehide", background);
addEventListener("pageshow", foreground);
addEventListener("blur", () => {
  if (mode === "running") background();
});
addEventListener("focus", () => {
  if (mode === "home") wake();
});
function frame(ms) {
  pendingFrame = null;
  if (document.hidden) return;
  if (mode === "home" && ms >= homeUntil) return;
  if (mode !== "running" && mode !== "home" && mode !== "crash" && mode !== "celebrate") return;
  const period = 1000 / (mode === "home" ? 12 : budget.rate);
  if (ms + 1.6 < nextDraw) {
    schedule();
    return;
  }
  // Preserve fractional deadlines on displays such as 48 and 50 Hz.
  // After a prolonged stall discard missed draws instead of replaying them.
  nextDraw = (nextDraw && ms - nextDraw < 0.85 * period ? nextDraw : ms) + period;
  const raw = last ? max(0, (ms - last) * 0.001) : 0;
  last = ms;
  if (mode === "running" && raw >= 0.75) {
    pause("画面长时间未更新，已暂停以保留当前进度。");
    return;
  }
  if (raw && mode === "running" && transition >= 0.8) {
    const decision = budget.sample(raw, light);
    if (decision === "resize") fitBuffers();
    if (decision === "fallback") {
      pause("3D 持续掉帧，已切到 2D 省电，进度已保留。");
      toggleGraphics(true);
      return;
    }
  }
  const dt = min(raw, 0.1);
  if (!["fail", "paused", "win"].includes(mode)) {
    clockTime += dt;
    if (["running", "crash", "celebrate"].includes(mode)) {
      transition += dt;
      if (transition > 3.3 && !$("viewTip").hidden) $("viewTip").hidden = true;
      if (mode === "running") music();
      if (transition > 0.78) {
        accumulator += dt;
        while (accumulator >= DT) {
          runner.tick();
          accumulator -= DT;
        }
        let stage = runner.s > 1220 ? 2 : runner.s > 411 ? 1 : 0;
        if (stage !== oldStage && !runner.endless) {
          oldStage = stage;
          notifyPlayer(stage === 1 ? "第二幕　星潮" : "第三幕　穿越雷暴", 1.6);
        }
      }
      if (mode === "celebrate" && Math.random() < 0.2) emitBurst(null, "#ffda4e", 13);
      if (runner.over > 0.72 || runner.win > 1.28) {
        if (runner.show) {
          toHome();
          return;
        }
        mode = runner.over ? "fail" : "win";
        showPanel(mode);
        mixState(false);
      }
    }
    render(dt);
  }
  schedule();
}
resize();
reflectUI();
render(0);
$("loading").hidden = true;
wake();
