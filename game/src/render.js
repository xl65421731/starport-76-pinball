// Starport 76 Pinball - Canvas 2D renderer.
// Draws the deck, rails, lamp banks, bumpers, flippers, balls and HUD,
// plus screen shake and spark particles driven by game events.
// Pure read of world state and game feedback state; no physics here.
import { FIELD, PLAY, THEME, BALL_RADIUS } from './config.js';

export class Renderer {
  constructor(ctx) {
    this.ctx = ctx;
    this.stars = this.#seedStars();
    this.shake = 0;          // decaying shake amplitude, px
    this.sparks = [];        // {x,y,vx,vy,life,max,color}
  }
  #seedStars() {
    const stars = [];
    for (let i = 0; i < 90; i++) {
      stars.push({ x: Math.random() * FIELD.width, y: Math.random() * FIELD.height,
                   r: Math.random() * 1.4 + 0.4, p: Math.random() * 6.28 });
    }
    return stars;
  }
  // Feedback API ----------------------------------------------------------
  kick(amount) { this.shake = Math.min(14, this.shake + amount); }
  burst(x, y, n, color, speed = 220) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.2832, v = speed * (0.4 + Math.random() * 0.8);
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
                         life: 0.5 + Math.random() * 0.3, max: 0.8, color });
    }
    if (this.sparks.length > 400) this.sparks.splice(0, this.sparks.length - 400);
  }
  #stepFeedback(dt) {
    this.shake *= Math.pow(0.001, dt);
    if (this.shake < 0.3) this.shake = 0;
    for (const s of this.sparks) {
      s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 900 * dt;
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);
  }
  frame(world, ui, t, dt) {
    this.#stepFeedback(dt);
    const c = this.ctx;
    c.save();
    if (this.shake > 0) c.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    c.fillStyle = THEME.bg; c.fillRect(-20, -20, FIELD.width + 40, FIELD.height + 40);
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
      c.beginPath(); c.arc(s.x, s.y, s.r, 0, 6.2832); c.fill();
    }
  }
  #deck() {
    const c = this.ctx;
    c.fillStyle = THEME.deck;
    c.fillRect(PLAY.left, PLAY.top, PLAY.right - PLAY.left, PLAY.bottom - PLAY.top);
    c.strokeStyle = THEME.rail; c.lineWidth = 8;
    c.strokeRect(PLAY.left, PLAY.top, PLAY.right - PLAY.left, PLAY.bottom - PLAY.top);
  }
  #rails(world) {
    const c = this.ctx;
    c.strokeStyle = THEME.rail; c.lineWidth = 6; c.lineCap = 'round';
    for (const r of world.rails) {
      c.beginPath(); c.moveTo(r.x1, r.y1); c.lineTo(r.x2, r.y2); c.stroke();
    }
  }
  #bumpers(world, t) {
    const c = this.ctx;
    for (const bp of world.bumpers) {
      c.fillStyle = bp.flash > 0 ? THEME.lampOn : (bp.done ? THEME.lampOn : THEME.lamp);
      c.beginPath(); c.arc(bp.x, bp.y, bp.r, 0, 6.2832); c.fill();
      c.strokeStyle = THEME.glow; c.lineWidth = 3;
      c.beginPath(); c.arc(bp.x, bp.y, bp.r + 6 + 2 * Math.sin(t * 4 + bp.x), 0, 6.2832); c.stroke();
    }
  }
  #flippers(world) {
    const c = this.ctx;
    for (const f of world.flippers) {
      const tip = f.tip();
      c.strokeStyle = THEME.flipper; c.lineWidth = 12; c.lineCap = 'round';
      c.beginPath(); c.moveTo(f.px, f.py); c.lineTo(tip.x, tip.y); c.stroke();
    }
  }
  #balls(world) {
    const c = this.ctx;
    for (const b of world.balls) {
      c.fillStyle = THEME.ball;
      c.beginPath(); c.arc(b.x, b.y, BALL_RADIUS, 0, 6.2832); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.7)';
      c.beginPath(); c.arc(b.x - 3, b.y - 3, 3, 0, 6.2832); c.fill();
    }
  }
  #sparks() {
    const c = this.ctx;
    for (const s of this.sparks) {
      c.globalAlpha = Math.max(0, s.life / s.max);
      c.fillStyle = s.color;
      c.beginPath(); c.arc(s.x, s.y, 2.5, 0, 6.2832); c.fill();
    }
    c.globalAlpha = 1;
  }
  #hud(ui) {
    const c = this.ctx;
    c.fillStyle = THEME.text; c.font = '16px monospace';
    c.fillText('STARPORT 76', 20, 40);
    c.fillStyle = THEME.score; c.font = 'bold 28px monospace';
    c.fillText(String(ui.score).padStart(9, '0'), 20, 78);
    c.font = '14px monospace';
    c.fillStyle = THEME.text;
    c.fillText(`BALL ${ui.ball}/${ui.ballsPerGame}`, 20, 108);
    c.fillText(`MULT x${ui.combo}`, 20, 130);
    c.fillText(ui.muted ? 'M sound: off' : 'M sound: on', 20, 152);
    c.fillText('Z /   flip', 20, FIELD.height - 40);
    c.fillText('SPACE  launch', 20, FIELD.height - 20);
    if (ui.message) {
      c.fillStyle = THEME.port; c.font = 'bold 20px monospace';
      c.fillText(ui.message, FIELD.width / 2 - 120, FIELD.height / 2);
    }
  }
}
