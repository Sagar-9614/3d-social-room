export class Controls {
  constructor(joystickEl) {
    this.keys = {};
    this.joystick = { x: 0, z: 0, active: false };
    this.joystickEl = joystickEl;
    this.knob = joystickEl ? joystickEl.querySelector('.knob') : null;

    window.addEventListener('keydown', e => {
      this.keys[e.key.toLowerCase()] = true;
      // prevent scroll
      if (['arrowup','arrowdown','arrowleft','arrowright',' '].includes(e.key.toLowerCase())) e.preventDefault();
    });
    window.addEventListener('keyup', e => { this.keys[e.key.toLowerCase()] = false; });

    if (joystickEl) this.setupJoystick();
  }

  setupJoystick() {
    const el = this.joystickEl;
    const knob = this.knob;
    const radius = 50;
    let active = false;
    const setFromTouch = (clientX, clientY) => {
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > radius) { dx = dx / dist * radius; dy = dy / dist * radius; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      // map to x,z (screen y -> z)
      this.joystick.x = dx / radius;
      this.joystick.z = dy / radius;
    };
    const reset = () => {
      knob.style.transform = 'translate(0px,0px)';
      this.joystick.x = 0; this.joystick.z = 0; active = false;
    };
    el.addEventListener('touchstart', e => {
      active = true;
      const t = e.touches[0];
      setFromTouch(t.clientX, t.clientY);
      e.preventDefault();
    }, { passive: false });
    el.addEventListener('touchmove', e => {
      if (!active) return;
      const t = e.touches[0];
      setFromTouch(t.clientX, t.clientY);
      e.preventDefault();
    }, { passive: false });
    el.addEventListener('touchend', reset);
    el.addEventListener('touchcancel', reset);
  }

  getMovement() {
    let x = 0, z = 0;
    if (this.keys['w'] || this.keys['arrowup']) z -= 1;
    if (this.keys['s'] || this.keys['arrowdown']) z += 1;
    if (this.keys['a'] || this.keys['arrowleft']) x -= 1;
    if (this.keys['d'] || this.keys['arrowright']) x += 1;
    // joystick
    x += this.joystick.x;
    z += this.joystick.z;
    const len = Math.hypot(x, z);
    if (len > 1) { x /= len; z /= len; }
    return { x, z };
  }
}
