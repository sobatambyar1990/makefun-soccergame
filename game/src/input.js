// Senja Cup — keyboard and pointer input, translated into the match's input
// shape ({ mx, my, sprint, pass, shoot }). Pointer positions are converted
// from screen pixels to logical stage pixels through the same scale main.js
// applies to #stage.
import { VIEW } from './config.js';

export function createInput(stageEl, callbacks) {
  const input = { mx: 0, my: 0, sprint: false, pass: false, shoot: false };
  const keys = new Set();

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
  };

  function recompute() {
    let mx = 0;
    let my = 0;
    if (keys.has('left')) mx -= 1;
    if (keys.has('right')) mx += 1;
    if (keys.has('up')) my -= 1;
    if (keys.has('down')) my += 1;
    input.mx = mx;
    input.my = my;
    input.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
  }

  function onKeyDown(e) {
    if (e.code === 'Space') {
      if (!e.repeat) input.shoot = true;
      e.preventDefault();
      return;
    }
    if (e.code === 'KeyX') {
      if (!e.repeat) input.pass = true;
      return;
    }
    if (e.code === 'KeyM') {
      if (!e.repeat) callbacks.onMute();
      return;
    }
    if (e.code === 'KeyR') {
      if (!e.repeat) callbacks.onRestart();
      return;
    }
    if (e.code === 'Enter') {
      if (!e.repeat) callbacks.onAdvance();
      return;
    }
    if (KEYMAP[e.code]) {
      keys.add(KEYMAP[e.code]);
      recompute();
      e.preventDefault();
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      keys.add(e.code);
      recompute();
    }
  }

  function onKeyUp(e) {
    if (KEYMAP[e.code]) {
      keys.delete(KEYMAP[e.code]);
      recompute();
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      keys.delete(e.code);
      recompute();
    }
  }

  function toLogical(e) {
    const rect = stageEl.getBoundingClientRect();
    const scale = rect.width / VIEW.w;
    return {
      x: (e.clientX - rect.left) / scale,
      y: (e.clientY - rect.top) / scale,
    };
  }

  function onPointerDown(e) {
    const { x, y } = toLogical(e);
    callbacks.onPitchClick(x, y);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  stageEl.addEventListener('pointerdown', onPointerDown);

  return {
    input,
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      stageEl.removeEventListener('pointerdown', onPointerDown);
    },
  };
}
