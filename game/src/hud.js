// Instruments and overlays: compass tape, speed and altitude tapes,
// artificial horizon, throttle/fuel/damage gauges, a valley minimap,
// and the mission card that always says what you are flying for.

import { VIEW, PLANE, SORTIES, clamp, formatClock, compassLabel, angleDelta } from './config.js';
import { RINGS, DROP_TARGETS, BEACONS, RUNWAY, VILLAGES } from './world.js';
import { nextObjective, objectiveDistance } from './flight.js';

function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(16,26,36,${alpha})`;
  ctx.strokeStyle = 'rgba(255,217,120,0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill(); ctx.stroke();
}

function label(ctx, text, x, y, size = 13, colour = '#cfe3ef', align = 'left', weight = 'bold') {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px Georgia, serif`;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

function drawCompass(ctx, state) {
  const w = 460, x = VIEW.w / 2 - w / 2, y = 14;
  panel(ctx, x, y, w, 46, 0.72);
  const { deg, point } = compassLabel(state.heading);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 6, y + 4, w - 12, 38, 9); ctx.clip();
  const exactDeg = ((state.heading * 180 / Math.PI) % 360 + 360) % 360;
  for (let hd = Math.floor((exactDeg - 72) / 5) * 5; hd <= exactDeg + 72; hd += 5) {
    const headingDeg = ((hd % 360) + 360) % 360;
    const d = hd - exactDeg;
    const sx = VIEW.w / 2 + d * 3.1;
    const major = headingDeg % 45 === 0;
    ctx.strokeStyle = major ? '#ffd978' : 'rgba(207,227,239,0.6)';
    ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath(); ctx.moveTo(sx, y + 30); ctx.lineTo(sx, y + (major ? 16 : 23)); ctx.stroke();
    if (major) {
      const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
      label(ctx, names[headingDeg], sx, y + 15, 13, headingDeg === 0 ? '#ff9a7a' : '#ffe9b0', 'center');
    }
  }
  // Objective bug on the tape.
  const o = nextObjective(state);
  const bearing = Math.atan2(o.x - state.x, -(o.z - state.z));
  const off = clamp(angleDelta(state.heading, bearing) * 180 / Math.PI, -72, 72);
  ctx.fillStyle = '#7ee2a8';
  ctx.beginPath();
  const bx = VIEW.w / 2 + off * 3.1;
  ctx.moveTo(bx, y + 40); ctx.lineTo(bx - 7, y + 30); ctx.lineTo(bx + 7, y + 30);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffd978';
  ctx.beginPath();
  ctx.moveTo(VIEW.w / 2, y + 48); ctx.lineTo(VIEW.w / 2 - 8, y + 60); ctx.lineTo(VIEW.w / 2 + 8, y + 60);
  ctx.closePath(); ctx.fill();
  label(ctx, `${String(deg).padStart(3, '0')}° ${point}`, VIEW.w / 2, y + 80, 17, '#ffffff', 'center');
}

function drawTape(ctx, state, side) {
  const isSpeed = side === 'left';
  const x = isSpeed ? 18 : VIEW.w - 104, y = 186, w = 86, h = 252;
  panel(ctx, x, y, w, h, 0.7);
  label(ctx, isSpeed ? 'SPEED kt' : 'ALTITUDE ft', x + w / 2, y + 24, 12.5, '#ffd978', 'center');
  const value = isSpeed ? state.speed : state.y;
  const step = isSpeed ? 20 : 200;
  const perUnit = isSpeed ? 1.55 : 0.155;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 5, y + 34, w - 10, h - 78, 8); ctx.clip();
  const centreY = y + h / 2 + 8;
  const first = Math.floor((value - 110 / perUnit) / step) * step;
  for (let v = first; v < value + 120 / perUnit; v += step) {
    if (v < 0) continue;
    const sy = centreY - (v - value) * perUnit;
    const danger = isSpeed && v < PLANE.stallSpeed + 12;
    ctx.strokeStyle = danger ? '#ff7a5c' : 'rgba(207,227,239,0.75)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x + 12, sy); ctx.lineTo(x + 30, sy); ctx.stroke();
    label(ctx, String(v), x + w - 12, sy + 5, 14, danger ? '#ff9a7a' : '#e8f2f8', 'right');
  }
  if (isSpeed) { // stall band
    const sy = centreY - (PLANE.stallSpeed - value) * perUnit;
    ctx.fillStyle = 'rgba(232,69,46,0.35)';
    ctx.fillRect(x + 5, sy, w - 10, centreY + 130 - sy);
  }
  ctx.restore();
  // Current value box.
  ctx.fillStyle = '#ffd978';
  ctx.beginPath(); ctx.roundRect(x + 7, y + h - 44, w - 14, 34, 8); ctx.fill();
  label(ctx, isSpeed ? `${Math.round(state.speed)} kt` : `${Math.round(state.y)} ft`,
    x + w / 2, y + h - 21, 18, '#22303c', 'center');
  if (!isSpeed) {
    const vs = Math.round(state.verticalSpeed);
    label(ctx, `${vs >= 0 ? '▲' : '▼'} ${Math.abs(vs)} fpm`, x + w / 2, y + h + 24, 14,
      vs >= 0 ? '#7ee2a8' : '#ffb35c', 'center');
  }
}

