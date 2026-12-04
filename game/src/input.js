// Keyboard and mouse: held keys for flying, presses for one-shot commands, and the cursor and
// buttons for scanning and charting.

const held = new Set();
const pressed = new Set();
export const mouse = { x: 0, y: 0, down: false, clicked: false, wheel: 0 };

const FLIGHT_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab']);

export function listen(canvas) {
  addEventListener('keydown', (event) => {
    if (FLIGHT_KEYS.has(event.code)) event.preventDefault();
    if (!held.has(event.code)) pressed.add(event.code);
    held.add(event.code);
  });
  addEventListener('keyup', (event) => held.delete(event.code));
  addEventListener('blur', () => held.clear());
  canvas.addEventListener('mousemove', (event) => {
    mouse.x = event.clientX;
    mouse.y = event.clientY;
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button === 0) {
      mouse.down = true;
      mouse.clicked = true;
    }
  });
  addEventListener('mouseup', (event) => {
    if (event.button === 0) mouse.down = false;
  });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    mouse.wheel += Math.sign(event.deltaY);
  }, { passive: false });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}

/** The flight controls held this step. */
export function flightControls() {
  return {
    forward: held.has('KeyW') || held.has('ArrowUp'),
    back: held.has('KeyS') || held.has('ArrowDown'),
    left: held.has('KeyA') || held.has('ArrowLeft') ? 1 : 0,
    right: held.has('KeyD') || held.has('ArrowRight') ? 1 : 0,
    boost: held.has('ShiftLeft') || held.has('ShiftRight'),
    recall: held.has('KeyR'),
  };
}

/** True once per press of `code`. */
export function wasPressed(code) {
  return pressed.has(code);
}

/** Forgets this frame's presses, click and wheel. */
export function endFrame() {
  pressed.clear();
  mouse.clicked = false;
  mouse.wheel = 0;
}
