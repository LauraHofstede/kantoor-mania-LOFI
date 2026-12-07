import * as THREE from 'three';
import { COLORS, FORBIDDEN, RAMP, WALL, WEST, rampHeight } from './config.js';
import { slab, block, cylinder, sphere, blob, rect, material, SHARP } from './helpers.js';
import { buildWall, door, windowAt } from './walls.js';
import { PoolTable } from './pool.js';
import { buildGoats } from './goats.js';
import { buildCat } from './cat.js';
import { grassTexture, carpetTexture, tileTexture, plasterTexture, tile } from './textures.js';

const GLASS = { transparent: true, opacity: 0.4, roughness: 0.1 };
const METAL = { metalness: 0.6, roughness: 0.35 };
const GROUND_Y = -0.02;
const LAWN = { reach: 240, tileSize: 2.4 };
const ROOF = { overhang: 0.4, thickness: 0.18, color: 0x4a4744 };
const FLOORS = { carpet: { color: COLORS.carpet, tileSize: 1.1 }, tiles: { color: COLORS.carpetHall, tileSize: 1.2 } };
// South wall of the kitchen, in line with the south wall of the pool room
const KITCHEN_SOUTH = 11.3;
const BOTTLE_COLORS = [0xc98a2b, 0x2f7a46, 0xe8e2d0, 0x7a3b1c, 0x2a56b8, 0xd9b44a, 0xa3261d];

const WALLS = [
  { id: 'north', axis: 'x', at: 0, from: WEST, to: 12, openings: [windowAt(1.2, 2.4), windowAt(3.4, 4.6), windowAt(8.9, 10.1)] },
  { id: 'east', axis: 'z', at: 12, from: 0, to: 11.3, openings: [windowAt(6.0, 7.2), windowAt(8.0, 9.2)] },
  { id: 'south', axis: 'x', at: 11.3, from: 6.8, to: 12 },
  { id: 'west', axis: 'z', at: WEST, from: 0, to: 8.2 },
  { id: 'divider', axis: 'x', at: 8.2, from: WEST, to: 6.8, openings: [door(2.1, 3.0, -1)] },
  { id: 'kitchenEast', axis: 'z', at: 6.8, from: 8.2, to: 11.3, openings: [door(9.2, 10.1, 1)] },
  { id: 'kitchenSouth', axis: 'x', at: KITCHEN_SOUTH, from: 3.3, to: 6.8, openings: [windowAt(4.5, 5.7)] },
  { id: 'hallWest', axis: 'z', at: 1, from: 9.4, to: 12 },
  { id: 'hallNotch', axis: 'x', at: 9.4, from: WEST, to: 1 },
  { id: 'hallSouth', axis: 'x', at: 12, from: 1, to: 3.3, openings: [door(2.1, 3.0, 1, COLORS.frontDoor)] },
  { id: 'hallEast', axis: 'z', at: 3.3, from: 10.5, to: 12 },
  { id: 'workshopWest', axis: 'z', at: 6.5, from: 3.2, to: 4.9 },
  { id: 'workshopNook', axis: 'x', at: 3.2, from: 6.5, to: 7.6 },
  { id: 'workshopSouth', axis: 'x', at: 4.9, from: 6.5, to: 12, openings: [windowAt(7.0, 11.6, 0.9, 2.3)] },
];

export function buildWorld(scene) {
  const world = {
    root: new THREE.Group(),
    colliders: [],
    // Full-height walls and windows: what the third-person camera may not look through or sit inside
    cameraBlockers: [],
    // The rooms, as rectangles: used for the floors, the ceiling and to know what is indoors
    rooms: ROOMS.map((room) => room.area),
    walls: new Map(),
    doors: [],
    interactables: [],
    partyLights: [],
    seats: {},
    animations: [],
    // Animals the player can stroke: { id, animal, reaction }, where animal has x, z and enjoyPetting(x, z, seconds)
    pets: [],
  };
  scene.add(world.root);

  buildFloors(world);
  buildCeiling(world);
  WALLS.forEach((spec) => buildWall(world, spec));
  material(COLORS.wall).map = plasterTexture();
  buildRamp(world);
  buildLounge(world);
  buildDjBooth(world);
  buildBar(world);
  buildPoolRoom(world);
  buildWorkshop(world);
  buildForbiddenHaze(world);
  buildKitchen(world);
  buildHall(world);
  buildStairs(world);
  buildGarden(world);
  buildPartyLights(world);
  return world;
}

/** Adds a floor-standing box that also blocks the player. */
function furniture(world, x0, z0, x1, z1, y0, y1, color, options) {
  world.colliders.push(rect(x0, z0, x1, z1));
  return slab(world.root, x0, z0, x1, z1, y0, y1, color, options);
}

function interactable(world, id, prompt, zone, reach) {
  world.interactables.push({ id, prompt, zone, reach });
}

