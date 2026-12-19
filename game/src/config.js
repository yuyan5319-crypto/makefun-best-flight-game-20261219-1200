// Skyward Post — shared constants, the six sorties, and small math helpers.
// One valley, one mail plane, twelve brass rings strung over it. Every sortie
// reuses the same sky but asks for a different kind of flying: thread rings,
// drop mail on painted targets, land gently, or nurse a thirsty tank home.

export const VIEW = { w: 1280, h: 720, horizon: 262, focal: 760 };

export const PLANE = {
  stallSpeed: 38,        // knots: below this the wing stops holding you
  cruiseSpeed: 118,
  maxSpeed: 196,
  maxAltitude: 2600,     // feet above the valley floor
  ringRadius: 46,        // world units; generous, but the centre pays more
  fuelBurnPerSecond: 0.16,
  tankSize: 100,
};

export const SORTIES = [
  { id: 'rings',  name: '1 · RING RUN',        goal: 'Thread all 12 brass rings in order',   kind: 'rings',  target: 12, par: 150, fuel: 100, blurb: 'Bank early, climb through the high ones, dive for the low ones.' },
  { id: 'mail',   name: '2 · MAIL DROP',       goal: 'Drop 6 mail crates on the red targets', kind: 'drops',  target: 6,  par: 170, fuel: 100, blurb: 'Space releases a crate. Lead the target — crates keep your speed.' },
  { id: 'landing',name: '3 · GREASED LANDING', goal: 'Land on runway 09 under 75 kt, gear down', kind: 'land', target: 1, par: 120, fuel: 80, blurb: 'Flaps (F), gear (G), a long flat final. Gentle wins.' },
  { id: 'rescue', name: '4 · VALLEY RESCUE',   goal: 'Visit 5 beacon fires, then land',      kind: 'beacons',target: 5,  par: 210, fuel: 100, blurb: 'Fly within sight of each smoke column to mark it found.' },
  { id: 'economy',name: '5 · THRIFTY TANK',    goal: 'Thread 8 rings on 42% fuel',           kind: 'rings',  target: 8,  par: 190, fuel: 42,  blurb: 'Throttle discipline: glide the descents, sip on the climbs.' },
  { id: 'storm',  name: '6 · DUSK STORM',      goal: 'Thread 10 rings in gusting dusk wind', kind: 'rings',  target: 10, par: 180, fuel: 100, blurb: 'Crosswind shoves you sideways. Crab into it, trust the compass.' },
];

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const TAU = Math.PI * 2;

// Shortest signed turn from angle a to angle b, in radians.
export function angleDelta(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

// Deterministic hash so the valley is the same valley every flight.
export function hash2(x, z) {
  let n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function compassLabel(headingRad) {
  const deg = ((headingRad * 180 / Math.PI) % 360 + 360) % 360;
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return { deg: Math.round(deg), point: points[Math.round(deg / 45) % 8] };
}
