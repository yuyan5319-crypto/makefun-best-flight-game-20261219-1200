// Rendering: a painterly pseudo-3D valley on a 2D canvas. Sky and ridge
// mountains by bearing, a patchwork of fields projected cell by cell,
// then runway, rings, villages, trees — and the mail plane herself,
// big in frame, banking with the turn.

import { VIEW, PLANE, clamp, hash2, angleDelta } from './config.js';
import { RINGS, DROP_TARGETS, BEACONS, VILLAGES, RUNWAY, groundKind, GROUND_COLOURS, ridgeHeight } from './world.js';

export function makeProjector(state) {
  const sinH = Math.sin(state.heading), cosH = Math.cos(state.heading);
  const camY = state.y + (state.camera === 'cockpit' ? 8 : 46);
  const horizonY = VIEW.horizon + state.pitch * 330;
  const tilt = -state.roll * 0.52;
  const cosT = Math.cos(tilt), sinT = Math.sin(tilt);
  return function project(x, y, z) {
    const dx = x - state.x, dz = z - state.z;
    const forward = dx * sinH - dz * cosH;
    const right = dx * cosH + dz * sinH;
    if (forward < 14) return null;
    let sx = VIEW.w / 2 + (right / forward) * VIEW.focal;
    let sy = horizonY + ((camY - y) / forward) * VIEW.focal;
    sx = clamp(sx, -2400, VIEW.w + 2400);
    sy = clamp(sy, -1600, VIEW.h + 2400);
    const rx = sx - VIEW.w / 2, ry = sy - VIEW.h / 2;
    return {
      x: VIEW.w / 2 + rx * cosT - ry * sinT,
      y: VIEW.h / 2 + rx * sinT + ry * cosT,
      forward,
      scale: VIEW.focal / forward,
    };
  };
}

