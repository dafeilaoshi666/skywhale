const { chromium } = require("playwright");
const fs = require("node:fs"),
  path = require("node:path");
const root = __dirname;
(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    chromiumSandbox: true,
    args: [
      "--disable-background-networking",
      "--disable-component-update",
      "--no-first-run",
    ],
  });
  try {
    const context = await browser.newContext({
      viewport: { width: 1552, height: 485 },
      serviceWorkers: "block",
    });
    const page = await context.newPage();
    page.on("pageerror", (e) => console.log("ERROR", e.stack));
    page.on("console", (m) => console.log(m.text().slice(0, 1800)));
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.host !== "local.test" || url.pathname.includes("..")) return route.abort();
      return route.fulfill({ path: path.join(root, url.pathname) });
    });
    await page.addInitScript(() => {
      window.requestAnimationFrame = () => {};
    });
    await page.goto("http://local.test/index.html");

    const sprites = await page.evaluate(() => {
      let out = document.createElement("canvas");
      out.width = 2048;
      out.height = 1664;
      const ctx = out.getContext("2d"),
        ren = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
      ren.setClearColor(0x000000, 0);
      ren.setSize(896, 896);
      let stage = new T.Scene(),
        look = new T.OrthographicCamera(-2, 2, 2, -2, 0.05, 192);
      const g = new Runner();
      stage.add(fox.root);
      for (let i = 0; i <= 20; i++) {
        g.jump = i === 17 ? 1 : 0;
        g.slide = i === 18 ? 1 : 0;
        g.phase = ((i - 1) * TAU) / 16;
        let home = +(i === 0);
        oceanTime(g, 1.22);
        fox.pose(g, 1.22 + 0.028 * i, home, home, 0);
        fox.root.position.set(0, 0, 0);
        fox.root.rotation.set(0, home ? -0.744 : i === 19 ? 1.867 : PI, 0);
        if (i === 19) fox.root.rotateX(-0.16);
        look.position.set(home ? 0.47 : 0, home ? 1.83 : 4.49, 10);
        look.lookAt(home ? 0.47 : 0, home ? 1.32 : 0.738, 0);
        look.zoom = home ? 0.954 : i === 19 ? 0.86 : 1.081;
        look.updateProjectionMatrix();
        ren.render(stage, look);
        if (i === 0) ctx.drawImage(ren.domElement, 0, 0, 768, 768);
        else ctx.drawImage(ren.domElement, 256 * ((i - 1) % 8), 768 + floor((i - 1) / 8) * 256, 256, 256);
      }
      stage.remove(fox.root);
      let whale = new T.Mesh(whaleShape(), whaleMat(false, 0.6));
      stage.add(whale);
      look = new T.OrthographicCamera(-73, 73, 36.5, -36.5, 0.1, 600);
      ren.setSize(1280, 640);
      look.position.set(0, 0, 124);
      look.lookAt(0, 0, 0);
      const mat = whale.material;
      const orig = mat.fragmentShader;
      mat.fragmentShader = orig.replace("float haze=smoothstep(13.,134.,d)*.88;", "float haze=0.;");
      whale.rotation.set(-0.06, 1.24, -0.35, "YXZ");
      ren.render(stage, look);
      ctx.drawImage(ren.domElement, 768, 0, 1280, 640);
      return out.toDataURL("image/webp", 0.945);
    });
    fs.writeFileSync(path.join(root, "sprites.webp"), Buffer.from(sprites.split(",")[1], "base64"));
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.stack.slice(0, 900));
  process.exitCode = 1;
});
