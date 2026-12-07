import * as THREE from 'three';
import { PLAYER, RAMP, rampHeight } from './config.js';
import { block, cylinder, isBlocked } from './helpers.js';
import { buildPerson, bendForward, sitDown, standUp, restPose, walkPose, wildDancePose } from './people.js';

const LOOK = { top: 0x3f6fb5, legs: 0x2c3340, hair: 0x2a2018, shoes: 0xf4f2ee };
const SKATE = { z: 1.02, swingSpeed: 1.15, margin: 0.1, lean: 0.5, hopSeconds: 0.35, hopHeight: 0.3 };
const EXIT_SPOT = { x: 4.6, z: 2.45 };
const SPARKLE = { count: 12, radius: 0.42, turnSpeed: 1.4, size: 0.035, colors: [0xffd23a, 0xffffff, 0xff8ad0] };
const GLASS_BOTTOM = 0.95;
const DRINK_HEIGHT = 0.2;
const HURT_BLINK_SECONDS = 0.9;
const STAND_UP_STEP = 0.5;
// Arm angles (outward from the body) for each arrow in the dance challenge
const ARM_POSES = {
  ArrowLeft: [1.6, 0.1],
  ArrowRight: [0.1, 1.6],
  ArrowUp: [2.9, 2.9],
  ArrowDown: [0.6, 0.6],
};

export class Player {
  constructor(scene) {
    this.person = buildPerson(scene, LOOK);
    this.group = this.person.group;
    this.body = this.person.upper;
    this.#addExtras();
    this.group.position.set(PLAYER.start.x, 0, PLAYER.start.z);
    this.isSkating = false;
    this.isSitting = false;
    this.skateClock = 0;
    this.hopClock = 0;
    this.walkClock = 0;
    this.hurtClock = 0;
  }

  /** Sits on a seat { x, z, height }, facing +z. Walking away is how you get up again. */
  sitOn(seat) {
    this.isSitting = true;
    this.seat = seat;
    this.group.position.set(seat.x, 0, seat.z);
    this.group.rotation.set(0, 0, 0);
    sitDown(this.person, seat.height);
  }

  /** Gets up and steps back from the seat, to the side it was approached from. */
  standUp() {
    this.isSitting = false;
    standUp(this.person);
    this.group.position.z = this.seat.z - STAND_UP_STEP;
  }

  /** Swaps the figure for one with another look, keeping its place and everything it carries. */
  setLook(look) {
    const old = this.person;
    this.person = buildPerson(old.group.parent, look);
    this.person.group.position.copy(old.group.position);
    this.person.group.rotation.copy(old.group.rotation);
    this.group = this.person.group;
    this.body = this.person.upper;
    this.body.add(this.glass, this.cast);
    this.group.add(this.sparkles, this.board);
    old.group.removeFromParent();
  }

  get x() { return this.group.position.x; }
  get z() { return this.group.position.z; }

  /** Swing angle on the ramp: a wall is reached every half turn. */
  get skatePhase() { return this.skateClock * SKATE.swingSpeed; }

  hop() { this.hopClock = SKATE.hopSeconds; }

  setInjured(isInjured) { this.cast.visible = isInjured; }

  /** Winner's glitter: small sparkles that keep circling the player. */
  setSparkling(isSparkling) { this.sparkles.visible = isSparkling; }

  animateSparkles(time) {
    if (!this.sparkles.visible) return;
    this.sparkles.children.forEach((sparkle, i) => {
      const angle = time * SPARKLE.turnSpeed + (i / SPARKLE.count) * Math.PI * 2;
      const radius = SPARKLE.radius + Math.sin(time * 2 + i) * 0.08;
      sparkle.position.set(Math.cos(angle) * radius, 0.9 + Math.sin(time * 1.7 + i * 1.9) * 0.7, Math.sin(angle) * radius);
      sparkle.scale.setScalar(0.4 + Math.abs(Math.sin(time * 5 + i * 2.3)) * 0.9);
      sparkle.rotation.y = time * 3 + i;
    });
  }

  /** Shows the glass in the player's hand filled to `level` (0..1), or puts it away when `level` is null. */
  setDrink(level, color = null) {
    this.glass.visible = level !== null;
    if (level === null) return;
    if (color !== null) this.drink.material.color.setHex(color);
    this.drink.visible = level > 0;
    this.drink.scale.y = Math.max(0.001, level * DRINK_HEIGHT);
    this.drink.position.y = GLASS_BOTTOM + (level * DRINK_HEIGHT) / 2;
  }

