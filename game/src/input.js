// Starport 76 Pinball - keyboard input with edge detection.
// Left flipper: Z or ArrowLeft. Right flipper: / or ArrowRight.
// Plunger: hold Space, release to launch. Nudge: X.
export class Input {
  constructor() {
    this.left = false; this.right = false;
    this.plunge = false;          // held
    this.launch = false;          // edge: released this frame
    this.nudge = false;           // edge: pressed this frame
    this.mute = false;            // edge: M pressed this frame
    this._down = new Set();
    window.addEventListener('keydown', (e) => this.#key(e, true));
    window.addEventListener('keyup', (e) => this.#key(e, false));
  }
  #key(e, down) {
    const k = e.key;
    if (['ArrowLeft','ArrowRight',' ','z','/','x','Z','X'].includes(k)) e.preventDefault();
    const wasDown = this._down.has(k);
    if (down) { this._down.add(k); } else { this._down.delete(k); }
    const held = (k === 'z' || k === 'Z' || k === 'ArrowLeft');
    const right = (k === '/' || k === 'ArrowRight');
    const space = (k === ' ');
    if (held) this.left = down;
    if (right) this.right = down;
    if (space) {
      this.plunge = down;
      if (wasDown && !down) this.launch = true;  // release edge
    }
    if ((k === 'x' || k === 'X') && down && !wasDown) this.nudge = true;
    if ((k === 'm' || k === 'M') && down && !wasDown) this.mute = true;
  }
  // Called at end of each frame by the game loop.
  consumeEdges() { this.launch = false; this.nudge = false; this.mute = false; }
}
