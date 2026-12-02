// Keyboard, mouse and touch input, read as one frame's worth of actions.
// The world never sees a key code: it gets a direction (-1, 0, 1) and a set
// of action bits, so the same input drives the real game and the autopilot.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_ATTUNE = 4;
export const ACTION_RESTART = 8;
export const ACTION_MUTE = 16;

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  ' ': ACTION_ATTUNE,
  Spacebar: ACTION_ATTUNE,
  p: ACTION_PAUSE,
  P: ACTION_PAUSE,
  r: ACTION_RESTART,
  R: ACTION_RESTART,
  m: ACTION_MUTE,
  M: ACTION_MUTE,
};

export function createInput(canvas) {
  const held = new Set();
  let queued = 0;
  /** The mouse x in canvas pixels, or null when the mouse never moved. */
  let mouseX = null;
  /** True while the pointer is down (touch drag moves the crucible). */
  let pointerDown = false;

  function keyDown(event) {
    if (event.repeat) return;
    held.add(event.key);
    const action = KEY_ACTIONS[event.key];
    if (action !== undefined) {
      queued |= action;
      event.preventDefault();
    }
  }

  function keyUp(event) {
    held.delete(event.key);
  }

  function pointerMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
  }

  function pointerPress(event) {
    pointerMove(event);
    pointerDown = true;
    // A click during play attunes; on the title / game-over screens it confirms.
    queued |= ACTION_ATTUNE | ACTION_CONFIRM;
    event.preventDefault();
  }

  function pointerRelease() {
    pointerDown = false;
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  canvas.addEventListener('pointermove', pointerMove);
  canvas.addEventListener('pointerdown', pointerPress);
  window.addEventListener('pointerup', pointerRelease);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  /** -1, 0 or 1 from the held arrow / A D keys. */
  function direction() {
    const left = held.has('ArrowLeft') || held.has('a') || held.has('A');
    const right = held.has('ArrowRight') || held.has('d') || held.has('D');
    if (left && !right) return -1;
    if (right && !left) return 1;
    return 0;
  }

  /** Take this frame's queued actions and clear them. */
  function takeActions() {
    const actions = queued;
    queued = 0;
    return actions;
  }

  /**
   * Where the crucible should be from the mouse alone, in field coordinates,
   * or null when the mouse has not moved (keyboard-only play).
   */
  function mouseTarget(fieldWidth, playerWidth) {
    if (mouseX === null) return null;
    const scale = fieldWidth / canvas.width;
    return Math.min(fieldWidth - playerWidth, Math.max(0, mouseX * scale - playerWidth / 2));
  }

  return { direction, takeActions, mouseTarget };
}