  /** Walks in the given direction (unit length or zero), sliding along anything in the way. */
  walk(dirX, dirZ, dt, colliders) {
    if (dirX === 0 && dirZ === 0) {
      this.body.position.y = 0;
      restPose(this.person);
      return;
    }
    const step = PLAYER.speed * dt;
    const position = this.group.position;
    if (!this.#blocked(position.x + dirX * step, position.z, colliders)) position.x += dirX * step;
    if (!this.#blocked(position.x, position.z + dirZ * step, colliders)) position.z += dirZ * step;
    this.group.rotation.set(0, Math.atan2(dirX, dirZ), 0);
    this.walkClock += dt * 12;
    this.body.position.y = Math.abs(Math.sin(this.walkClock)) * 0.04;
    walkPose(this.person, this.walkClock);
  }

  /** Pushes the player away from a hit and makes the figure blink for a moment. */
  takeHit(fromX, fromZ, colliders) {
    this.hurtClock = HURT_BLINK_SECONDS;
    const dx = this.x - fromX;
    const dz = this.z - fromZ;
    const length = Math.hypot(dx, dz) || 1;
    const pushX = this.x + (dx / length) * PLAYER.knockback;
    const pushZ = this.z + (dz / length) * PLAYER.knockback;
    if (!this.#blocked(pushX, this.z, colliders)) this.group.position.x = pushX;
    if (!this.#blocked(this.x, pushZ, colliders)) this.group.position.z = pushZ;
  }

  animateHurt(dt) {
    if (this.hurtClock <= 0) return;
    this.hurtClock = Math.max(0, this.hurtClock - dt);
    this.body.visible = this.hurtClock === 0 || Math.floor(this.hurtClock * 12) % 2 === 0;
  }

  /** Dance challenge: strike the arm pose that belongs to an arrow key. */
  strikePose(code) {
    const [left, right] = ARM_POSES[code];
    this.person.arms[0].rotation.set(0, 0, -left);
    this.person.arms[1].rotation.set(0, 0, right);
  }

  /** Dances on the spot like Guus. Call every frame while the dance lasts. */
  danceWild(time, facing) {
    const { hop, twist } = wildDancePose(this.person, time);
    this.group.position.y = hop;
    this.group.rotation.set(0, facing + twist, 0);
  }

  /** Bends over and strokes something low at (x, z). Call every frame while the petting lasts. */
  pet(time, x, z) {
    this.group.rotation.set(0, Math.atan2(x - this.x, z - this.z), 0);
    bendForward(this.person, 0.75);
    this.person.arms[1].rotation.x = -0.9 + Math.sin(time * 5) * 0.25;
  }

  stopDancing() {
    this.group.position.y = 0;
    restPose(this.person);
  }

  startSkating() {
    this.isSkating = true;
    this.skateClock = 0;
    this.board.visible = true;
    this.body.position.y = 0.08;
    restPose(this.person);
  }

  stopSkating() {
    this.isSkating = false;
    this.board.visible = false;
    this.body.position.y = 0;
    this.group.rotation.set(0, 0, 0);
    this.group.position.set(EXIT_SPOT.x, 0, EXIT_SPOT.z);
  }

  /** Pumps back and forth across the ramp, leaning with the slope. */
  skate(dt) {
    this.skateClock += dt;
    const { x, y, lean } = rampRide(this.skateClock * SKATE.swingSpeed);
    this.hopClock = Math.max(0, this.hopClock - dt);
    const hop = Math.sin((this.hopClock / SKATE.hopSeconds) * Math.PI) * SKATE.hopHeight;
    this.group.position.set(x, y + hop, SKATE.z);
    this.group.rotation.set(0, 0, lean);
  }

  #blocked(x, z, colliders) {
    return isBlocked(x, z, PLAYER.radius, colliders);
  }

  #addExtras() {
    // The drink being carried, held at the left side until it is finished
    this.glass = new THREE.Group();
    this.drink = cylinder(this.glass, -0.34, 0.14, 0.05, GLASS_BOTTOM, GLASS_BOTTOM + DRINK_HEIGHT, 0xd2314f);
    this.drink.material = new THREE.MeshStandardMaterial({ color: 0xd2314f, roughness: 0.4 }); // own material: its colour changes per drink
    cylinder(this.glass, -0.34, 0.14, 0.06, GLASS_BOTTOM, GLASS_BOTTOM + DRINK_HEIGHT + 0.04, 0xcfe6f2, { transparent: true, opacity: 0.35 });
    this.glass.visible = false;
    this.body.add(this.glass);

    // Glitter worn after winning at pool or on the ramp
    this.sparkles = new THREE.Group();
    const sparkleShape = new THREE.OctahedronGeometry(SPARKLE.size);
    for (let i = 0; i < SPARKLE.count; i++) {
      const paint = new THREE.MeshBasicMaterial({ color: SPARKLE.colors[i % SPARKLE.colors.length] });
      this.sparkles.add(new THREE.Mesh(sparkleShape, paint));
    }
    this.sparkles.visible = false;
    this.group.add(this.sparkles);

    // Plaster cast and sling, shown only after a bad fall
    this.cast = new THREE.Group();
    block(this.cast, 0.14, 0.14, 0.32, 0.26, 0.98, 0.14, 0xf4f2ee);
    block(this.cast, 0.05, 0.4, 0.05, 0.16, 1.2, 0.04, 0xf4f2ee);
    this.cast.visible = false;
    this.body.add(this.cast);

    this.board = buildSkateboard(0x2f5d4a);
    this.board.visible = false;
    this.group.add(this.board);
  }
}

export function buildSkateboard(color) {
  const board = new THREE.Group();
  block(board, 0.8, 0.03, 0.22, 0, 0.06, 0, color);
  for (const x of [-0.27, 0.27]) block(board, 0.06, 0.05, 0.24, x, 0.025, 0, 0xf4f2ee);
  return board;
}

/** Where a skater is on the mini ramp for a given swing angle: position, height and lean with the slope. */
export function rampRide(phase) {
  const left = RAMP.x0 + RAMP.deck + SKATE.margin;
  const right = RAMP.x1 - RAMP.deck - SKATE.margin;
  const x = (left + right) / 2 + ((right - left) / 2) * Math.sin(phase);
  const slope = (rampHeight(x + 0.02) - rampHeight(x - 0.02)) / 0.04;
  return { x, y: rampHeight(x), z: SKATE.z, lean: Math.atan(slope) * SKATE.lean };
}
