const $ = (id) => document.getElementById(id);
function icon(name) {
  const shapes = {
    full: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5" stroke-width="2.6"/>',
    left: '<path d="m12 5-7 7 7 7m-7-7h15" stroke-width="3.1"/>',
    right: '<path d="m12 5 7 7-7 7m7-7H4" stroke-width="3.1"/>',
    jump: '<path d="m5 12 7-7 7 7M12 5v15" stroke-width="3.1"/>',
    down: '<path d="m5 12 7 7 7-7m-7 7V4" stroke-width="3.1"/>',
    cup: '<path d="M6 3h12v5q0 7-6 7T6 8ZM6 5H2q0 7 6 7m10-7h4q0 7-6 7M12 15v5M7 21h10" fill="#ffc02b" stroke="#ffe06b"/>',
    go: '<path d="M5 4Q5 1 8 3L21 11Q22 12 21 13L8 21Q5 23 5 20Z" fill="currentColor"/>',
    help: '<path d="M7 8c0-6 10-6 10-.4 0 3.2-5 3.2-5 7M12 19h.01" stroke-width="3.2"/>',
    music: '<path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="M16 8q3 4 0 8m3-11q6 7 0 14"/>',
    mute: '<path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="m16 9 6 6m0-6-6 6"/>',
    pause: '<path d="M8 5v14m8-14v14" stroke-width="4.5"/>',
    house: '<path d="m2 11 10-8 10 8m-17-1v11h5v-7h4v7h5V10"/>',
    bolt: '<path d="M12 2 4 14h7l-2 8 11-13h-7l3-7z" fill="#ffdc36" stroke="#fff793"/>',
    coin: '<circle fill="#f7b709" cx="12" cy="12" r="10" stroke="#fff698"/><path d="M11 17Q6 16 6 9q5 1 5 8m1 0q-1-10 6-11 0 9-6 11" fill="#54851c" stroke="none"/>',
  };
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.15" aria-hidden="true">' +
    shapes[name] +
    "</svg>"
  );
}
document
  .querySelectorAll("[data-icon]")
  .forEach((i) => i.replaceWith(document.createRange().createContextualFragment(icon(i.dataset.icon))));
let audioCtx = null,
  soundscape = null,
  quiet = false,
  audioOn = true,
  record = 0;
try {
  record = Number(localStorage.getItem("wf-storm-best")) || 0;
  audioOn = localStorage.getItem("wf-audio") !== "off";
  quiet = localStorage.getItem("wf-style") === "quiet";
} catch {}
function storePrefs() {
  try {
    localStorage.setItem("wf-storm-best", String(record));
    localStorage.setItem("wf-audio", audioOn ? "on" : "off");
    localStorage.setItem("wf-style", quiet ? "quiet" : "cinema");
  } catch {}
}
function audioTime() {
  return audioCtx.currentTime;
}
let suspendTimer = null,
  wantsSound = false;
function parkAudio() {
  clearTimeout(suspendTimer);
  wantsSound = false;
  if (!audioCtx) return;
  soundscape?.state(audioTime(), false, quiet);
  if (typeof audioCtx.suspend === "function" && !audioCtx.startRendering && audioCtx.state === "running")
    audioCtx
      .suspend()
      .then(() => {
        if (wantsSound && !document.hidden) audioCtx.resume().catch(() => {});
      })
      .catch(() => {});
}
function mixState(active) {
  clearTimeout(suspendTimer);
  wantsSound = !!(active && audioOn && !document.hidden);
  if (!soundscape) return;
  soundscape.state(audioTime(), wantsSound, quiet);
  if (!wantsSound) {
    soundscape.release(audioTime());
    suspendTimer = setTimeout(parkAudio, 105);
  }
}
function audioInit() {
  if (!audioOn) return;
  try {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) throw Error("音频不可用");
    if (!audioCtx) {
      audioCtx = new Context();
      soundscape = skySound(audioCtx);
    }
    if (audioCtx.state === "suspended" && audioCtx.resume) audioCtx.resume().catch(() => {});
    mixState(true);
  } catch (err) {
    audioOn = false;
    console.warn(err.message);
  }
}
function soundCue(type, a) {
  if (soundscape && audioOn) soundscape.cue(audioTime(), type, runner.s, a ? a.lane : runner.lane);
}
function music() {
  if (!audioOn || !soundscape) return;
  let g = runner;
  soundscape.move(
    audioTime(),
    g.s,
    g.phase,
    g.speed,
    !g.jumps && !g.skid && !g.flying,
    clamp(g.rush * 3),
    clockTime,
    g.threat,
    g.storm
  );
}
let stopClip = null,
  steps = [];