function gauge(ctx, x, y, r, fraction, colour, text, sub) {
  ctx.fillStyle = '#101c26';
  ctx.strokeStyle = 'rgba(255,217,120,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = colour;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(x, y, r - 7, Math.PI * 0.75, Math.PI * 0.75 + clamp(fraction, 0, 1) * Math.PI * 1.5);
  ctx.stroke();
  label(ctx, text, x, y + 5, 17, '#ffffff', 'center');
  label(ctx, sub, x, y + r + 17, 11.5, '#cfe3ef', 'center');
}

function drawHorizonBall(ctx, state, x, y, r) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-state.roll);
  const pitchPx = clamp(state.pitch * 62, -r, r);
  ctx.fillStyle = '#4a90c4'; ctx.fillRect(-r * 1.5, -r * 1.5 + pitchPx, r * 3, r * 1.5);
  ctx.fillStyle = '#7a5230'; ctx.fillRect(-r * 1.5, pitchPx, r * 3, r * 1.5);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r, pitchPx); ctx.lineTo(r, pitchPx); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,217,120,0.7)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffd978'; ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.62, y); ctx.lineTo(x - r * 0.2, y); ctx.lineTo(x, y + 7);
  ctx.lineTo(x + r * 0.2, y); ctx.lineTo(x + r * 0.62, y);
  ctx.stroke();
  label(ctx, 'HORIZON', x, y + r + 17, 11.5, '#cfe3ef', 'center');
}

function drawMinimap(ctx, state) {
  const w = 184, h = 184, x = VIEW.w - w - 18, y = VIEW.h - h - 40;
  panel(ctx, x, y, w, h, 0.76);
  label(ctx, 'VALLEY CHART', x + w / 2, y + 20, 12, '#ffd978', 'center');
  const map = (wx, wz) => [x + w / 2 + wx / 26, y + h / 2 + 8 + wz / 26];
  // River and lake hints.
  ctx.strokeStyle = 'rgba(90,170,220,0.8)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let wz = -2400; wz <= 2400; wz += 240) {
    const wx = 620 * Math.sin(wz / 900) + 240 * Math.sin(wz / 340 + 1.7);
    const [sx, sy] = map(wx, wz);
    if (wz === -2400) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  }
  ctx.stroke();
  const [lx, ly] = map(-1750, 250);
  ctx.fillStyle = 'rgba(70,140,200,0.75)';
  ctx.beginPath(); ctx.ellipse(lx, ly, 24, 16, 0.4, 0, Math.PI * 2); ctx.fill();
  for (const v of VILLAGES) {
    const [sx, sy] = map(v.x, v.z);
    ctx.fillStyle = '#e8dcc4';
    ctx.fillRect(sx - 3, sy - 3, 6, 6);
  }
  // Runway.
  const [r1x, r1y] = map(RUNWAY.x - RUNWAY.length / 2, RUNWAY.z);
  const [r2x, r2y] = map(RUNWAY.x + RUNWAY.length / 2, RUNWAY.z);
  ctx.strokeStyle = '#f4f1e4'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(r1x, r1y); ctx.lineTo(r2x, r2y); ctx.stroke();
  label(ctx, '09', r1x - 4, r1y - 7, 11, '#ffffff', 'right');
  // Objectives.
  const dots = state.sortie.kind === 'drops' ? DROP_TARGETS
    : state.sortie.kind === 'beacons' ? BEACONS : RINGS;
  dots.forEach((d, i) => {
    const [sx, sy] = map(d.x, d.z);
    const active = (state.sortie.kind === 'rings' && i === state.ringsDone % RINGS.length) ||
                   (state.sortie.kind === 'drops' && i === state.dropsDone % DROP_TARGETS.length) ||
                   (state.sortie.kind === 'beacons' && !state.beaconsFound.has(i));
    ctx.fillStyle = active ? '#ffd94d' : 'rgba(160,200,190,0.65)';
    ctx.beginPath(); ctx.arc(sx, sy, active ? 5 : 3.4, 0, Math.PI * 2); ctx.fill();
    if (active && state.sortie.kind === 'rings') label(ctx, String(i + 1), sx, sy - 9, 12, '#ffd94d', 'center');
  });
  // The plane, as a little arrow.
  const [px, py] = map(state.x, state.z);
  ctx.save();
  ctx.translate(clamp(px, x + 8, x + w - 8), clamp(py, y + 30, y + h - 8));
  ctx.rotate(state.heading);
  ctx.fillStyle = '#ff6a4d';
  ctx.beginPath();
  ctx.moveTo(0, -10); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  label(ctx, 'N ↑', x + w - 24, y + 20, 12, '#cfe3ef', 'center');
}

