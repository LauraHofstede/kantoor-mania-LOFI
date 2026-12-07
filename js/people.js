// One rounded, big-headed figure used for the player and for everyone else in the hangout.
import * as THREE from 'three';
import { material } from './helpers.js';

const SKIN = 0xf0c4a0;
const BODY = { hipY: 0.55, shoulderY: 1.16, shoulderX: 0.25, hipX: 0.1, headY: 1.5, headRadius: 0.25 };
export const HEAD_HEIGHT = BODY.headY;

const HEAD = new THREE.SphereGeometry(BODY.headRadius, 28, 22);
const TORSO = new THREE.CapsuleGeometry(0.2, 0.32, 8, 18);
const ARM = new THREE.CapsuleGeometry(0.06, 0.26, 6, 12);
const LEG = new THREE.CapsuleGeometry(0.078, 0.28, 6, 12);
const HAND = new THREE.SphereGeometry(0.068, 14, 10);
const SHOE = new THREE.SphereGeometry(1, 14, 10);
const EYE = new THREE.SphereGeometry(0.03, 10, 8);
const HAIR_CAP = new THREE.SphereGeometry(BODY.headRadius * 1.07, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.56);
const BEARD = new THREE.SphereGeometry(BODY.headRadius * 1.04, 24, 14, 0, Math.PI * 2, Math.PI * 0.74, Math.PI * 0.26);
const LONG_HAIR = new THREE.SphereGeometry(1, 20, 16);
const LENS = new THREE.TorusGeometry(0.062, 0.011, 8, 20);
const SHORTS_LEG = new THREE.CapsuleGeometry(0.088, 0.1, 6, 12);
const SKIRT = new THREE.CylinderGeometry(0.17, 0.34, 0.46, 24);
const FEMININE_TORSO_WIDTH = 0.9;
const SEATED_LEG_ANGLE = -1.25;

function part(parent, geometry, color, options) {
  const mesh = new THREE.Mesh(geometry, material(color, options));
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

export function nameTag(name) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(20, 22, 30, 0.8)';
  ctx.beginPath();
  ctx.roundRect(8, 8, 240, 56, 28);
  ctx.fill();
  ctx.fillStyle = '#f3efe6';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, 128, 38);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false }));
  tag.scale.set(0.9, 0.25, 1);
  tag.renderOrder = 30;
  return tag;
}

function buildHead(upper, look) {
  const head = new THREE.Group();
  head.position.y = BODY.headY;
  upper.add(head);
  part(head, HEAD, look.skin ?? SKIN, { roughness: 0.75 });

  for (const side of [-1, 1]) {
    part(head, EYE, 0x1b1c1f, { roughness: 0.3 }).position.set(side * 0.09, 0.01, 0.228);
    const cheek = part(head, EYE, 0xf29a9a, { transparent: true, opacity: 0.55 });
    cheek.castShadow = false;
    cheek.scale.set(1.5, 1, 0.6);
    cheek.position.set(side * 0.15, -0.07, 0.19);
  }

  if (look.isFeminine) {
    for (const side of [-1, 1]) {
      const lash = part(head, EYE, 0x1b1c1f);
      lash.scale.set(1.2, 0.22, 0.4);
      lash.position.set(side * 0.128, 0.046, 0.212);
      lash.rotation.z = side * 0.55;
    }
  }
  buildHair(head, look.hairStyle ?? (look.hasLongHair ? 'long' : 'short'), look.hair);
  if (look.beard) part(head, BEARD, look.beard).rotation.x = -0.5; // a chin beard: the cheeks and nose stay clear
  if (look.hasGlasses) {
    for (const side of [-1, 1]) part(head, LENS, 0x6f6452, { metalness: 0.5, roughness: 0.4 }).position.set(side * 0.09, 0.01, 0.262);
  }
  return head;
}

/** A stretched sphere of hair: locks, tails, buns and curls. */
function hairBlob(head, color, x, y, z, radiusX, radiusY, radiusZ) {
  const blob = part(head, LONG_HAIR, color);
  blob.scale.set(radiusX, radiusY, radiusZ);
  blob.position.set(x, y, z);
}

function buildHair(head, style, color) {
  if (style === 'bald') return;
  if (style === 'curls') {
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * Math.PI * 2;
      hairBlob(head, color, Math.sin(angle) * 0.2, 0.13 + (i % 2) * 0.05, Math.cos(angle) * 0.17 - 0.05, 0.11, 0.11, 0.11);
    }
    hairBlob(head, color, 0, 0.25, -0.03, 0.17, 0.11, 0.17);
    return;
  }
  part(head, HAIR_CAP, color).rotation.x = -0.32;
  if (style === 'long') {
    hairBlob(head, color, 0, -0.2, -0.14, 0.27, 0.36, 0.15);
    for (const side of [-1, 1]) hairBlob(head, color, side * 0.22, -0.2, -0.02, 0.08, 0.3, 0.14);
  }
  if (style === 'ponytail') {
    hairBlob(head, color, 0, 0.06, -0.27, 0.07, 0.07, 0.07);
    hairBlob(head, color, 0, -0.14, -0.33, 0.07, 0.22, 0.07);
  }
  if (style === 'bun') hairBlob(head, color, 0, 0.28, -0.08, 0.11, 0.1, 0.11);
}

/**
 * Builds a figure facing +z. `look` is { name, top, legs, hair, skin, shoes, hasLongHair, hasGlasses, beard, height },
 * plus what the character creator adds: hairStyle (short, long, ponytail, bun, curls, bald),
 * bottom (trousers, shorts, dress) and isFeminine.
 * With `seatHeight` the figure sits on a seat of that height, legs forward.
 * Returns the group plus the parts that animations move.
 */
