// Keyboard and mouse: WASD or arrows to move, Space to pass or shoot, Shift to
// sprint, Tab to switch player, Enter to start, R to restart, P to pause. A
// mouse click passes toward the click point. Every action is read once per
// frame and then cleared, so holding a key never fires twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_SWITCH = 8;

/** Wire the listeners to the canvas and return the live input state. */
export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let click = null;

  function keyName(event) {
    const key = event.key.toLowerCase();
    if (key === ' ') return 'space';
    return key;
  }

  function onKeyDown(event) {
    const key = keyName(event);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key) || key === 'space') {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(key);
    if (key === 'enter' || key === ' ') actions |= ACTION_CONFIRM;
    if (key === 'p') actions |= ACTION_PAUSE;
    if (key === 'r') actions |= ACTION_RESTART;
    if (key === 'tab') {
      actions |= ACTION_SWITCH;
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    keys.delete(keyName(event));
  }

  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    click = {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function onBlur() {
    keys.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousedown', onMouseDown);

  /** The move vector from the keys held now, normalised to length 1 at most. */
  function direction() {
    let x = 0;
    let y = 0;
    if (keys.has('a') || keys.has('arrowleft')) x -= 1;
    if (keys.has('d') || keys.has('arrowright')) x += 1;
    if (keys.has('w') || keys.has('arrowup')) y -= 1;
    if (keys.has('s') || keys.has('arrowdown')) y += 1;
    const length = Math.hypot(x, y);
    if (length > 1) {
      x /= length;
      y /= length;
    }
    return { x, y };
  }

  /** True while Space is held: the shot charges until it is released. */
  function charging() {
    return keys.has('space');
  }

  /** True while Shift is held: the controlled player sprints. */
  function sprinting() {
    return keys.has('shift');
  }

  /** The actions fired since the last call, then cleared. */
  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  /** The last mouse click in canvas pixels, then cleared. */
  function takeClick() {
    const taken = click;
    click = null;
    return taken;
  }

  return { direction, charging, sprinting, takeActions, takeClick };
}
