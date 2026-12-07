// Senja Cup — Kampung Football: keyboard and pointer input, kept separate
// from the match logic so the same match can be driven by a human, by the
// play-test harness, or by the ?shot= presets. All coordinates are in the
// game's own 1280x800 space; the stage scales with a CSS transform, so
// pointer positions are un-scaled back through the stage's bounding box.

import { VIEW } from './config.js';

export class Input {
  constructor() {
    this.keys = new Set();
    this.moveX = 0; // -1..1, from WASD / arrow keys
    this.moveY = 0;
    this.sprint = false;
    this.passPressed = false; // edge-triggered: true for one frame
    this.shootPressed = false; // edge-triggered: true for one frame
    this.click = null; // {x, y} in game space, consumed by main.js
    this.onKey = null; // (code) => void, for M / R shortcuts
  }

  attach(canvas) {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'KeyX') this.passPressed = true;
      if (e.code === 'Space') this.shootPressed = true;
      if (this.onKey) this.onKey(e.code);
      this.recompute();
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      this.recompute();
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.recompute();
    });
    canvas.addEventListener('pointerdown', (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * VIEW.width;
      const y = ((e.clientY - rect.top) / rect.height) * VIEW.height;
      this.click = { x, y };
    });
  }

  recompute() {
    const k = this.keys;
    const left = k.has('KeyA') || k.has('ArrowLeft');
    const right = k.has('KeyD') || k.has('ArrowRight');
    const up = k.has('KeyW') || k.has('ArrowUp');
    const down = k.has('KeyS') || k.has('ArrowDown');
    this.moveX = (right ? 1 : 0) - (left ? 1 : 0);
    this.moveY = (down ? 1 : 0) - (up ? 1 : 0);
    if (this.moveX !== 0 && this.moveY !== 0) {
      const inv = 1 / Math.SQRT2;
      this.moveX *= inv;
      this.moveY *= inv;
    }
    this.sprint = k.has('ShiftLeft') || k.has('ShiftRight');
  }

  // Edge-triggered buttons are consumed once per frame by the world step.
  consumeActions() {
    const out = { pass: this.passPressed, shoot: this.shootPressed };
    this.passPressed = false;
    this.shootPressed = false;
    return out;
  }

  // A synthetic input for the headless play-test: same shape, no DOM.
  static synthetic(moveX = 0, moveY = 0, sprint = false, pass = false, shoot = false) {
    const input = new Input();
    input.moveX = moveX;
    input.moveY = moveY;
    input.sprint = sprint;
    input.passPressed = pass;
    input.shootPressed = shoot;
    return input;
  }
}
