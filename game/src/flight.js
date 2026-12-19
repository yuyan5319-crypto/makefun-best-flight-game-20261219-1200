// Flight model and sortie rules. Throttle buys speed, speed buys lift,
// pitch trades one for the other, bank turns you, and the tank and the
// airframe both keep score of how kindly you flew.

import { PLANE, SORTIES, clamp, angleDelta } from './config.js';
import { RINGS, DROP_TARGETS, BEACONS, RUNWAY, onRunway } from './world.js';

export function newFlight(sortieIndex = 0) {
  const sortie = SORTIES[sortieIndex];
  return {
    sortieIndex, sortie,
    phase: 'flying',           // flying | landed | crashed | complete | paused
    time: 0, score: 0, message: '', messageUntil: 0,
    // Airborne eastbound over the fields, runway behind-left, ring 1 ahead.
    x: -260, z: 760, y: 430,
    heading: Math.PI / 2 - 0.12, pitch: 0.02, roll: 0,
    speed: 112, throttle: 0.62, verticalSpeed: 0,
    fuel: sortie.fuel, damage: 0,
    gearDown: false, flaps: false, brakes: false,
    ringsDone: 0, dropsDone: 0, beaconsFound: new Set(),
    crates: [], particles: [], birds: [],
    wind: sortie.id === 'storm' ? 14 : 4,
    gustPhase: Math.random() * 10,
    camera: 'chase',           // chase | cockpit | wing
    stallWarning: false, landedAt: 0, touchdownSpeed: 0,
    best: Number(localStorage.getItem('skyward-post-best') || 0),
  };
}

export function say(state, text, seconds = 3.2) {
  state.message = text;
  state.messageUntil = state.time + seconds;
}

export function nextObjective(state) {
  const s = state.sortie;
  if (s.kind === 'rings') {
    const ring = RINGS[state.ringsDone % RINGS.length];
    return { ...ring, label: `RING ${state.ringsDone + 1}/${s.target}` };
  }
  if (s.kind === 'drops') {
    const t = DROP_TARGETS[state.dropsDone % DROP_TARGETS.length];
    return { x: t.x, z: t.z, y: 0, label: `DROP · ${t.name.toUpperCase()}` };
  }
  if (s.kind === 'beacons') {
    const left = BEACONS.filter((b, i) => !state.beaconsFound.has(i));
    if (left.length) return { x: left[0].x, z: left[0].z, y: 160, label: `BEACON · ${left[0].name.toUpperCase()}` };
    return { x: RUNWAY.x, z: RUNWAY.z, y: 0, label: 'LAND ON RUNWAY 09' };
  }
  return { x: RUNWAY.x - 160, z: RUNWAY.z, y: 0, label: 'LAND ON RUNWAY 09' };
}

export function objectiveDistance(state) {
  const o = nextObjective(state);
  return Math.hypot(o.x - state.x, o.z - state.z, (o.y || 0) - state.y);
}

export function dropCrate(state) {
  if (state.phase !== 'flying' || state.sortie.kind !== 'drops') return false;
  const vx = Math.sin(state.heading) * state.speed * 0.55;
  const vz = -Math.cos(state.heading) * state.speed * 0.55;
  state.crates.push({ x: state.x, z: state.z, y: state.y, vx, vz, vy: 0, landed: false, hit: false });
  say(state, 'Crate away!', 1.4);
  return true;
}

function burst(state, x, y, z, colour, count = 26, spread = 60) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x, y, z, colour, life: 0,
      vx: (Math.random() - 0.5) * spread,
      vy: Math.random() * spread * 0.7,
      vz: (Math.random() - 0.5) * spread,
    });
  }
}

function completeSortie(state, bonus) {
  state.phase = 'complete';
  const timeBonus = Math.max(0, Math.round((state.sortie.par - state.time) * 4));
  const careBonus = Math.round((100 - state.damage) * 2 + state.fuel * 1.5);
  state.score += bonus + timeBonus + careBonus;
  state.breakdown = { bonus, timeBonus, careBonus };
  if (state.score > state.best) {
    state.best = state.score;
    try { localStorage.setItem('skyward-post-best', String(state.best)); } catch { /* private mode */ }
  }
}

