const fs = require("node:fs"),
  vm = require("node:vm"),
  assert = require("node:assert/strict");
const { FrameBudget, bufferPlan } = vm.runInNewContext(
  fs.readFileSync(__dirname + "/budget.js", "utf8") + "\n;({FrameBudget,bufferPlan})"
);
const budget = new FrameBudget();
function sequence(frames, fps, lite = false) {
  const changes = [];
  for (let i = 0; i < frames; i++) {
    const event = budget.sample(1 / fps, lite);
    if (event) changes.push(event);
  }
  return changes;
}
for (let [w, h] of [
  [6144, 1728],
  [3840, 1080],
  [1280, 720],
  [640, 360],
  [390, 844],
  [2560, 1600],
]) {
  for (const lite of [true, false]) {
    let old = Infinity;
    for (let step = 0; step <= 3; step++) {
      const { pixelRatio, effects } = bufferPlan(w, h, 2.5, lite, step);
      const n = w * h * pixelRatio * pixelRatio;
      assert(n <= (lite ? 970000 : 1850000) + 0.01);
      assert(pixelRatio < old && effects <= pixelRatio);
      old = pixelRatio;
      assert(w * h * effects ** 2 <= 660001);
    }
  }
}
assert.deepEqual(sequence(900, 30), []);
assert.deepEqual(sequence(3, 14), []);
assert.deepEqual(sequence(90, 30), []);
budget.reset();
const low = sequence(130, 15);
assert.deepEqual(low, ["resize", "resize", "resize", "fallback"]);
budget.reset();
assert.deepEqual(sequence(130, 15, true), ["resize", "resize", "resize", "pace"]);
assert.equal(budget.rate, 20);
budget.reset();
assert.deepEqual(sequence(50, 25), ["resize"]);
assert.deepEqual(sequence(300, 30), []);
assert.deepEqual(sequence(200, 30), ["resize"]);
assert.equal(budget.step, 0);
assert.deepEqual(sequence(54, 24), ["resize"]);
assert.equal(budget.locked, 1);
assert.deepEqual(sequence(1500, 30), []);
assert.equal(budget.step, 1);
console.log("Budget caps, transient jank, sustained slowdown, fallback and anti-oscillation OK");
const dim = (step = 0, warm = false) => {
  const p = bufferPlan(6144, 1728, 1, false, step, true, warm);
  return [Math.floor(6144 * p.pixelRatio), Math.floor(1728 * p.pixelRatio)];
};
assert.deepEqual(dim(0, true), [3200, 900]);
assert.deepEqual(dim(), [4096, 1152]);
for (const [w, h] of [
  [6144, 1728],
  [2560, 720],
  [1200, 460],
  [4096, 4096],
  [1720, 504],
  [480, 840],
]) {
  for (const ratio of [1, 1.25, 2, 3]) {
    let old = Infinity;
    for (let step = 0; step <= 3; step++) {
      const p = bufferPlan(w, h, ratio, false, step, true);
      assert(p.pixelRatio < old && p.effects <= p.pixelRatio);
      assert(w * h * p.pixelRatio ** 2 <= 4718593 && w * h * p.effects ** 2 <= 1080001);
      old = p.pixelRatio;
    }
  }
}
budget.reset(true);
assert.deepEqual(sequence(100, 30), []);
assert(budget.warming);
assert.deepEqual(sequence(105, 30), ["resize"]);
assert(!budget.warming);
sequence(60, 20);
assert.equal(budget.locked, 1);
budget.reset(true);
assert.deepEqual(sequence(113, 15), ["resize", "resize", "fallback"]);
assert.equal(budget.step, 3);
console.log("Panorama resolution, warm-up, recovery cap and fallback OK");