export function buildPerson(parent, look, seatHeight = null) {
  const group = new THREE.Group();
  const upper = new THREE.Group();
  group.add(upper);
  parent.add(group);

  const skin = look.skin ?? SKIN;
  const bottom = look.bottom ?? 'trousers';
  const torso = part(upper, TORSO, look.top);
  torso.position.y = 0.88;
  if (look.isFeminine) torso.scale.x = FEMININE_TORSO_WIDTH;
  if (bottom === 'dress') part(upper, SKIRT, look.top).position.y = 0.58;
  const head = buildHead(upper, look);

  const arms = [-1, 1].map((side) => {
    const arm = new THREE.Group();
    arm.position.set(side * BODY.shoulderX, BODY.shoulderY, 0);
    part(arm, ARM, look.top).position.y = -0.19;
    part(arm, HAND, skin).position.y = -0.4;
    upper.add(arm);
    return arm;
  });

  const legs = [-1, 1].map((side) => {
    const leg = new THREE.Group();
    leg.position.set(side * BODY.hipX, BODY.hipY, 0);
    part(leg, LEG, bottom === 'trousers' ? look.legs : skin).position.y = -0.24;
    if (bottom === 'shorts') part(leg, SHORTS_LEG, look.legs).position.y = -0.1;
    const shoe = part(leg, SHOE, look.shoes ?? 0x2a2622);
    shoe.scale.set(0.09, 0.06, 0.14);
    shoe.position.set(0, -0.49, 0.04);
    group.add(leg);
    return leg;
  });

  const isSeated = seatHeight !== null;
  const lift = isSeated ? seatHeight - BODY.hipY + 0.1 : 0;
  if (isSeated) {
    upper.position.y = lift;
    for (const leg of legs) {
      leg.position.y += lift;
      leg.rotation.x = SEATED_LEG_ANGLE;
    }
  }

  const tag = look.name ? nameTag(look.name) : null;
  if (tag) {
    tag.position.y = lift + 2.05;
    group.add(tag);
  }
  if (look.height) group.scale.setScalar(look.height);

  const person = { group, upper, head, arms, legs, tag, isSeated };
  restPose(person);
  return person;
}

/** Sits a standing figure down on a seat of the given height, legs forward. */
export function sitDown(person, seatHeight) {
  const lift = seatHeight - BODY.hipY + 0.1;
  person.isSeated = true;
  person.upper.position.y = lift;
  for (const leg of person.legs) {
    leg.position.y = BODY.hipY + lift;
    leg.rotation.set(SEATED_LEG_ANGLE, 0, 0);
  }
}

export function standUp(person) {
  person.isSeated = false;
  person.upper.position.y = 0;
  for (const leg of person.legs) leg.position.y = BODY.hipY;
  restPose(person);
}

/** Arms hanging relaxed, legs straight (or forward when seated). */
export function restPose(person) {
  person.upper.rotation.set(0, 0, 0);
  person.upper.position.z = 0;
  person.arms.forEach((arm, i) => arm.rotation.set(0, 0, (i === 0 ? -1 : 1) * 0.1));
  if (!person.isSeated) person.legs.forEach((leg) => leg.rotation.set(0, 0, 0));
}

/** Leans the upper body forward from the hips. The body turns around the feet, so it is slid back to stay on the legs. */
export function bendForward(person, angle) {
  person.upper.rotation.x = angle;
  person.upper.position.z = -Math.sin(angle) * BODY.hipY;
}

/** Arms and legs swinging in step. `phase` advances with distance walked. */
export function walkPose(person, phase, stride = 0.6) {
  const swing = Math.sin(phase) * stride;
  person.legs.forEach((leg, i) => { leg.rotation.x = (i === 0 ? 1 : -1) * swing; });
  person.arms.forEach((arm, i) => { arm.rotation.x = (i === 0 ? -1 : 1) * swing * 0.8; });
}

/**
 * Going wild on the dance floor: flailing arms, kicking legs, a swaying body.
 * Returns the hop height and body twist for the owner to apply to the whole figure.
 */
export function wildDancePose(person, time) {
  person.upper.rotation.z = Math.sin(time * 9) * 0.18;
  person.arms.forEach((arm, i) => {
    const side = i === 0 ? -1 : 1;
    arm.rotation.z = side * (1.9 + Math.sin(time * 11 + i * 2.1) * 1.1);
    arm.rotation.x = Math.sin(time * 13 + i * 1.3) * 0.9;
  });
  person.legs.forEach((leg, i) => {
    leg.rotation.x = Math.sin(time * 9 + i * Math.PI) * 0.7;
    leg.rotation.z = (i === 0 ? -1 : 1) * Math.max(0, Math.sin(time * 4.5 + i * Math.PI)) * 0.5;
  });
  return { hop: Math.abs(Math.sin(time * 9)) * 0.16, twist: Math.sin(time * 4.5) * 0.5 };
}

/** Both arms in the air, waving. Used for dancing while seated or standing in place. */
export function armsUpPose(person, time) {
  person.arms.forEach((arm, i) => {
    const side = i === 0 ? -1 : 1;
    arm.rotation.z = side * (2.5 + Math.sin(time * 6 + i) * 0.35);
    arm.rotation.x = Math.sin(time * 6) * 0.25;
  });
  person.upper.rotation.z = Math.sin(time * 3) * 0.12;
}
