const { chromium } = require("playwright");
const fs = require("node:fs"),
  path = require("node:path"),
  { pathToFileURL } = require("node:url");
const opts = {
  channel: "chrome",
  headless: true,
  chromiumSandbox: true,
  args: ["--disable-background-networking", "--disable-component-update", "--no-first-run"],
};
const folder = "qa-results/";
async function run(browser, name, query = "") {
  const context = await browser.newContext({
    viewport: { width: 6144, height: 1728 },
    hasTouch: true,
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 450));
  });
  await page.route(/^https?:/, (r) => r.abort());
  const url = pathToFileURL(path.resolve(name === "Panorama" ? "docs/index.html" : "Whalefall-" + name + ".html")).href + query;
  await page.goto(url);
  let res = await page.evaluate(async () => {
    const gl = renderer?.getContext(),
      ext = gl?.getExtension("WEBGL_debug_renderer_info");
    const gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "unknown";
    let buffer = () => [rendered.width, rendered.height, $("effects").width, $("effects").height];
    const info = {
      gpu,
      initial: buffer(),
      samples: gl?.getParameter(gl.SAMPLES),
      startMs: Math.round(performance.now()),
      scenes: [],
    };
    let log = [],
      save = render;
    render = (dt) => {
      const now = performance.now();
      save(dt);
      log.push([
        now,
        performance.now() - now,
        rendered.width,
        rendered.height,
        light ? 0 : renderer.info.render.triangles,
        light ? 0 : renderer.info.render.calls,
      ]);
    };
    const wait = (t) => new Promise((r) => setTimeout(r, t));
    async function test(key, dur) {
      log = [];
      let t = performance.now();
      await wait(dur);
      let time = performance.now() - t;
      let frames = log.length,
        sum = (arr) => arr.reduce((a, b) => a + b, 0);
      let pct = (a, p) => +(a.sort((x, y) => x - y)[Math.floor(p * a.length)] || 0).toFixed(1);
      const ints = log.slice(1).map((a, i) => a[0] - log[i][0]);
      info.scenes.push({
        key,
        frames,
        fps: +((1000 * frames) / time).toFixed(1),
        med: pct(ints, 0.5),
        p95: pct(ints, 0.95),
        long: ints.filter((i) => i > 50.5).length,
        cpuP95: pct(
          log.map((a) => a[1]),
          0.95
        ),
        mpPerS: Math.round(sum(log.map((a) => a[2] * a[3])) / time / 1000),
        triPerFrame: Math.round(sum(log.map((a) => a[4])) / Math.max(1, frames)),
        drawCalls: Math.round(sum(log.map((a) => a[5])) / Math.max(1, frames)),
        end: buffer(),
        mode,
        dist: Math.round(runner.s),
        audio: audioCtx?.state,
        mem: renderer && { ...renderer.info.memory },
        light,
      });
    }
    await wait(750);
    await test("home", 2700);
    $("help").click();
    await test("guide", 1100);
    $("ok").click();
    audioOn = true;
    start(true);
    await wait(1060);
    await test("begin", 3500);
    function seek(target) {
      let on = audioOn;
      audioOn = false;
      while (runner.s < target && !runner.win && !runner.over) runner.tick();
      audioOn = on;
      bursts.length = 0;
    }
    seek(290);
    await test("hunt", 4150);
    seek(1353);
    await test("storm", 4300);
    seek(1570);
    await test("dawn", 4100);
    pause();
    await wait(450);
    await test("paused", 1050);
    toHome();
    await wait(9000);
    await test("idle", 1200);
    return info;
  });
  res.errors = errors;
  console.log(name, JSON.stringify(res));
  fs.writeFileSync(
    folder + name + query.replace(/[^a-z0-9]/gi, "") + ".json",
    JSON.stringify(res, null, 2)
  );
  await context.close();
}
(async () => {
  process.chdir(__dirname + "/..");
  fs.mkdirSync(folder, { recursive: true });
  const browser = await chromium.launch(opts);
  try {
    for (const label of process.argv.length > 2 ? process.argv.slice(2) : ["Panorama"]) {
      const [name, q] = label.split("?");
      await run(browser, name, q ? "?" + q : "");
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message.slice(0, 620));
  process.exitCode = 1;
});