// Every room as a rectangle, with the kind of floor in it
const ROOMS = [
  { area: rect(WEST, 0, 12, 8.2), floor: 'carpet' },
  { area: rect(6.8, 8.2, 12, 11.3), floor: 'carpet' },
  { area: rect(WEST, 8.2, 6.8, 9.4), floor: 'tiles' },
  { area: rect(1, 9.4, 6.8, 10.5), floor: 'tiles' },
  { area: rect(1, 10.5, 3.3, 12), floor: 'tiles' },
  { area: rect(3.3, 10.5, 6.8, KITCHEN_SOUTH), floor: 'tiles' },
];

/** Lawn to the horizon, carpet in the living room and pool room, tiles in the hall and kitchen. */
function buildFloors({ root }) {
  const lawn = slab(root, -LAWN.reach, -LAWN.reach, LAWN.reach, LAWN.reach, -0.3, GROUND_Y, COLORS.grass, SHARP);
  tile(lawn, grassTexture(), (LAWN.reach * 2) / LAWN.tileSize, (LAWN.reach * 2) / LAWN.tileSize);
  const textures = { carpet: carpetTexture(), tiles: tileTexture() };
  for (const { area, floor } of ROOMS) {
    const mesh = slab(root, area.x0, area.z0, area.x1, area.z1, -0.1, 0, COLORS.carpet, SHARP);
    const tileSize = FLOORS[floor].tileSize;
    tile(mesh, textures[floor], (area.x1 - area.x0) / tileSize, (area.z1 - area.z0) / tileSize, FLOORS[floor].color);
  }
}

/** One flat ceiling over all rooms. Hidden while the start menu looks down into the house. */
function buildCeiling(world) {
  world.ceiling = new THREE.Group();
  for (const area of world.rooms) {
    slab(world.ceiling, area.x0 - 0.08, area.z0 - 0.08, area.x1 + 0.08, area.z1 + 0.08, WALL.height, WALL.height + 0.14, 0xf3efe6, SHARP);
    // The roof on top of it sticks out over the walls
    slab(world.ceiling, area.x0 - ROOF.overhang, area.z0 - ROOF.overhang, area.x1 + ROOF.overhang, area.z1 + ROOF.overhang, WALL.height + 0.14, WALL.height + 0.14 + ROOF.thickness, ROOF.color, SHARP);
  }
  world.root.add(world.ceiling);
}

function buildRamp(world) {
  const g = world.root;
  const { x0, x1, z0, z1, deck, transition, base } = RAMP;
  const top = rampHeight(x0);
  const midZ = (z0 + z1) / 2;
  const depth = z1 - z0;

  slab(g, x0, z0, x0 + deck, z1, 0, top, COLORS.plywood, SHARP);
  slab(g, x1 - deck, z0, x1, z1, 0, top, COLORS.plywood, SHARP);
  slab(g, x0 + deck + transition, z0, x1 - deck - transition, z1, 0, base, COLORS.plywood, SHARP);

  const segments = 8;
  for (const start of [x0 + deck, x1 - deck - transition]) {
    for (let i = 0; i < segments; i++) {
      const xa = start + (transition * i) / segments;
      const xb = start + (transition * (i + 1)) / segments;
      const ya = rampHeight(xa);
      const yb = rampHeight(xb);
      slab(g, xa, z0, xb, z1, 0, Math.min(ya, yb), COLORS.plywoodDark, SHARP);
      const surface = block(g, Math.hypot(xb - xa, yb - ya) + 0.02, 0.04, depth,
        (xa + xb) / 2, (ya + yb) / 2, midZ, COLORS.plywood, SHARP);
      surface.rotation.z = Math.atan2(yb - ya, xb - xa);
    }
  }
  for (const copingX of [x0 + deck, x1 - deck]) {
    block(g, 0.06, 0.06, depth, copingX, top, midZ, COLORS.steel, METAL);
  }

  slab(g, x1 - 0.08, z0, x1, z1, top, top + 0.95, COLORS.plywoodDark, SHARP);
  [0x2f5d4a, 0x7d4fa3, 0xc9a23a, 0x8a8f96].forEach((color, i) => {
    const board = block(g, 0.03, 0.72, 0.2, x1 - 0.1, top + 0.5, z0 + 0.4 + i * 0.5, color);
    board.rotation.x = (i % 2 ? 1 : -1) * 0.12;
  });

  world.colliders.push(rect(x0, z0, x1, z1));
  interactable(world, 'skate', 'Skaten op de miniramp', rect(x0, z0, x1, z1), 0.8);
}

