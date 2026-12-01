// Emberfall: keyboard and mouse input.
// One clear job: turn browser events into a small state the game reads each tick.

const Input = {
  keys: {},
  pressedSet: {}, // keydown latch: a quick tap between frames is not lost
  mouseX: VIEW_W / 2,
  mouseY: VIEW_H / 2,
  mouseDown: false,
  clicked: false, // consumed by the game once per press
  wheelDelta: 0,
  anyKey: false,

  init(canvas) {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      Input.keys[e.code] = true;
      Input.pressedSet[e.code] = true;
      Input.anyKey = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => { Input.keys[e.code] = false; });
    window.addEventListener('blur', () => { Input.keys = {}; Input.mouseDown = false; });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      Input.mouseX = (e.clientX - r.left) * (VIEW_W / r.width);
      Input.mouseY = (e.clientY - r.top) * (VIEW_H / r.height);
    });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      Input.mouseDown = true;
      Input.clicked = true;
      AudioSys.unlock();
    });
    window.addEventListener('mouseup', (e) => { if (e.button === 0) Input.mouseDown = false; });
    canvas.addEventListener('wheel', (e) => { Input.wheelDelta += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  },

  down(code) { return !!Input.keys[code]; },

  pressed(code) {
    if (Input.pressedSet[code]) { delete Input.pressedSet[code]; return true; }
    return false;
  },

  moveVector() {
    let x = 0, y = 0;
    if (Input.keys['KeyA'] || Input.keys['ArrowLeft']) x -= 1;
    if (Input.keys['KeyD'] || Input.keys['ArrowRight']) x += 1;
    if (Input.keys['KeyW'] || Input.keys['ArrowUp']) y -= 1;
    if (Input.keys['KeyS'] || Input.keys['ArrowDown']) y += 1;
    if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    return { x, y };
  },

  consumeClick() {
    const c = Input.clicked;
    Input.clicked = false;
    return c;
  },

  consumeWheel() {
    const w = Input.wheelDelta;
    Input.wheelDelta = 0;
    return w;
  },
};
