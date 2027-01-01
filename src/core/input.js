// Unified input: keyboard + mouse and any standard-mapped gamepad feed the same actions.
import { clamp } from './math.js';

const KEYS = {
  KeyE: 'gather', KeyF: 'gather', Space: 'dodge', KeyQ: 'recenter', KeyR: 'recenter', KeyC: 'walk', Tab: 'pouch', KeyI: 'pouch', KeyM: 'map', Escape: 'pause', KeyP: 'pause', KeyH: 'hints',
  Enter: 'confirm', Backspace: 'back', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
};
const MENU_KEYS = { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', Space: 'confirm', KeyE: 'confirm' };
// Standard mapping indices. 0 A/Cross, 1 B/Circle, 2 X/Square, 3 Y/Triangle
const PAD = { 0: ['dodge', 'confirm'], 1: ['gather', 'back'], 2: ['walk'], 3: ['pouch'], 4: ['recenter', 'prev'], 5: ['next'], 8: ['map'], 9: ['pause'], 11: ['zoom'], 12: ['up'], 13: ['down'], 14: ['left'], 15: ['right'] };

const GLYPH = {
  kb: { gather: 'E', dodge: 'Space', sprint: 'Shift', recenter: 'Q', pouch: 'Tab', map: 'M', pause: 'Esc', move: 'WASD', look: 'Mouse', zoom: 'Wheel', walk: 'C', confirm: 'Enter', back: 'Esc', hints: 'H' },
  xbox: { gather: 'B', dodge: 'A', sprint: 'RB', recenter: 'LB', pouch: 'Y', map: 'View', pause: 'Menu', move: 'L', look: 'R', zoom: 'R3', walk: 'X', confirm: 'A', back: 'B', hints: '' },
  ps: { gather: '○', dodge: '✕', sprint: 'R1', recenter: 'L1', pouch: '△', map: 'Create', pause: 'Options', move: 'L', look: 'R', zoom: 'R3', walk: '□', confirm: '✕', back: '○', hints: '' },
};

export class Input {
  constructor(canvas) {
    this.canvas = canvas; this.keys = new Set(); this.pressed = new Set(); this.held = new Set();
    this.move = { x: 0, y: 0 }; this.look = { x: 0, y: 0 }; this.wheel = 0; this.mouse = { x: 0, y: 0 };
    this.device = 'kb'; this.menu = false; this.padPrev = []; this.repeat = { dir: null, t: 0 }; this.onDevice = null; this.any = false; this.sens = 1; this.invert = false; this.pad = null;
    addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement && e.code !== 'Escape') return;
      if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace'].includes(e.code)) e.preventDefault();
      this.setDevice('kb'); this.any = true;
      if (e.repeat && !this.menu) return;
      this.keys.add(e.code);
      if (KEYS[e.code]) this.pressed.add(KEYS[e.code]);
      if (this.menu && MENU_KEYS[e.code]) this.pressed.add(MENU_KEYS[e.code]);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    addEventListener('mousemove', (e) => {
      if (document.pointerLockElement !== canvas) return;
      // Browsers occasionally report one huge delta right after locking.
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      this.mouse.x += e.movementX; this.mouse.y += e.movementY;
      if (e.movementX || e.movementY) this.setDevice('kb');
    });
    addEventListener('mousedown', (e) => { this.any = true; this.setDevice('kb'); if (e.button === 1) { e.preventDefault(); this.pressed.add('recenter'); } });
    addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
  }
  setDevice(d) { if (this.device !== d) { this.device = d; this.onDevice?.(d); } }
  glyph(a) { return GLYPH[this.device][a] ?? ''; }
  lock() { try { const p = this.canvas.requestPointerLock?.(); p?.catch?.(() => {}); } catch { /* needs a user gesture */ } }
  get locked() { return document.pointerLockElement === this.canvas; }

  poll(dt) {
    const k = (c) => (this.keys.has(c) ? 1 : 0);
    let mx = k('KeyD') - k('KeyA'), my = k('KeyW') - k('KeyS');
    const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
    this.sprint = k('ShiftLeft') || k('ShiftRight');
    const arrows = this.menu ? 0 : 1;
    this.look.x = this.mouse.x * 0.0023 * this.sens + (k('ArrowRight') - k('ArrowLeft')) * 2.2 * dt * arrows;
    this.look.y = this.mouse.y * 0.0021 * this.sens + (k('ArrowDown') - k('ArrowUp')) * 1.5 * dt * arrows;
    this.mouse.x = this.mouse.y = 0;
    this.padLook = false;

    let pad = null;
    for (const p of navigator.getGamepads?.() || []) if (p?.connected && (!pad || p.timestamp > pad.timestamp)) pad = p;
    this.pad = pad;
    if (pad) {
      const stick = (x, y, dz) => { const m = Math.hypot(x, y); if (m < dz) return [0, 0]; const q = Math.min(1, (m - dz) / (0.95 - dz)) / m; return [x * q, y * q]; };
      const [lx, ly] = stick(pad.axes[0] || 0, pad.axes[1] || 0, 0.16), [rx, ry] = stick(pad.axes[2] || 0, pad.axes[3] || 0, 0.14);
      const btn = pad.buttons.map((b) => b.pressed || b.value > 0.5);
      if (lx || ly || rx || ry || btn.some(Boolean)) this.setDevice(/054c|dualsense|dualshock|playstation|wireless controller/i.test(pad.id) ? 'ps' : 'xbox');
      if (lx || ly) { mx = lx; my = -ly; }
      if (rx || ry) { const c = (v) => Math.sign(v) * Math.abs(v) ** 1.6; this.look.x += c(rx) * 3.0 * dt * this.sens; this.look.y += c(ry) * 1.9 * dt * this.sens; this.padLook = true; }
      this.sprint ||= btn[5] || btn[7] || btn[10];
      btn.forEach((b, i) => { if (b && !this.padPrev[i]) { this.any = true; for (const a of PAD[i] || []) this.pressed.add(a); } });
      this.padPrev = btn;
      // Left stick drives menus too, with auto-repeat.
      if (this.menu) {
        const dir = Math.abs(ly) > 0.6 ? (ly > 0 ? 'down' : 'up') : Math.abs(lx) > 0.6 ? (lx > 0 ? 'right' : 'left') : null;
        const r = this.repeat; if (dir !== r.dir) { r.dir = dir; r.t = 0.38; if (dir) this.pressed.add(dir); } else if (dir && (r.t -= dt) < 0) { r.t = 0.13; this.pressed.add(dir); }
      }
    } else this.padPrev = [];
    if (this.invert) this.look.y *= -1;
    this.move.x = clamp(mx, -1, 1); this.move.y = clamp(my, -1, 1);
  }
  hit(a) { return this.pressed.has(a); }
  /** Call once at the end of every frame. */
  flush() { this.pressed.clear(); this.wheel = 0; this.any = false; }
  rumble(strong, weak, ms) { this.device !== 'kb' && this.pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch(() => {}); }
}