function buildLounge(world) {
  const g = world.root;
  // Corner sofa against the west wall
  furniture(world, -0.85, 2.9, 0.05, 5.6, 0.08, 0.42, COLORS.sofa);
  furniture(world, 0.05, 2.9, 1.4, 3.75, 0.08, 0.42, COLORS.sofa);
  slab(g, -0.85, 2.9, -0.6, 5.6, 0.42, 0.85, COLORS.sofaDark);
  slab(g, -0.6, 2.9, 1.4, 3.12, 0.42, 0.85, COLORS.sofaDark);
  slab(g, 1.25, 3.12, 1.4, 3.75, 0.42, 0.62, COLORS.sofaDark);
  slab(g, -0.6, 5.45, 0.05, 5.6, 0.42, 0.62, COLORS.sofaDark);
  slab(g, -0.55, 4.3, -0.25, 4.75, 0.42, 0.62, 0xb9c0c9);
  slab(g, 0.3, 3.15, 0.75, 3.4, 0.42, 0.62, 0x8b98a8);

  world.seats.sofa = { x: -0.28, z: 5.1, height: 0.42 };
  world.seats.ottoman = { x: 2.4, z: 3.7, height: 0.42 };
  world.seats.coffeeTable = { x: 1.5, z: 4.9, height: 0.43 };

  furniture(world, 1.95, 3.25, 2.85, 4.15, 0.05, 0.42, COLORS.sofa);

  // Glass coffee table
  world.colliders.push(rect(1.05, 4.45, 1.95, 5.35));
  cylinder(g, 1.5, 4.9, 0.18, 0, 0.4, COLORS.darkGrey);
  cylinder(g, 1.5, 4.9, 0.65, 0.4, 0.43, COLORS.glass, GLASS);

  // TV on its stand, in front of the workshop wall
  const stand = rect(5.75, 3.3, 6.42, 4.45);
  furniture(world, stand.x0, stand.z0, stand.x1, stand.z1, 0.05, 0.45, COLORS.oak);
  slab(g, 6.2, 3.35, 6.28, 4.4, 0.5, 1.3, COLORS.black);
  slab(g, 6.1, 3.7, 6.35, 4.05, 0.45, 0.5, COLORS.black);
  const screenMaterial = new THREE.MeshStandardMaterial({ color: 0x0b0c10, roughness: 0.3, emissive: 0x000000 });
  world.tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.97, 0.72), screenMaterial);
  world.tvScreen.position.set(6.195, 0.9, 3.875);
  world.tvScreen.rotation.y = -Math.PI / 2;
  g.add(world.tvScreen);
  interactable(world, 'tv', 'TV aan of uit', stand, 0.9);

  const pictures = world.walls.get('workshopWest').decor;
  block(pictures, 0.03, 0.3, 1.0, 6.4, 1.95, 4.05, COLORS.black);
  block(pictures, 0.02, 0.22, 0.9, 6.385, 1.95, 4.05, 0x8d8a80);

  plant(world, 6.17, 4.72, 0.15);
}

function plant(world, x, z, potRadius) {
  const g = world.root;
  world.colliders.push(rect(x - potRadius, z - potRadius, x + potRadius, z + potRadius));
  cylinder(g, x, z, potRadius, 0, 0.35, COLORS.pot);
  cylinder(g, x, z, 0.03, 0.35, 1.0, COLORS.pine);
  sphere(g, x, 1.05, z, 0.32, COLORS.plant);
  sphere(g, x + 0.12, 1.4, z - 0.05, 0.26, COLORS.plant);
  sphere(g, x - 0.1, 1.65, z + 0.05, 0.2, COLORS.plant);
}

function buildDjBooth(world) {
  const g = world.root;
  furniture(world, -0.1, 6.3, 1.3, 6.5, 0, 1.15, COLORS.cream);
  furniture(world, 1.1, 6.5, 1.3, 7.5, 0, 1.15, COLORS.cream);
  slab(g, -0.12, 6.28, 1.32, 6.52, 1.15, 1.19, COLORS.plant);
  slab(g, 1.08, 6.5, 1.32, 7.52, 1.15, 1.19, COLORS.plant);
  block(g, 0.36, 0.4, 0.02, 0.6, 0.65, 6.29, COLORS.black);

  // Desk with controller, monitor and two laptops
  furniture(world, -0.1, 6.5, 1.1, 7.1, 0.78, 0.82, COLORS.white);
  slab(g, 0.25, 6.72, 0.75, 7.0, 0.82, 0.87, COLORS.black);
  cylinder(g, 0.37, 6.86, 0.08, 0.87, 0.885, COLORS.chrome, METAL);
  cylinder(g, 0.63, 6.86, 0.08, 0.87, 0.885, COLORS.chrome, METAL);
  slab(g, 0.22, 6.55, 0.78, 6.59, 0.95, 1.32, COLORS.black);
  slab(g, 0.46, 6.55, 0.54, 6.6, 0.82, 0.95, COLORS.black);
  for (const x of [-0.05, 0.82]) {
    slab(g, x, 6.78, x + 0.26, 6.98, 0.82, 0.835, COLORS.darkGrey);
    slab(g, x, 6.76, x + 0.26, 6.78, 0.82, 1.0, COLORS.darkGrey);
  }

  furniture(world, -0.85, 7.2, -0.4, 8.1, 0, 1.9, 0x6d7279);
  interactable(world, 'dj', 'Draai een plaat (feestverlichting)', rect(-0.1, 6.3, 1.3, 7.5), 0.8);
}

function bottle(parent, x, z, y, color, upsideDown = false) {
  const bodyFrom = upsideDown ? y + 0.08 : y;
  const neckFrom = upsideDown ? y : y + 0.22;
  cylinder(parent, x, z, 0.035, bodyFrom, bodyFrom + 0.22, color, { roughness: 0.25 });
  cylinder(parent, x, z, 0.013, neckFrom, neckFrom + 0.08, color, { roughness: 0.25 });
}

