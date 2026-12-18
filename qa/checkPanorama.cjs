const { chromium } = require("playwright");
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  { pathToFileURL } = require("node:url");
const file = pathToFileURL(path.resolve("docs/index.html")).href;
(async () => {
  process.chdir(__dirname + "/..");
  fs.mkdirSync("qa-results", { recursive: true });
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    chromiumSandbox: true,
    args: [
      "--enable-unsafe-swiftshader",
      "--disable-background-networking",
      "--disable-component-update",
      "--no-first-run",
    ],
  });
  try {
    for (let [w, h, lite] of [
      [6144, 1728, false],
      [5760, 1620, true],
      [1720, 720, false],
      [1366, 768, false],
      [390, 844, true],
    ]) {
      const context = await browser.newContext({
        viewport: { width: w, height: h },
        hasTouch: true,
        serviceWorkers: "block",
      });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (e) => {
        console.log("error", e.message);
        errors.push(e.message);
      });
      page.on("console", (m) => {
        if (m.type() === "error") {
          errors.push(m.text().slice(0, 200));
          console.log("console", m.text().slice(0, 950));
        }
      });
      await page.route("http://**/*", (r) => r.abort());
      await page.route("https://**/*", (r) => r.abort());
      await page.addInitScript((l) => {
        if (l) Object.defineProperty(window, "WebGL2RenderingContext", { value: undefined });
        window.requestAnimationFrame = () => {};
      }, lite);
      if (w === 1720 || w === 5760) {
        const policy =
          "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; base-uri 'none'; frame-ancestors 'none'";
        await page.route("http://test.lan/**", (r) =>
          r.fulfill({
            contentType: "text/html;charset=utf-8",
            headers: { "Content-Security-Policy": policy },
            body: fs.readFileSync("docs/index.html"),
          })
        );
        await page.goto("http://test.lan/8888", { waitUntil: "load" });
      } else await page.goto(file, { waitUntil: "load" });
      console.log(
        "viewport",
        w,
        h,
        await page.evaluate(() => [light, document.body.innerText, rendered.width, rendered.height])
      );
      assert.equal(await page.evaluate(() => light), lite);
      const tap = async (q) => {
        const p = await page.evaluate((q) => {
          const el = document.querySelector(q),
            b = el.getBoundingClientRect();
          return [b.x + b.width / 2, b.y + b.height / 2, b.width, b.height];
        }, q);
        assert(p[2] > 0 && p[3] > 0, q);
        await page.touchscreen.tap(p[0], p[1]);
      };
      const shot = async (n) =>
        page.screenshot({ path: "qa-results/Panorama-" + n + ".jpg", quality: 92, timeout: 40000 });
      await page.evaluate(() => {
        clockTime = 1.24;
        render(0);
      });
      await shot(w + "-start");
      if (w / h >= 2.1) {
        for (let n of [-1, 1, 0]) {
          await tap('[data-seat="' + n + '"]');
          assert.equal(await page.evaluate(() => seat), n);
          const bounds = await page.evaluate(() =>
            ["brand", "buttons", "tray", "seat"].map((id) => {
              let r = $(id).getBoundingClientRect();
              return [r.left >= -1, r.right < W + 1, r.top >= -1, r.bottom < H + 1];
            })
          );
          assert(bounds.flat().every(Boolean), "bounds " + JSON.stringify(bounds));
        }
      }
      if (w === 6144 || w === 1720) {
        await tap("#camera");
        assert.equal(await page.evaluate(() => steady), true);
        await tap("#camera");
        assert.equal(await page.evaluate(() => steady), false);
        assert(await page.evaluate(() => cinema && !light));
        await tap("#quality");
        assert(await page.evaluate(() => !cinema && !light));
        await page.reload();
        assert(await page.evaluate(() => !cinema && !light));
        await tap("#quality");
        await page.waitForTimeout(300);
        assert.equal(await page.evaluate(() => light), true);
        await tap("#quality");
        assert.equal(await page.evaluate(() => light), false);
      }
      for (const startMeter of [63, 244, 1342, 1528]) {
        await tap("#practice");
        assert.equal(await page.evaluate(() => mode), "practice");
        if (startMeter === 63) await shot(w + "-chapters");
        await tap('[data-chapter="' + startMeter + '"]');
        const info = await page.evaluate(() => {
          render(0);
          return [mode, runner.s, runner.score, runner.practice];
        });
        assert.deepEqual(info, ["running", startMeter, 0, startMeter]);
        if (startMeter === 1528) {
          const prev = await page.evaluate(() => record);
          await page.evaluate(() => {
            while (!runner.gate) runner.tick();
            runner.command("jump");
            for (let i = 0; i < 1800 && !runner.win && !runner.over; i++) runner.tick();
            for (let i = 0; i < 200; i++) runner.tick();
            frame(0);
          });
          assert.equal(await page.evaluate(() => mode), "win");
          assert.equal(await page.evaluate(() => record), prev);
          await tap("#ok");
          assert.equal(await page.evaluate(() => runner.practice), 1528);
        }
        await tap("#pause");
        await tap("#home");
        assert.equal(await page.evaluate(() => mode), "home");
      }
      await tap("#help");
      assert.equal(await page.evaluate(() => mode), "help");
      await shot(w + "-help");
      await tap("#listen");
      assert(await page.evaluate(() => !!stopClip));
      if (w === 6144) {
        let measures = await page.evaluate(async () => {
          const ac = new OfflineAudioContext(2, 48000 * 6, 48000),
            snd = skySound(ac);
          snd.state(0, true, false);
          snd.audition(0.012);
          const b = await ac.startRendering();
          function db(n, f, t) {
            let x = b.getChannelData(n),
              v = 0;
            for (let i = (f * 48000) | 0; i < t * 48000; i++) v += x[i] * x[i];
            return Math.round(10 * Math.log10((v + 0.00001) / ((t - f) * 48000)));
          }
          return [
            [0.16, 0.73],
            [1.69, 2.42],
            [3.57, 3.94],
          ].map(([a, z]) => [db(0, a, z), db(1, a, z)]);
        });
        console.log("audition stereo RMS", measures);
        assert(
          measures[0][0] > measures[0][1] + 9 &&
            measures[1][1] > measures[1][0] + 9 &&
            Math.abs(measures[2][0] - measures[2][1]) <= 1
        );
      }
      await tap("#listen");
      assert(await page.evaluate(() => !stopClip));
      await tap("#mixStyle");
      assert(await page.evaluate(() => quiet));
      await tap("#ok");
      await tap("#sound");
      assert(await page.evaluate(() => !audioOn));
      await tap("#demo");
      assert(await page.evaluate(() => runner.show));
      await page.touchscreen.tap(w / 2, h * 0.6);
      assert(await page.evaluate(() => immersive && !$("tray").getClientRects().length));
      await page.touchscreen.tap(w / 2, h * 0.6);
      assert(await page.evaluate(() => !immersive));
      await page.evaluate(() => {
        transition = 1;
        for (let i = 0; i < 6900 && !runner.win && !runner.over; i++) {
          runner.tick();
          if (runner.s > 95) break;
        }
        clockTime = runner.t;
        render(0.016);
      });
      if (w === 6144 || w === 5760) await shot(w + "-cloud");
      assert(await page.evaluate(() => runner.s > 95 && !runner.over));
      await tap("#leave");
      assert.equal(await page.evaluate(() => mode), "home");
      await tap("#demo");
      const done = await page.evaluate(() => {
        let prev = record;
        transition = 1;
        for (let i = 0; i < 20500 && !runner.win && !runner.over; i++) runner.tick();
        let success = runner.win > 0 && prev === record;
        for (let i = 0; i < 168; i++) runner.tick();
        frame(0);
        return [success, mode];
      });
      assert.deepEqual(done, [true, "home"]);
      await tap("#sound");
      await tap("#start");
      assert.equal(await page.evaluate(() => mode), "running");
      await page.evaluate(() => {
        transition = 1;
        for (let i = 0; i < 96; i++) runner.tick();
        render(0);
      });
      await shot(w + "-run");

      assert.equal(await page.evaluate(() => audioOn && !!soundscape), true);
      assert.equal(await page.evaluate(() => document.querySelectorAll("[data-move]").length), 0);
      const session = await context.newCDPSession(page);
      const dispatch = (type, x, y) =>
        session.send("Input.dispatchTouchEvent", {
          type,
          touchPoints:
            type === "touchEnd" || type === "touchCancel"
              ? []
              : [{ x: Math.round(x), y: Math.round(y), id: 0 }],
        });
      const middle = [w * 0.45, h * 0.63];
      const slide = async (dx, dy) => {
        await dispatch("touchStart", ...middle);
        await dispatch("touchMove", middle[0] + dx, middle[1] + dy);
      };
      await slide(-85, 4);
      assert.equal(await page.evaluate(() => runner.lane), -1);
      await dispatch("touchEnd");
      assert.equal(await page.evaluate(() => runner.lane), -1);
      await slide(87, 5);
      await dispatch("touchEnd");
      assert.equal(await page.evaluate(() => runner.lane), 0);
      await page.touchscreen.tap(...middle.map(Math.floor));
      assert.equal(await page.evaluate(() => runner.jumps), 1);
      await slide(0, -96);
      await dispatch("touchEnd");
      assert.equal(await page.evaluate(() => runner.jumps), 2);
      await slide(1, 95);
      await dispatch("touchEnd");
      assert(await page.evaluate(() => runner.skid > 0));
      await page.evaluate(() => {
        runner.reset();
        runner.energy = 8;
        showHUD();
      });
      await dispatch("touchStart", ...middle);
      await page.waitForTimeout(408);
      assert(await page.evaluate(() => runner.rush > 0));
      await dispatch("touchEnd");
      assert.equal(await page.evaluate(() => runner.jumps), 0);
      await page.evaluate(() => runner.reset());
      await dispatch("touchStart", ...middle);
      await dispatch("touchCancel");
      assert.equal(await page.evaluate(() => runner.jumps), 0);
      const advance = async (goal) =>
        page.evaluate((goal) => {
          transition = 1;
          for (let i = 0; i < 25000 && runner.s < goal && !runner.win && !runner.over; i++) runner.tick();
          clockTime = runner.t + 2.27;
          bursts.length = 0;
          render(0);
          return [runner.s, runner.cause, runner.hearts];
        }, goal);
      const glide = async (dx) => {
        await slide(dx, 0);
        await dispatch("touchEnd");
      };
      const guided = async (goal) => {
        await page.evaluate(() => {
          runner.show = true;
        });
        await advance(goal);
        await page.evaluate(() => {
          runner.show = false;
          showHUD();
        });
      };
      const full = async (name) => {
        if (w !== 6144) return;
        const pos = await page.evaluate(() => [
          runner.s,
          runner.hearts,
          runner.score,
          rendered.width,
          rendered.height,
        ]);
        await tap("#pause");
        await tap("#photo");
        assert.deepEqual(
          await page.evaluate(() => [mode, still, rendered.width, rendered.height, pendingFrame]),
          ["paused", true, 6144, 1728, null]
        );
        await shot(w + "-" + name);
        await tap("#exitStill");
        assert(await page.evaluate(() => !still && mode === "paused"));
        await tap("#ok");
        assert.deepEqual(
          await page.evaluate(() => [
            runner.s,
            runner.hearts,
            runner.score,
            rendered.width,
            rendered.height,
          ]),
          pos
        );
      };
      await guided(70.5);
      assert(await page.evaluate(() => runner.golden));
      await page.touchscreen.tap(...middle.map(Math.floor));
      assert(await page.evaluate(() => runner.flying && runner.perfects === 1));
      await advance(84);
      await glide(86);
      assert(await page.evaluate(() => runner.choice === 1));
      await glide(-85);
      assert(await page.evaluate(() => runner.choice === -1));
      await glide(85);
      await advance(92);
      await shot(w + "-gold");
      await full("choice");
      await advance(123);
      assert(await page.evaluate(() => runner.route === 1));
      await guided(144);
      assert(await page.evaluate(() => runner.rollDir === 1));
      await glide(85);
      assert(await page.evaluate(() => runner.stable));
      await advance(154);
      await shot(w + "-roll");
      await glide(-85);
      assert(await page.evaluate(() => runner.stable && runner.balances === 2));
      await page.evaluate(() => runner.reset());
      await guided(71);
      await page.touchscreen.tap(...middle.map(Math.floor));
      await advance(87);
      await glide(-85);
      await advance(123);
      assert(await page.evaluate(() => runner.route === -1));
      await page.evaluate(() => runner.reset());
      await guided(290);
      assert(await page.evaluate(() => runner.pursuit));
      await shot(w + "-hunt");
      if (w === 6144) {
        for (const [s, name] of [
          [334, "chase"],
          [340, "close"],
          [530, "aurora"],
          [777, "night"],
        ]) {
          await guided(s);
          await full(name);
        }
      }
      await page.evaluate(() => runner.reset());
      await guided(1393);
      await shot(w + "-rain");
      await full("storm");
      await guided(1603);
      await shot(w + "-dawn");
      await full("wide");
      assert(await page.evaluate(() => runner.firstLight && runner.dawn > 0.97));
      await page.evaluate(() => {
        runner.reset();
        render(0);
      });
      await tap("#pause");
      assert.equal(await page.evaluate(() => mode), "paused");
      await page.waitForTimeout(240);
      assert.equal(await page.evaluate(() => audioCtx.state), "suspended");
      await shot(w + "-pause");
      if (!lite) {
        const before = await page.evaluate(() => [runner.s, runner.hearts, runner.score]);
        await tap("#detail");
        assert(await page.evaluate(() => !cinema && !light));
        await tap("#detail");
        assert(await page.evaluate(() => cinema && !light));
        await tap("#modeSwitch");
        assert.equal(await page.evaluate(() => light), true);
        await tap("#modeSwitch");
        assert.equal(await page.evaluate(() => light), false);
        assert.deepEqual(await page.evaluate(() => [runner.s, runner.hearts, runner.score]), before);
      }
      await tap("#mixStyle");
      assert(await page.evaluate(() => !quiet));
      await tap("#ok");
      assert.equal(await page.evaluate(() => mode), "running");
      await tap("#sound");
      assert(await page.evaluate(() => !audioOn));
      await tap("#sound");
      assert(await page.evaluate(() => audioOn));
      await page.evaluate(() => {
        runner.reset();
        runner.energy = 8;
        showHUD();
      });
      await tap("#dash");
      assert(await page.evaluate(() => runner.rush > 0));
      await page.evaluate(() => {
        runner.reset();
        for (let i = 0; i < 1000; i++) runner.tick();
        frame(0);
      });
      assert.equal(await page.evaluate(() => mode), "fail");
      await tap("#ok");
      assert.equal(await page.evaluate(() => mode), "running");
      await guided(1656);
      await page.evaluate(() => {
        transition = 1;
        runner.s = END - 0.01;
        for (let i = 0; i < 168; i++) runner.tick();
        frame(100);
      });
      assert.equal(await page.evaluate(() => mode), "win");
      await shot(w + "-win");
      await tap("#ok");
      assert(await page.evaluate(() => runner.endless));
      await page.evaluate(() => {
        window.dispatchEvent(new Event("blur"));
      });
      assert.equal(await page.evaluate(() => mode), "paused");
      await tap("#ok");
      await page.waitForTimeout(170);
      assert.equal(await page.evaluate(() => audioCtx.state), "running");
      assert.deepEqual(errors, []);
      console.log("PASS", w, h);
      await context.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.stack.slice(0, 1000));
  process.exitCode = 1;
});
