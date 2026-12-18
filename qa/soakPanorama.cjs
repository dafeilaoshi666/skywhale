const { chromium } = require("playwright");
const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  path = require("node:path"),
  { pathToFileURL } = require("node:url");
(async () => {
  process.chdir(__dirname + "/..");
  fs.mkdirSync("qa-results", { recursive: true });
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    chromiumSandbox: true,
    args: [
      "--disable-background-networking",
      "--disable-component-update",
      "--no-first-run",
      "--mute-audio",
    ],
  });
  try {
    const ctx = await browser.newContext({
      viewport: { width: 6144, height: 1728 },
      hasTouch: true,
      serviceWorkers: "block",
    });
    const page = await ctx.newPage(),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 240));
    });
    await page.route(/^https?:/, (r) => r.abort());
    await page.goto(pathToFileURL(path.resolve("docs/index.html")).href);
    await page.waitForTimeout(6720);
    await page.screenshot({ path: "qa-results/idle.jpg", quality: 90 });
    await page.evaluate(() => {
      const old = render;
      let prev = 0;
      window.audit = { timing: [], maxActors: 0, peakBursts: 0, samples: [], win: 0, first: 0 };
      render = (dt) => {
        const t = performance.now();
        old(dt);
        if (mode === "home") return;
        if (!audit.first) audit.first = t;
        if (prev) audit.timing.push(t - prev);
        prev = t;
        if (audit.timing.length % 300 === 0)
          audit.samples.push({
            s: Math.round(runner.s),
            width: rendered.width,
            height: rendered.height,
            quality: budget.step,
            geo: renderer.info.memory.geometries,
            tex: renderer.info.memory.textures,
            programs: renderer.info.programs.length,
          });
        if (runner.win) audit.win = runner.s;
        audit.maxActors = Math.max(audit.maxActors, runner.actors.length);
        audit.peakBursts = Math.max(audit.peakBursts, bursts.length);
      };
    });
    await page.locator("#demo").tap();
    await page.waitForFunction(() => mode === "home" || mode === "paused", null, {
      timeout: 175000,
      polling: 400,
    });
    await page.waitForTimeout(6700);
    const r = await page.evaluate(() => {
      let { timing, ...other } = audit;
      const times = timing.slice().sort((a, b) => a - b);
      return {
        ...other,
        frames: times.length + 1,
        duration: timing.reduce((a, b) => a + b, 0) / 1000,
        med: times[Math.floor(times.length * 0.5)],
        p95: times[Math.floor(times.length * 0.95)],
        p99: times[Math.floor(times.length * 0.99)],
        max: times.at(-1),
        late: times.filter((t) => t > 50.5).length,
        paused: mode === "paused",
        status: mode,
        updates: budget.updates,
        raf: pendingFrame,
        audio: audioCtx.state,
      };
    });
    r.errors = errors;
    console.log(JSON.stringify(r));
    fs.writeFileSync("qa-results/soak.json", JSON.stringify(r, null, 2));
    assert.equal(r.win, 1658);
    assert.equal(r.raf, null);
    assert.equal(r.audio, "suspended");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
