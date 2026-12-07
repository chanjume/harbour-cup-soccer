// Harbour Cup Soccer — keyboard and mouse input.
// One file, one job: turn raw key/mouse events into one clean control frame
// per tick (held movement, edge-triggered actions, mouse aim in canvas space).
export const ACTION_PASS = 1 << 0;
export const ACTION_SHOOT_PRESS = 1 << 1;
export const ACTION_SHOOT_RELEASE = 1 << 2;
export const ACTION_CONFIRM = 1 << 3;
export const ACTION_PAUSE = 1 << 4;
export const ACTION_CUP = 1 << 5;
export const ACTION_TEAM_NEXT = 1 << 6;
export const ACTION_TEAM_PREV = 1 << 7;
export const ACTION_TACTIC_1 = 1 << 8;
export const ACTION_TACTIC_2 = 1 << 9;
export const ACTION_TACTIC_3 = 1 << 10;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let mouseX = 640;
  let mouseY = 365;
  let clickX = null;
  let clickY = null;
  let shootHeld = false;

  function canvasPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * 1280,
      y: ((clientY - rect.top) / rect.height) * 720,
    };
  }

  function onKeyDown(event) {
    const code = event.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(code);
    if (code === 'KeyJ' || code === 'KeyX') actions |= ACTION_PASS;
    if (code === 'KeyK' || code === 'KeyZ') {
      actions |= ACTION_SHOOT_PRESS;
      shootHeld = true;
    }
    if (code === 'Enter' || code === 'Space') actions |= ACTION_CONFIRM;
    if (code === 'KeyP' || code === 'Escape') actions |= ACTION_PAUSE;
    if (code === 'KeyC') actions |= ACTION_CUP;
    if (code === 'Digit1') actions |= ACTION_TACTIC_1;
    if (code === 'Digit2') actions |= ACTION_TACTIC_2;
    if (code === 'Digit3') actions |= ACTION_TACTIC_3;
    if (code === 'ArrowDown') actions |= ACTION_TEAM_NEXT;
    if (code === 'ArrowUp') actions |= ACTION_TEAM_PREV;
  }

  function onKeyUp(event) {
    keys.delete(event.code);
    if (event.code === 'KeyK' || event.code === 'KeyZ') {
      actions |= ACTION_SHOOT_RELEASE;
      shootHeld = false;
    }
  }

  function onMouseMove(event) {
    const p = canvasPoint(event.clientX, event.clientY);
    mouseX = p.x;
    mouseY = p.y;
  }

  function onMouseDown(event) {
    const p = canvasPoint(event.clientX, event.clientY);
    mouseX = p.x;
    mouseY = p.y;
    clickX = p.x;
    clickY = p.y;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  function direction() {
    let x = 0;
    let y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return { x, y };
  }

  return {
    direction,
    sprintHeld() {
      return keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyL');
    },
    shootHeld() {
      return shootHeld;
    },
    mouse() {
      return { x: mouseX, y: mouseY };
    },
    // One-shot actions since the last call; also returns a queued mouse click.
    takeActions() {
      const taken = actions;
      actions = 0;
      const click = clickX === null ? null : { x: clickX, y: clickY };
      clickX = null;
      clickY = null;
      return { actions: taken, click };
    },
  };
}
