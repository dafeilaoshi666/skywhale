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
        viewport: { width: 1720, height: 540 },
        hasTouch: true,
        serviceWorkers: "block",
      }),
      page = await ctx.newPage(),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 320));
    });
    await page.route(/^https?:/, (r) => r.abort());
    await page.addInitScript(() => {
      window.requestAnimationFrame = () => {};
    });
    await page.goto(pathToFileURL(path.resolve("docs/index.html")).href);
    const shot = async (name) => page.screenshot({ path: "qa-results/" + name + ".jpg", quality: 91 });
    const data = await page.evaluate(() => {
      // Deterministic display timestamps, real game update and renderer on every submitted frame.
      audioOn = false;
      const steps = [];
      start(true);
      transition = 1;
      let now = 1000;
      for (let i = 0; i <= 155 && mode === "running"; i++) {
        frame(now);
        now += 1000 / 15;
        if (steps.at(-1)?.[0] !== rendered.width)
          steps.push([rendered.width, rendered.height, light, runner.s]);
      }
      return { steps, mode, light, reason: sleepReason, dist: runner.s, hearts: runner.hearts };
    });
    assert(data.mode === "paused" && data.light && data.reason.includes("掉帧") && data.steps.length === 5);
    await page.waitForTimeout(250);
    await shot("fallback");
    await page.locator("#ok").tap({ force: true });
    assert.deepEqual(await page.evaluate(() => [mode, runner.hearts, runner.s]), [
      "running",
      data.hearts,
      data.dist,
    ]);
    const freeze = await page.evaluate(() => {
      frame(5000);
      frame(5800);
      return [mode, sleepReason, runner.s];
    });
    assert(freeze[0] === "paused" && freeze[1].includes("未更新") && freeze[2] === data.dist);
    await page.evaluate(() => {
      toHome();
      toggleGraphics();
    });
    const timing = await page.evaluate(() => {
      const result = [];
      const old = render;
      let count = 0;
      render = (dt) => {
        count++;
      };
      for (const hz of [30, 40, 45, 48, 50, 55, 60, 72, 75, 90, 100, 120, 144]) {
        budget.reset();
        start(true);
        transition = 1;
        count = 0;
        for (let i = 0; i <= hz * 8; i++) frame(1 + (1000 * i) / hz);
        result.push({ hz, count, s: runner.s, step: budget.step });
      }
      render = old;
      return result;
    });
    for (const r of timing) {
      assert.equal(r.step, 0);
      assert(Math.abs(r.count - 241) <= 1);
      assert(Math.abs(r.s - timing[0].s) < 0.2);
    }
    await page.evaluate(() => {
      toHome();
      start(false, 1342);
      render(0);
      const gl = renderer.getContext();
      gl.getExtension("WEBGL_lose_context").loseContext();
    });
    await page.waitForTimeout(440);
    const lost = await page.evaluate(() => [mode, light, can3D, runner.s]);
    assert.deepEqual(lost, ["paused", true, false, 1342]);
    await page.locator("#ok").tap({ force: true });
    const state = await page.evaluate(() => {
      frame(100);
      frame(135);
      return [mode, runner.s];
    });
    assert(state[0] === "running" && state[1] > 1342);
    const all = { data, freeze, timing, lost, state, errors };
    fs.writeFileSync("qa-results/stress.json", JSON.stringify(all, null, 2));
    console.log(all);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
