// Keyboard and mouse input. Keys are read as a live set each frame; "pressed"
// actions (confirm, pause, restart, mute) fire once per key-down.

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_MUTE = 'mute';

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  ' ': ACTION_CONFIRM,
  p: ACTION_PAUSE,
  P: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  r: ACTION_RESTART,
  R: ACTION_RESTART,
  m: ACTION_MUTE,
  M: ACTION_MUTE,
};

export function createInput(canvas) {
  const down = new Set();
  const pressed = new Set();
  let mouse = { x: 0, y: 0, clicked: false };

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      down.add(e.key);
      const action = KEY_ACTIONS[e.key];
      if (action) pressed.add(action);
    }
  }
  function onKeyUp(e) {
    down.delete(e.key);
  }
  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
  }
  function onMouseDown(e) {
    onMouseMove(e);
    mouse.clicked = true;
    pressed.add(ACTION_CONFIRM);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    /** Held driving keys: { up, down, left, right, brake }. */
    drive() {
      return {
        up: down.has('ArrowUp') || down.has('w') || down.has('W'),
        down: down.has('ArrowDown') || down.has('s') || down.has('S'),
        left: down.has('ArrowLeft') || down.has('a') || down.has('A'),
        right: down.has('ArrowRight') || down.has('d') || down.has('D'),
        brake: down.has(' '),
      };
    },
    mouse() {
      return mouse;
    },
    /** One-shot actions pressed since the last frame; call once per frame. */
    takePressed() {
      const out = new Set(pressed);
      pressed.clear();
      mouse.clicked = false;
      return out;
    },
  };
}
