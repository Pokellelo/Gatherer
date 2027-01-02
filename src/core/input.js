// Unified input: keyboard + mouse and any standard-mapped gamepad feed the same actions.
import { clamp } from './math.js';

const KEYS = {
  KeyE: 'gather', KeyF: 'gather', Space: 'dodge', KeyQ: 'recenter', KeyR: 'swap', KeyX: 'walk', KeyZ: 'crawl', Tab: 'pouch', KeyI: 'pouch', KeyM: 'map', Escape: 'pause', KeyP: 'pause', KeyH: 'hints', KeyG: 'ride', KeyV: 'pet', KeyB: 'craft', KeyN: 'order', KeyL: 'lamp', Digit1: 'order1', Digit2: 'order2', Digit3: 'order3', Digit4: 'order4',
  Enter: 'confirm', Backspace: 'back', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
};
const MENU_KEYS = { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', Space: 'confirm', KeyE: 'confirm', KeyC: 'take', KeyF: 'feed', KeyQ: 'prev', KeyR: 'next' };
// Standard mapping indices. 0 A/Cross, 1 B/Circle, 2 X/Square, 3 Y/Triangle
const PAD = { 0: ['dodge', 'confirm'], 1: ['gather', 'back'], 2: ['take'], 3: ['pouch', 'feed'], 4: ['recenter', 'prev'], 5: ['next'], 8: ['map'], 9: ['pause'], 10: ['lamp'], 11: ['zoom'], 12: ['up'], 13: ['down'], 14: ['left'], 15: ['right'] };
const PAD_PLAY = { 12: 'ride', 13: 'order', 14: 'craft', 15: 'pet' }; // the d-pad steers menus, so these only count outside them

const GLYPH = {
  kb: { gather: 'E', dodge: 'Space', sprint: 'Shift', recenter: 'Q', pouch: 'Tab', map: 'M', pause: 'Esc', move: 'WASD', look: 'Mouse', zoom: 'Wheel', walk: 'X', sneak: 'C', crawl: 'Z', confirm: 'Enter', back: 'Esc', hints: 'H', ride: 'G', pet: 'V', order: 'N', order1: '1', order2: '2', order3: '3', order4: '4', craft: 'B', aim: 'T', swap: 'R', lamp: 'L', take: 'C', feed: 'F', prev: 'Q', next: 'R', left: '←', right: '→', up: '↑', down: '↓' },
  xbox: { gather: 'B', dodge: 'A', sprint: 'RB', recenter: 'LB', pouch: 'Y', map: 'View', pause: 'Menu', move: 'L', look: 'R', zoom: 'R3', walk: '', sneak: 'X', crawl: 'X', confirm: 'A', back: 'B', hints: '', ride: '▲', order: '▼', order1: '▲', order2: '▼', order3: '▶', order4: '◀', pet: '▶', craft: '◀', aim: 'LT', swap: 'LB', lamp: 'L3', take: 'X', feed: 'Y', prev: 'LB', next: 'RB', left: '◀', right: '▶', up: '▲', down: '▼' },
  ps: { gather: '○', dodge: '✕', sprint: 'R1', recenter: 'L1', pouch: '△', map: 'Create', pause: 'Options', move: 'L', look: 'R', zoom: 'R3', walk: '', sneak: '□', crawl: '□', confirm: '✕', back: '○', hints: '', ride: '▲', order: '▼', order1: '▲', order2: '▼', order3: '▶', order4: '◀', pet: '▶', craft: '◀', aim: 'L2', swap: 'L1', lamp: 'L3', take: '□', feed: '△', prev: 'L1', next: 'R1', left: '◀', right: '▶', up: '▲', down: '▼' },
};

export class Input {
  constructor(canvas) {
    this.canvas = canvas; this.keys = new Set(); this.pressed = new Set(); this.held = new Set();
    this.move = { x: 0, y: 0 }; this.look = { x: 0, y: 0 }; this.wheel = 0; this.mouse = { x: 0, y: 0 };
    this.device = 'kb'; this.menu = false; this.padPrev = []; this.repeat = { dir: null, t: 0 }; this.onDevice = null; this.any = false; this.single = false; this.aim = false; this.rmb = false; this.lowT = 0; this.lowTap = false; this.sens = 1; this.invert = false; this.pad = null;
    addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement && e.code !== 'Escape') return;
      if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace'].includes(e.code)) e.preventDefault();
      this.setDevice('kb'); this.any = true;
      if (e.repeat && (!this.menu || this.single || e.code === 'KeyE')) return; // E also opens screens, so holding it must not confirm inside them
      this.keys.add(e.code);
      if (KEYS[e.code]) this.pressed.add(KEYS[e.code]); if (e.code === 'KeyC' && !this.menu) this.lowTap = true;
      if (this.menu && MENU_KEYS[e.code]) this.pressed.add(MENU_KEYS[e.code]);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.rmb = false; });
    addEventListener('mouseup', (e) => { if (e.button === 2) this.rmb = false; }); addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => {
      if (document.pointerLockElement !== canvas) return;
      // Browsers occasionally report one huge delta right after locking.
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      this.mouse.x += e.movementX; this.mouse.y += e.movementY;
      if (e.movementX || e.movementY) this.setDevice('kb');
    });
    addEventListener('mousedown', (e) => { this.any = true; this.setDevice('kb'); if (e.button === 1) { e.preventDefault(); this.pressed.add('recenter'); } if (e.button === 2 && !this.menu && (this.locked || e.target === canvas)) { this.rmb = true; if (!this.locked) this.lock(); } });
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
    this.padLook = false; this.aim = !this.menu && (!!k('KeyT') || this.rmb);

    let pad = null, low = k('KeyC');
    for (const p of navigator.getGamepads?.() || []) if (p?.connected && (!pad || p.timestamp > pad.timestamp)) pad = p;
    this.pad = pad;
    if (pad) {
      const stick = (x, y, dz) => { const m = Math.hypot(x, y); if (m < dz) return [0, 0]; const q = Math.min(1, (m - dz) / (0.95 - dz)) / m; return [x * q, y * q]; };
      const [lx, ly] = stick(pad.axes[0] || 0, pad.axes[1] || 0, 0.16), [rx, ry] = stick(pad.axes[2] || 0, pad.axes[3] || 0, 0.14);
      const btn = pad.buttons.map((b) => b.pressed || b.value > 0.5);
      if (lx || ly || rx || ry || btn.some(Boolean)) this.setDevice(!/xbox|xinput|045e/i.test(pad.id) && /054c|dualsense|dualshock|playstation|wireless controller/i.test(pad.id) ? 'ps' : 'xbox');
      if (lx || ly) { mx = lx; my = -ly; }
      if (rx || ry) { const c = (v) => Math.sign(v) * Math.abs(v) ** 1.6; this.look.x += c(rx) * 3.0 * dt * this.sens; this.look.y += c(ry) * 1.9 * dt * this.sens; this.padLook = true; }
      if (!this.menu && btn[6]) this.aim = true; if (btn[2]) low = 1;
      this.sprint ||= btn[5] || btn[7];
      btn.forEach((b, i) => { if (b && !this.padPrev[i]) { this.any = true; for (const a of PAD[i] || []) this.pressed.add(a === 'recenter' && this.aim ? 'swap' : a); if (!this.menu && PAD_PLAY[i]) this.pressed.add(this.aim && i > 13 ? (i === 14 ? 'swapback' : 'swap') : PAD_PLAY[i]); } });
      this.padPrev = btn;
      // Left stick drives menus too, with auto-repeat.
      if (this.menu) {
        const r = this.repeat, need = r.dir ? 0.4 : 0.6, v = Math.abs(ly) >= Math.abs(lx), dir = Math.max(Math.abs(lx), Math.abs(ly)) < need ? null : v ? (ly > 0 ? 'down' : 'up') : lx > 0 ? 'right' : 'left';
        if (dir !== r.dir) { r.dir = dir; r.t = 0.38; if (dir) this.pressed.add(dir); } else if (dir && !this.single && (r.t -= dt) < 0) { r.t = 0.13; this.pressed.add(dir); }
      }
    } else this.padPrev = [];
    this.low = !this.menu && !!(low || k('KeyZ')); this.rise = !this.menu && !!(k('Space') || (this.pad && this.padPrev[0])); // held: down and up in the water
    // one button: a tap sneaks, holding it lies down
    if (this.menu) { this.lowT = low ? -1 : 0; this.lowTap = false; } else if (low) { if (this.lowT >= 0 && (this.lowT += dt) > 0.32) { this.pressed.add('crawl'); this.lowT = -1; } } else { if (this.lowT > 0 || this.lowTap) this.pressed.add('sneak'); this.lowT = 0; } if (low || !this.menu) this.lowTap = false;
    if (this.invert) this.look.y *= -1;
    this.move.x = clamp(mx, -1, 1); this.move.y = clamp(my, -1, 1);
  }
  hit(a) { return this.pressed.has(a); }
  /** Call once at the end of every frame. */
  flush() { this.pressed.clear(); this.wheel = 0; this.any = false; }
  rumble(strong, weak, ms) { this.device !== 'kb' && this.pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch(() => {}); }
}