function buildBar(world) {
  const g = world.root;
  // Counter with a dark top; the short return closes the pool-table end, the DJ end stays open
  furniture(world, 3.7, 6.4, 6.1, 6.8, 0, 1.05, COLORS.cream);
  furniture(world, 5.7, 6.8, 6.1, 7.5, 0, 1.05, COLORS.cream);
  slab(g, 3.6, 6.28, 6.2, 6.9, 1.05, 1.11, COLORS.barTop);
  slab(g, 5.6, 6.9, 6.2, 7.6, 1.05, 1.11, COLORS.barTop);
  slab(g, 3.7, 6.8, 5.7, 6.98, 0.84, 0.88, COLORS.oak);

  // Back bar with drawers and two raised tiers of bottles
  furniture(world, 3.9, 7.8, 6.0, 8.12, 0, 0.9, COLORS.white);
  slab(g, 3.9, 7.95, 4.75, 8.12, 0.9, 1.2, COLORS.cream);
  slab(g, 5.15, 7.95, 6.0, 8.12, 0.9, 1.2, COLORS.cream);
  for (let i = 0; i < 13; i++) {
    bottle(g, 3.98 + i * 0.16, 7.88, 0.9, BOTTLE_COLORS[i % BOTTLE_COLORS.length]);
  }
  for (let i = 0; i < 5; i++) {
    bottle(g, 4.0 + i * 0.17, 8.03, 1.2, BOTTLE_COLORS[(i + 3) % BOTTLE_COLORS.length]);
    bottle(g, 5.25 + i * 0.17, 8.03, 1.2, BOTTLE_COLORS[(i + 5) % BOTTLE_COLORS.length]);
  }

  const wallDecor = world.walls.get('divider').decor;
  const wallFace = 8.2 - WALL.thickness / 2;
  for (const panelX of [4.3, 5.6]) {
    block(wallDecor, 0.75, 0.75, 0.03, panelX, 1.95, wallFace - 0.02, COLORS.white);
    for (let i = 0; i < 4; i++) {
      bottle(wallDecor, panelX - 0.27 + i * 0.18, wallFace - 0.09, 1.85, BOTTLE_COLORS[(i * 2) % BOTTLE_COLORS.length], true);
    }
  }
  block(wallDecor, 0.5, 0.32, 0.04, 4.95, 1.75, wallFace - 0.03, COLORS.black);

  for (const x of [4.0, 4.6, 5.2, 5.8]) barStool(world, x, 6.0);
  // The stools the player may sit on; the one at 4.6 is Laura's
  world.stools = [4.0, 5.2, 5.8].map((x, index) => {
    const stool = { id: `stool${index}`, x, z: 6.0, height: 0.8 };
    interactable(world, stool.id, 'Ga op de barkruk zitten', rect(x - 0.16, 5.84, x + 0.16, 6.16), 0.55);
    return stool;
  });
  world.seats.barStool = { x: 4.6, z: 5.98, height: 0.8 };
  world.seats.behindBar = { x: 5.2, z: 7.38 };

  // Laura's own drink, put on the bar in front of her once you have mixed it
  world.laurasDrink = new THREE.Group();
  cylinder(world.laurasDrink, 4.85, 6.5, 0.045, 1.11, 1.25, 0xe0a84a, { roughness: 0.3 });
  cylinder(world.laurasDrink, 4.85, 6.5, 0.055, 1.11, 1.29, 0xcfe6f2, { transparent: true, opacity: 0.35 });
  world.laurasDrink.visible = false;
  g.add(world.laurasDrink);
  interactable(world, 'bar', 'De bar is onbemand', rect(3.6, 6.3, 6.2, 6.9), 1.0);
  world.snackBoard = buildSnackBoard(g, 4.15, 6.58, 1.11);
}

/** The finished serving board, hidden until the kitchen quest is done. */
function buildSnackBoard(parent, x, z, y) {
  const board = new THREE.Group();
  block(board, 0.62, 0.03, 0.34, x, y + 0.015, z, 0x9a6a3a);
  const top = y + 0.03;
  for (let i = 0; i < 6; i++) block(board, 0.04, 0.04, 0.04, x - 0.24 + (i % 3) * 0.05, top + 0.02, z - 0.1 + Math.floor(i / 3) * 0.05, 0xf2c94c);
  for (let i = 0; i < 7; i++) sphere(board, x - 0.02 + (i % 4) * 0.035, top + 0.018 + (i > 3 ? 0.025 : 0), z - 0.09 + (i % 2) * 0.03, 0.02, 0x6b3fa0);
  for (let i = 0; i < 5; i++) cylinder(board, x + 0.2 + (i % 2) * 0.05, z - 0.1 + i * 0.045, 0.028, top, top + 0.012, 0xc9544a);
  for (let i = 0; i < 5; i++) sphere(board, x - 0.22 + i * 0.04, top + 0.015, z + 0.1, 0.016, 0x5d7a2e);
  for (let i = 0; i < 4; i++) sphere(board, x + 0.02 + i * 0.055, top + 0.024, z + 0.08, 0.026, 0x8a5a2c);
  board.visible = false;
  parent.add(board);
  return board;
}

