// Keyboard and mouse state, kept separate from the game rules so the world can
// be stepped by tests and screenshot scenes with fake inputs instead.
// Re-exported so the loop can read the bindings without importing config.
export { KEYS } from './config.js';
import { KEYS } from './config.js';

export function makeInput() {
  return {
    held: new Set(),
    /** Codes pressed since the last frame; edge-triggered, so a quick tap
     *  between frames still counts. Cleared by the game loop after reading. */
    pressed: new Set(),
    /** Mouse position in canvas pixels, or null when the pointer never moved. */
    mouse: null,
    /** Canvas point of the latest click, consumed once by the game loop. */
    click: null,
    /** True while the pointer button is held down. */
    mouseDown: false,
  };
}

/** Attach listeners to `element`; returns a function that removes them again. */
export function attachInput(input, element) {
  const onKeyDown = (event) => {
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
    input.held.add(event.code);
    if (!event.repeat) input.pressed.add(event.code);
  };
  const onKeyUp = (event) => input.held.delete(event.code);
  const onBlur = () => {
    input.held.clear();
    input.pressed.clear();
  };
  const onMouseMove = (event) => {
    const rect = element.getBoundingClientRect();
    input.mouse = {
      x: ((event.clientX - rect.left) / rect.width) * element.width,
      y: ((event.clientY - rect.top) / rect.height) * element.height,
    };
  };
  const onMouseDown = (event) => {
    onMouseMove(event);
    input.mouseDown = true;
    input.click = input.mouse ? { x: input.mouse.x, y: input.mouse.y } : null;
  };
  const onMouseUp = () => {
    input.mouseDown = false;
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  element.addEventListener('mousemove', onMouseMove);
  element.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    element.removeEventListener('mousemove', onMouseMove);
    element.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
  };
}

/** -1, 0 or 1 for one axis, from the held keys of a binding. */
function axis(input, negative, positive) {
  const down = negative.some((code) => input.held.has(code)) ? -1 : 0;
  const up = positive.some((code) => input.held.has(code)) ? 1 : 0;
  return down + up;
}

/** Normalised movement vector the human player wants, from WASD / arrow keys. */
export function moveVector(input) {
  const x = axis(input, KEYS.left, KEYS.right);
  const y = axis(input, KEYS.up, KEYS.down);
  if (x === 0 && y === 0) return { x: 0, y: 0 };
  const length = Math.hypot(x, y);
  return { x: x / length, y: y / length };
}

export function wantsPassOrShoot(input) {
  return KEYS.passOrShoot.some((code) => input.held.has(code));
}

export function wantsShoot(input) {
  return KEYS.shoot.some((code) => input.held.has(code));
}

/** True when any of `codes` was pressed since the last frame; consumes it. */
export function takePressed(input, codes) {
  for (const code of codes) {
    if (input.pressed.has(code)) {
      input.pressed.delete(code);
      return true;
    }
  }
  return false;
}

/** Drop every pending press (used after the game consumes one). */
export function clearPressed(input, codes) {
  for (const code of codes) input.pressed.delete(code);
}

export function wantsSprint(input) {
  return KEYS.sprint.some((code) => input.held.has(code));
}

export function wantsStart(input) {
  return KEYS.start.some((code) => input.held.has(code));
}
