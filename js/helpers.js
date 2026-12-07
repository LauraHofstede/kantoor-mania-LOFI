import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const UNIT_CYLINDER = new THREE.CylinderGeometry(1, 1, 1, 28);
const UNIT_SPHERE = new THREE.SphereGeometry(1, 24, 18);
// Boxes get softened edges, which is most of what makes the scene read less blocky
const ROUNDING = { radius: 0.045, minSize: 0.06, share: 0.3, segments: 3 };
const materials = new Map();
const roundedBoxes = new Map();

/** Pass { sharp: true } in a shape's options to keep crisp edges, e.g. for walls and floors that must meet flush. */
export const SHARP = { sharp: true };

export function material(color, options = {}) {
  const { sharp, ...surface } = options;
  const key = `${color}|${JSON.stringify(surface)}`;
  if (!materials.has(key)) {
    materials.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...surface }));
  }
  return materials.get(key);
}

function roundedBox(sizeX, sizeY, sizeZ) {
  const key = `${sizeX.toFixed(3)}|${sizeY.toFixed(3)}|${sizeZ.toFixed(3)}`;
  if (!roundedBoxes.has(key)) {
    const radius = Math.min(ROUNDING.radius, Math.min(sizeX, sizeY, sizeZ) * ROUNDING.share);
    roundedBoxes.set(key, new RoundedBoxGeometry(sizeX, sizeY, sizeZ, ROUNDING.segments, radius));
  }
  return roundedBoxes.get(key);
}

function addMesh(parent, geometry, color, options) {
  const mesh = new THREE.Mesh(geometry, material(color, options));
  const seeThrough = options?.transparent === true;
  mesh.castShadow = !seeThrough;
  mesh.receiveShadow = !seeThrough;
  parent.add(mesh);
  return mesh;
}

function addBox(parent, sizeX, sizeY, sizeZ, color, options) {
  const isRounded = !options?.sharp && Math.min(sizeX, sizeY, sizeZ) >= ROUNDING.minSize;
  if (isRounded) return addMesh(parent, roundedBox(sizeX, sizeY, sizeZ), color, options);
  const mesh = addMesh(parent, UNIT_BOX, color, options);
  mesh.scale.set(sizeX, sizeY, sizeZ);
  return mesh;
}

/** Box spanning a floor rectangle (x0..x1, z0..z1) between two heights. */
export function slab(parent, x0, z0, x1, z1, y0, y1, color, options) {
  const mesh = addBox(parent, x1 - x0, y1 - y0, z1 - z0, color, options);
  mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return mesh;
}

/** Box given by size and centre, for parts that get rotated afterwards. */
export function block(parent, sizeX, sizeY, sizeZ, x, y, z, color, options) {
  const mesh = addBox(parent, sizeX, sizeY, sizeZ, color, options);
  mesh.position.set(x, y, z);
  return mesh;
}

/** Upright cylinder standing on height y0. */
export function cylinder(parent, x, z, radius, y0, y1, color, options) {
  const mesh = addMesh(parent, UNIT_CYLINDER, color, options);
  mesh.scale.set(radius, y1 - y0, radius);
  mesh.position.set(x, (y0 + y1) / 2, z);
  return mesh;
}

export function sphere(parent, x, y, z, radius, color, options) {
  const mesh = addMesh(parent, UNIT_SPHERE, color, options);
  mesh.scale.setScalar(radius);
  mesh.position.set(x, y, z);
  return mesh;
}

/** Sphere stretched to the given half-sizes: canopies, bushes, cushions. */
export function blob(parent, x, y, z, radiusX, radiusY, radiusZ, color, options) {
  const mesh = addMesh(parent, UNIT_SPHERE, color, options);
  mesh.scale.set(radiusX, radiusY, radiusZ);
  mesh.position.set(x, y, z);
  return mesh;
}

export function rect(x0, z0, x1, z1) {
  return { x0, z0, x1, z1 };
}

/** True when a round body of `radius` at (x, z) would overlap one of the collider rectangles. */
export function isBlocked(x, z, radius, colliders) {
  return colliders.some((c) => x > c.x0 - radius && x < c.x1 + radius && z > c.z0 - radius && z < c.z1 + radius);
}

export function distanceToRect(x, z, area) {
  const dx = Math.max(area.x0 - x, 0, x - area.x1);
  const dz = Math.max(area.z0 - z, 0, z - area.z1);
  return Math.hypot(dx, dz);
}

export function randomBetween(low, high) {
  return low + Math.random() * (high - low);
}

/** Moves `value` towards `goal` by at most `step`. */
export function approach(value, goal, step) {
  return value + Math.max(-step, Math.min(step, goal - value));
}

/** Like approach, but for angles: always turns the short way round. */
export function turnToward(angle, goal, step) {
  const difference = Math.atan2(Math.sin(goal - angle), Math.cos(goal - angle));
  return angle + Math.max(-step, Math.min(step, difference));
}