function barStool(world, x, z) {
  const g = world.root;
  world.colliders.push(rect(x - 0.16, z - 0.16, x + 0.16, z + 0.16));
  cylinder(g, x, z, 0.2, 0, 0.03, COLORS.chrome, METAL);
  cylinder(g, x, z, 0.03, 0.03, 0.7, COLORS.chrome, METAL);
  cylinder(g, x, z, 0.21, 0.7, 0.8, COLORS.stoolRed, { roughness: 0.35 });
  slab(g, x - 0.18, z - 0.22, x + 0.18, z - 0.17, 0.8, 0.95, COLORS.stoolRed, { roughness: 0.35 });
}

/** Radiator on the east wall of the pool room. It glows while it is on; Monique's quest is to turn it off in time. */
function buildHeater(world) {
  const g = world.root;
  const zone = rect(11.72, 9.5, 11.9, 10.7);
  world.heaterGlow = new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.5, emissive: 0xff5a1f, emissiveIntensity: 0.9 });
  for (let z = zone.z0; z < zone.z1 - 0.01; z += 0.12) {
    const rib = slab(g, zone.x0, z + 0.01, zone.x1, z + 0.11, 0.18, 0.82, 0xf4f2ee);
    rib.material = world.heaterGlow;
  }
  cylinder(g, 11.78, zone.z0 - 0.06, 0.04, 0.72, 0.8, COLORS.steel, METAL); // thermostat knob
  world.colliders.push(zone);
  interactable(world, 'heater', 'Verwarming', zone, 0.8);
}

function buildPoolRoom(world) {
  const g = world.root;
  world.pool = new PoolTable(g, 9.5, 8.1);
  const table = world.pool.footprint;
  world.colliders.push(table);
  interactable(world, 'pool', 'Stoot de witte bal', table, 0.8);

  buildHeater(world);

  // Row of chairs under the east windows
  world.colliders.push(rect(11.4, 6.05, 11.85, 8.35));
  for (const z of [6.3, 6.9, 7.5, 8.1]) {
    slab(g, 11.4, z - 0.22, 11.85, z + 0.22, 0.1, 0.45, COLORS.black);
    slab(g, 11.75, z - 0.22, 11.85, z + 0.22, 0.45, 0.95, COLORS.black);
  }

  // Standing table and a side table with a globe
  world.colliders.push(rect(10.75, 5.1, 11.2, 5.55));
  cylinder(g, 10.97, 5.32, 0.2, 0, 1.08, COLORS.black);
  cylinder(g, 10.97, 5.32, 0.3, 1.08, 1.11, COLORS.black);
  furniture(world, 11.3, 5.1, 11.85, 5.9, 0, 0.75, 0x4a2333);
  sphere(g, 11.58, 0.95, 5.5, 0.17, 0xc9b88a);

  // Dartboard on the south wall
  const decor = world.walls.get('south').decor;
  const face = 11.3 - WALL.thickness / 2;
  world.dartboard = { x: 9.9, y: 1.73, z: face - 0.07, radius: 0.22, group: decor };
  block(decor, 0.9, 1.4, 0.03, 9.9, 1.5, face - 0.02, COLORS.white);
  block(decor, 0.34, 1.4, 0.035, 9.9, 1.5, face - 0.022, 0xd9a868);
  const board = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 24), material(COLORS.darkGrey));
  board.rotation.x = Math.PI / 2;
  board.position.set(9.9, 1.73, face - 0.05);
  const bull = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.045, 12), material(0xc5281c));
  bull.rotation.x = Math.PI / 2;
  bull.position.copy(board.position);
  decor.add(board, bull);
  interactable(world, 'darts', 'Gooi een pijl', rect(9.5, 10.7, 10.3, 11.2), 1.1);

  // Cue rack on the same wall, left of the dartboard
  world.rackCues = [];
  for (const y of [0.55, 1.75]) block(decor, 0.8, 0.07, 0.05, 8.3, y, face - 0.03, COLORS.poolWood);
  [0xc79a5a, 0xb07a45, 0xd9b77a, 0x8a5a2c].forEach((color, i) => {
    world.rackCues.push(cylinder(decor, 8.0 + i * 0.2, face - 0.08, 0.014, 0.45, 1.9, color, { roughness: 0.5 }));
  });
  interactable(world, 'cue', 'Pak een keu', rect(7.9, 10.7, 8.7, 11.2), 1.0);
}