function checkObjectives(state, prev) {
  const s = state.sortie;
  if (s.kind === 'rings' && state.ringsDone < s.target) {
    const ring = RINGS[state.ringsDone % RINGS.length];
    // Did the flight path cross the ring's disc this step?
    const dNow = Math.hypot(state.x - ring.x, state.z - ring.z);
    const dPrev = Math.hypot(prev.x - ring.x, prev.z - ring.z);
    const heightOff = Math.abs(state.y - ring.y);
    if (dPrev > 30 && dNow <= 90 && heightOff < PLANE.ringRadius + 26) {
      const centre = clamp(1 - Math.hypot(dNow, heightOff) / 110, 0, 1);
      const points = Math.round(120 + centre * 180);
      state.score += points;
      state.ringsDone++;
      burst(state, ring.x, ring.y, ring.z, centre > 0.7 ? '#ffd94d' : '#7ee2a8', 34);
      say(state, centre > 0.7 ? `Dead centre! +${points}` : `Ring ${state.ringsDone} threaded +${points}`);
      if (state.ringsDone >= s.target) completeSortie(state, 600);
    }
  }
  if (s.kind === 'beacons') {
    BEACONS.forEach((b, i) => {
      if (!state.beaconsFound.has(i) && Math.hypot(state.x - b.x, state.z - b.z) < 330 && state.y < 900) {
        state.beaconsFound.add(i);
        state.score += 200;
        burst(state, b.x, 180, b.z, '#ffb35c', 30);
        say(state, `${b.name} found! ${state.beaconsFound.size}/${s.target}  +200`);
      }
    });
  }
}

function updateCrates(state, dt) {
  for (const c of state.crates) {
    if (c.landed) continue;
    c.vy -= 240 * dt;
    c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt;
    c.vx *= (1 - 0.35 * dt); c.vz *= (1 - 0.35 * dt); // parachute drag
    if (c.y <= 4) {
      c.y = 4; c.landed = true;
      const target = DROP_TARGETS[state.dropsDone % DROP_TARGETS.length];
      const miss = Math.hypot(c.x - target.x, c.z - target.z);
      if (state.sortie.kind === 'drops' && miss < 150) {
        c.hit = true;
        const points = Math.round(320 - miss * 1.4);
        state.score += points;
        state.dropsDone++;
        burst(state, c.x, 30, c.z, '#ffd94d', 30);
        say(state, miss < 45 ? `Bullseye at ${target.name}! +${points}` : `Delivered to ${target.name} +${points}`);
        if (state.dropsDone >= state.sortie.target) completeSortie(state, 600);
      } else {
        say(state, `Crate down ${Math.round(miss)} m from ${target.name} — lead it less, fly lower.`);
      }
    }
  }
}

function touchGround(state) {
  const aligned = Math.abs(angleDelta(state.heading, RUNWAY.heading)) < 0.35 ||
                  Math.abs(angleDelta(state.heading, RUNWAY.heading + Math.PI)) < 0.35;
  const gentle = state.verticalSpeed > -260 && state.speed < 96;
  if (onRunway(state.x, state.z, 10) && aligned && state.gearDown && gentle) {
    state.touchdownSpeed = Math.round(state.speed);
    state.phase = 'landed';
    state.landedAt = state.time;
    const greased = state.speed < 75 && state.verticalSpeed > -130;
    const points = greased ? 700 : 420;
    state.score += points;
    burst(state, state.x, 20, state.z, '#ffffff', 18, 36);
    say(state, greased ? `Greased it at ${state.touchdownSpeed} kt! +${points}` : `Down at ${state.touchdownSpeed} kt +${points}`, 5);
    if (state.sortie.kind === 'land' || (state.sortie.kind === 'beacons' && state.beaconsFound.size >= state.sortie.target)) {
      completeSortie(state, 300);
    } else {
      // A landing mid-sortie refuels and patches you up, then you roll again.
      state.fuel = Math.min(100, state.fuel + 55);
      state.damage = Math.max(0, state.damage - 45);
      say(state, 'Refuelled & patched. Throttle up (W) to roll again.', 5);
    }
    return;
  }
  state.phase = 'crashed';
  state.damage = 100;
  burst(state, state.x, 24, state.z, '#ff8a4d', 60, 110);
  const why = !state.gearDown ? 'Gear was up!' : !onRunway(state.x, state.z, 10)
    ? 'That was a field, not runway 09.' : !aligned ? 'Crosswise to the runway!' : 'Too fast, too steep.';
  say(state, `Bent the mail plane. ${why} Press R to try again.`, 6);
}

