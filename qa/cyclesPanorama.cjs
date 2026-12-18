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
    const passes = await page.evaluate(async () => {
      const records = [];
      audioOn = false;
      for (let rep = 0; rep < 6; rep++) {
        start(true);
        transition = 1;
        const started = clockTime;
        while (!runner.win && !runner.over) {
          for (let i = 0; i < 120 && !runner.win && !runner.over; i++) runner.tick();
          clockTime = started + runner.t;
          render(1);
          if (Math.round(runner.t) % 10 === 0) await new Promise((r) => setTimeout(r, 1));
        }
        records.push({
          win: runner.win > 0,
          score: runner.score,
          geometries: renderer.info.memory.geometries,
          textures: renderer.info.memory.textures,
          programs: renderer.info.programs.length,
          actors: runner.actors.length,
          nodes: document.querySelectorAll("*").length,
        });
        toHome();
      }
      return records;
    });
    console.log(passes[0], passes.at(-1), errors);
    fs.writeFileSync("qa-results/cycles.json", JSON.stringify({ passes, errors }, null, 2));
    assert(
      passes.every(
        (r) =>
          r.win &&
          r.score === passes[0].score &&
          r.geometries === passes[0].geometries &&
          r.textures === passes[0].textures &&
          r.programs === passes[0].programs &&
          r.nodes === passes[0].nodes
      )
    );
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