function progressText(state) {
  const s = state.sortie;
  if (s.kind === 'rings') return `RINGS ${state.ringsDone}/${s.target}`;
  if (s.kind === 'drops') return `CRATES ${state.dropsDone}/${s.target}`;
  if (s.kind === 'beacons') return `BEACONS ${state.beaconsFound.size}/${s.target}`;
  return state.phase === 'landed' || state.phase === 'complete' ? 'DOWN ✓' : 'ON FINAL…';
}

export function drawHud(ctx, state, t) {
  drawCompass(ctx, state);
  drawTape(ctx, state, 'left');
  drawTape(ctx, state, 'right');

  // Mission card, top-left.
  panel(ctx, 18, 14, 330, 118);
  label(ctx, '✉ SKYWARD POST', 34, 42, 20, '#ffd978');
  label(ctx, state.sortie.name, 34, 68, 16, '#ffffff');
  label(ctx, state.sortie.goal, 34, 90, 13.5, '#cfe3ef', 'left', 'normal');
  const o = nextObjective(state);
  label(ctx, `➤ ${o.label} · ${Math.round(objectiveDistance(state))} m`, 34, 114, 14.5, '#7ee2a8');

  // Score card, top-right.
  panel(ctx, VIEW.w - 252, 14, 234, 118);
  label(ctx, `SCORE ${state.score}`, VIEW.w - 34, 44, 22, '#ffd978', 'right');
  label(ctx, `${progressText(state)}   ⏱ ${formatClock(state.time)} / par ${formatClock(state.sortie.par)}`,
    VIEW.w - 34, 70, 14.5, '#ffffff', 'right');
  label(ctx, `BEST ${Math.max(state.best, state.score)} · WIND ${state.wind} kt`, VIEW.w - 34, 92, 13, '#cfe3ef', 'right');
  label(ctx, state.camera.toUpperCase() + ' CAMERA · C', VIEW.w - 34, 114, 12.5, '#9fc4d8', 'right');

  // Bottom instrument strip (left of the minimap).
  panel(ctx, 18, VIEW.h - 148, 470, 116, 0.82);
  drawHorizonBall(ctx, state, 82, VIEW.h - 98, 38);
  gauge(ctx, 176, VIEW.h - 98, 36, state.throttle, '#7ee2a8', `${Math.round(state.throttle * 100)}%`, 'THROTTLE W/S');
  gauge(ctx, 268, VIEW.h - 98, 36, state.fuel / 100,
    state.fuel < 22 ? '#ff7a5c' : '#ffd94d', `${Math.round(state.fuel)}%`, 'FUEL');
  gauge(ctx, 360, VIEW.h - 98, 36, 1 - state.damage / 100,
    state.damage > 55 ? '#ff7a5c' : '#8fd0ff', `${100 - Math.round(state.damage)}%`, 'AIRFRAME');
  // Gear / flaps / brake lamps.
  const lamps = [['GEAR G', state.gearDown], ['FLAPS F', state.flaps], ['BRAKE B', state.brakes]];
  lamps.forEach(([text, on], i) => {
    const lx = 424, ly = VIEW.h - 128 + i * 34;
    ctx.fillStyle = on ? '#7ee2a8' : 'rgba(120,140,155,0.5)';
    ctx.beginPath(); ctx.arc(lx, ly - 5, 7, 0, Math.PI * 2); ctx.fill();
    label(ctx, text, lx + 14, ly, 12, on ? '#dff5e6' : '#9fc4d8');
  });

  drawMinimap(ctx, state);

  // Objective arrow floating over the world direction.
  const bearing = Math.atan2(o.x - state.x, -(o.z - state.z));
  const off = angleDelta(state.heading, bearing);
  if (Math.abs(off) > 0.12 && state.phase === 'flying') {
    const ax = VIEW.w / 2 + clamp(off, -1, 1) * 330, ay = 168;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(clamp(off, -1.2, 1.2));
    ctx.fillStyle = 'rgba(126,226,168,0.92)';
    ctx.beginPath();
    ctx.moveTo(0, -20); ctx.lineTo(14, 12); ctx.lineTo(0, 4); ctx.lineTo(-14, 12);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    label(ctx, o.label, ax, ay + 36, 13, '#dff5e6', 'center');
  }

  if (state.stallWarning && state.phase === 'flying' && Math.sin(t * 7) > -0.2) {
    ctx.fillStyle = 'rgba(180,40,26,0.88)';
    ctx.beginPath(); ctx.roundRect(VIEW.w / 2 - 150, 196, 300, 42, 10); ctx.fill();
    label(ctx, '⚠ STALL — NOSE DOWN, POWER UP', VIEW.w / 2, 223, 16, '#ffffff', 'center');
  }
  if (state.fuel < 18 && state.phase === 'flying') {
    label(ctx, '⛽ LOW FUEL — runway 09 refuels you', VIEW.w / 2, 262, 16, '#ffb35c', 'center');
  }
  if (state.message && state.time < state.messageUntil) {
    ctx.fillStyle = 'rgba(16,26,36,0.82)';
    const w = Math.max(360, state.message.length * 10.4);
    ctx.beginPath(); ctx.roundRect(18, 142, w, 40, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,120,0.6)'; ctx.stroke();
    label(ctx, state.message, 18 + w / 2, 168, 17, '#ffe9b0', 'center');
  }

  // Controls footer.
  ctx.fillStyle = 'rgba(10,18,26,0.72)';
  ctx.fillRect(0, VIEW.h - 30, VIEW.w, 30);
  label(ctx, 'A/D bank · ↑↓ pitch · W/S throttle · Q/E rudder · Space drop · G gear · F flaps · C camera · 1–6 sortie · P pause · R restart · drag to steer',
    VIEW.w / 2, VIEW.h - 10, 13.5, '#cfe3ef', 'center', 'normal');

  if (state.phase === 'paused' || state.showHelp) drawMenu(ctx, state);
  if (state.phase === 'complete' || state.phase === 'crashed') drawEndCard(ctx, state);
}

