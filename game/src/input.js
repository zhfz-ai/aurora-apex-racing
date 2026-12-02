// Keyboard + mouse + touch input. Mouse position steers gently, holding
// the mouse button boosts; on-screen touch zones mirror the pedals.

export class InputState {
  constructor(canvas, onAction) {
    this.keys = new Set();
    this.mouseSteer = 0;
    this.mouseBoost = false;
    this.touch = { left: false, right: false, gas: false, brake: false, drift: false };
    this.onAction = onAction;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.onAction(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    canvas.addEventListener('pointermove', (e) => {
      const rect = canvas.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouseSteer = Math.max(-1, Math.min(1, nx * 1.15));
      this.mouseX = (e.clientX - rect.left) / rect.width * 1280;
      this.mouseY = (e.clientY - rect.top) / rect.height * 720;
    });
    canvas.addEventListener('pointerdown', (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width * 1280;
      const y = (e.clientY - rect.top) / rect.height * 720;
      this.mouseBoost = true;
      this.onAction('PointerDown', x, y);
      if (e.pointerType === 'touch') this.setTouchZone(x, y, true);
    });
    const release = (e) => {
      this.mouseBoost = false;
      if (e.pointerType === 'touch') this.touch = { left: false, right: false, gas: false, brake: false, drift: false };
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
  }

  setTouchZone(x, y, on) {
    if (y > 520 && x < 170) this.touch.left = on;
    else if (y > 520 && x < 340) this.touch.right = on;
    else if (y > 520 && x > 1110) this.touch.gas = on;
    else if (y > 520 && x > 940) this.touch.brake = on;
    else if (y > 380 && x > 1110) this.touch.drift = on;
  }

  get steer() {
    let s = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA') || this.touch.left) s -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD') || this.touch.right) s += 1;
    if (s === 0 && this.mouseBoost) s = this.mouseSteer * 0.7;
    return s;
  }

  get gas() {
    return this.keys.has('ArrowUp') || this.keys.has('KeyW') || this.touch.gas;
  }

  get brake() {
    return this.keys.has('ArrowDown') || this.keys.has('KeyS') || this.touch.brake;
  }

  get drift() {
    return this.keys.has('Space') || this.touch.drift;
  }

  get boost() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('KeyF') || this.mouseBoost;
  }
}
