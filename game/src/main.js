// Starport 76 Pinball - game loop, table layout, scoring state machine.
// Fixed-timestep physics (config.STEP) with a render each animation frame.
import { Input } from './input.js';
import { Renderer } from './render.js';
import { Sfx } from './audio.js';
import { World } from './world.js';
import {
  PLAY, STEP, MAX_SUBSTEPS, BALL_RADIUS, PLUNGER_MAX, PLUNGER_SPEED,
  TILT_KICK, TILT_LIMIT, SCORE, COMBO_WINDOW, COMBO_MAX, BALLS_PER_GAME,
  FLIPPER_LENGTH, THEME, MULTIBALL_DURATION, LOCK_SCORE,
} from './config.js';

class Game {
  constructor() {
    this.canvas = document.getElementById('table');
    this.ctx = this.canvas.getContext('2d');
    this.renderer = new Renderer(this.ctx);
    this.sfx = new Sfx();
    this.input = new Input();
    this.ui = { score: 0, ball: 1, ballsPerGame: BALLS_PER_GAME, combo: 1, message: '', multiballT: 0, muted: false };
    this.#buildTable();
    this.#newBall();
    this._prevPlunge = false;
    this.acc = 0; this.last = performance.now(); this.t = 0;
    this.multiballT = 0;
    requestAnimationFrame((now) => this.#frame(now));
  }

  #buildTable() {
    const w = new World();
    const L = PLAY.left, R = PLAY.right, T = PLAY.top, B = PLAY.bottom;
    // outer rails: side walls angled into the drain
    w.addRail(L, T, L, B - 150);                    // left wall
    w.addRail(R, T, R, B - 150);                    // right wall
    w.addRail(L, T, R, T);                          // top
    w.addRail(L, B - 150, L + 60, B);               // left inlane guide
    // plunger lane: isolation wall (top gap lets the ball into the field),
    // floor to hold the ball for charging, replacing the old right guide
    w.addRail(R - 90, T + 140, R - 90, B - 90);     // lane isolation wall
    w.addRail(R - 90, B - 90, R, B - 90);           // lane floor
    // slingshots above the flippers (they score)
    w.addRail(L + 150, B - 170, L + 210, B - 240, SCORE.slingshot, 'slingshot');
    w.addRail(R - 150, B - 170, R - 210, B - 240, SCORE.slingshot, 'slingshot');
    // lane guides that funnel to the flipper pivots
    const py = B - 60;
    w.addRail(L + 170, B - 40, L + 250, py - FLIPPER_LENGTH + 24);
    w.addRail(R - 170, B - 40, R - 250, py - FLIPPER_LENGTH + 24);
    // loop ramp on the right: ball entering scores a loop
    w.addRail(R - 180, B - 420, R - 180, T + 60, SCORE.loop, 'loop'); // loop channel: lane wall to this rail
    // lock lane: the far end of the plunger lane pays the lock bonus
    w.addRail(L + 30, B - 240, L + 30, T + 40, SCORE.lock, 'lock');
    // bumper lamp bank: three rows, lamps clear to open multi-ball
    this.bank = [0, 1, 2, 3, 4, 5];
    w.addBumper(480, 260, 0); w.addBumper(640, 220, 1); w.addBumper(800, 260, 2);
    w.addBumper(520, 380, 3); w.addBumper(760, 380, 4);
    w.addBumper(640, 470, 5);
    // flippers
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
    this.ui.message = 'HOLD SPACE TO LAUNCH';
  }

  drainBall() {
    if (this.multiballT > 0 && this.world.balls.length > 1) { this.world.balls = this.world.balls.filter(b=>b.alive); return; }
    if (this.world.balls.length > 0) return;
    this.sfx.drain();
    this.ui.ball += 1; this.ui.combo = 1;
    if (this.ui.ball > BALLS_PER_GAME) {
      this.ui.message = `FINAL SCORE ${this.ui.score} - SPACE TO REPLAY`;
      this.sfx.gameOver();
      this.over = true;
      return;
    }
    this.#newBall();
  }

