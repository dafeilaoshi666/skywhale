const fs = require("node:fs"),
  vm = require("node:vm"),
  assert = require("node:assert/strict");
const js = (n) => fs.readFileSync(__dirname + "/" + n, "utf8");
const Runner = vm.runInNewContext(
  "const THREE={};" + js("base.js").split("const scene")[0] + js("runner.js") + "\nRunner"
);
let events = [],
  g = new Runner((k) => events.push(k));
function until(condition, steps = 25000) {
  for (let i = 0; i < steps && !condition() && !g.over && !g.win; i++) g.tick();
  assert(condition(), "target not reached at " + g.s + " / " + g.cause);
}
g.startShow();
until(() => g.win);
console.log("demo", g.t, g.s, g.calls, g.balances, g.bold, g.safe, g.score);
assert.equal(g.calls, 13);
assert.equal(g.perfects, 13);
assert.equal(g.balances, 8);
assert.equal(g.safe, 2);
assert.equal(g.bold, 3);
for (const evt of ["hunter", "free", "thunder", "chargeBolt", "dawn", "win"])
  assert(events.includes(evt), evt);
assert(!events.includes("scratch"));
g.endless = true;
g.win = 0;
g.extend();
until(() => g.s > 8400, 100000);
assert(!g.over);
assert(g.routes.size <= 4 && g.launches.size <= 4 && g.actors.length < 80);
g.reset();
until(() => g.over);
assert.equal(g.hearts, 0);
g.reset();
g.command("jump");
g.command("jump");
assert.equal(g.jumps, 2);
g.energy = 8;
g.command("dash");
assert(g.rush > 1);
// Missing the leap triggers a recovery. The fallback path is the forgiving one.
g.startShow();
until(() => g.s >= 65);
g.show = false;
until(() => g.flying);
assert.equal(g.hearts, 2);
assert.equal(g.assists, 1);
until(() => g.index === 1);
assert.equal(g.route, -1);
assert.equal(g.hearts, 3);
g.startShow();
until(() => g.s > 65);
g.show = false;
g.command("jump");
assert(g.flying && g.launchAt < 66);
assert.equal(g.perfects, 0);
g.command("right");
g.command("left");
until(() => g.locked);
assert.equal(g.choice, -1);
g.command("right");
assert.equal(g.choice, -1);
until(() => g.index === 1);
assert.equal(g.route, -1);
g.startShow();
until(() => g.rollDir !== 0);
g.show = false;
g.command(g.rollDir > 0 ? "left" : "right");
until(() => g.progress > 31);
assert.equal(g.hearts, 2);
assert.equal(g.cause, "bank");
g.startShow();
until(() => g.s > 252);
g.show = false;
g.gap = 0.01;
g.tick();
assert.equal(g.hearts, 2);
assert.equal(g.caught, 1);
const before = g.gap;
g.energy = 8;
g.command("dash");
assert(g.gap > before);
g.startShow();
until(() => g.s >= 1386);
g.show = false;
g.hurt = 0;
g.rush = 0;
g.hearts = 3;
g.gap = 40;
until(() => g.s >= 1403);
assert.equal(g.cause, "bolt");
// Drive entirely with gesture commands in response to the displayed cues.
function manual(delay, route, dash) {
  g.reset();
  events = [];
  const hits = [];
  g.emit = (k) => {
    events.push(k);
    if (k === "scratch" || k === "fail") hits.push([Math.round(g.s), g.cause]);
  };
  let pending = null,
    held = false;
  for (let i = 0; i < 26000 && !g.win && !g.over; i++) {
    g.tick();
    let action = "";
    if (g.gate && g.progress >= 70) action = "jump";
    else if (g.selecting && !g.choice) action = route === 1 ? "right" : "left";
    else if (g.rollDir && !g.stable) action = g.rollDir > 0 ? "right" : "left";
    else if (g.hint)
      action = g.hint.startsWith("轻点")
        ? "jump"
        : g.hint.startsWith("下滑")
        ? "down"
        : g.hint.startsWith("右滑")
        ? "right"
        : "left";
    if (!action || g.selecting || action !== held) held = false;
    if (!pending && !held && action) pending = { key: action, t: g.t + delay };
    if (pending && g.t >= pending.t) {
      g.command(pending.key);
      held = (pending.key === "jump" || pending.key === "down") && !g.flying ? pending.key : false;
      pending = null;
    }
    if (dash && g.pursuit && g.gap < 13 && g.energy >= 8 && g.progress < 50 && !g.rollDir && !g.hint)
      g.command("dash");
  }
  console.log("controls", delay, route, g.s.toFixed(), g.t.toFixed(), g.score, hits);
  assert(g.win && g.calls === 13 && g.hearts === 3 && !hits.length);
  assert.equal(g.perfects, 13);
  assert.equal(g.balances, route === 1 ? 10 : 5);
  assert.equal(route === 1 ? g.bold : g.safe, 5);
  return g.score;
}
for (const delay of [0.125, 0.3, 0.48]) {
  let a = manual(delay, -1, true),
    b = manual(delay, 1, true);
  assert(b > a);
}
console.log("All routes, gestures, consequences and endless mode OK");