function finishCheck() {
  if (stopClip) {
    stopClip();
    stopClip = null;
    mixState(false);
  }
  steps.forEach(clearTimeout);
  steps = [];
  $("listen").textContent = audioOn ? "试听声场" : "请先开声音";
  $("listen").disabled = !audioOn;
  $("listen").classList.remove("isPlaying");
}
$("listen").onclick = () => {
  if (stopClip) {
    finishCheck();
    return;
  }
  if (!audioOn || mode !== "help") return;
  audioInit();
  if (!soundscape) {
    $("listen").textContent = "音频不可用";
    return;
  }
  stopClip = soundscape.audition(audioTime());
  $("listen").classList.add("isPlaying");
  $("listen").textContent = "左 · 风声";
  steps = [
    setTimeout(() => ($("listen").textContent = "右 · 鲸鸣"), 1210),
    setTimeout(() => ($("listen").textContent = "中 · 低鼓"), 3410),
    setTimeout(finishCheck, 5180),
  ];
};
function profileUI() {
  $("mixStyle").textContent = quiet ? "音效 · 轻柔" : "音效 · 影院";
}
profileUI();
$("mixStyle").onclick = () => {
  finishCheck();
  quiet = !quiet;
  profileUI();
  storePrefs();
  mixState(false);
};
function textTo(el, v) {
  let val = String(v);
  if (el.textContent !== val) el.textContent = val;
}
let popupEnd = 0;
function notifyPlayer(str, len = 1.6) {
  $("pop").textContent = str;
  popupEnd = performance.now() + len * 1000;
}
function showHUD() {
  if (immersive || still) return;
  let g = runner;
  textTo($("score"), g.score);
  textTo($("count"), g.coins);
  textTo(
    $("meters"),
    (g.practice ? "试玩 · " : "") + floor(g.s) + " m" + (g.endless ? "  ·  无尽" : "  /  " + END + " m")
  );
  $("distance").style.width = (g.endless ? 100 : (100 * g.s) / END) + "%";
  $("energy").style.width = 100 * (g.rush ? g.rush / 2.56 : g.energy / POWER) + "%";
  $("dash").classList.toggle("ready", g.energy >= POWER);
  textTo(
    $("charge"),
    g.rush
      ? "冲刺中"
      : g.energy >= POWER
      ? g.show
        ? "蓄力完成"
        : aspect >= 2.1 || matchMedia("(pointer:coarse)").matches
        ? "长按画面"
        : "Shift 冲刺"
      : "冲刺 " + g.energy + "/" + POWER
  );
  textTo($("hearts"), "◆".repeat(g.hearts) + "◇".repeat(3 - g.hearts));
  const decision = g.gate || !!g.rollDir;
  $("dash").hidden = g.flying || decision;
  $("chase").hidden = !g.pursuit;
  if (g.pursuit) {
    $("chase").classList.toggle("close", g.gap < 11);
    textTo($("gapText"), "黑鲸 " + Math.ceil(g.gap) + " m");
    $("gap").style.width = g.gap * 2.5 + "%";
  }
  $("signal").hidden = !decision;
  if (decision) {
    $("signal").classList.toggle("bank", !!g.rollDir);
    $("signal").classList.toggle("lit", g.golden);
    textTo(
      $("callout"),
      g.gate
        ? g.golden
          ? "现在轻点 · 完美起跳"
          : "轻点起跳 · 金区加分"
        : g.stable
        ? "已稳住"
        : (g.rollDir > 0 ? "向右滑" : "向左滑") + " · 稳住重心"
    );
    $("cursor").style.left =
      100 * (g.gate ? clamp((g.progress - GATE) / (EDGE - GATE)) : 0.5 - 0.48 * g.slip * g.rollDir) + "%";
  }
  $("fork").hidden = !g.selecting;
  if (g.selecting) {
    for (let side of [-1, 1]) {
      const item = side === 1 ? $("gilt") : $("aqua");
      item.classList.toggle("chosen", g.choice === side);
      item.classList.toggle("dim", g.choice === -side);
    }
  }
  $("hint").hidden = !g.hint || decision || g.selecting;
  textTo($("hint"), g.hint);
  if (performance.now() > popupEnd) textTo($("pop"), "");
  if (g.selecting && !$("pop").textContent) textTo($("pop"), g.choice ? "还可以换边" : "左右滑 · 选择落点");
  if (!g.selecting && ["还可以换边", "左右滑 · 选择落点"].includes($("pop").textContent))
    textTo($("pop"), "");
}
function showPanel(key) {
  let g = runner,
    finish = key === "win",
    failed = key === "fail",
    help = key === "help";
  $("tray").hidden = true;
  const practice = key === "practice";
  $("chapters").hidden = !practice;
  $("mixStyle").hidden = practice;
  $("layer").hidden = false;
  $("home").hidden = help || practice;
  $("listen").hidden = !help;
  if (help) finishCheck();
  $("efficiency").hidden = key !== "paused";
  if (key === "paused") metrics();
  $("stats").hidden = !(finish || failed);
  $("title").textContent = {
    practice: "选段试玩",
    help: "逐光指南",
    paused: "云间小憩",
    fail: "再试一次",
    win: "抵达霞光彼岸",
  }[key];
  $("ok").textContent = {
    practice: "返回",
    help: "知道了",
    paused: "继续旅程",
    win: g.practice ? "再练一次" : "进入无尽模式",
    fail: g.practice ? "重试本段" : "重新出发",
  }[key];
  $("desc").innerHTML = practice
    ? "从所选位置跑到终点，试玩成绩不计入最高分。"
    : help
    ? "<p><em>左右滑</em>　避开涌泉与落雷。轻点或上滑跳红晶，可二段跳。下滑穿风环。</p><p><em>鲸首起跳</em>　看到光圈和进度条后轻点。金区加分，错过扣一颗护佑。</p><p><em>空中选路</em>　左滑青鲸补血，右滑金鲸星光分翻倍。未选默认青鲸。</p><p><em>鲸背翻转</em>　按提示向高处滑，金鲸会反向再翻一次。</p><p><em>黑鲸追来</em>　集齐 8 枚星光，长按冲刺。连续避开 6 个障碍可补回一颗护佑。</p>"
    : key === "paused"
    ? "左右滑换道，轻点跳，下滑俯身。鲸首轻点起跳，空中左右滑选鲸，翻身时向高处滑。"
    : finish
    ? "完美起跳 " +
      g.perfects +
      " 次，稳住翻身 " +
      g.balances +
      " 次。<br>青鲸 " +
      g.safe +
      " 次　·　金鲸 " +
      g.bold +
      " 次　·　通关 +1,500"
    : {
        miss: "鲸首出现进度条时轻点或上滑。不要等到白色光标越过右端。",
        hunter: "黑鲸赶上了你。集齐 8 枚星光后长按画面冲刺，也可以靠完美起跳拉开距离。",
        bank: "鲸背翻转时，向翘起的一侧滑动。金鲸还有第二次反向翻转。",
        bolt: "出现紫色电光时，换到安全的通道。",
        crest: "遇到红晶，轻点跳起。",
        arch: "靠近风环时下滑，让赤狐俯身穿过。",
        vent: "鲸背泛起水纹时，提前换道避开涌泉。",
      }[g.cause];
  if (finish || failed)
    $("stats").innerHTML =
      "<div><b>" +
      g.score +
      "</b>得分</div><div><b>" +
      floor(g.s - g.practice) +
      " m</b>距离</div><div><b>" +
      g.coins +
      "</b>星光</div>";
}