function buildWorkshop(world) {
  const g = world.root;
  const clutter = [0xe0632a, 0x2a7de0, 0xf2c21b, 0x4c9a57, 0xd94141, 0x9aa1ab];
  const bench = (x0, z0, x1, z1) => {
    furniture(world, x0 + 0.05, z0 + 0.05, x1 - 0.05, z1 - 0.05, 0, 0.82, 0x7d8590);
    slab(g, x0, z0, x1, z1, 0.82, 0.9, COLORS.oak);
  };
  bench(7.9, 0.15, 8.6, 2.0);
  bench(8.9, 4.0, 10.85, 4.75);
  clutter.forEach((color, i) => {
    slab(g, 8.0 + (i % 2) * 0.28, 0.3 + i * 0.27, 8.22 + (i % 2) * 0.28, 0.5 + i * 0.27, 0.9, 0.98 + (i % 3) * 0.05, color);
    slab(g, 9.05 + i * 0.3, 4.15 + (i % 2) * 0.2, 9.27 + i * 0.3, 4.35 + (i % 2) * 0.2, 0.9, 0.97 + (i % 3) * 0.06, color);
  });

  // Storage rack on the east wall
  furniture(world, 11.45, 0.3, 11.85, 2.4, 0, 2.0, COLORS.oak);
  for (let shelf = 0; shelf < 4; shelf++) {
    for (let bin = 0; bin < 5; bin++) {
      const z = 0.4 + bin * 0.4;
      const y = 0.25 + shelf * 0.45;
      slab(g, 11.41, z, 11.45, z + 0.3, y, y + 0.25, clutter[(shelf + bin) % clutter.length]);
    }
  }

  furniture(world, 9.3, 1.6, 10.0, 2.4, 0, 0.85, 0x2f6b52);
  slab(g, 9.3, 1.6, 10.0, 2.4, 0.85, 0.88, COLORS.steel, METAL);

  // Aluminium test rig with a steel tank
  world.colliders.push(rect(7.1, 3.7, 7.9, 4.6));
  for (const x of [7.12, 7.84]) {
    for (const z of [3.72, 4.54]) slab(g, x, z, x + 0.04, z + 0.04, 0, 1.6, COLORS.chrome, METAL);
  }
  slab(g, 7.1, 3.7, 7.9, 4.6, 1.6, 1.64, COLORS.chrome, METAL);
  slab(g, 7.1, 3.7, 7.9, 4.6, 0.55, 0.59, 0xb5532a);
  cylinder(g, 7.5, 4.15, 0.2, 0.59, 1.45, COLORS.steel, METAL);
}

/** Stacked dark sheets make the junk room murky from every camera angle; an unseen barrier keeps the player out. */
function buildForbiddenHaze(world) {
  const { zones, barrier } = FORBIDDEN;
  const layers = 9;
  const haze = new THREE.MeshBasicMaterial({ color: 0x07080d, transparent: true, opacity: 0.24, depthWrite: false });
  for (const zone of zones) {
    const sheet = new THREE.PlaneGeometry(zone.x1 - zone.x0, zone.z1 - zone.z0);
    for (let i = 0; i < layers; i++) {
      const mesh = new THREE.Mesh(sheet, haze);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set((zone.x0 + zone.x1) / 2, 0.25 + (i * (WALL.height - 0.3)) / (layers - 1), (zone.z0 + zone.z1) / 2);
      mesh.renderOrder = 10 + i;
      world.root.add(mesh);
    }
  }
  const curtain = new THREE.Mesh(new THREE.PlaneGeometry(barrier.z1 - barrier.z0, WALL.height), haze);
  curtain.rotation.y = Math.PI / 2;
  curtain.position.set(barrier.x1, WALL.height / 2, (barrier.z0 + barrier.z1) / 2);
  curtain.renderOrder = 20;
  curtain.material = haze.clone();
  curtain.material.opacity = 0.55;
  curtain.material.side = THREE.DoubleSide;
  world.root.add(curtain);
  world.colliders.push(barrier);
}

function buildKitchen(world) {
  const g = world.root;
  // The worktop runs along the south wall
  const back = KITCHEN_SOUTH - 0.08;
  const front = back - 0.57;
  furniture(world, 3.6, front, 6.5, back, 0, 0.88, COLORS.kitchenWood);
  slab(g, 3.58, front - 0.03, 6.52, back, 0.88, 0.92, COLORS.kitchenTop);
  slab(g, 4.8, front + 0.1, 5.4, back - 0.12, 0.92, 0.928, COLORS.steel, METAL);
  cylinder(g, 5.1, back - 0.09, 0.02, 0.92, 1.15, COLORS.chrome, METAL);
  slab(g, 3.75, front + 0.12, 4.45, back - 0.12, 0.92, 0.945, 0x9a6a3a); // the empty serving board
  interactable(world, 'kitchen', 'Maak de borrelplank klaar', rect(3.6, front, 6.5, back), 0.9);

  const decor = world.walls.get('kitchenSouth').decor;
  slab(decor, 3.7, back - 0.32, 4.4, back, 1.45, 2.2, COLORS.kitchenWood);
  slab(decor, 5.8, back - 0.32, 6.5, back, 1.45, 2.2, COLORS.kitchenWood);

  // Pine dresser against the bar wall
  furniture(world, 4.6, 8.28, 6.2, 8.75, 0, 0.9, COLORS.pine);
  slab(g, 4.6, 8.28, 6.2, 8.6, 0.9, 1.9, COLORS.pine);
  slab(g, 4.7, 8.6, 6.1, 8.62, 1.05, 1.8, COLORS.glass, GLASS);
}

