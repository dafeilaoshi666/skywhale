// Fixed-step movement adapted from Evan's Kraken Tentacle Escape. See LICENSE.txt.
const LANE = 1.63,
  SPAN = 122,
  RUN = 76,
  END = 13 * SPAN + 72,
  POWER = 8,
  DT = 1 / 120;
const GATE = 65,
  EDGE = 80,
  LOCK = 0.57;
const hasFork = (i) => i >= 0 && ([0, 3, 6, 9, 11].includes(i) || (i >= 14 && (i - 14) % 3 === 0));
class Runner {
  constructor(emit = () => {}) {
    this.emit = emit;
    this.reset();
  }
  reset() {
    Object.assign(this, {
      practice: 0,
      s: 0,
      t: 0,
      speed: 9,
      lane: 0,
      playerX: 0,
      from: 0,
      dx: 0,
      change: 1,
      heading: 0,
      jump: 0,
      vy: 0,
      jumps: 0,
      skid: 0,
      slide: 0,
      phase: 0,
      rush: 0,
      energy: 0,
      coins: 0,
      points: 0,
      win: 0,
      over: 0,
      combo: 0,
      hearts: 3,
      hurt: 0,
      land: 0,
      show: false,
      endless: false,
      actors: [],
      commands: [],
      hint: "",
      cause: "",
      calls: 0,
      streak: 0,
      route: 0,
      choice: 0,
      locked: false,
      steer: 0,
      launchAt: 0,
      routes: new Map(),
      launches: new Map(),
      perfects: 0,
      bold: 0,
      safe: 0,
      assists: 0,
      balances: 0,
      rollDir: 0,
      caught: 0,
      bank: 0,
      slip: 0,
      stable: false,
      gap: 30,
      pursuit: false,
      alarm: false,
      thunder: 0,
      flashSide: 1,
      nextFlash: 1269,
      firstLight: false,
      escape: 0,
    });
    this.extend();
  }
  startAt(distance) {
    this.reset();
    this.practice = distance;
    this.s = distance;
    if (hasFork(this.index - 1)) {
      this.route = -1;
      this.routes.set(this.index, -1);
    }
    this.extend();
    if (distance >= 1342) {
      this.nextFlash = distance + 12;
      this.pursuit = true;
      this.gap = 31;
    }
  }
  get score() {
    return floor(this.s - this.practice) * 2 + this.points;
  }
  get index() {
    return floor(this.s / SPAN);
  }
  get progress() {
    return this.s % SPAN;
  }
  get flying() {
    return this.launchAt > 0;
  }
  get leap() {
    return this.flying ? clamp((this.progress - this.launchAt) / (SPAN - this.launchAt)) : 0;
  }
  get arc() {
    let x = this.leap;
    return 4 * x * (1 - x);
  }
  get finale() {
    return !this.endless && this.index === 13;
  }
  get fork() {
    return hasFork(this.index);
  }
  get selecting() {
    return this.fork && this.flying && !this.locked;
  }
  get gate() {
    return !this.flying && !this.finale && this.progress >= GATE;
  }
  get golden() {
    return this.gate && this.progress >= 70 && this.progress <= 75;
  }
  get storm() {
    return smooth(1180, 1290, this.s) * (1 - smooth(1534, 1582, this.s));
  }
  get dawn() {
    return smooth(1543, 1590, this.s) * (1 - smooth(END + 5, END + 45, this.s));
  }
  get threat() {
    return this.pursuit ? 1 - this.gap / 40 : 0;
  }
  startShow() {
    this.reset();
    this.show = true;
  }
  // Generate the upcoming back only after the route has been chosen.
  extend() {
    const i = this.index,
      base = i * SPAN,
      sign = i % 2 ? 1 : -1;
    this.actors = [];
    this.commands = [];
    for (const m of [this.routes, this.launches]) m.delete(i - 3);
    const add = (type, d, lane = 0, h = 0.72, extra = {}) =>
      this.actors.push({ type, z: base + d, lane, h, passed: false, ...extra });
    const cmd = (d, k) => this.commands.push([base + d, k]);
    const line = (d, l, n, h = 0.72, step = 3.12) => {
      for (let j = 0; j < n; j++) add("coin", d + j * step, l, h);
    };
    if (this.finale) {
      line(4, 0, 4);
      line(19, -1, 5);
      line(37, 0, 4);
      line(52, 1, 4);
      line(67, 0, 2);
      cmd(15, "left");
      cmd(33, "right");
      cmd(48, "right");
      cmd(63, "left");
      return;
    }
    const heavy = this.route === 1,
      banking = !!this.route;
    const storms = i === 10 || i === 11 || i === 12;
    const patterns = [
      ["vent", "crest", "arch"],
      ["crest", "vent", "arch"],
      ["arch", "crest", "vent"],
      ["vent", "arch", "crest"],
      ["arch", "vent", "crest"],
      ["crest", "arch", "vent"],
    ];
    const seq = banking ? (heavy ? ["crest", "arch", "vent"] : ["crest", "arch"]) : patterns[i % 6].slice();
    const times = banking ? (heavy ? [14, 48, 61] : [17, 56]) : [21, 41, 59];
    if (storms) seq[seq.indexOf("vent") >= 0 ? seq.indexOf("vent") : 1] = "bolt";
    let lane = 0;
    line(4, 0, banking ? 3 : 4);
    for (let j = 0; j < seq.length; j++) {
      const z = times[j],
        key = seq[j];
      if (key === "vent" || key === "bolt") {
        const pair = heavy || (!banking && i % 3 !== 0);
        add(key, z, 0, 0.72, { safeLane: pair ? sign : 0 });
        if (pair) add(key, z, -sign, 0.72, { paired: true, safeLane: sign });
        cmd(z - 7.8, sign < 0 ? "left" : "right");
        lane = sign;
        line(z - 3.7, lane, 3);
      } else {
        add(key, z, 0);
        cmd(z - (key === "arch" ? 3.6 : 3.92), key === "arch" ? "down" : "jump");
        line(z - 1.3, lane, 2, key === "crest" ? 1.88 : 0.58, 2.65);
      }
      if (!banking && j < 2) line(z + 8, lane, 2);
    }
    if (banking) {
      line(21, 0, heavy ? 7 : 6, 0.72, heavy ? 2.78 : 4.5);
      const dir = i % 2 ? 1 : -1;
      cmd(heavy ? 23.2 : 28, dir > 0 ? "right" : "left");
      if (heavy) cmd(33, dir > 0 ? "left" : "right");
    }
    if ([2, 5, 8].includes(i) || (i >= 14 && !banking && i % 2 === 0)) cmd(24, "dash");
    if (lane) cmd(63, lane < 0 ? "right" : "left");
    line(67, 0, 2, 0.72, 3.7);
    cmd(72.4, "jump");
    if (this.fork) {
      cmd(85, [0, 6, 11].includes(i) || (i > 13 && i % 2 === 0) ? "right" : "left");
      line(90, 0, 6, 0.79, 5);
    } else {
      cmd(84, sign < 0 ? "left" : "right");
      line(90, sign, 5, 0.79, 5);
      cmd(113, sign < 0 ? "right" : "left");
    }
    this.commands.sort((a, b) => a[0] - b[0]);
  }
  switchLane(to) {
    if (to === this.lane) return;
    this.from = this.playerX;
    this.lane = to;
    this.change = 0;
  }
  command(key) {
    if (this.over || this.win) return;
    if (key === "left" || key === "right") {
      const dir = key === "left" ? -1 : 1;
      if (this.selecting) {
        if (this.choice !== dir) {
          this.choice = dir;
          this.emit("select", { lane: dir });
        }
        return;
      }
      if (this.rollDir) {
        if (!this.stable) {
          if (dir === this.rollDir) {
            this.stable = true;
            this.balances++;
            this.points += this.route === 1 ? 160 : 110;
            this.gain(1.5);
            this.emit("balance", { lane: dir });
          } else this.slip = clamp(this.slip + 0.18);
        }
        return;
      }
      const to = clamp(this.lane + dir, -1, 1);
      if (to !== this.lane) {
        this.switchLane(to);
        this.emit("switch");
      }
    } else if (key === "jump" && this.gate) {
      this.launch(true);
    } else if (key === "jump" && this.jumps < 2 && !this.flying) {
      this.skid = 0;
      this.jumps++;
      this.vy = this.jumps === 1 ? 8.2 : 6.9;
      this.emit(this.jumps === 1 ? "jump" : "double");
    } else if (key === "down" && !this.flying) {
      if (this.jump > 0) this.vy = -17;
      this.skid = 0.9;
      this.emit("slide");
    } else if (
      key === "dash" &&
      this.energy >= POWER &&
      this.rush <= 0 &&
      !this.flying &&
      !this.gate &&
      !this.rollDir
    ) {
      this.rush = 2.56;
      this.energy = 0;
      this.gain(15);
      this.emit("dash");
    }
  }
  gain(n) {
    if (this.pursuit) this.gap = clamp(this.gap + n, 0, 40);
  }
  damage(cause, a, force = false) {
    if (this.hurt && !force) return;
    this.hearts--;
    this.combo = 0;
    this.streak = 0;
    this.cause = cause;
    this.hurt = 1.24;
    if (cause !== "hunter") this.gain(-5);
    if (this.hearts <= 0) {
      this.over = 0.001;
      this.emit("fail", a);
      return;
    }
    this.emit("scratch", a);
  }
  clean() {
    this.points += 20;
    this.gain(1.25);
    if (++this.streak >= 6 && this.hearts < 3) {
      this.hearts++;
      this.streak = 0;
      this.emit("heal");
    }
  }
  launch(manual) {
    const perfect = this.golden && manual;
    if (!manual) {
      this.assists++;
      this.damage("miss", null, true);
      if (this.over) return;
    }
    this.launchAt = this.progress;
    this.launches.set(this.index, { start: this.launchAt, perfect, missed: !manual, height: this.jump });
    this.jump = this.vy = this.skid = this.jumps = this.rush = this.slide = 0;
    if (this.fork) this.switchLane(0);
    this.hint = "";
    if (perfect) {
      this.perfects++;
      this.points += 250;
      this.gain(5);
    }
    this.emit("soar");
    this.emit(manual ? (perfect ? "perfect" : "leap") : "rescue");
  }
  landOnNext() {
    this.land = 0.5;
    this.calls++;
    this.points += 210;
    this.route = this.routes.get(this.index) || 0;
    this.choice = this.steer = this.launchAt = 0;
    this.locked = false;
    if (this.route === 1) {
      this.bold++;
      this.points += 180;
    }
    if (this.route === -1) {
      this.safe++;
      this.hearts = min(3, this.hearts + 1);
    }
    this.extend();
    this.emit("alight");
    if (this.route) this.emit(this.route === 1 ? "gold" : "aqua");
  }
  // Positive roll lifts the right shoulder. A counter-swipe moves back uphill.
  roll(dt) {
    const p = this.progress,
      hard = this.route === 1;
    const waves = hard
      ? [
          [20, 29.5, 1],
          [29.5, 39, -1],
        ]
      : [[22, 46, 1]];
    let dir = 0,
      wave = 0;
    if (this.route && !this.flying)
      for (const [lo, hi, k] of waves) {
        if (p >= lo && p < hi) {
          dir = k * (this.index % 2 ? 1 : -1);
          wave = smooth(lo, lo + 3.6, p) * (1 - smooth(hi - 3.2, hi, p));
          break;
        }
      }
    if (dir !== this.rollDir) {
      if (this.rollDir) {
        if (this.stable) this.clean();
        else {
          this.from = this.playerX;
          this.change = 0;
          this.damage("bank");
        }
      }
      this.rollDir = dir;
      this.stable = false;
      this.slip = 0;
      if (dir) {
        this.switchLane(0);
        this.emit("roll", { lane: dir });
      }
    }
    this.bank = dir * wave * (hard ? 0.72 : 0.61);
    if (dir)
      this.slip = this.stable
        ? max(0, this.slip - dt * 3.8)
        : min(1, this.slip + dt * (hard ? 0.85 : 0.46));
  }
  threats(dt) {
    const s = this.s;
    const active = (s >= 244 && s < 1535) || (this.endless && this.index >= 15 && this.index % 8 !== 6);
    if (active !== this.pursuit) {
      this.pursuit = active;
      if (active) {
        this.gap = 29;
        this.alarm = false;
        this.emit("hunter");
      } else {
        this.escape = 1;
        this.points += 800;
        this.emit("free");
      }
    }
    this.escape = max(0, this.escape - dt * 0.62);
    if (active) {
      this.gain(-(this.flying ? 0.71 : this.route === 1 ? 2.31 : 1.95) * dt);
      if (this.gap < 10 && !this.alarm) {
        this.alarm = true;
        this.emit("alarm");
      }
      if (this.gap > 14) this.alarm = false;
      if (this.gap <= 0 && !this.hurt) {
        this.caught++;
        this.damage("hunter");
        this.gap = 26;
        this.emit("catch");
      }
    }
    this.thunder = max(0, this.thunder - dt * 2.1);
    if (s >= this.nextFlash && s < 1534) {
      this.nextFlash = s + 33 + (this.index % 3) * 5;
      this.flashSide *= -1;
      this.thunder = 1;
      this.emit("thunder", { lane: this.flashSide });
    }
    if (s >= 1550 && !this.firstLight) {
      this.firstLight = true;
      this.emit("dawn");
    }
  }
  tick(dt = DT) {
    if (this.over) {
      this.over += dt;
      return;
    }
    if (this.win) {
      this.win += dt;
      return;
    }
    while (this.show && this.commands.length && this.s >= this.commands[0][0])
      this.command(this.commands.shift()[1]);
    const old = this.playerX,
      index = this.index;
    if (
      this.show &&
      this.pursuit &&
      this.gap < 12 &&
      this.energy >= POWER &&
      this.progress < 52 &&
      !this.rollDir
    )
      this.command("dash");
    this.t += dt;
    this.change += dt;
    this.hurt = max(0, this.hurt - dt);
    this.land = max(0, this.land - dt);
    // Sweep hazards in the last reaction window as the boost fades.
    if (this.rush > 0 && this.rush <= dt) {
      for (const a of this.actors)
        if (!a.passed && a.type !== "coin" && a.z > this.s && a.z - this.s < this.speed * 0.8) {
          a.passed = true;
          this.points += 65;
          this.emit("smash", a);
        }
    }
    this.rush = max(0, this.rush - dt);
    this.speed = min(13.75, 9.34 + this.s * 0.00245) * (1 + 0.53 * smooth(0, 0.39, this.rush));
    if (this.route === -1) this.speed *= 0.87;
    if (this.route === 1) this.speed *= 1.065;
    if (this.rollDir) this.speed = min(this.speed, this.route === 1 ? 8.5 : 10);
    if (this.route === 1 && this.progress > 40 && this.progress < 60) this.speed = min(this.speed, 12.9);
    if (this.gate) this.speed = min(this.speed, this.index === 0 ? 6.35 : 7.95);
    if (this.flying) this.speed = 17.8 - 6.45 * this.arc;
    this.s += dt * this.speed;
    if (this.index !== index) this.landOnNext();
    if (!this.endless && this.s >= END) {
      this.s = END;
      this.win = 0.001;
      this.points += 1500;
      this.emit("win");
      return;
    }
    if (this.gate && this.progress >= EDGE) {
      this.launch(false);
      if (this.over) return;
    }
    if (this.flying && this.fork) {
      if (!this.locked && this.leap >= LOCK) {
        this.choice = this.choice || -1;
        this.locked = true;
        this.routes.set(index + 1, this.choice);
        this.emit("commit", { lane: this.choice });
      }
      this.steer = mix(this.steer, this.choice, 1 - Math.exp(-dt * 7.2));
      if (this.leap > 0.89) this.steer = this.choice;
    }
    this.roll(dt);
    if (this.over) return;
    this.threats(dt);
    if (this.over) return;
    this.playerX =
      mix(this.from, this.lane * LANE, smooth(0, this.flying ? 0.38 : 0.225, this.change)) -
      this.rollDir * this.slip * 1.68;
    this.dx = clamp(((this.playerX - old) / dt) * 0.051, -0.76, 0.76);
    this.heading = -Math.atan(this.dx);
    this.phase += dt * (this.flying ? 3.21 : 7.4 + 0.741 * this.speed);
    this.skid = max(0, this.skid - dt);
    this.slide = clamp(this.slide + dt * (this.skid > 0 ? 10 : -9));
    if (this.jump > 0 || this.jumps) {
      this.vy -= 20.1 * dt;
      this.jump += this.vy * dt;
      if (this.jump <= 0) {
        this.jump = this.vy = this.jumps = 0;
        if (!this.flying) {
          this.land = 0.19;
          this.emit("land");
        }
      }
    }
    this.hint = "";
    for (const a of this.actors) {
      if (a.passed) continue;
      const d = a.z - this.s;
      if (d > 35 || d < -1.35) continue;
      const near = abs(a.lane * LANE - this.playerX) < 0.87;
      if (a.type === "coin") {
        if (abs(d) < 0.77 && (this.rush > 0 || (near && abs(a.h - 0.72 - this.jump) < 1.18))) {
          this.coins++;
          this.combo++;
          this.points +=
            (this.flying ? 40 : 12) * min(4, 1 + floor(this.combo / 12)) * (this.route === 1 ? 2 : 1);
          a.passed = true;
          this.emit("coin", a);
          if (!this.rush && this.energy < POWER && ++this.energy === POWER) this.emit("charged");
        }
        if (d < -0.85) a.passed = true;
        continue;
      }
      const lateral = a.type === "vent" || a.type === "bolt";
      if (d > 0 && d < min(19.1, this.speed * 1.39) && !this.rush && !this.flying && !this.rollDir) {
        if (lateral && a.lane === this.lane && !(this.route === 1 && this.progress < 48.5)) {
          const dir = a.safeLane === 1 ? "右滑" : a.safeLane === -1 ? "左滑" : "左右滑";
          this.hint = dir + (a.type === "bolt" ? "  ·  避开落雷" : "  ·  避开涌泉");
        }
        if (a.type === "arch" && d < this.speed * 0.84 && this.slide < 0.5) this.hint = "下滑  ·  穿过风环";
        if (a.type === "crest" && d < this.speed * 0.7 && this.jump < 0.44) this.hint = "轻点  ·  跃过红晶";
        if (lateral && !a.warned && !a.paired) {
          a.warned = true;
          this.emit(a.type === "bolt" ? "chargeBolt" : "warn", a);
        }
      }
      if (abs(d) < 0.42) {
        if (this.rush) {
          this.points += 65;
          a.passed = true;
          this.emit("smash", a);
          continue;
        }
        const hit =
          a.type === "crest"
            ? this.jump < 0.59
            : a.type === "arch"
            ? this.slide < 0.46 || this.jump > 0.14
            : near;
        if (hit && !this.hurt) {
          a.passed = true;
          this.damage(a.type, a);
          if (this.over) return;
        }
      }
      if (d < -0.5) {
        a.passed = true;
        if (!this.hurt && !a.paired) this.clean();
      }
    }
  }
}
