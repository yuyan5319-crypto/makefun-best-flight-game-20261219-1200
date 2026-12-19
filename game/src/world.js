// The valley itself: where the rings hang, where the runway lies, which
// fields are wheat and which are water, and where the villages cluster.
// Coordinates are world units; the plane flies in x/z with y as altitude.
// Heading 0 faces north (-z), heading PI/2 faces east (+x).

import { hash2 } from './config.js';

export const RUNWAY = { x: 0, z: 900, length: 620, width: 64, heading: Math.PI / 2, name: '09' };
// Runway 09 runs east: threshold at the west end, numbers painted there.
export const runwayThreshold = { x: RUNWAY.x - RUNWAY.length / 2, z: RUNWAY.z };

// Twelve rings in a tour of the valley: low over the river, high over the
// ridge, a slalom through the pines, home over the runway.
export const RINGS = [
  { x: 520,   z: 860,   y: 300 },
  { x: 1150,  z: 620,   y: 420 },
  { x: 1650,  z: 60,    y: 620 },
  { x: 1500,  z: -640,  y: 880 },
  { x: 820,   z: -1120, y: 1080 },
  { x: 60,    z: -1280, y: 760 },
  { x: -720,  z: -1020, y: 520 },
  { x: -1280, z: -420,  y: 380 },
  { x: -1420, z: 260,   y: 640 },
  { x: -980,  z: 820,   y: 920 },
  { x: -420,  z: 1180,  y: 560 },
  { x: 140,   z: 900,   y: 330 },
];

// Painted drop targets beside farmsteads and the village green.
export const DROP_TARGETS = [
  { x: 900, z: 300, name: 'Miller Farm' },
  { x: 300, z: -500, name: 'Old Mill' },
  { x: -800, z: -200, name: 'Pine Hollow' },
  { x: -1100, z: 700, name: 'West Orchard' },
  { x: 1400, z: -300, name: 'East Quarry' },
  { x: -200, z: 1500, name: 'South Fen' },
];

// Rescue beacon fires: smoke columns you must fly close past.
export const BEACONS = [
  { x: 1700, z: 900, name: 'Lighthouse Hill' },
  { x: -1700, z: -900, name: 'Broken Bridge' },
  { x: 200, z: -1750, name: 'North Pass' },
  { x: -1500, z: 1400, name: 'Marsh Hut' },
  { x: 1900, z: -1200, name: 'Signal Rock' },
];

export const VILLAGES = [
  { x: 420, z: 1240, name: 'Bramblewick', houses: 26 },
  { x: -900, z: -650, name: 'Pine Hollow', houses: 16 },
  { x: 1250, z: -850, name: 'Quarry Town', houses: 18 },
];

// A river that bends through the valley; distance to it paints the ground blue.
export function riverDistance(x, z) {
  const centre = 620 * Math.sin(z / 900) + 240 * Math.sin(z / 340 + 1.7);
  return Math.abs(x - centre);
}

export function lakeDistance(x, z) {
  const dx = (x + 1750) / 620, dz = (z - 250) / 430;
  return Math.sqrt(dx * dx + dz * dz);
}

// What kind of ground is this cell? Drives the patchwork colours.
export function groundKind(x, z) {
  if (lakeDistance(x, z) < 1) return 'lake';
  if (riverDistance(x, z) < 85) return 'river';
  for (const v of VILLAGES) {
    const d = Math.hypot(x - v.x, z - v.z);
    if (d < 300) return 'village';
  }
  const h = hash2(Math.floor(x / 260), Math.floor(z / 260));
  if (h < 0.34) return 'wheat';
  if (h < 0.58) return 'meadow';
  if (h < 0.78) return 'forest';
  if (h < 0.9) return 'plough';
  return 'pasture';
}

export const GROUND_COLOURS = {
  wheat:   ['#d9a84e', '#c99a3f'],
  meadow:  ['#6fae4e', '#5f9c42'],
  forest:  ['#2e6b3a', '#265c31'],
  plough:  ['#8a5a36', '#7a4e2e'],
  pasture: ['#8fbf5f', '#7fb153'],
  village: ['#a8a29a', '#97917f'],
  river:   ['#3d7ea6', '#35708f'],
  lake:    ['#2f6f9e', '#286284'],
};

// Is this point on the runway strip (with a little grass margin)?
export function onRunway(x, z, margin = 0) {
  return Math.abs(z - RUNWAY.z) <= RUNWAY.width / 2 + margin &&
         Math.abs(x - RUNWAY.x) <= RUNWAY.length / 2 + margin;
}

// Ridge height at a bearing: the ring of mountains that walls the valley.
export function ridgeHeight(bearing) {
  return 0.55
    + 0.28 * Math.sin(bearing * 3 + 1.2)
    + 0.17 * Math.sin(bearing * 7 + 4.0)
    + 0.10 * Math.sin(bearing * 13 + 0.6);
}
