// Sukkeltje, the black cat that strolls around by the front door. Laura runs out to it once the dance quest is won.
import * as THREE from 'three';
import { blob, cylinder, sphere, rect, randomBetween, approach, turnToward } from './helpers.js';
import { nameTag } from './people.js';

const GROUND_Y = -0.02;
const FUR = 0x1b1a1d;
const FIELD = rect(1.2, 12.9, 3.9, 14.9);
const WALK = { speed: 0.5, turnPerSecond: 4, arriveDistance: 0.1, legSwing: 0.5, stepsPerSecond: 11 };
const REST = { minSeconds: 1.5, maxSeconds: 4 };
const SIT = { hipDrop: 0.07, lean: 0.35 };
const PET_ZONE = 0.15;
// Following means walking the trail the leader left behind, crumb by crumb: that way it takes the same doors
const FOLLOW = { seconds: 45, speed: 2.7, keepDistance: 0.85, crumbEvery: 0.25, crumbReached: 0.15, longestTrail: 400 };
const MAX_FRAME_SECONDS = 0.05;

export function buildCat(world) {
  const cat = new Cat(world.root);
  world.interactables.push({ id: 'cat', prompt: 'Aai Sukkeltje', zone: cat.zone, reach: 0.7, isPerson: true });
  world.pets.push({ id: 'cat', animal: cat, sound: 'purr', followsAfterwards: true, reaction: 'Prrrr… Sukkeltje vindt het heerlijk.' });
  let lastTime = 0;
  world.animations.push((time) => {
    const dt = Math.min(MAX_FRAME_SECONDS, time - lastTime || 0);
    lastTime = time;
    cat.update(dt, time);
  });
  return cat;
}

function heartSprite() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ff5a7a';
  ctx.font = '56px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('♥', 32, 36);
  const heart = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), depthTest: false }));
  heart.scale.set(0.28, 0.28, 1);
  heart.renderOrder = 31;
  return heart;
}

class Cat {
  constructor(parent) {
    this.group = new THREE.Group();
    this.group.position.set(2.6, GROUND_Y, 13.6);
    parent.add(this.group);
    this.#buildBody();
    this.sitLeft = 0;
    this.followLeft = 0;
    this.zone = rect(0, 0, 0, 0);
    this.stride = 0;
    this.#rest();
  }

  get x() { return this.group.position.x; }
  get z() { return this.group.position.z; }

  get isSitting() { return this.sitLeft > 0; }

  enjoyPetting(x, z, seconds) { this.sitFacing(x, z, seconds); }

  get isFollowing() { return this.followLeft > 0 && !this.isSitting; }

  /** Trots after `leader` (anything with x and z) for a while, indoors too, then strolls back to the garden. */
  follow(leader) {
    if (this.sitLeft === Infinity) return; // Laura is keeping it company
    this.leader = leader;
    this.followLeft = FOLLOW.seconds;
    this.trail = [{ x: leader.x, z: leader.z }];
  }

  /** Back to wandering in the garden, whatever it was doing. */
  release() {
    this.sitLeft = 0;
    this.followLeft = 0;
    this.#rest();
  }

  /**
   * Stops wandering and sits down, looking at the point given (the person who came to pet it).
   * Without `seconds` it stays seated for good; a shorter pet never cuts a longer one short.
   */
  sitFacing(x, z, seconds = Infinity) {
    if (this.sitLeft !== Infinity) this.group.rotation.y = Math.atan2(-(z - this.z), x - this.x);
    this.sitLeft = Math.max(this.sitLeft, seconds);
    this.heart.visible = true;
  }

  // Modelled looking along +x, like the goats
  #buildBody() {
    this.body = new THREE.Group();
    this.group.add(this.body);
    blob(this.body, 0, 0.2, 0, 0.19, 0.085, 0.075, FUR);
    this.legs = [[0.12, 0.045], [0.12, -0.045], [-0.12, 0.045], [-0.12, -0.045]].map(([x, z]) => {
      const hip = new THREE.Group();
      hip.position.set(x, 0.16, z);
      cylinder(hip, 0, 0, 0.022, -0.16, 0, FUR);
      sphere(hip, 0.008, -0.15, 0, 0.026, 0xf2f0ec); // white socks
      this.body.add(hip);
      return hip;
    });

    this.tail = new THREE.Group();
    this.tail.position.set(-0.18, 0.23, 0);
    cylinder(this.tail, 0, 0, 0.018, 0, 0.26, FUR);
    sphere(this.tail, 0, 0.26, 0, 0.022, FUR);
    this.tail.rotation.z = 0.5;
    this.body.add(this.tail);

