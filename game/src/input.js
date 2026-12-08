// Harbor Soccer — keyboard and mouse: movement, pass, charged shot, sprint.
// The input layer only records intent; main.js turns it into actions.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0, down: false, clicked: null },
    shotCharge: 0, // 0..1 while Space is held
    shotCharging: false,
    consumeClick: false,
    anyKey: false,
  };

  const keyFor = (e) => e.key.length === 1 ? e.key.toLowerCase() : e.key;

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    input.keys.add(keyFor(e));
    input.anyKey = true;
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(keyFor(e));
  });
  window.addEventListener('blur', () => input.keys.clear());

  const toGame = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  canvas.addEventListener('mousemove', (e) => {
    const p = toGame(e.clientX, e.clientY);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toGame(e.clientX, e.clientY);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;
    input.mouse.clicked = { x: p.x, y: p.y };
    input.consumeClick = true;
  });
  window.addEventListener('mouseup', () => {
    input.mouse.down = false;
  });

  return input;
}

/** The movement vector from WASD or the arrow keys, normalised. */
export function moveVector(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('a') || input.keys.has('ArrowLeft')) x -= 1;
  if (input.keys.has('d') || input.keys.has('ArrowRight')) x += 1;
  if (input.keys.has('w') || input.keys.has('ArrowUp')) y -= 1;
  if (input.keys.has('s') || input.keys.has('ArrowDown')) y += 1;
  const len = Math.hypot(x, y);
  if (len > 0) {
    x /= len;
    y /= len;
  }
  return { x, y, active: len > 0 };
}

export function wantsSprint(input) {
  return input.keys.has('Shift');
}

export function pressed(input, ...names) {
  return names.some((n) => input.keys.has(n));
}

/** A mouse click this frame, consumed once by the caller. */
export function takeClick(input) {
  if (!input.consumeClick || !input.mouse.clicked) return null;
  input.consumeClick = false;
  const click = input.mouse.clicked;
  input.mouse.clicked = null;
  return click;
}
