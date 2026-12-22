// Keyboard + mouse input. Keys are tracked as held-state for driving and as
// one-shot presses for menus/items; mouse clicks are reported in canvas
// coordinates (1280x480 logical space) for the menu buttons.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.held = new Set();
    this.pressed = new Set();
    this.clicks = [];
    this.anyGesture = false;

    window.addEventListener('keydown', (e) => {
      const key = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
      if (!this.held.has(key)) this.pressed.add(key);
      this.held.add(key);
      this.anyGesture = true;
    });
    window.addEventListener('keyup', (e) => {
      this.held.delete(e.key.toLowerCase());
    });
    window.addEventListener('blur', () => this.held.clear());
    canvas.addEventListener('pointerdown', (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 1280;
      const y = ((e.clientY - rect.top) / rect.height) * 480;
      this.clicks.push({ x, y });
      this.anyGesture = true;
    });
  }

  down(...keys) { return keys.some((k) => this.held.has(k)); }
  wasPressed(...keys) { return keys.some((k) => this.pressed.has(k)); }

  takeClicks() {
    const clicks = this.clicks;
    this.clicks = [];
    return clicks;
  }

  endFrame() { this.pressed.clear(); }

  // Driving axes in [-1, 1].
  get steer() {
    return (this.down('arrowright', 'd') ? 1 : 0) - (this.down('arrowleft', 'a') ? 1 : 0);
  }
  get throttle() { return this.down('arrowup', 'w') ? 1 : 0; }
  get brake() { return this.down('arrowdown', 's') ? 1 : 0; }
  get drift() { return this.down('shift'); }
}

export function hitBox(click, box) {
  return box && click.x >= box.x && click.x <= box.x + box.w &&
    click.y >= box.y && click.y <= box.y + box.h;
}
