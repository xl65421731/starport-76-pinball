// Starport 76 Pinball - physics world.
// Circle-vs-segment and circle-vs-circle resolution with restitution,
// tangential damping, and flipper momentum transfer. Fixed substeps are
// driven by main.js; this module is pure state, no rendering.
import {
  BALL_RADIUS,
  GRAVITY,
  RESTITUTION_WALL,
  RESTITUTION_BUMPER,
  RESTITUTION_FLIPPER,
  TANGENT_DAMP,
  BUMPER_KICK,
  BUMPER_RADIUS,
  FLIPPER_LENGTH,
  FLIPPER_SPEED,
  PLAY,
  FLIPPER_REST_DEG,
  FLIPPER_UP_DEG,
} from './config.js';

export class Ball {
  constructor(x, y) { this.x = x; this.y = y; this.vx = 0; this.vy = 0; this.alive = true; }
}

// A rail is a segment (x1,y1)-(x2,y2) with one-sided normals ignored:
// resolution pushes the ball out along the surface normal it is on.
export class Rail {
  constructor(x1, y1, x2, y2, score = null, kind = null) {
    this.x1 = x1; this.y1 = y1; this.x2 = x2; this.y2 = y2; this.score = score; this.kind = kind;
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
    this.nx = -dy / len; this.ny = dx / len; // unit normal
  }
}

export class Bumper {
  constructor(x, y, lamp) { this.x = x; this.y = y; this.r = BUMPER_RADIUS; this.lamp = lamp; this.flash = 0; }
}

// Flipper pivots at (px,py), swings from REST to UP degrees when active.
export class Flipper {
  constructor(px, py, side) { // side: 1 = right flipper, -1 = left
    this.px = px; this.py = py; this.side = side;
    this.angle = side * FLIPPER_REST_DEG * -1 * Math.PI / 180; // radians
    this.target = this.angle;
    this.angVel = 0;
  }
  setPressed(p) { // called each step
    const deg = p ? FLIPPER_UP_DEG : FLIPPER_REST_DEG;
    // left flipper mirrors right: rest -32 means tip below pivot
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
    return { x: this.px + Math.cos(this.angle) * FLIPPER_LENGTH * -this.side,
             y: this.py + Math.sin(this.angle) * FLIPPER_LENGTH };
  }
}

export class World {
  constructor() {
    this.balls = [];
    this.rails = [];
    this.bumpers = [];
    this.flippers = [];
    this.events = [];   // {type, points, x, y} consumed by main.js each frame
  }
  spawn(x, y) { this.balls.push(new Ball(x, y)); }
  addRail(x1, y1, x2, y2, score = null, kind = null) { this.rails.push(new Rail(x1, y1, x2, y2, score, kind)); }
  addBumper(x, y, lamp = 0) { this.bumpers.push(new Bumper(x, y, lamp)); }
  addFlipper(px, py, side) { const f = new Flipper(px, py, side); this.flippers.push(f); return f; }

  step(dt, pressed) {
    for (const f of this.flippers) { f.setPressed(pressed[f === this.flippers[0] ? 0 : 1]); f.step(dt); }
    for (const b of this.balls) {
      if (!b.alive) continue;
      b.vy += GRAVITY * dt;
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.vx *= TANGENT_DAMP; b.vy *= TANGENT_DAMP;
      this.#rails(b); this.#bumpers(b); this.#flippers(b);
      if (b.y > PLAY.bottom + 40) { b.alive = false; this.events.push({ type: 'drain', x: b.x, y: PLAY.bottom }); }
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
      // normal sign: whichever side the ball is on
      const s = (dx * r.nx + dy * r.ny) >= 0 ? 1 : -1;
      const nx = r.nx * s, ny = r.ny * s;
      const push = BALL_RADIUS - dist;
      b.x += nx * push; b.y += ny * push;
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
      b.x += nx * push; b.y += ny * push;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < BUMPER_KICK) {
        b.vx += (BUMPER_KICK - vn) * nx;
        b.vy += (BUMPER_KICK - vn) * ny;
        bp.flash = 0.25;
        this.events.push({ type: 'bumper', x: bp.x, y: bp.y });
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
      b.x += nx * push; b.y += ny * push;
      // surface velocity at contact point from flipper angular velocity
      const rx = cx - f.px, ry = cy - f.py;
      const svx = -f.angVel * ry, svy = f.angVel * rx;
      const vn = (b.vx - svx) * nx + (b.vy - svy) * ny;
      if (vn < 0) {
        b.vx -= (1 + RESTITUTION_FLIPPER) * vn * nx;
        b.vy -= (1 + RESTITUTION_FLIPPER) * vn * ny;
      }
    }
  }
}
