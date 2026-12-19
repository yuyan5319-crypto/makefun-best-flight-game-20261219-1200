// Skyward Post — entry point. Wires input, flight model, renderer, HUD
// and sound into one loop, and stages the four screenshot scenes the
// maker captured (?shot=1..4) from the game's own live state.

import { newFlight, stepFlight, dropCrate, say } from './flight.js';
import { drawScene } from './render.js';
import { drawHud } from './hud.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const audio = makeAudio();
let state = newFlight(0);
let lastRings = 0, lastPhase = state.phase;

function restart(sortieIndex = state.sortieIndex) {
  const camera = state.camera;
  state = newFlight(sortieIndex);
  state.camera = camera;
  lastRings = 0; lastPhase = state.phase;
  say(state, `${state.sortie.name} — ${state.sortie.blurb}`, 4.5);
}
say(state, 'Ring 1 is dead ahead over the runway. Bank with ← →, throttle W/S.', 4.5);

const input = makeInput(canvas, {
  onFirstGesture: () => audio.start(),
  onDrop: () => { if (dropCrate(state)) audio.thud(); },
  onToggle: (field) => {
    state[field] = !state[field];
    say(state, `${field === 'gearDown' ? 'Gear' : field === 'flaps' ? 'Flaps' : 'Brakes'} ${state[field] ? 'down/on' : 'up/off'}`, 1.6);
  },
  onCamera: () => {
    state.camera = state.camera === 'chase' ? 'cockpit' : 'chase';
    say(state, `${state.camera === 'chase' ? 'Chase' : 'Cockpit'} camera`, 1.6);
  },
  onPause: () => {
    if (state.phase === 'flying' || state.phase === 'landed') {
      state.resumePhase = state.phase;
      state.phase = 'paused';
    } else if (state.phase === 'paused') {
      state.phase = state.resumePhase || 'flying';
    }
  },
  onRestart: () => restart(),
  onMute: () => say(state, audio.toggleMute() ? 'Sound off' : 'Sound on', 1.4),
  onSortie: (i) => restart(i),
});

// Screenshot staging: real game states, posed mid-sortie, physics held.
const shot = new URLSearchParams(location.search).get('shot');
function stageShot(n) {
  if (n === '1') {           // Cover: chase view climbing for the high ring 3.
    state = newFlight(0);
    Object.assign(state, { x: 1046, z: 306, y: 512, heading: 1.19, roll: -0.27, pitch: 0.07, speed: 128, throttle: 0.74, ringsDone: 2, score: 462, time: 41 });
    say(state, 'Ring 3 high ahead — climb and thread the brass!', 99);
  } else if (n === '2') {    // Cockpit final approach to runway 09.
    state = newFlight(2);
    Object.assign(state, { x: -880, z: 906, y: 242, heading: Math.PI / 2 + 0.015, roll: 0.05, pitch: -0.055, speed: 73, throttle: 0.34, gearDown: true, flaps: true, score: 0, time: 64, camera: 'cockpit', verticalSpeed: -118 });
    say(state, 'Final for runway 09 — gear down, flaps down, 73 kt.', 99);
  } else if (n === '3') {    // Mail crate under canopy over the Old Mill target.
    state = newFlight(1);
    Object.assign(state, { x: -520, z: -302, y: 268, heading: 1.33, roll: 0.2, pitch: 0.02, speed: 104, throttle: 0.58, dropsDone: 1, score: 286, time: 47 });
    state.crates.push({ x: -60, z: -380, y: 182, vx: 30, vz: -6, vy: -40, landed: false, hit: false });
    state.crates.push({ x: 906, z: 306, y: 4, vx: 0, vz: 0, vy: 0, landed: true, hit: true });
    say(state, 'Crate away for the Old Mill — lead the bullseye!', 99);
  } else if (n === '4') {    // Dusk storm, banked hard for the high ring.
    state = newFlight(5);
    Object.assign(state, { x: 260, z: -940, y: 972, heading: 1.21, roll: -0.36, pitch: 0.06, speed: 141, throttle: 0.86, ringsDone: 4, score: 1180, time: 83, fuel: 34, damage: 36 });
    say(state, 'Dusk storm — crab into the gust, ring 5 high ahead!', 99);
  }
  state.messageUntil = 9999;
}
if (shot) stageShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  if (!shot) {
    stepFlight(state, input.read(), dt);
    if (state.ringsDone !== lastRings) { audio.ring(); lastRings = state.ringsDone; }
    if (state.phase !== lastPhase) {
      if (state.phase === 'crashed' || state.phase === 'landed') audio.thud();
      if (state.phase === 'complete') audio.ring();
      lastPhase = state.phase;
    }
    audio.update(state);
  }
  drawScene(ctx, state, shot ? 12.4 : t);
  drawHud(ctx, state, shot ? 12.4 : t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