function drawMenu(ctx, state) {
  ctx.fillStyle = 'rgba(8,16,24,0.66)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, VIEW.w / 2 - 360, 92, 720, 500, 0.94);
  label(ctx, '✉ SKYWARD POST', VIEW.w / 2, 148, 38, '#ffd978', 'center');
  label(ctx, '12 rings · 6 sorties · 1 valley · land to refuel & repair', VIEW.w / 2, 180, 16, '#cfe3ef', 'center', 'normal');
  SORTIES.forEach((s, i) => {
    const y = 224 + i * 52;
    const active = i === state.sortieIndex;
    if (active) {
      ctx.fillStyle = 'rgba(255,217,120,0.16)';
      ctx.beginPath(); ctx.roundRect(VIEW.w / 2 - 326, y - 26, 652, 44, 10); ctx.fill();
    }
    label(ctx, s.name, VIEW.w / 2 - 310, y, 17, active ? '#ffd978' : '#ffffff');
    label(ctx, s.goal, VIEW.w / 2 - 310, y + 20, 13, '#9fc4d8', 'left', 'normal');
    label(ctx, `par ${formatClock(s.par)}`, VIEW.w / 2 + 310, y, 14, '#cfe3ef', 'right');
  });
  label(ctx, 'Press 1–6 to fly a sortie · P to resume · bank with ←→, climb with ↑, throttle W/S',
    VIEW.w / 2, 562, 15, '#ffe9b0', 'center');
}

function drawEndCard(ctx, state) {
  const won = state.phase === 'complete';
  panel(ctx, VIEW.w / 2 - 300, 150, 600, 330, 0.94);
  label(ctx, won ? '★ SORTIE COMPLETE ★' : '✚ MAIL PLANE BENT', VIEW.w / 2, 212, 34,
    won ? '#ffd978' : '#ff9a7a', 'center');
  label(ctx, state.message, VIEW.w / 2, 248, 16, '#ffffff', 'center', 'normal');
  if (won && state.breakdown) {
    const rows = [
      ['Sortie bonus', state.breakdown.bonus],
      ['Time bonus', state.breakdown.timeBonus],
      ['Fuel & care bonus', state.breakdown.careBonus],
      ['TOTAL SCORE', state.score],
    ];
    rows.forEach(([name, value], i) => {
      const y = 296 + i * 40;
      label(ctx, name, VIEW.w / 2 - 220, y, i === 3 ? 20 : 16, i === 3 ? '#ffd978' : '#cfe3ef');
      label(ctx, String(value), VIEW.w / 2 + 220, y, i === 3 ? 22 : 16, '#ffffff', 'right');
    });
  } else {
    label(ctx, `Score ${state.score} · ${progressText(state)} · flew ${formatClock(state.time)}`,
      VIEW.w / 2, 320, 18, '#cfe3ef', 'center');
    label(ctx, 'The valley forgives. The rings are still up there.', VIEW.w / 2, 356, 15, '#9fc4d8', 'center', 'normal');
  }
  label(ctx, 'R — fly it again · 1–6 — another sortie', VIEW.w / 2, 452, 16, '#ffe9b0', 'center');
}
