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
    const context = await browser.newContext({
      viewport: { width: 3072, height: 864 },
      deviceScaleFactor: 2,
      hasTouch: true,
      serviceWorkers: "block",
    });
    const page = await context.newPage(),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 240));
    });
    await page.route(/^https?:/, (r) => r.abort());
    await page.addInitScript(() => {
      window.requestAnimationFrame = () => {};
    });
    await page.goto(pathToFileURL(path.resolve("docs/index.html")).href);
    const result = await page.evaluate(() => {
      const dims = () => [rendered.width, rendered.height];
      const first = dims();
      const settings = [light, cinema, quiet, audioOn];
      audioOn = false;
      start(true);
      transition = 1;
      for (let i = 0; i < 203; i++) budget.sample(1 / 30, false);
      fitBuffers();
      const active = dims();
      const visit = (s) => {
        while (runner.s < s && !runner.win && !runner.over) runner.tick();
        clockTime = runner.t + 2;
        render(0);
      };
      const directions = [];
      for (let s of [280, 313, 323, 333, 343, 353, 362, 402, 1560, 1590, 1603]) {
        visit(s);
        directions.push([s, ...Object.values(voicePositions).map((n) => +n.toFixed(3))]);
      }
      const before = [runner.s, runner.hearts, runner.score];
      pause();
      $("photo").click();
      const full = dims();
      dispatchEvent(new KeyboardEvent("keydown", { code: "Escape" }));
      const afterEscape = [...dims(), mode, still];
      $("photo").click();
      return { first, settings, active, directions, before, full, afterEscape };
    });
    assert.deepEqual(result.settings, [false, true, false, true]);
    assert.deepEqual(result.first, [3200, 900]);
    assert.deepEqual(result.active, [4096, 1152]);
    assert.deepEqual(result.full, [6144, 1728]);
    assert.deepEqual(result.afterEscape, [4096, 1152, "paused", false]);
    assert(
      result.directions[0][1] < -0.35 && result.directions.at(-1)[2] < 0 && result.directions.at(-1)[3] > 0
    );
    // Require a continuous sweep toward the centre and back during this jump.
    // Evaluate the whole arc, since its closest approach comes after takeoff.
    const pan = result.directions.filter(([s]) => s >= 313 && s <= 362).map(([s, p]) => p);
    const peak = Math.max(...pan);
    assert(pan.every((p) => p < 0 && p >= -1));
    assert(peak - pan[0] > 0.32 && peak - pan.at(-1) > 0.32);
    assert(pan.slice(1).every((p, i) => Math.abs(p - pan[i]) < 0.45));
    const stereo = await page.evaluate(async () => {
      const ac = new OfflineAudioContext(2, 48000 * 3, 48000);
      const track = skySound(ac);
      const old = voicePositions.hunter;
      track.state(0, true, false);
      voicePositions.hunter = -0.94;
      track.cue(0.021, "hunter");
      for (let i = 0; i < 90; i++) {
        const t = i / 30;
        voicePositions.hunter = t > 1.27 ? 0.94 : -0.94;
        track.move(t, 0, 0, 9, false, 0, t, 0, 0);
      }
      voicePositions.hunter = old;
      const b = await ac.startRendering();
      // In a controlled sweep, compare energy above 100 Hz across both channels.
      function high(ch, start, end) {
        const wave = b.getChannelData(ch);
        let lp = 0,
          sq = 0;
        for (let i = (start * 48000) | 0; i < end * 48000; i++) {
          lp += 0.013 * (wave[i] - lp);
          sq += (wave[i] - lp) ** 2;
        }
        return +Math.sqrt(sq / ((end - start) * 48000)).toFixed(4);
      }
      return [
        [0.55, 1.24],
        [1.72, 2.45],
      ].map(([from, to]) => [high(0, from, to), high(1, from, to)]);
    });
    console.log("offline sweep RMS", stereo);
    assert(stereo[0][0] > stereo[0][1] && stereo[1][1] > stereo[1][0]);
    result.sweep = stereo;
    await page.setViewportSize({ width: 1580, height: 546 });
    await page.waitForFunction(() => !still, null, { polling: 100, timeout: 2500 });
    assert.deepEqual(await page.evaluate(() => [runner.s, runner.hearts, runner.score]), result.before);
    const tap = async (id) => page.locator("#" + id).tap({ force: true });
    await tap("ok");
    await tap("sound");
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => audioCtx.state), "running");
    for (let j = 0; j < 3; j++) {
      await tap("sound");
      await page.waitForTimeout(230);
      assert.equal(await page.evaluate(() => audioCtx.state), "suspended");
      await tap("sound");
      await page.waitForTimeout(150);
      assert.equal(await page.evaluate(() => audioCtx.state), "running");
    }
    await tap("pause");
    await tap("photo");
    await page.evaluate(() => renderer.getContext().getExtension("WEBGL_lose_context").loseContext());
    await page.waitForFunction(() => !still && light, null, { polling: 100, timeout: 3000 });
    assert.deepEqual(await page.evaluate(() => [mode, runner.s, runner.hearts, runner.score]), [
      "paused",
      ...result.before,
    ]);
    await tap("ok");
    assert(
      await page.evaluate(() => {
        frame(200);
        frame(234);
        return runner.s > 1603 && mode === "running";
      })
    );
    await page.reload();
    assert(await page.evaluate(() => cinema && !light));
    await tap("quality");
    await tap("quality");
    await page.reload();
    assert(await page.evaluate(() => light && !renderer));
    await tap("quality");
    assert(await page.evaluate(() => cinema && !light));
    assert.deepEqual(errors, []);
    console.log("PASS HiDPI, camera pan, interrupted still, muted restart, persistence", result);
    fs.writeFileSync("qa-results/audit.json", JSON.stringify({ ...result, errors }, null, 2));
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