// input: {pitch:-1..1, roll:-1..1, throttle:-1..1, rudder:-1..1}
export function stepFlight(state, input, dt) {
  if (state.phase === 'paused' || state.phase === 'complete' || state.phase === 'crashed') return;
  state.time += dt;
  const prev = { x: state.x, z: state.z, y: state.y };

  if (state.phase === 'landed') {
    state.throttle = clamp(state.throttle + input.throttle * dt * 0.55, 0, 1);
    state.speed = clamp(state.speed + (state.throttle * 90 - 26 - state.speed * 0.22) * dt, 0, 130);
    state.x += Math.sin(state.heading) * state.speed * dt * 0.55;
    state.z += -Math.cos(state.heading) * state.speed * dt * 0.55;
    state.roll *= 0.9; state.pitch *= 0.9; state.y = 6;
    if (state.speed > 62 && input.pitch > 0.2) {
      state.phase = 'flying'; state.y = 26; state.pitch = 0.16;
      say(state, 'Airborne again. The valley is yours.');
    }
    updateCrates(state, dt);
    return;
  }

  // Controls answer more crisply with airspeed, mushily near the stall.
  const authority = clamp(state.speed / 110, 0.35, 1.25);
  state.roll = clamp(state.roll + input.roll * dt * 2.4 * authority, -1.15, 1.15);
  if (input.roll === 0) state.roll *= Math.pow(0.35, dt); // wings level themselves
  state.pitch = clamp(state.pitch + input.pitch * dt * 0.85 * authority, -0.62, 0.58);
  if (input.pitch === 0) state.pitch *= Math.pow(0.55, dt);
  state.throttle = clamp(state.throttle + input.throttle * dt * 0.6, 0, 1);

  // Banked lift turns the nose; rudder trims it.
  state.heading += (Math.sin(state.roll) * 0.62 * authority + input.rudder * 0.22) * dt;

  // Energy: engine pushes, drag and climbing tax, diving pays back.
  const engine = state.throttle * 118 * (state.fuel > 0 ? 1 : 0);
  const drag = 0.0038 * state.speed * state.speed * (state.flaps ? 1.5 : 1) * (state.gearDown ? 1.18 : 1);
  const gravityTrade = -Math.sin(state.pitch) * 165;
  state.speed = clamp(state.speed + (engine - drag + gravityTrade - (state.brakes ? 55 : 0)) * dt, 0, PLANE.maxSpeed + 30);

  state.stallWarning = state.speed < PLANE.stallSpeed + 9;
  const lift = clamp((state.speed - PLANE.stallSpeed * (state.flaps ? 0.8 : 1)) / 55, -1, 1);
  state.verticalSpeed = Math.sin(state.pitch) * state.speed * 2.4 * Math.max(lift, 0)
    - (lift < 0 ? -lift * 165 : 0) - (state.throttle < 0.12 ? 26 : 0);

  // Wind: a steady push plus gusts on the storm sortie.
  state.gustPhase += dt;
  const gust = state.sortie.id === 'storm' ? Math.sin(state.gustPhase * 0.9) * 16 + Math.sin(state.gustPhase * 2.7) * 7 : Math.sin(state.gustPhase * 0.5) * 3;
  const windX = (state.wind + gust) * 0.9;

  const forward = state.speed * 0.58;
  state.x += (Math.sin(state.heading) * forward + windX * 0.24) * dt;
  state.z += (-Math.cos(state.heading) * forward) * dt;
  state.y = clamp(state.y + state.verticalSpeed * dt * 0.95, 0, PLANE.maxAltitude);
  if (state.y >= PLANE.maxAltitude) state.pitch = Math.min(state.pitch, 0);

  // Fuel and wear.
  if (state.fuel > 0) state.fuel = Math.max(0, state.fuel - PLANE.fuelBurnPerSecond * (0.25 + state.throttle * 1.5) * dt * 2.2);
  if (state.fuel === 0 && state.throttle > 0) say(state, 'Tank dry — glide for runway 09!', 2.4);
  if (state.speed > PLANE.maxSpeed) state.damage = clamp(state.damage + dt * 2.2, 0, 100);
  if (state.damage >= 100) { state.phase = 'crashed'; say(state, 'The airframe gave up. Press R.', 6); }

  // Birds scatter when you blunder through their patch of sky.
  if (Math.random() < dt * 0.25 && state.birds.length < 14) {
    state.birds.push({ x: state.x + (Math.random() - 0.5) * 900, z: state.z - 700, y: state.y + (Math.random() - 0.5) * 160, flap: Math.random() * 9 });
  }
  for (const b of state.birds) { b.x += 26 * dt; b.flap += dt * 11; }
  state.birds = state.birds.filter(b => Math.hypot(b.x - state.x, b.z - state.z) < 1800);

  for (const p of state.particles) {
    p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= 90 * dt;
  }
  state.particles = state.particles.filter(p => p.life < 1.6);
  if (state.damage > 55 && Math.random() < dt * 22) {
    state.particles.push({ x: state.x, y: state.y, z: state.z, vx: 0, vy: 18, vz: 0, colour: 'rgba(60,60,60,0.55)', life: 0 });
  }

  updateCrates(state, dt);
  checkObjectives(state, prev);
  if (state.y <= 7 && state.phase === 'flying') touchGround(state);
}
