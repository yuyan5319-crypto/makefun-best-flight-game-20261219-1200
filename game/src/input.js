// Keyboard and mouse: arrows or A/D to bank, arrows to pitch, W/S throttle,
// plus the one-key systems a mail pilot actually touches — gear, flaps,
// brake, crate release, camera, pause, restart and sortie select.

export function makeInput(canvas, hooks) {
  const keys = new Set();
  const mouse = { down: false, x: 0, y: 0 };

  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    hooks.onFirstGesture?.();
    if (k === ' ') hooks.onDrop?.();
    if (k === 'g') hooks.onToggle?.('gearDown');
    if (k === 'f') hooks.onToggle?.('flaps');
    if (k === 'b') hooks.onToggle?.('brakes');
    if (k === 'c') hooks.onCamera?.();
    if (k === 'p' || k === 'escape') hooks.onPause?.();
    if (k === 'r') hooks.onRestart?.();
    if (k === 'm') hooks.onMute?.();
    if (k >= '1' && k <= '6') hooks.onSortie?.(Number(k) - 1);
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (e) => {
    mouse.down = true; mouse.x = e.clientX; mouse.y = e.clientY;
    hooks.onFirstGesture?.();
  });
  addEventListener('pointerup', () => { mouse.down = false; });
  addEventListener('pointermove', (e) => {
    if (!mouse.down) return;
    mouse.x = e.clientX; mouse.y = e.clientY;
  });
  // Touch halves: left/right thirds bank, top/bottom pitch.
  canvas.addEventListener('touchstart', (e) => { hooks.onFirstGesture?.(); e.preventDefault(); }, { passive: false });

  return {
    read() {
      const has = (...ks) => ks.some(k => keys.has(k));
      let roll = (has('arrowright', 'd') ? 1 : 0) - (has('arrowleft', 'a') ? 1 : 0);
      let pitch = (has('arrowup') ? 1 : 0) - (has('arrowdown') ? 1 : 0);
      const throttle = (has('w', 'shift') ? 1 : 0) - (has('s', 'control') ? 1 : 0);
      const rudder = (has('e') ? 1 : 0) - (has('q') ? 1 : 0);
      if (mouse.down) {
        const rect = canvas.getBoundingClientRect();
        roll += ((mouse.x - rect.left) / rect.width - 0.5) * 2.4;
        pitch += (0.5 - (mouse.y - rect.top) / rect.height) * 2.0;
      }
      const clamp = (v) => Math.max(-1, Math.min(1, v));
      return { roll: clamp(roll), pitch: clamp(pitch), throttle, rudder };
    },
  };
}
