(() => {
  // game/src/input.js
  var Input = class {
    constructor() {
      this.left = false;
      this.right = false;
      this.plunge = false;
      this.launch = false;
      this.nudge = false;
      this.mute = false;
      this._down = /* @__PURE__ */ new Set();
      window.addEventListener("keydown", (e) => this.#key(e, true));
      window.addEventListener("keyup", (e) => this.#key(e, false));
    }
    #key(e, down) {
      const k = e.key;
      if (["ArrowLeft", "ArrowRight", " ", "z", "/", "x", "Z", "X"].includes(k)) e.preventDefault();
      const wasDown = this._down.has(k);
      if (down) {
        this._down.add(k);
      } else {
        this._down.delete(k);
      }
      const held = k === "z" || k === "Z" || k === "ArrowLeft";
      const right = k === "/" || k === "ArrowRight";
      const space = k === " ";
      if (held) this.left = down;
      if (right) this.right = down;
      if (space) {
        this.plunge = down;
        if (wasDown && !down) this.launch = true;
      }
      if ((k === "x" || k === "X") && down && !wasDown) this.nudge = true;
      if ((k === "m" || k === "M") && down && !wasDown) this.mute = true;
    }
    // Called at end of each frame by the game loop.
    consumeEdges() {
      this.launch = false;
      this.nudge = false;
      this.mute = false;
    }
  };

  // game/src/config.js
  var FIELD = { width: 1280, height: 720 };
  var PLAY = { left: 140, right: 1140, top: 40, bottom: 690 };
  var GRAVITY = 1800;
  var STEP = 1 / 240;
  var MAX_SUBSTEPS = 8;
  var BALL_RADIUS = 11;
  var RESTITUTION_WALL = 0.55;
  var RESTITUTION_FLIPPER = 0.85;
  var TANGENT_DAMP = 0.995;
  var BUMPER_KICK = 460;
  var BUMPER_RADIUS = 24;
  var FLIPPER_LENGTH = 92;
  var FLIPPER_REST_DEG = -32;
  var FLIPPER_UP_DEG = 24;
  var FLIPPER_SPEED = 1600;
  var PLUNGER_MAX = 0.55;
  var PLUNGER_SPEED = 2e3;
  var TILT_KICK = 260;
  var TILT_LIMIT = 3;
  var SCORE = {
    bumper: 100,
    slingshot: 50,
    target: 500,
    loop: 1e3,
    lock: 5e3,
    drain: 0
  };
  var COMBO_WINDOW = 30;
  var COMBO_MAX = 5;
  var BALLS_PER_GAME = 3;
  var MULTIBALL_DURATION = 30;
  var THEME = {
    bg: "#05070d",
    deck: "#101827",
    rail: "#3b82f6",
    glow: "#22d3ee",
    ball: "#e2e8f0",
    flipper: "#f59e0b",
    lamp: "#ef4444",
    lampOn: "#fde047",
    text: "#94a3b8",
    score: "#f8fafc",
    port: "#7dd3fc"
  };
  var AUDIO = {
    master: 0.6,
    // master gain, 0..1
    muteKey: "m"
    // M toggles mute
  };

  // game/src/render.js
  var Renderer = class {
    constructor(ctx) {
      this.ctx = ctx;
      this.stars = this.#seedStars();
      this.shake = 0;
      this.sparks = [];
    }
    #seedStars() {
      const stars = [];
      for (let i = 0; i < 90; i++) {
        stars.push({
          x: Math.random() * FIELD.width,
          y: Math.random() * FIELD.height,
          r: Math.random() * 1.4 + 0.4,
          p: Math.random() * 6.28
        });
      }
      return stars;
    }
    // Feedback API ----------------------------------------------------------
    kick(amount) {
      this.shake = Math.min(14, this.shake + amount);
    }
    burst(x, y, n, color, speed = 220) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.2832, v = speed * (0.4 + Math.random() * 0.8);
        this.sparks.push({
          x,
          y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - 60,
          life: 0.5 + Math.random() * 0.3,
          max: 0.8,
          color
        });
      }
      if (this.sparks.length > 400) this.sparks.splice(0, this.sparks.length - 400);
    }
    #stepFeedback(dt) {
      this.shake *= Math.pow(1e-3, dt);
      if (this.shake < 0.3) this.shake = 0;
      for (const s of this.sparks) {
        s.life -= dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 900 * dt;
      }
      this.sparks = this.sparks.filter((s) => s.life > 0);
    }
    frame(world, ui, t, dt) {
      this.#stepFeedback(dt);
      const c = this.ctx;
      c.save();
      if (this.shake > 0) c.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      c.fillStyle = THEME.bg;
      c.fillRect(-20, -20, FIELD.width + 40, FIELD.height + 40);
      this.#stars(t);
      this.#deck();
      this.#rails(world);
      this.#bumpers(world, t);
      this.#flippers(world);
      this.#balls(world);
      this.#sparks();
      c.restore();
      this.#hud(ui);
    }
    #stars(t) {
      const c = this.ctx;
      for (const s of this.stars) {
        const a = 0.25 + 0.25 * Math.sin(t * 1.5 + s.p);
        c.fillStyle = `rgba(148,163,184,${a.toFixed(3)})`;
        c.beginPath();
        c.arc(s.x, s.y, s.r, 0, 6.2832);
        c.fill();
      }
    }
    #deck() {
      const c = this.ctx;
      c.fillStyle = THEME.deck;
      c.fillRect(PLAY.left, PLAY.top, PLAY.right - PLAY.left, PLAY.bottom - PLAY.top);
      c.strokeStyle = THEME.rail;
      c.lineWidth = 8;
      c.strokeRect(PLAY.left, PLAY.top, PLAY.right - PLAY.left, PLAY.bottom - PLAY.top);
    }
    #rails(world) {
      const c = this.ctx;
      c.strokeStyle = THEME.rail;
      c.lineWidth = 6;
      c.lineCap = "round";
      for (const r of world.rails) {
        c.beginPath();
        c.moveTo(r.x1, r.y1);
        c.lineTo(r.x2, r.y2);
        c.stroke();
      }
    }
    #bumpers(world, t) {
      const c = this.ctx;
      for (const bp of world.bumpers) {
        c.fillStyle = bp.flash > 0 ? THEME.lampOn : bp.done ? THEME.lampOn : THEME.lamp;
        c.beginPath();
        c.arc(bp.x, bp.y, bp.r, 0, 6.2832);
        c.fill();
        c.strokeStyle = THEME.glow;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(bp.x, bp.y, bp.r + 6 + 2 * Math.sin(t * 4 + bp.x), 0, 6.2832);
        c.stroke();
      }
    }
    #flippers(world) {
      const c = this.ctx;
      for (const f of world.flippers) {
        const tip = f.tip();
        c.strokeStyle = THEME.flipper;
        c.lineWidth = 12;
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(f.px, f.py);
        c.lineTo(tip.x, tip.y);
        c.stroke();
      }
    }
    #balls(world) {
      const c = this.ctx;
      for (const b of world.balls) {
        c.fillStyle = THEME.ball;
        c.beginPath();
        c.arc(b.x, b.y, BALL_RADIUS, 0, 6.2832);
        c.fill();
        c.fillStyle = "rgba(255,255,255,0.7)";
        c.beginPath();
        c.arc(b.x - 3, b.y - 3, 3, 0, 6.2832);
        c.fill();
      }
    }
    #sparks() {
      const c = this.ctx;
      for (const s of this.sparks) {
        c.globalAlpha = Math.max(0, s.life / s.max);
        c.fillStyle = s.color;
        c.beginPath();
        c.arc(s.x, s.y, 2.5, 0, 6.2832);
        c.fill();
      }
      c.globalAlpha = 1;
    }
    #hud(ui) {
      const c = this.ctx;
      c.fillStyle = THEME.text;
      c.font = "16px monospace";
      c.fillText("STARPORT 76", 20, 40);
      c.fillStyle = THEME.score;
      c.font = "bold 28px monospace";
      c.fillText(String(ui.score).padStart(9, "0"), 20, 78);
      c.font = "14px monospace";
      c.fillStyle = THEME.text;
      c.fillText(`BALL ${ui.ball}/${ui.ballsPerGame}`, 20, 108);
      c.fillText(`MULT x${ui.combo}`, 20, 130);
      c.fillText(ui.muted ? "M sound: off" : "M sound: on", 20, 152);
      c.fillText("Z /   flip", 20, FIELD.height - 40);
      c.fillText("SPACE  launch", 20, FIELD.height - 20);
      if (ui.message) {
        c.fillStyle = THEME.port;
        c.font = "bold 20px monospace";
        c.fillText(ui.message, FIELD.width / 2 - 120, FIELD.height / 2);
      }
    }
  };

  // game/src/audio.js
  var Sfx = class {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.muted = false;
    }
    #ensure() {
      if (this.ctx) return true;
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : AUDIO.master;
        this.master.connect(this.ctx.destination);
      } catch {
        return false;
      }
      return true;
    }
    setMuted(m) {
      this.muted = m;
      if (this.master) this.master.gain.value = m ? 0 : AUDIO.master;
    }
    // Core primitives -------------------------------------------------------
    tone(freq, dur, { type = "sine", gain = 0.2, slideTo = null, delay = 0 } = {}) {
      if (!this.#ensure() || this.muted) return;
      const t0 = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(1e-3, t0 + dur);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    }
    noise(dur, { gain = 0.15, freq = 1200, q = 1, delay = 0 } = {}) {
      if (!this.#ensure() || this.muted) return;
      const t0 = this.ctx.currentTime + delay;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = freq;
      f.Q.value = q;
      const g = this.ctx.createGain();
      g.gain.value = gain;
      src.connect(f);
      f.connect(g);
      g.connect(this.master);
      src.start(t0);
    }
    // Game sounds -----------------------------------------------------------
    plungerCharge(k) {
      this.tone(120 + 300 * k, 0.08, { type: "sawtooth", gain: 0.06 });
    }
    plungerRelease(power) {
      this.noise(0.12, { gain: 0.2, freq: 2400 });
      this.tone(340 * power + 90, 0.25, { type: "square", gain: 0.12, slideTo: 60 });
    }
    flipper() {
      this.tone(180, 0.05, { type: "square", gain: 0.08, slideTo: 140 });
    }
    bumperHit() {
      this.tone(880, 0.12, { type: "sine", gain: 0.22 });
      this.tone(220, 0.15, { type: "triangle", gain: 0.18 });
    }
    slingshot() {
      this.tone(520, 0.09, { type: "square", gain: 0.1, slideTo: 260 });
    }
    target(n) {
      this.tone(660 + n * 120, 0.14, { type: "triangle", gain: 0.16, delay: n * 0.05 });
    }
    loop() {
      this.tone(400, 0.3, { type: "sine", gain: 0.14, slideTo: 1300 });
    }
    bankClear() {
      [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.18, { type: "triangle", gain: 0.18, delay: i * 0.09 }));
    }
    multiplier(m) {
      this.tone(392, 0.4, { type: "sawtooth", gain: 0.1 });
      this.tone(392 * m, 0.5, { type: "sine", gain: 0.16, delay: 0.05 });
    }
    drain() {
      this.tone(220, 0.5, { type: "sine", gain: 0.2, slideTo: 50 });
      this.noise(0.3, { gain: 0.1, freq: 300 });
    }
    tilt() {
      this.tone(110, 0.3, { type: "square", gain: 0.2 });
      this.tone(110, 0.3, { type: "square", gain: 0.2, delay: 0.35 });
    }
    gameOver() {
      [784, 659, 523, 392].forEach((f, i) => this.tone(f, 0.3, { type: "triangle", gain: 0.16, delay: i * 0.18 }));
    }
  };

  // game/src/world.js
  var Ball = class {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      this.vx = 0;
      this.vy = 0;
      this.alive = true;
    }
  };
  var Rail = class {
    constructor(x1, y1, x2, y2, score = null, kind = null) {
      this.x1 = x1;
      this.y1 = y1;
      this.x2 = x2;
      this.y2 = y2;
      this.score = score;
      this.kind = kind;
      const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
      this.nx = -dy / len;
      this.ny = dx / len;
    }
  };
  var Bumper = class {
    constructor(x, y, lamp) {
      this.x = x;
      this.y = y;
      this.r = BUMPER_RADIUS;
      this.lamp = lamp;
      this.flash = 0;
    }
  };
  var Flipper = class {
    constructor(px, py, side) {
      this.px = px;
      this.py = py;
      this.side = side;
      this.angle = side * FLIPPER_REST_DEG * -1 * Math.PI / 180;
      this.target = this.angle;
      this.angVel = 0;
    }
    setPressed(p) {
      const deg = p ? FLIPPER_UP_DEG : FLIPPER_REST_DEG;
      this.target = this.side * deg * Math.PI / 180 * -1;
    }
    step(dt) {
      const prev = this.angle;
      const diff = this.target - this.angle;
      const max = FLIPPER_SPEED * Math.PI / 180 * dt;
      this.angle += Math.max(-max, Math.min(max, diff));
      this.angVel = (this.angle - prev) / dt;
    }
    tip() {
      return {
        x: this.px + Math.cos(this.angle) * FLIPPER_LENGTH * -this.side,
        y: this.py + Math.sin(this.angle) * FLIPPER_LENGTH
      };
    }
  };
  var World = class {
    constructor() {
      this.balls = [];
      this.rails = [];
      this.bumpers = [];
      this.flippers = [];
      this.events = [];
    }
    spawn(x, y) {
      this.balls.push(new Ball(x, y));
    }
    addRail(x1, y1, x2, y2, score = null, kind = null) {
      this.rails.push(new Rail(x1, y1, x2, y2, score, kind));
    }
    addBumper(x, y, lamp = 0) {
      this.bumpers.push(new Bumper(x, y, lamp));
    }
    addFlipper(px, py, side) {
      const f = new Flipper(px, py, side);
      this.flippers.push(f);
      return f;
    }
    step(dt, pressed) {
      for (const f of this.flippers) {
        f.setPressed(pressed[f === this.flippers[0] ? 0 : 1]);
        f.step(dt);
      }
      for (const b of this.balls) {
        if (!b.alive) continue;
        b.vy += GRAVITY * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vx *= TANGENT_DAMP;
        b.vy *= TANGENT_DAMP;
        this.#rails(b);
        this.#bumpers(b);
        this.#flippers(b);
        if (b.y > PLAY.bottom + 40) {
          b.alive = false;
          this.events.push({ type: "drain", x: b.x, y: PLAY.bottom });
        }
      }
      this.balls = this.balls.filter((b) => b.alive);
      for (const bp of this.bumpers) if (bp.flash > 0) bp.flash -= dt;
    }
    #rails(b) {
      for (const r of this.rails) {
        const abx = b.x - r.x1, aby = b.y - r.y1;
        const abx2 = r.x2 - r.x1, aby2 = r.y2 - r.y1;
        const t = Math.max(0, Math.min(1, (abx * abx2 + aby * aby2) / (abx2 * abx2 + aby2 * aby2)));
        const cx = r.x1 + abx2 * t, cy = r.y1 + aby2 * t;
        const dx = b.x - cx, dy = b.y - cy;
        const dist = Math.hypot(dx, dy);
        if (dist >= BALL_RADIUS || dist === 0) continue;
        const s = dx * r.nx + dy * r.ny >= 0 ? 1 : -1;
        const nx = r.nx * s, ny = r.ny * s;
        const push = BALL_RADIUS - dist;
        b.x += nx * push;
        b.y += ny * push;
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          b.vx -= (1 + RESTITUTION_WALL) * vn * nx;
          b.vy -= (1 + RESTITUTION_WALL) * vn * ny;
          if (r.score) this.events.push({ type: r.kind, points: r.score, x: b.x, y: b.y });
        }
      }
    }
    #bumpers(b) {
      for (const bp of this.bumpers) {
        const dx = b.x - bp.x, dy = b.y - bp.y;
        const dist = Math.hypot(dx, dy);
        if (dist >= bp.r + BALL_RADIUS || dist === 0) continue;
        const nx = dx / dist, ny = dy / dist;
        const push = bp.r + BALL_RADIUS - dist;
        b.x += nx * push;
        b.y += ny * push;
        const vn = b.vx * nx + b.vy * ny;
        if (vn < BUMPER_KICK) {
          b.vx += (BUMPER_KICK - vn) * nx;
          b.vy += (BUMPER_KICK - vn) * ny;
          bp.flash = 0.25;
          this.events.push({ type: "bumper", x: bp.x, y: bp.y });
        }
      }
    }
    #flippers(b) {
      for (const f of this.flippers) {
        const tx = f.px, ty = f.py;
        const tip = f.tip();
        const abx = b.x - tx, aby = b.y - ty;
        const abx2 = tip.x - tx, aby2 = tip.y - ty;
        const t = Math.max(0, Math.min(1, (abx * abx2 + aby * aby2) / (abx2 * abx2 + aby2 * aby2)));
        const cx = tx + abx2 * t, cy = ty + aby2 * t;
        const dx = b.x - cx, dy = b.y - cy;
        const dist = Math.hypot(dx, dy);
        if (dist >= BALL_RADIUS || dist === 0) continue;
        const nx = dx / dist, ny = dy / dist;
        const push = BALL_RADIUS - dist;
        b.x += nx * push;
        b.y += ny * push;
        const rx = cx - f.px, ry = cy - f.py;
        const svx = -f.angVel * ry, svy = f.angVel * rx;
        const vn = (b.vx - svx) * nx + (b.vy - svy) * ny;
        if (vn < 0) {
          b.vx -= (1 + RESTITUTION_FLIPPER) * vn * nx;
          b.vy -= (1 + RESTITUTION_FLIPPER) * vn * ny;
        }
      }
    }
  };

  // game/src/main.js
  var Game = class {
    constructor() {
      this.canvas = document.getElementById("table");
      this.ctx = this.canvas.getContext("2d");
      this.renderer = new Renderer(this.ctx);
      this.sfx = new Sfx();
      this.input = new Input();
      this.ui = { score: 0, ball: 1, ballsPerGame: BALLS_PER_GAME, combo: 1, message: "", multiballT: 0, muted: false };
      this.#buildTable();
      this.#newBall();
      this._prevPlunge = false;
      this.acc = 0;
      this.last = performance.now();
      this.t = 0;
      this.multiballT = 0;
      requestAnimationFrame((now) => this.#frame(now));
    }
    #buildTable() {
      const w = new World();
      const L = PLAY.left, R = PLAY.right, T = PLAY.top, B = PLAY.bottom;
      w.addRail(L, T, L, B - 150);
      w.addRail(R, T, R, B - 150);
      w.addRail(L, T, R, T);
      w.addRail(L, B - 150, L + 60, B);
      w.addRail(R - 90, T + 140, R - 90, B - 90);
      w.addRail(R - 90, B - 90, R, B - 90);
      w.addRail(L + 150, B - 170, L + 210, B - 240, SCORE.slingshot, "slingshot");
      w.addRail(R - 150, B - 170, R - 210, B - 240, SCORE.slingshot, "slingshot");
      const py = B - 60;
      w.addRail(L + 170, B - 40, L + 250, py - FLIPPER_LENGTH + 24);
      w.addRail(R - 170, B - 40, R - 250, py - FLIPPER_LENGTH + 24);
      w.addRail(R - 180, B - 420, R - 180, T + 60, SCORE.loop, "loop");
      w.addRail(L + 30, B - 240, L + 30, T + 40, SCORE.lock, "lock");
      this.bank = [0, 1, 2, 3, 4, 5];
      w.addBumper(480, 260, 0);
      w.addBumper(640, 220, 1);
      w.addBumper(800, 260, 2);
      w.addBumper(520, 380, 3);
      w.addBumper(760, 380, 4);
      w.addBumper(640, 470, 5);
      this.flipL = w.addFlipper(L + 250, py, -1);
      this.flipR = w.addFlipper(R - 250, py, 1);
      this.world = w;
    }
    #newBall() {
      this.plungerX = PLAY.right - 40;
      this.charge = 0;
      this.world.balls = [];
      this.tilts = 0;
      this.comboT = 0;
      this.world.spawn(this.plungerX, PLAY.bottom - 110);
      this.ui.message = "HOLD SPACE TO LAUNCH";
    }
    drainBall() {
      if (this.multiballT > 0 && this.world.balls.length > 1) {
        this.world.balls = this.world.balls.filter((b) => b.alive);
        return;
      }
      if (this.world.balls.length > 0) return;
      this.sfx.drain();
      this.ui.ball += 1;
      this.ui.combo = 1;
      if (this.ui.ball > BALLS_PER_GAME) {
        this.ui.message = `FINAL SCORE ${this.ui.score} - SPACE TO REPLAY`;
        this.sfx.gameOver();
        this.over = true;
        return;
      }
      this.#newBall();
    }
    #frame(now) {
      let dt = Math.min(0.05, (now - this.last) / 1e3);
      this.last = now;
      this.t += dt;
      this.acc += dt;
      if (!this.over) {
        if (this.input.plunge) {
          this.charge = Math.min(PLUNGER_MAX, this.charge + dt);
          this.ui.message = "";
        }
        if (this.input.launch) this.#launch();
        if (this.input.nudge) this.#nudge();
        if (this.input.mute) {
          this.ui.muted = !this.ui.muted;
          this.sfx.setMuted(this.ui.muted);
        }
        if (this.input.left && !this._prevL || this.input.right && !this._prevR) this.sfx.flipper();
        this._prevL = this.input.left;
        this._prevR = this.input.right;
        if (this.input.plunge && !this._prevPlunge) {
        }
        if (this.input.plunge) this.sfx.plungerCharge(this.charge / PLUNGER_MAX);
        this._prevPlunge = this.input.plunge;
        let steps = 0;
        while (this.acc >= STEP && steps < MAX_SUBSTEPS) {
          this.world.step(STEP, [this.input.left, this.input.right]);
          this.acc -= STEP;
          steps++;
        }
        if (steps === MAX_SUBSTEPS) this.acc = 0;
        for (const b of this.world.balls) {
          if (b.vy < 0 && b.y < PLAY.top + 140 && b.x > PLAY.right - 90) {
            b.x = PLAY.right - 150;
            b.y = PLAY.top + 170;
            b.vx = -320;
            b.vy = Math.max(b.vy, -220);
          }
        }
        if (this.multiballT > 0) {
          this.multiballT -= dt;
          this.ui.multiballT = this.multiballT;
          if (this.multiballT <= 0) {
            this.multiballT = 0;
            this.ui.multiballT = 0;
          }
        }
        this.#score();
        this.drainBall();
      } else if (this.input.launch) {
        this.ui.score = 0;
        this.ui.ball = 1;
        this.over = false;
        this.#newBall();
      }
      this.renderer.frame(this.world, this.ui, this.t, dt);
      this.input.consumeEdges();
      requestAnimationFrame((n) => this.#frame(n));
    }
    #launch() {
      const b = this.world.balls[0];
      if (!b || b.y < PLAY.bottom - 120) return;
      const k = this.charge / PLUNGER_MAX;
      b.vy = -(PLUNGER_SPEED * (0.75 + 0.25 * k));
      b.vx = -170 * (0.75 + 0.25 * k);
      this.sfx.plungerRelease(0.35 + 0.65 * k);
      this.charge = 0;
    }
    #nudge() {
      this.tilts += 1;
      if (this.tilts > TILT_LIMIT) {
        this.ui.message = "TILT";
        this.sfx.tilt();
        this.world.balls = [];
        this.drainBall();
        return;
      }
      for (const b of this.world.balls) {
        b.vx += (Math.random() - 0.5) * TILT_KICK;
        b.vy -= TILT_KICK * 0.6;
      }
    }
    #score() {
      for (const e of this.world.events) {
        if (e.type === "bumper") {
          const lamp = this.world.bumpers.find((bp) => bp.x === e.x && bp.y === e.y);
          this.sfx.bumperHit();
          this.renderer.kick(4);
          this.renderer.burst(e.x, e.y, 10, THEME.lampOn);
          this.#hit(lamp, SCORE.bumper);
        } else if (e.type === "loop") {
          this.sfx.loop();
          this.ui.score += e.points * this.ui.combo;
          this.renderer.burst(e.x, e.y, 14, THEME.glow);
        } else if (e.type === "lock") {
          this.ui.score += e.points * this.ui.combo;
          this.sfx.bankClear();
          this.renderer.burst(e.x, e.y, 24, THEME.port, 300);
          this.ui.message = `LOCK +${e.points * this.ui.combo}`;
        } else if (e.type === "slingshot") {
          this.sfx.slingshot();
          this.renderer.kick(3);
          this.ui.score += e.points * this.ui.combo;
        }
      }
      this.world.events = [];
      if (this.comboT > 0) {
        this.comboT -= STEP;
        if (this.comboT <= 0) this.ui.combo = 1;
      }
    }
    #hit(lamp, base) {
      if (lamp && !lamp.done) {
        lamp.done = true;
        this.ui.score += SCORE.target * this.ui.combo;
        this.sfx.target(this.bank.filter((i) => this.world.bumpers[i].done).length);
        this.comboT = COMBO_WINDOW;
        if (this.bank.every((i) => this.world.bumpers[i].done)) {
          this.ui.combo = Math.min(COMBO_MAX, this.ui.combo + 1);
          this.sfx.bankClear();
          this.sfx.multiplier(this.ui.combo);
          this.renderer.kick(8);
          this.renderer.burst(640, 340, 40, THEME.glow, 320);
          for (const i of this.bank) this.world.bumpers[i].done = false;
          this.ui.message = "BANK CLEAR - MULT UP";
          if (this.world.balls.length === 1) {
            this.world.spawn(this.plungerX, PLAY.bottom - 110);
            this.multiballT = MULTIBALL_DURATION;
          }
        }
      } else {
        this.ui.score += base * this.ui.combo;
      }
    }
  };
  var __game = new Game();
  if (typeof window !== "undefined") window.__game = __game;
})();
