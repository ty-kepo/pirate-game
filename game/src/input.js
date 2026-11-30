// Keyboard and mouse input: arrows/WASD steer and trim the sail, Space fires a
// broadside toward the mouse, X throws cargo overboard, P pauses, M mutes and R
// restarts. The mouse position is kept in canvas pixels so the cannon arc can
// follow the cursor.
export const ACTION_FIRE = 'fire';
export const ACTION_JETTISON = 'jettison';
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_MUTE = 'mute';
export const ACTION_RESTART = 'restart';

const KEY_ACTIONS = {
  Space: ACTION_FIRE,
  KeyX: ACTION_JETTISON,
  Enter: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyM: ACTION_MUTE,
  KeyR: ACTION_RESTART,
};

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 640, y: 360, down: false, movedAt: 0, inside: false };

  function onKeyDown(event) {
    if (event.repeat) return;
    keys.add(event.code);
    const action = KEY_ACTIONS[event.code];
    if (action) {
      pressed.add(action);
      event.preventDefault();
    }
    if (event.code === 'ArrowUp' || event.code === 'ArrowDown' || event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    mouse.movedAt = performance.now();
    mouse.inside = true;
  }

  function onMouseDown(event) {
    onMouseMove(event);
    mouse.down = true;
    pressed.add(ACTION_FIRE);
  }

  function onMouseUp() {
    mouse.down = false;
  }

  function onBlur() {
    keys.clear();
    mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    mouse,
    /** -1 port, +1 starboard, from the arrow keys or A/D. */
    steer() {
      let value = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) value -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) value += 1;
      return value;
    },
    /** -1 lower the sail, +1 raise it, from the arrow keys or W/S. */
    sailTrim() {
      let value = 0;
      if (keys.has('ArrowUp') || keys.has('KeyW')) value += 1;
      if (keys.has('ArrowDown') || keys.has('KeyS')) value -= 1;
      return value;
    },
    /** True while Space or the mouse button is held. */
    firing() {
      return keys.has('Space') || mouse.down;
    },
    /** One-shot actions pressed since the last call; each is reported once. */
    takePressed() {
      const out = [...pressed];
      pressed.clear();
      return out;
    },
  };
}