  #frame(now) {
    let dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now; this.t += dt; this.acc += dt;
    if (!this.over) {
      if (this.input.plunge) {
        this.charge = Math.min(PLUNGER_MAX, this.charge + dt);
        this.ui.message = '';
      }
      if (this.input.launch) this.#launch();
      if (this.input.nudge) this.#nudge();
      if (this.input.mute) { this.ui.muted = !this.ui.muted; this.sfx.setMuted(this.ui.muted); }
      if ((this.input.left && !this._prevL) || (this.input.right && !this._prevR)) this.sfx.flipper();
      this._prevL = this.input.left; this._prevR = this.input.right;
      if (this.input.plunge && !this._prevPlunge) { } // charge loop below
      if (this.input.plunge) this.sfx.plungerCharge(this.charge / PLUNGER_MAX);
      this._prevPlunge = this.input.plunge;
      let steps = 0;
      while (this.acc >= STEP && steps < MAX_SUBSTEPS) {
        this.world.step(STEP, [this.input.left, this.input.right]);
        this.acc -= STEP; steps++;
      }
      if (steps === MAX_SUBSTEPS) this.acc = 0;
      // lane exit guide: a ball rising past the lane-wall top is delivered
      // into the field (models the curved lane-exit rail of a real table)
      for (const b of this.world.balls) {
        if (b.vy < 0 && b.y < PLAY.top + 140 && b.x > PLAY.right - 90) {
          b.x = PLAY.right - 150; b.y = PLAY.top + 170;
          b.vx = -320; b.vy = Math.max(b.vy, -220);
        }
      }
      if (this.multiballT > 0) {
        this.multiballT -= dt; this.ui.multiballT = this.multiballT;
        if (this.multiballT <= 0) { this.multiballT = 0; this.ui.multiballT = 0; }
      }
      this.#score();
      this.drainBall();
    } else if (this.input.launch) { // R handling folded into space restart for now
      this.ui.score = 0; this.ui.ball = 1; this.over = false; this.#newBall();
    }
    this.renderer.frame(this.world, this.ui, this.t, dt);
    this.input.consumeEdges();
    requestAnimationFrame((n) => this.#frame(n));
  }

  #launch() {
    const b = this.world.balls[0];
    if (!b || b.y < PLAY.bottom - 120) return; // only from the lane
    const k = this.charge / PLUNGER_MAX;
    b.vy = -(PLUNGER_SPEED * (0.75 + 0.25 * k));
    b.vx = -170 * (0.75 + 0.25 * k);
    this.sfx.plungerRelease(0.35 + 0.65 * k);
    this.charge = 0;
  }

  #nudge() {
    this.tilts += 1;
    if (this.tilts > TILT_LIMIT) { this.ui.message = 'TILT'; this.sfx.tilt(); this.world.balls = []; this.drainBall(); return; }
    for (const b of this.world.balls) { b.vx += (Math.random() - 0.5) * TILT_KICK; b.vy -= TILT_KICK * 0.6; }
  }

  #score() {
    for (const e of this.world.events) {
      if (e.type === 'bumper') {
        const lamp = this.world.bumpers.find((bp) => bp.x === e.x && bp.y === e.y);
        this.sfx.bumperHit();
        this.renderer.kick(4);
        this.renderer.burst(e.x, e.y, 10, THEME.lampOn);
        this.#hit(lamp, SCORE.bumper);
      } else if (e.type === 'loop') {
        this.sfx.loop();
        this.ui.score += e.points * this.ui.combo;
        this.renderer.burst(e.x, e.y, 14, THEME.glow);
      } else if (e.type === 'lock') {
        this.ui.score += e.points * this.ui.combo;
        this.sfx.bankClear();
        this.renderer.burst(e.x, e.y, 24, THEME.port, 300);
        this.ui.message = `LOCK +${e.points * this.ui.combo}`;
      } else if (e.type === 'slingshot') {
        this.sfx.slingshot();
        this.renderer.kick(3);
        this.ui.score += e.points * this.ui.combo;
      }
    }
    this.world.events = [];
    if (this.comboT > 0) { this.comboT -= STEP; if (this.comboT <= 0) this.ui.combo = 1; }
  }

  #hit(lamp, base) {
    if (lamp && !lamp.done) {
      lamp.done = true;
      this.ui.score += SCORE.target * this.ui.combo;
      this.sfx.target(this.bank.filter((i) => this.world.bumpers[i].done).length);
      this.comboT = COMBO_WINDOW;
      if (this.bank.every((i) => this.world.bumpers[i].done)) {
        this.ui.combo = Math.min(COMBO_MAX, this.ui.combo + 1);
        this.sfx.bankClear(); this.sfx.multiplier(this.ui.combo);
        this.renderer.kick(8);
        this.renderer.burst(640, 340, 40, THEME.glow, 320);
        for (const i of this.bank) this.world.bumpers[i].done = false;
        this.ui.message = 'BANK CLEAR - MULT UP';
        if (this.world.balls.length === 1) {
          this.world.spawn(this.plungerX, PLAY.bottom - 110);
          this.multiballT = MULTIBALL_DURATION;
        }
      }
    } else {
      this.ui.score += base * this.ui.combo;
    }
  }
}

const __game = new Game();
if (typeof window !== 'undefined') window.__game = __game;