    const head = new THREE.Group();
    head.position.set(0.2, 0.29, 0);
    sphere(head, 0, 0, 0, 0.085, FUR);
    sphere(head, 0.08, -0.02, 0, 0.014, 0xe58f9a);
    for (const side of [1, -1]) {
      sphere(head, 0.066, 0.018, side * 0.036, 0.02, 0xd6e04a, { emissive: 0x6f7a10, roughness: 0.2 });
      sphere(head, 0.082, 0.018, side * 0.036, 0.009, 0x101010);
      const ear = blob(head, -0.005, 0.078, side * 0.048, 0.022, 0.04, 0.03, FUR);
      ear.rotation.x = side * -0.35;
    }
    this.body.add(head);

    const tag = nameTag('Sukkeltje');
    tag.position.y = 0.72;
    this.group.add(tag);
    this.heart = heartSprite();
    this.heart.visible = false;
    this.group.add(this.heart);
  }

  update(dt, time) {
    this.tail.rotation.x = Math.sin(time * (this.isSitting ? 2.5 : 5)) * 0.45;
    Object.assign(this.zone, rect(this.x - PET_ZONE, this.z - PET_ZONE, this.x + PET_ZONE, this.z + PET_ZONE));
    if (this.isSitting) {
      this.#sit(dt, time);
      return;
    }
    this.#standUp(dt);
    if (this.followLeft > 0) {
      this.#followLeader(dt);
      return;
    }
    if (this.restLeft > 0) this.#restFor(dt);
    else this.#walk(dt);
  }

  #sit(dt, time) {
    this.sitLeft -= dt;
    this.#easeLegs(dt);
    this.body.rotation.z = approach(this.body.rotation.z, SIT.lean, dt * 2);
    this.body.position.y = approach(this.body.position.y, -SIT.hipDrop, dt);
    this.heart.position.y = 1.0 + ((time * 0.4) % 1) * 0.35;
    this.heart.material.opacity = 1 - ((time * 0.4) % 1);
  }

  #standUp(dt) {
    this.heart.visible = false;
    this.body.rotation.z = approach(this.body.rotation.z, 0, dt * 2);
    this.body.position.y = approach(this.body.position.y, 0, dt);
  }

  #restFor(dt) {
    this.restLeft -= dt;
    this.#easeLegs(dt);
    if (this.restLeft <= 0) this.target = { x: randomBetween(FIELD.x0, FIELD.x1), z: randomBetween(FIELD.z0, FIELD.z1) };
  }

  #walk(dt) {
    const { position, rotation } = this.group;
    const dx = this.target.x - position.x;
    const dz = this.target.z - position.z;
    if (Math.hypot(dx, dz) < WALK.arriveDistance) {
      this.#rest();
      return;
    }
    rotation.y = turnToward(rotation.y, Math.atan2(-dz, dx), dt * WALK.turnPerSecond);
    position.x += Math.cos(rotation.y) * WALK.speed * dt;
    position.z -= Math.sin(rotation.y) * WALK.speed * dt;
    this.stride += dt * WALK.stepsPerSecond;
    const swing = Math.sin(this.stride) * WALK.legSwing;
    this.legs.forEach((leg, index) => { leg.rotation.z = index % 3 === 0 ? swing : -swing; });
  }

  /** Walks the leader's trail and waits a step behind once it has caught up. */
  #followLeader(dt) {
    this.followLeft -= dt;
    if (this.followLeft <= 0) {
      this.target = { x: randomBetween(FIELD.x0, FIELD.x1), z: randomBetween(FIELD.z0, FIELD.z1) };
      this.restLeft = 0;
      return;
    }
    const { leader, trail } = this;
    const newest = trail[trail.length - 1];
    if (Math.hypot(leader.x - newest.x, leader.z - newest.z) > FOLLOW.crumbEvery) trail.push({ x: leader.x, z: leader.z });
    if (trail.length > FOLLOW.longestTrail) trail.shift();

    const { position, rotation } = this.group;
    if (Math.hypot(leader.x - position.x, leader.z - position.z) < FOLLOW.keepDistance) {
      trail.splice(0, trail.length - 1); // caught up: what is left of the trail no longer matters
      this.#easeLegs(dt);
      return;
    }
    const crumb = trail[0];
    const dx = crumb.x - position.x;
    const dz = crumb.z - position.z;
    const distance = Math.hypot(dx, dz);
    if (distance < FOLLOW.crumbReached && trail.length > 1) {
      trail.shift();
      return;
    }
    const step = Math.min(distance, FOLLOW.speed * dt);
    if (distance > 0) {
      position.x += (dx / distance) * step;
      position.z += (dz / distance) * step;
      rotation.y = turnToward(rotation.y, Math.atan2(-dz, dx), dt * WALK.turnPerSecond * 3);
    }
    this.stride += dt * WALK.stepsPerSecond * 1.8;
    const swing = Math.sin(this.stride) * WALK.legSwing;
    this.legs.forEach((leg, index) => { leg.rotation.z = index % 3 === 0 ? swing : -swing; });
  }

  #rest() {
    this.restLeft = randomBetween(REST.minSeconds, REST.maxSeconds);
  }

  #easeLegs(dt) {
    for (const leg of this.legs) leg.rotation.z = approach(leg.rotation.z, 0, dt * 4);
  }
}