function polygon(ctx, points, fill) {
  if (points.some(p => !p)) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawSky(ctx, state, t) {
  const dusk = state.sortie.id === 'storm';
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.horizon + 190);
  if (dusk) { sky.addColorStop(0, '#2c2a55'); sky.addColorStop(0.55, '#8a4a63'); sky.addColorStop(1, '#e8875a'); }
  else { sky.addColorStop(0, '#2e6fb7'); sky.addColorStop(0.55, '#7db8dd'); sky.addColorStop(1, '#dcefe8'); }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Sun fixed at a bearing, so turning sweeps it across the sky.
  const sunBearing = dusk ? 4.4 : 2.2;
  const off = angleDelta(state.heading, sunBearing);
  if (Math.abs(off) < 1.35) {
    const sx = VIEW.w / 2 + off * 620, sy = (dusk ? 300 : 118) + state.pitch * 330;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 190);
    glow.addColorStop(0, dusk ? 'rgba(255,170,90,0.95)' : 'rgba(255,246,200,0.95)');
    glow.addColorStop(0.25, 'rgba(255,214,130,0.45)');
    glow.addColorStop(1, 'rgba(255,214,130,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 200, sy - 200, 400, 400);
    ctx.fillStyle = dusk ? '#ffb066' : '#fff3c4';
    ctx.beginPath(); ctx.arc(sx, sy, dusk ? 40 : 30, 0, Math.PI * 2); ctx.fill();
  }
  // High cloud streaks drifting with heading parallax.
  ctx.fillStyle = dusk ? 'rgba(70,50,90,0.45)' : 'rgba(255,255,255,0.62)';
  for (let i = 0; i < 16; i++) {
    const bearing = i * 0.83 + 0.4;
    const o = angleDelta(state.heading, bearing);
    if (Math.abs(o) > 1.3) continue;
    const cx = VIEW.w / 2 + o * 640 + Math.sin(t * 0.05 + i) * 8;
    const cy = 46 + (i % 5) * 42 + state.pitch * 300;
    const w = 64 + (i % 4) * 30;
    for (const [dx, dy, r] of [[0, 0, 1], [-0.55, 0.18, 0.7], [0.55, 0.15, 0.75], [0.1, -0.3, 0.65]]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx * w, cy + dy * 26, w * 0.52 * r, 21 * r, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawMountains(ctx, state, layer) {
  const baseY = VIEW.horizon + 66 + state.pitch * 330 + layer * 46;
  const amp = layer === 0 ? 238 : 158;
  ctx.beginPath();
  ctx.moveTo(-40, VIEW.h);
  for (let sx = -40; sx <= VIEW.w + 40; sx += 26) {
    const bearing = state.heading + (sx - VIEW.w / 2) / 640 + layer * 0.7;
    const h = ridgeHeight(bearing) * amp;
    ctx.lineTo(sx, baseY - h + state.roll * (sx - VIEW.w / 2) * -0.28);
  }
  ctx.lineTo(VIEW.w + 40, VIEW.h);
  ctx.closePath();
  const dusk = state.sortie.id === 'storm';
  ctx.fillStyle = layer === 0
    ? (dusk ? '#4a3d63' : '#6d8fb0')
    : (dusk ? '#3a3355' : '#4d7295');
  ctx.fill();
  // Snow only on the far, taller ridge.
  if (layer === 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let sx = 0; sx <= VIEW.w; sx += 26) {
      const bearing = state.heading + (sx - VIEW.w / 2) / 640;
      const h = ridgeHeight(bearing) * amp;
      if (h > amp * 0.8 && ridgeHeight(bearing - 0.09) < ridgeHeight(bearing) && ridgeHeight(bearing + 0.09) < ridgeHeight(bearing)) {
        const y = baseY - h + state.roll * (sx - VIEW.w / 2) * -0.28;
        ctx.beginPath();
        ctx.moveTo(sx - 17, y + 21); ctx.lineTo(sx, y); ctx.lineTo(sx + 17, y + 21);
        ctx.lineTo(sx + 6, y + 13); ctx.lineTo(sx, y + 19); ctx.lineTo(sx - 7, y + 12);
        ctx.closePath(); ctx.fill();
      }
    }
  }
}

function drawGround(ctx, state, project) {
  // Base wash below the horizon so no sky ever shows through the fields.
  const horizonY = VIEW.horizon + 52 + state.pitch * 330;
  const base = ctx.createLinearGradient(0, horizonY - 60, 0, VIEW.h);
  base.addColorStop(0, state.sortie.id === 'storm' ? '#5c5a3d' : '#7ba95c');
  base.addColorStop(1, state.sortie.id === 'storm' ? '#3f4a33' : '#4e7d3c');
  ctx.save();
  ctx.translate(VIEW.w / 2, VIEW.h / 2);
  ctx.rotate(-state.roll * 0.52);
  ctx.fillStyle = base;
  ctx.fillRect(-VIEW.w, horizonY - VIEW.h / 2 - 40, VIEW.w * 2, VIEW.h * 1.6);
  ctx.restore();

  const CELL = 260, R = 9;
  const cx = Math.floor(state.x / CELL), cz = Math.floor(state.z / CELL);
  const cells = [];
  for (let ix = cx - R; ix <= cx + R; ix++) {
    for (let iz = cz - R; iz <= cz + R; iz++) {
      const x0 = ix * CELL, z0 = iz * CELL;
      const mid = project(x0 + CELL / 2, 0, z0 + CELL / 2);
      if (!mid || mid.forward > 3400) continue;
      cells.push({ ix, iz, x0, z0, forward: mid.forward });
    }
  }
  cells.sort((a, b) => b.forward - a.forward);
  for (const c of cells) {
    const kind = groundKind(c.x0 + CELL / 2, c.z0 + CELL / 2);
    const shade = GROUND_COLOURS[kind][(c.ix + c.iz) & 1 ? 1 : 0];
    polygon(ctx, [
      project(c.x0, 0, c.z0), project(c.x0 + CELL, 0, c.z0),
      project(c.x0 + CELL, 0, c.z0 + CELL), project(c.x0, 0, c.z0 + CELL),
    ], shade);
    // Crop rows on wheat and plough, mowing stripes on meadow.
    if ((kind === 'wheat' || kind === 'plough' || kind === 'meadow') && c.forward < 1700) {
      ctx.strokeStyle = 'rgba(0,0,0,0.13)';
      ctx.lineWidth = Math.max(1, 900 / c.forward);
      for (let i = 1; i < 5; i++) {
        const a = project(c.x0 + (CELL / 5) * i, 0, c.z0);
        const b = project(c.x0 + (CELL / 5) * i, 0, c.z0 + CELL);
        if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
      }
    }
    if (kind === 'lake' || kind === 'river') {
      const sparkle = project(c.x0 + CELL * hash2(c.ix, c.iz), 0, c.z0 + CELL * hash2(c.iz, c.ix));
      if (sparkle && c.forward < 1500) {
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.ellipse(sparkle.x, sparkle.y, 26 * sparkle.scale, 4 * sparkle.scale, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  drawRoadsAndTrees(ctx, state, project, cells, CELL);
}

function drawRoadsAndTrees(ctx, state, project, cells, CELL) {
  // A pale road from Bramblewick to the airfield, drawn as ground ribbon.
  const road = [[420, 1240], [260, 1060], [90, 960], [-160, 930], [-420, 980]];
  ctx.strokeStyle = '#cbb98f';
  ctx.lineCap = 'round';
  for (let i = 0; i < road.length - 1; i++) {
    const a = project(road[i][0], 0, road[i][1]);
    const b = project(road[i + 1][0], 0, road[i + 1][1]);
    if (a && b) {
      ctx.lineWidth = clamp(16 * ((a.scale + b.scale) / 2), 1, 42);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  // Trees and houses as billboards, far to near.
  const items = [];
  for (const c of cells) {
    const kind = groundKind(c.x0 + CELL / 2, c.z0 + CELL / 2);
    const n = kind === 'forest' ? 7 : kind === 'village' ? 5 : kind === 'meadow' || kind === 'pasture' ? 2 : 0;
    for (let i = 0; i < n; i++) {
      const x = c.x0 + hash2(c.ix * 7 + i, c.iz * 3) * CELL;
      const z = c.z0 + hash2(c.ix * 3, c.iz * 7 + i) * CELL;
      const p = project(x, 0, z);
      if (p && p.forward > 55 && p.forward < 2600) items.push({ p, kind, seed: hash2(c.ix + i, c.iz - i) });
    }
  }
  items.sort((a, b) => b.p.forward - a.p.forward);
  for (const { p, kind, seed } of items) {
    const s = p.scale;
    if (kind === 'village') {
      const w = 34 * s, h = 24 * s;
      ctx.fillStyle = seed > 0.5 ? '#e8dcc4' : '#d9c8a8';
      ctx.fillRect(p.x - w / 2, p.y - h, w, h);
      ctx.fillStyle = seed > 0.4 ? '#a34a38' : '#7a4a3a';
      ctx.beginPath();
      ctx.moveTo(p.x - w * 0.62, p.y - h); ctx.lineTo(p.x, p.y - h - 15 * s); ctx.lineTo(p.x + w * 0.62, p.y - h);
      ctx.closePath(); ctx.fill();
      if (s > 0.55) { ctx.fillStyle = '#ffe9a3'; ctx.fillRect(p.x - w * 0.28, p.y - h * 0.62, w * 0.2, h * 0.3); }
    } else {
      const h = (52 + seed * 34) * s;
      ctx.fillStyle = '#5a3d26';
      ctx.fillRect(p.x - 2.4 * s, p.y - h * 0.34, 4.8 * s, h * 0.34);
      ctx.fillStyle = seed > 0.5 ? '#2c6136' : '#35703d';
      for (const [dy, w] of [[0.3, 0.46], [0.55, 0.36], [0.78, 0.24]]) {
        ctx.beginPath();
        ctx.moveTo(p.x - h * w / 2, p.y - h * dy);
        ctx.lineTo(p.x, p.y - h * (dy + 0.34));
        ctx.lineTo(p.x + h * w / 2, p.y - h * dy);
        ctx.closePath(); ctx.fill();
      }
    }
  }
}

function drawRunway(ctx, state, project, t) {
  const { x, z, length, width } = RUNWAY;
  const corners = [
    project(x - length / 2, 0, z - width / 2), project(x + length / 2, 0, z - width / 2),
    project(x + length / 2, 0, z + width / 2), project(x - length / 2, 0, z + width / 2),
  ];
  polygon(ctx, corners, '#3c4148');
  polygon(ctx, [
    project(x - length / 2 - 14, 0, z - width / 2 - 14), project(x + length / 2 + 14, 0, z - width / 2 - 14),
    project(x + length / 2 + 14, 0, z + width / 2 + 14), project(x - length / 2 - 14, 0, z + width / 2 + 14),
  ], 'rgba(0,0,0,0)'); // (keeps polygon order honest; apron drawn below)
  // Centreline dashes and threshold piano keys.
  ctx.fillStyle = '#f4f1e4';
  for (let d = -length / 2 + 70; d < length / 2 - 40; d += 74) {
    polygon(ctx, [
      project(x + d, 0, z - 3), project(x + d + 36, 0, z - 3),
      project(x + d + 36, 0, z + 3), project(x + d, 0, z + 3),
    ], '#f4f1e4');
  }
  for (let i = -2; i <= 2; i++) {
    polygon(ctx, [
      project(x - length / 2 + 16, 0, z + i * 11 - 3), project(x - length / 2 + 58, 0, z + i * 11 - 3),
      project(x - length / 2 + 58, 0, z + i * 11 + 3), project(x - length / 2 + 16, 0, z + i * 11 + 3),
    ], '#f4f1e4');
  }
  const num = project(x - length / 2 + 96, 0, z);
  if (num && num.forward < 2200) {
    ctx.save();
    ctx.translate(num.x, num.y);
    ctx.scale(clamp(num.scale * 1.6, 0.2, 2.6), clamp(num.scale * 0.8, 0.1, 1.3));
    ctx.fillStyle = 'rgba(244,241,228,0.92)';
    ctx.font = 'bold 44px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('09', 0, 14);
    ctx.restore();
  }
  // Edge lights, lit and blinking gently — the airfield is awake.
  for (let d = -length / 2; d <= length / 2; d += 78) {
    for (const side of [-1, 1]) {
      const p = project(x + d, 2, z + side * (width / 2 + 7));
      if (!p || p.forward > 3000) continue;
      const r = clamp(4.5 * p.scale, 1.2, 7);
      ctx.fillStyle = Math.sin(t * 2.4 + d * 0.05) > -0.4 ? '#ffd94d' : '#b98f2e';
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Hangar and windsock beside the strip.
  const hangar = project(x - 120, 0, z + 150);
  if (hangar && hangar.forward < 2600) {
    const s = hangar.scale;
    ctx.fillStyle = '#8a4f3a';
    ctx.fillRect(hangar.x - 62 * s, hangar.y - 44 * s, 124 * s, 44 * s);
    ctx.fillStyle = '#6e3e2d';
    ctx.beginPath();
    ctx.moveTo(hangar.x - 70 * s, hangar.y - 44 * s);
    ctx.quadraticCurveTo(hangar.x, hangar.y - 86 * s, hangar.x + 70 * s, hangar.y - 44 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2e2a26';
    ctx.fillRect(hangar.x - 40 * s, hangar.y - 38 * s, 80 * s, 38 * s);
    ctx.fillStyle = '#f0e6cf';
    ctx.font = `bold ${Math.max(9, 17 * s)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('SKYWARD POST', hangar.x, hangar.y - 52 * s);
  }
  const sock = project(x + 190, 0, z + 105);
  if (sock && sock.forward < 2600) {
    const s = sock.scale;
    ctx.strokeStyle = '#e8e2d2'; ctx.lineWidth = Math.max(1.4, 3 * s);
    ctx.beginPath(); ctx.moveTo(sock.x, sock.y); ctx.lineTo(sock.x, sock.y - 52 * s); ctx.stroke();
    const flap = Math.sin(t * 5) * 6 * s;
    ctx.fillStyle = '#e86a2e';
    ctx.beginPath();
    ctx.moveTo(sock.x, sock.y - 52 * s);
    ctx.lineTo(sock.x + 44 * s, sock.y - 46 * s + flap);
    ctx.lineTo(sock.x, sock.y - 40 * s);
    ctx.closePath(); ctx.fill();
  }
}

function drawObjectives(ctx, state, project, t) {
  // Drop targets: painted bullseyes on the grass.
  if (state.sortie.kind === 'drops') {
    DROP_TARGETS.forEach((target, i) => {
      const active = i === state.dropsDone % DROP_TARGETS.length;
      for (const [r, colour] of [[130, '#c93b32'], [88, '#f4efe2'], [46, '#c93b32']]) {
        const pts = [];
        for (let a = 0; a < 20; a++) {
          const ang = (a / 20) * Math.PI * 2;
          pts.push(project(target.x + Math.cos(ang) * r, 1, target.z + Math.sin(ang) * r));
        }
        if (pts.every(Boolean)) polygon(ctx, pts, active ? colour : 'rgba(160,160,160,0.55)');
      }
    });
  }
  // Beacon smoke columns.
  if (state.sortie.kind === 'beacons') {
    BEACONS.forEach((b, i) => {
      if (state.beaconsFound.has(i)) return;
      for (let k = 0; k < 7; k++) {
        const p = project(b.x + Math.sin(t * 0.8 + k) * 14, 26 + k * 42, b.z);
        if (!p) continue;
        ctx.fillStyle = `rgba(70,66,62,${0.5 - k * 0.055})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, clamp((16 + k * 9) * p.scale, 2, 60), 0, Math.PI * 2);
        ctx.fill();
      }
      const fire = project(b.x, 12, b.z);
      if (fire) {
        ctx.fillStyle = '#ff9a3d';
        ctx.beginPath(); ctx.arc(fire.x, fire.y, clamp(15 * fire.scale, 2, 26), 0, Math.PI * 2); ctx.fill();
      }
    });
  }
  // The twelve brass rings, far ones first.
  const rings = RINGS.map((ring, i) => ({ ring, i, p: project(ring.x, ring.y, ring.z) }))
    .filter(r => r.p && r.p.forward < 3600)
    .sort((a, b) => b.p.forward - a.p.forward);
  for (const { ring, i, p } of rings) {
    const isNext = state.sortie.kind === 'rings' && i === state.ringsDone % RINGS.length;
    const done = state.sortie.kind === 'rings' && i < state.ringsDone;
    const r = clamp(PLANE.ringRadius * p.scale, 3, 340);
    ctx.save();
    ctx.translate(p.x, p.y);
    if (isNext) {
      const pulse = 1 + Math.sin(t * 4.2) * 0.05;
      ctx.scale(pulse, pulse);
      ctx.shadowColor = 'rgba(255,205,60,0.9)';
      ctx.shadowBlur = 26;
    }
    ctx.strokeStyle = done ? 'rgba(110,220,150,0.75)' : isNext ? '#ffcf3f' : 'rgba(90,200,205,0.72)';
    ctx.lineWidth = clamp(r * 0.11, 2, 17);
    ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.94, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = isNext ? 'rgba(255,244,190,0.95)' : 'rgba(255,255,255,0.5)';
    ctx.lineWidth = clamp(r * 0.035, 1, 5);
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.9, r * 0.85, 0, 0, Math.PI * 2); ctx.stroke();
    // Pennants at the crown so a ring reads as built, not drawn.
    for (const side of [-1, 1]) {
      ctx.fillStyle = isNext ? '#e8452e' : '#2e7f8f';
      ctx.beginPath();
      ctx.moveTo(side * r * 0.72, -r * 0.68);
      ctx.lineTo(side * (r * 0.72 + r * 0.34), -r * 0.58 + Math.sin(t * 6 + i) * r * 0.05);
      ctx.lineTo(side * r * 0.72, -r * 0.46);
      ctx.closePath(); ctx.fill();
    }
    if (isNext && r > 26) {
      ctx.fillStyle = '#fff7d6';
      ctx.font = `bold ${clamp(r * 0.34, 13, 42)}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), 0, -r - 12);
    }
    ctx.restore();
    void ring;
  }
}

function drawCratesParticlesBirds(ctx, state, project) {
  for (const c of state.crates) {
    const p = project(c.x, c.y, c.z);
    if (!p) continue;
    const s = clamp(p.scale, 0.12, 2.4);
    if (!c.landed) {
      ctx.fillStyle = '#e8452e';
      ctx.beginPath();
      ctx.arc(p.x, p.y - 26 * s, 24 * s, Math.PI, 0);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f4efe2';
      ctx.beginPath();
      ctx.arc(p.x, p.y - 26 * s, 24 * s, Math.PI * 1.32, Math.PI * 1.68);
      ctx.lineTo(p.x, p.y - 26 * s);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(40,36,30,0.8)'; ctx.lineWidth = Math.max(1, 1.6 * s);
      for (const dx of [-20, 0, 20]) {
        ctx.beginPath(); ctx.moveTo(p.x + dx * s, p.y - 24 * s); ctx.lineTo(p.x, p.y - 4 * s); ctx.stroke();
      }
    }
    ctx.fillStyle = c.hit ? '#8a5a2e' : '#a06a34';
    ctx.fillRect(p.x - 13 * s, p.y - 12 * s, 26 * s, 24 * s);
    ctx.strokeStyle = '#5f3d1c'; ctx.lineWidth = Math.max(1, 2 * s);
    ctx.strokeRect(p.x - 13 * s, p.y - 12 * s, 26 * s, 24 * s);
    ctx.beginPath();
    ctx.moveTo(p.x - 13 * s, p.y); ctx.lineTo(p.x + 13 * s, p.y);
    ctx.stroke();
  }
  for (const p of state.particles) {
    const q = project(p.x, p.y, p.z);
    if (!q) continue;
    ctx.globalAlpha = clamp(1 - p.life / 1.6, 0, 1);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(q.x, q.y, clamp(7 * q.scale, 1.4, 13), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(30,40,52,0.85)';
  for (const b of state.birds) {
    const p = project(b.x, b.y, b.z);
    if (!p || p.forward > 1500) continue;
    const w = clamp(15 * p.scale, 3, 26);
    const flap = Math.sin(b.flap) * w * 0.45;
    ctx.lineWidth = Math.max(1.2, 2.2 * p.scale);
    ctx.beginPath();
    ctx.moveTo(p.x - w, p.y - flap);
    ctx.quadraticCurveTo(p.x - w * 0.4, p.y + w * 0.22, p.x, p.y);
    ctx.quadraticCurveTo(p.x + w * 0.4, p.y + w * 0.22, p.x + w, p.y - flap);
    ctx.stroke();
  }
}

// The mail plane from chase view: big wings, striped tail, pilot's scarf.
export function drawPlaneChase(ctx, state, t) {
  const cx = VIEW.w / 2, cy = 534 - state.pitch * 110;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(state.roll * 0.92);
  ctx.scale(0.84, 0.84);
  const bob = Math.sin(t * 2.1) * 3;
  ctx.translate(0, bob);
  // Propeller blur at the far nose.
  ctx.fillStyle = 'rgba(30,30,34,0.28)';
  ctx.beginPath(); ctx.ellipse(0, -118, 86, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(240,240,240,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, -118, 86, 15, 0, 0, Math.PI * 2); ctx.stroke();
  // Main wing, gently dihedral, red tips and cream stripes.
  for (const side of [-1, 1]) {
    const grad = ctx.createLinearGradient(0, 0, side * 252, 0);
    grad.addColorStop(0, '#f2e3c2'); grad.addColorStop(0.78, '#e8d3a8'); grad.addColorStop(1, '#c93b32');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(side * 26, -34);
    ctx.lineTo(side * 252, -58);
    ctx.quadraticCurveTo(side * 268, -52, side * 262, -34);
    ctx.lineTo(side * 246, 2);
    ctx.lineTo(side * 30, 16);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(90,60,30,0.45)'; ctx.lineWidth = 2; ctx.stroke();
    // Aileron line + registration on the right wing.
    ctx.strokeStyle = 'rgba(90,60,30,0.5)';
    ctx.beginPath(); ctx.moveTo(side * 150, -42); ctx.lineTo(side * 244, -16); ctx.stroke();
    if (side > 0) {
      ctx.fillStyle = '#7a2d24';
      ctx.font = 'bold 21px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.save(); ctx.translate(168, -22); ctx.rotate(-0.06); ctx.fillText('POST-1', 0, 0); ctx.restore();
    }
    // Wing struts down to the fuselage.
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(side * 118, -26); ctx.lineTo(side * 20, 44); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(side * 168, -34); ctx.lineTo(side * 22, 40); ctx.stroke();
  }
  // Fuselage tapering to the nose, mail-red cheatline.
  const body = ctx.createLinearGradient(-46, 0, 46, 0);
  body.addColorStop(0, '#d8c49c'); body.addColorStop(0.5, '#f6ead0'); body.addColorStop(1, '#cbb384');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -126);
  ctx.quadraticCurveTo(34, -104, 38, -46);
  ctx.quadraticCurveTo(40, 30, 24, 92);
  ctx.quadraticCurveTo(12, 122, 0, 124);
  ctx.quadraticCurveTo(-12, 122, -24, 92);
  ctx.quadraticCurveTo(-40, 30, -38, -46);
  ctx.quadraticCurveTo(-34, -104, 0, -126);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,30,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#c93b32';
  ctx.beginPath();
  ctx.moveTo(-37, -18); ctx.quadraticCurveTo(0, -4, 37, -18);
  ctx.lineTo(35, 2); ctx.quadraticCurveTo(0, 15, -35, 2);
  ctx.closePath(); ctx.fill();
  // Cockpit, pilot, streaming scarf.
  ctx.fillStyle = '#274b63';
  ctx.beginPath(); ctx.ellipse(0, -52, 25, 34, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(170,220,245,0.75)';
  ctx.beginPath(); ctx.ellipse(-8, -64, 10, 16, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8b88a';
  ctx.beginPath(); ctx.arc(0, -40, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5a3d26';
  ctx.beginPath(); ctx.arc(0, -46, 13.5, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#e8452e'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(8, -30);
  ctx.quadraticCurveTo(34, -16 + Math.sin(t * 9) * 6, 58, -2 + Math.sin(t * 9 + 1.4) * 9);
  ctx.stroke();
  // Tailplane and striped rudder, nearest the camera.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#e8d3a8';
    ctx.beginPath();
    ctx.moveTo(side * 12, 88);
    ctx.lineTo(side * 104, 74);
    ctx.lineTo(side * 108, 96);
    ctx.lineTo(side * 14, 112);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(90,60,30,0.45)'; ctx.stroke();
    ctx.fillStyle = '#c93b32';
    ctx.fillRect(side > 0 ? 84 : -108, 76, 24, 20);
  }
  ctx.fillStyle = '#c93b32';
  ctx.beginPath();
  ctx.moveTo(-7, 58); ctx.lineTo(0, 26); ctx.lineTo(7, 58); ctx.lineTo(9, 118); ctx.lineTo(-9, 118);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f6ead0';
  ctx.fillRect(-8, 78, 16, 10); ctx.fillRect(-8.6, 98, 17.2, 10);
  // Fixed gear with spats when lowered.
  if (state.gearDown || state.phase === 'landed') {
    for (const side of [-1, 1]) {
      ctx.strokeStyle = '#4a4238'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(side * 24, 34); ctx.lineTo(side * 52, 82); ctx.stroke();
      ctx.fillStyle = '#26262a';
      ctx.beginPath(); ctx.ellipse(side * 56, 92, 13, 19, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c93b32';
      ctx.beginPath(); ctx.ellipse(side * 56, 84, 15, 12, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}

// Cockpit view: nose, prop arc, wing roots and a framed windscreen.
export function drawCockpit(ctx, state, t) {
  ctx.save();
  ctx.translate(VIEW.w / 2, VIEW.h / 2);
  ctx.rotate(state.roll * 0.35);
  ctx.translate(-VIEW.w / 2, -VIEW.h / 2);
  // Prop arc.
  ctx.strokeStyle = 'rgba(30,30,34,0.4)';
  ctx.lineWidth = 16;
  ctx.beginPath(); ctx.arc(640, 536, 192, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(640, 536, 192, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
  // Nose cowl.
  const cowl = ctx.createLinearGradient(500, 0, 780, 0);
  cowl.addColorStop(0, '#a8322a'); cowl.addColorStop(0.5, '#d84a3a'); cowl.addColorStop(1, '#93302a');
  ctx.fillStyle = cowl;
  ctx.beginPath();
  ctx.moveTo(524, 720); ctx.quadraticCurveTo(552, 566, 640, 546);
  ctx.quadraticCurveTo(728, 566, 756, 720);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f6ead0';
  ctx.font = 'bold 25px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('SKYWARD POST', 640, 648);
  // Wing roots sweeping in from both sides.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#e8d3a8';
    ctx.beginPath();
    ctx.moveTo(side < 0 ? 0 : VIEW.w, 640);
    ctx.lineTo(side < 0 ? 470 : 810, 566);
    ctx.lineTo(side < 0 ? 500 : 780, 624);
    ctx.lineTo(side < 0 ? 0 : VIEW.w, 720);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c93b32';
    ctx.fillRect(side < 0 ? 0 : VIEW.w - 90, 636, 90, 84);
  }
  ctx.restore();
  // Windscreen frame (unrotated, like the real thing around your head).
  ctx.strokeStyle = 'rgba(38,32,26,0.92)';
  ctx.lineWidth = 17;
  ctx.strokeRect(26, 22, VIEW.w - 52, VIEW.h - 44);
  ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(640, 22); ctx.lineTo(640, 128); ctx.stroke();
  void t;
}

export function drawScene(ctx, state, t) {
  drawSky(ctx, state, t);
  drawMountains(ctx, state, 0);
  drawMountains(ctx, state, 1);
  const project = makeProjector(state);
  drawGround(ctx, state, project);
  drawRunway(ctx, state, project, t);
  drawObjectives(ctx, state, project, t);
  drawCratesParticlesBirds(ctx, state, project);
  // Low cloud puffs you can fly through.
  for (let ix = -3; ix <= 3; ix++) {
    for (let iz = -3; iz <= 3; iz++) {
      const wx = Math.floor(state.x / 1100 + ix) * 1100 + hash2(ix * 9, iz * 4) * 700;
      const wz = Math.floor(state.z / 1100 + iz) * 1100 + hash2(ix * 4, iz * 9) * 700;
      const p = project(wx, 1250 + hash2(ix, iz) * 420, wz);
      if (!p || p.forward < 260 || p.forward > 3200) continue;
      ctx.fillStyle = 'rgba(255,255,255,0.66)';
      const w = clamp(190 * p.scale, 18, 330);
      for (const [dx, dy, r] of [[0, 0, 1], [-0.6, 0.16, 0.68], [0.6, 0.14, 0.72]]) {
        ctx.beginPath();
        ctx.ellipse(p.x + dx * w, p.y + dy * w * 0.4, w * 0.55 * r, w * 0.2 * r, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  if (state.camera === 'cockpit') drawCockpit(ctx, state, t);
  else drawPlaneChase(ctx, state, t);
}
