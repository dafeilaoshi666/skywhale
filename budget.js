// Only the drawing buffers shrink. The camera, pointer coordinates and HUD use CSS pixels.
function bufferPlan(width, height, ratio, lite, step, film = false, warming = false) {
  const area = width * height;
  const longest = Math.max(width, height);
  if (film && !lite) {
    const s = [1, 0.78125, 0.61, 0.43][step];
    const startCap = warming ? 3200 : 4096;
    const pixelRatio = Math.min(
      Math.min(ratio || 1, 1.75, 4096 / longest, Math.sqrt(4718592 / area)) * s,
      startCap / longest,
      Math.sqrt((warming ? 2880000 : 4718592) / area)
    );
    const fxCap = [1920, 1600, 1280, 1024][step];
    return { pixelRatio, effects: Math.min(pixelRatio, fxCap / longest, Math.sqrt(1080000 / area)) };
  }
  const cap = lite ? 1728 : 2560,
    maxPixels = lite ? 970000 : 1850000;
  const scale = [1, 0.84, 0.7, 0.56][step];
  const pixelRatio = Math.min(ratio || 1, 1.75, cap / longest, Math.sqrt(maxPixels / area)) * scale;
  const effects = Math.min(pixelRatio, 1440 / longest, Math.sqrt(660000 / area));
  return { pixelRatio, effects };
}

// Use measured times between submitted frames.
class FrameBudget {
  constructor() {
    this.reset();
  }
  reset(warm = false) {
    this.warming = warm;
    this.step = 0;
    this.rate = 30;
    this.stable = 0;
    this.locked = 0;
    this.previousUp = -100;
    this.played = 0;
    this.stress = 0;
    this.updates = 0;
    this.clear();
  }
  clear() {
    this.window = [];
    this.elapsed = 0;
    this.report = null;
    this.stable = 0;
    this.stress = 0;
  }
  sample(seconds, lite) {
    if (!(seconds > 0 && seconds < 0.75)) return;
    this.window.push(seconds);
    this.elapsed += seconds;
    this.played += seconds;
    if (this.elapsed < 1.65) return;
    const batch = this.window.sort((a, b) => a - b),
      duration = this.elapsed;
    const fps = batch.length / duration,
      p95 = batch[Math.ceil(batch.length * 0.95) - 1] * 1000;
    const misses = batch.filter((dt) => dt > 1.37 / this.rate).length / batch.length;
    this.report = { fps, p95, misses };
    this.window = [];
    this.elapsed = 0;
    // A 40 Hz display alternates 25 and 50 ms intervals at a steady 30 fps.
    const slow = fps < this.rate * 0.875 || (fps < this.rate * 0.96 && misses > 0.19);
    this.stress = slow ? this.stress + duration : 0;
    this.stable = fps > this.rate * 0.96 && misses < 0.05 ? this.stable + duration : 0;
    if (this.warming && slow) {
      this.warming = false;
      // At the 3200px starting cap, advance directly to the next smaller size.
      this.step = 1;
    } else if (this.warming && this.stable >= 5) {
      this.warming = false;
      this.previousUp = this.played;
      this.stable = 0;
      this.updates++;
      return "resize";
    }
    if (slow && this.step < 3) {
      // A failed recovery stays at the last sustainable setting for this session.
      if (this.played - this.previousUp < 7) this.locked = Math.max(this.locked, this.step + 1);
      this.step++;
      this.updates++;
      this.stress = 0;
      return "resize";
    }
    if (this.step === 3 && this.stress >= 3.2) {
      this.stress = 0;
      if (!lite && fps < 20) return "fallback";
      if (lite && this.rate === 30) {
        this.rate = 20;
        return "pace";
      }
    }
    if (this.stable >= 14 && this.step > this.locked && this.rate === 30) {
      this.stable = 0;
      this.previousUp = this.played;
      this.step--;
      this.updates++;
      return "resize";
    }
  }
}
const budget = new FrameBudget();