function buildHall(world) {
  const g = world.root;
  world.colliders.push(rect(1.2, 9.6, 1.5, 9.9));
  cylinder(g, 1.35, 9.75, 0.03, 0, 1.75, COLORS.steel, METAL);
  cylinder(g, 1.35, 9.75, 0.22, 0, 0.03, COLORS.steel, METAL);
  for (const [dx, dz] of [[0.14, 0], [-0.14, 0], [0, 0.14], [0, -0.14]]) {
    sphere(g, 1.35 + dx, 1.72, 9.75 + dz, 0.045, COLORS.oak);
  }
  slab(g, 1.3, 9.78, 1.52, 9.95, 0.9, 1.6, 0x6d7480);

  furniture(world, 1.1, 11.25, 1.55, 11.9, 0, 0.12, COLORS.white);
  slab(g, 1.1, 11.25, 1.55, 11.9, 0.12, 1.7, COLORS.glass, GLASS);
  slab(g, 1.1, 11.25, 1.55, 11.9, 1.7, 1.74, COLORS.white);
  slab(g, 2.1, 11.05, 3.0, 11.85, 0, 0.015, 0x3a2f2a);
}

/** Stairs up to Menno's room: a short flight that disappears into the dark. Nobody gets to climb it. */
function buildStairs(world) {
  const g = world.root;
  // The first few steps and the landing are inside the hall and always in view
  slab(g, WEST - 1.15, 8.32, WEST, 9.4, 0.5, 0.6, COLORS.stairs);
  [0.45, 0.3, 0.15].forEach((top, i) => {
    slab(g, WEST + i * 0.3, 8.32, WEST + (i + 1) * 0.3, 9.33, top - 0.12, top, COLORS.stairs);
  });
  world.stairsFoot = rect(WEST - 0.1, 8.28, WEST + 0.9, 9.4);

  // The flight outside gets its own group, so it can drop out of view with the wall it runs along
  world.stairs = new THREE.Group();
  g.add(world.stairs);
  const steps = 6;
  const run = 0.44;
  const rise = 0.25;
  const wood = new THREE.Color(COLORS.stairs);
  const dark = new THREE.Color(0x0a0908);
  for (let i = 0; i < steps; i++) {
    const top = 0.6 + (i + 1) * rise;
    const shade = wood.clone().lerp(dark, (i + 1) / steps).getHex();
    slab(world.stairs, WEST - 1.15, 8.32 - (i + 1) * run, WEST - 0.1, 8.32 - i * run, top - 0.1, top, shade);
  }
  const flightEnd = 8.32 - steps * run;
  slab(world.stairs, WEST - 1.2, flightEnd - 0.5, WEST - 0.05, flightEnd, 1.5, WALL.height + 0.2, 0x0a0908, SHARP);
  world.colliders.push(rect(WEST - 1.15, flightEnd - 0.5, WEST - 0.1, 9.4), world.stairsFoot);
}

