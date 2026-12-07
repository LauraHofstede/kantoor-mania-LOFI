import * as THREE from 'three';
import { WALL, COLORS } from './config.js';
import { slab, block, rect, SHARP } from './helpers.js';

const DOOR_HEIGHT = 2.1;
const DOOR_REACH = 1.5;
const DOOR_SPEED = 4;

export const door = (from, to, swing = 1, color = COLORS.door) =>
  ({ kind: 'door', from, to, bottom: 0, top: DOOR_HEIGHT, swing, color });

export const windowAt = (from, to, bottom = 1.1, top = 2.2) =>
  ({ kind: 'window', from, to, bottom, top });

/**
 * Builds one straight wall. axis 'x' runs west-east at z = spec.at, axis 'z' runs north-south at x = spec.at.
 * Everything hung on the wall goes in `decor`, so it can hide together with a lowered wall.
 */
export function buildWall(world, spec) {
  const group = new THREE.Group();
  const decor = new THREE.Group();
  world.root.add(group, decor);

  const half = WALL.thickness / 2;
  const alongX = spec.axis === 'x';
  const span = (a, b, halfDepth = half) => (alongX
    ? rect(a, spec.at - halfDepth, b, spec.at + halfDepth)
    : rect(spec.at - halfDepth, a, spec.at + halfDepth, b));
  const piece = (a, b, y0, y1, color = COLORS.wall, options, halfDepth) => {
    const r = span(a, b, halfDepth);
    return slab(group, r.x0, r.z0, r.x1, r.z1, y0, y1, color, { ...options, ...SHARP });
  };
  const solid = (a, b) => {
    if (b - a < 1e-3) return;
    piece(a, b, 0, WALL.height);
    world.colliders.push(span(a, b));
    world.cameraBlockers.push(span(a, b));
  };

  let cursor = spec.from - half;
  const openings = [...(spec.openings ?? [])].sort((a, b) => a.from - b.from);
  for (const opening of openings) {
    solid(cursor, opening.from);
    piece(opening.from, opening.to, opening.top, WALL.height);
    if (opening.bottom > 0) piece(opening.from, opening.to, 0, opening.bottom);
    if (opening.kind === 'window') {
      piece(opening.from, opening.to, opening.bottom, opening.top, COLORS.glass,
        { transparent: true, opacity: 0.3, roughness: 0.1 }, 0.02);
      world.colliders.push(span(opening.from, opening.to));
      world.cameraBlockers.push(span(opening.from, opening.to));
    } else {
      world.doors.push(buildDoor(group, spec, opening));
      world.cameraBlockers.push(span(opening.from, opening.to)); // the camera stays on the player's side of a doorway
    }
    cursor = opening.to;
  }
  solid(cursor, spec.to + half);

  const middle = (spec.from + spec.to) / 2;
  const wall = {
    id: spec.id,
    group,
    decor,
    center: alongX ? { x: middle, z: spec.at } : { x: spec.at, z: middle },
  };
  world.walls.set(spec.id, wall);
  return wall;
}

function buildDoor(wallGroup, spec, opening) {
  const alongX = spec.axis === 'x';
  const width = opening.to - opening.from;
  const pivot = new THREE.Group();
  pivot.position.set(alongX ? opening.from : spec.at, 0, alongX ? spec.at : opening.from);
  const closedAngle = alongX ? 0 : -Math.PI / 2;
  pivot.rotation.y = closedAngle;
  wallGroup.add(pivot);

  block(pivot, width - 0.04, DOOR_HEIGHT - 0.04, 0.05, width / 2, DOOR_HEIGHT / 2, 0, opening.color);
  block(pivot, 0.04, 0.04, 0.12, width - 0.12, 1.0, 0, COLORS.chrome, { metalness: 0.6, roughness: 0.3 });

  const middle = (opening.from + opening.to) / 2;
  return {
    pivot,
    closedAngle,
    swing: opening.swing,
    openness: 0,
    x: alongX ? middle : spec.at,
    z: alongX ? spec.at : middle,
  };
}

/** Doors swing open for anyone walking up to them: `walkers` are points with an x and a z. */
export function updateDoors(doors, walkers, dt) {
  for (const d of doors) {
    const near = walkers.some((walker) => Math.hypot(walker.x - d.x, walker.z - d.z) < DOOR_REACH);
    const step = DOOR_SPEED * dt * (near ? 1 : -1);
    d.openness = Math.min(1, Math.max(0, d.openness + step));
    d.pivot.rotation.y = d.closedAngle + d.swing * d.openness * Math.PI * 0.48;
  }
}