/** A friendlier garden: lawn patches, a stone path from the front door, trees, bushes, flowers, a pond. */
function buildGarden(world) {
  const g = world.root;
  const greens = [0x3f8a45, 0x4c9a4e, 0x357a3d];

  [[-3, 2, 2.6], [5, -3, 3.2], [14.5, 3, 2.4], [9, 14.5, 3.4], [-2.5, 12, 2.2], [15, 13, 2.8], [3, 15.5, 2]].forEach(([x, z, r], i) => {
    cylinder(g, x, z, r, GROUND_Y, GROUND_Y + 0.004, i % 2 ? 0x5b8f45 : 0x467a36, SHARP);
  });
  for (let i = 0; i < 7; i++) {
    cylinder(g, 2.55 + Math.sin(i * 1.9) * 0.22, 12.55 + i * 0.62, 0.26, GROUND_Y, GROUND_Y + 0.03, 0xb9b3a6);
  }

  const tree = (x, z, size) => {
    world.colliders.push(rect(x - 0.22, z - 0.22, x + 0.22, z + 0.22));
    cylinder(g, x, z, 0.16 * size, GROUND_Y, 1.5 * size, 0x7a5636);
    blob(g, x, 2.1 * size, z, 1.0 * size, 0.95 * size, 1.0 * size, greens[0]);
    blob(g, x + 0.55 * size, 1.8 * size, z + 0.2 * size, 0.7 * size, 0.6 * size, 0.7 * size, greens[1]);
    blob(g, x - 0.5 * size, 1.75 * size, z - 0.3 * size, 0.65 * size, 0.6 * size, 0.65 * size, greens[2]);
    blob(g, x + 0.1 * size, 2.75 * size, z - 0.1 * size, 0.6 * size, 0.5 * size, 0.6 * size, greens[1]);
  };
  // Trees stand well back from the house: seen from the tilted camera a tree hides several metres of ground behind it
  [[-7, -6.5, 1.2], [0.5, -7.2, 1], [7, -6.8, 1.3], [13.5, -7, 1.05], [18.6, -3.5, 1.2], [19, 4.5, 1.1], [18.4, 12, 1.25],
    [17.5, 19, 1], [10.5, 19.6, 1.2], [3.5, 20, 1.1], [-3.5, 19.2, 1.25], [-7.4, 13.5, 1.05], [-7, 6, 1.2], [-7.6, -0.5, 1]]
    .forEach(([x, z, size]) => tree(x, z, size));

  const bush = (x, z, size) => {
    world.colliders.push(rect(x - 0.3 * size, z - 0.3 * size, x + 0.3 * size, z + 0.3 * size));
    blob(g, x, 0.3 * size, z, 0.55 * size, 0.42 * size, 0.5 * size, greens[1]);
    blob(g, x + 0.35 * size, 0.24 * size, z + 0.15 * size, 0.38 * size, 0.3 * size, 0.38 * size, greens[2]);
    blob(g, x - 0.3 * size, 0.26 * size, z - 0.1 * size, 0.36 * size, 0.32 * size, 0.36 * size, greens[0]);
  };
  [[4.6, 12.6, 1], [6.1, 12.1, 0.9], [9, 12, 1.1], [11.3, 12, 0.9], [12.8, 9.5, 1], [12.8, 2.5, 1.1],
    [5, -0.8, 1], [9.4, -0.8, 0.9], [0.2, 12.9, 0.9], [-0.9, 10.8, 1]].forEach(([x, z, size]) => bush(x, z, size));

  const petals = [0xff6b8a, 0xffd23a, 0xffffff, 0xb07cff, 0xff9a3c];
  const flowerBed = (x, z, count, seed) => {
    for (let i = 0; i < count; i++) {
      const fx = x + Math.sin(seed + i * 2.4) * 0.6;
      const fz = z + Math.cos(seed + i * 1.7) * 0.6;
      cylinder(g, fx, fz, 0.012, GROUND_Y, 0.2, 0x3f8a45, SHARP);
      sphere(g, fx, 0.22, fz, 0.06, petals[(i + Math.floor(seed)) % petals.length]);
      sphere(g, fx, 0.235, fz, 0.028, 0xffe27a);
    }
  };
  [[1.2, 13.4, 7, 1], [4.2, 14.2, 8, 2], [7.5, 13, 7, 3], [13.4, 6, 8, 4], [-2.7, 2.5, 7, 5], [6.5, -1.9, 8, 6], [12.6, 13.2, 7, 7], [-2.2, 14, 6, 8]]
    .forEach(([x, z, count, seed]) => flowerBed(x, z, count, seed));

  // Pond with a few stones on its edge
  cylinder(g, 11.2, 14.9, 1.5, GROUND_Y, GROUND_Y + 0.012, 0x3b83c4, { roughness: 0.15, sharp: true });
  cylinder(g, 11.6, 14.7, 0.5, GROUND_Y + 0.012, GROUND_Y + 0.02, 0x5aa0dc, { roughness: 0.15, sharp: true });
  world.colliders.push(rect(10.1, 13.8, 12.3, 16));
  [[9.8, 14.2, 0.3], [10.3, 16.1, 0.24], [12.6, 15.6, 0.32], [12.4, 13.8, 0.22], [11.1, 13.4, 0.2]].forEach(([x, z, r]) => {
    blob(g, x, 0.08, z, r, r * 0.6, r * 0.85, 0x8d9299);
  });

  buildCigarette(world);
  buildGoats(world);
  world.cat = buildCat(world);
}

/** The still-smoking stub in the corner beside the front door. */
function buildCigarette(world) {
  const g = world.root;
  const spot = { x: 3.35, z: 12.32 };
  const paper = block(g, 0.11, 0.022, 0.022, spot.x, GROUND_Y + 0.02, spot.z, 0xf4f2ee, SHARP);
  paper.rotation.y = 0.5;
  const ember = block(g, 0.025, 0.024, 0.024, spot.x + 0.06, GROUND_Y + 0.02, spot.z - 0.033, 0xff5a1f, { emissive: 0xff3a00, emissiveIntensity: 1.5, sharp: true });
  ember.rotation.y = 0.5;
  const puffs = [0, 1, 2, 3].map(() => {
    const paint = new THREE.MeshBasicMaterial({ color: 0xd9d9d9, transparent: true, opacity: 0.4, depthWrite: false });
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), paint);
    g.add(puff);
    return puff;
  });
  world.animations.push((time) => {
    puffs.forEach((puff, i) => {
      const life = (time * 0.35 + i / puffs.length) % 1;
      puff.position.set(spot.x + 0.06 + Math.sin(time * 1.3 + i) * 0.05 * life, 0.05 + life * 0.75, spot.z - 0.03 + Math.cos(time + i) * 0.04 * life);
      puff.scale.setScalar(0.4 + life * 1.4);
      puff.material.opacity = 0.45 * (1 - life);
    });
  });
}

function buildPartyLights(world) {
  const spots = [
    [2.5, 4.6, 0xff3fa4], [5.0, 5.9, 0x2f9bff], [9.5, 6.9, 0x2f9bff],
    [3.2, 1.3, 0x9d4bff], [9.5, 10.0, 0xff3fa4], [1.5, 7.2, 0x3dff8b],
  ];
  for (const [x, z, color] of spots) {
    const light = new THREE.PointLight(color, 0, 9, 2);
    light.position.set(x, 2.3, z);
    world.root.add(light);
    world.partyLights.push(light);
  }
}
