// A few goats that wander and graze in the garden. Purely decoration: they stay in their own field outside the house.
import * as THREE from 'three';
import { blob, block, cylinder, sphere, rect, randomBetween, approach, turnToward, SHARP } from './helpers.js';

const GROUND_Y = -0.02;
const BODY = { length: 0.3, height: 0.19, width: 0.17, legLength: 0.3, legRadius: 0.035 };
const WALK = { speed: 0.55, turnPerSecond: 4, arriveDistance: 0.12, legSwing: 0.55, stepsPerSecond: 9 };
const GRAZE = { minSeconds: 2, maxSeconds: 6, headDip: 0.9, nodsPerSecond: 5 };
const HOP = { chance: 0.3, height: 0.28, seconds: 0.45 };
const PET_ZONE = 0.25;
const MAX_FRAME_SECONDS = 0.05;

export const COATS = {
  white: { fur: 0xf3efe6, patch: 0xd9cfbd },
  brown: { fur: 0x8a5a36, patch: 0xf0e6d6 },
  black: { fur: 0x3a3532, patch: 0xe8e2d8 },
  cream: { fur: 0xe2c9a0, patch: 0x7a5636 },
};

/** Fields the goats roam in, all on the lawn and clear of the house, the pond and the stone path. */
const HERD = [
  { coat: COATS.white, size: 1, field: rect(3.8, 15.0, 9.2, 18.2) },
  { coat: COATS.brown, size: 0.75, field: rect(3.8, 15.0, 9.2, 18.2) },
  { coat: COATS.black, size: 0.9, field: rect(-5.0, 15.0, 1.6, 18.0) },
  { coat: COATS.cream, size: 1.05, field: rect(14.4, 1.0, 17.6, 10.5) },
  { coat: COATS.white, size: 0.7, field: rect(-5.6, 0.5, -2.6, 10.0) },
];

export function buildGoats(world) {
  const goats = HERD.map((spec) => new Goat(world.root, spec));
  goats.forEach((goat, index) => {
    const id = `goat${index}`;
    world.interactables.push({ id, prompt: 'Aai de geit', zone: goat.zone, reach: 0.7, isPerson: true });
    world.pets.push({ id, animal: goat, sound: 'bleat', reaction: 'Mèèèh! De geit geeft je een kopje.' });
  });
  let lastTime = 0;
  world.animations.push((time) => {
    const dt = Math.min(MAX_FRAME_SECONDS, time - lastTime || 0);
    lastTime = time;
    for (const goat of goats) goat.update(dt, time);
  });
}

export class Goat {
  constructor(parent, { coat, size, field }) {
    this.field = field;
    // A controlled goat is steered from outside with stepToward and nibble instead of wandering by itself
    this.isControlled = false;
    this.zone = rect(0, 0, 0, 0);
    this.petLeft = 0;
    this.group = new THREE.Group();
    this.group.scale.setScalar(size);
    this.group.position.set(randomBetween(field.x0, field.x1), GROUND_Y, randomBetween(field.z0, field.z1));
    this.group.rotation.y = randomBetween(0, Math.PI * 2);
    parent.add(this.group);
    this.#buildBody(coat);
    this.stride = randomBetween(0, Math.PI * 2);
    this.#startGrazing();
  }

  get x() { return this.group.position.x; }
  get z() { return this.group.position.z; }

  /** Stands still with its head up, facing whoever strokes it, and hops with joy afterwards. */
  enjoyPetting(x, z, seconds) {
    this.petLeft = seconds;
    this.group.rotation.y = Math.atan2(-(z - this.z), x - this.x);
  }

  // The goat is modelled looking along +x
  #buildBody(coat) {
    const shoulder = BODY.legLength + BODY.height;
    blob(this.group, 0, shoulder, 0, BODY.length, BODY.height, BODY.width, coat.fur);
    blob(this.group, -0.08, shoulder + 0.06, 0.02, 0.14, 0.13, 0.15, coat.patch);
    this.tail = blob(this.group, -BODY.length - 0.02, shoulder + 0.1, 0, 0.06, 0.04, 0.04, coat.patch);

    this.legs = [[0.19, 0.09], [0.19, -0.09], [-0.19, 0.09], [-0.19, -0.09]].map(([x, z]) => {
      const hip = new THREE.Group();
      hip.position.set(x, BODY.legLength + 0.06, z);
      cylinder(hip, 0, 0, BODY.legRadius, -BODY.legLength - 0.02, 0, coat.fur);
      cylinder(hip, 0, 0, BODY.legRadius + 0.006, -BODY.legLength - 0.06, -BODY.legLength + 0.01, 0x2f2a27, SHARP);
      this.group.add(hip);
      return hip;
    });

    this.neck = new THREE.Group();
    this.neck.position.set(BODY.length - 0.06, shoulder + 0.08, 0);
    this.group.add(this.neck);
    this.#buildHead(coat);
  }

  #buildHead(coat) {
    const head = this.neck;
    blob(head, 0.08, 0.1, 0, 0.1, 0.14, 0.09, coat.fur);
    blob(head, 0.2, 0.22, 0, 0.15, 0.11, 0.1, coat.fur);
    blob(head, 0.32, 0.19, 0, 0.07, 0.065, 0.07, coat.patch);
    sphere(head, 0.385, 0.2, 0, 0.022, 0xe58f9a);
    blob(head, 0.3, 0.09, 0, 0.03, 0.07, 0.03, coat.patch); // little beard
    for (const side of [1, -1]) {
      sphere(head, 0.25, 0.26, side * 0.088, 0.024, 0x1c1a19, { roughness: 0.2 });
      const ear = blob(head, 0.12, 0.25, side * 0.13, 0.04, 0.03, 0.08, coat.patch);
      ear.rotation.x = side * 0.5;
      const horn = block(head, 0.035, 0.15, 0.035, 0.1, 0.36, side * 0.05, 0xcdbf9f);
      horn.rotation.z = 0.5;
    }
  }

  update(dt, time) {
    const { x, z } = this;
    Object.assign(this.zone, rect(x - PET_ZONE, z - PET_ZONE, x + PET_ZONE, z + PET_ZONE));
    this.tail.rotation.y = Math.sin(time * (this.petLeft > 0 ? 22 : 11) + this.stride) * 0.5;
    if (this.hopLeft > 0) this.#hop(dt);
    if (this.isControlled) return;
    if (this.petLeft > 0) this.#bePetted(dt, time);
    else if (this.isGrazing) this.#graze(dt, time);
    else this.#walk(dt);
  }

  #bePetted(dt, time) {
    this.petLeft -= dt;
    this.#easeLegs(dt);
    this.neck.rotation.z = approach(this.neck.rotation.z, 0.25 + Math.sin(time * 6) * 0.08, dt * 4);
    if (this.petLeft <= 0) this.hopLeft = HOP.seconds;
  }

  #graze(dt, time) {
    this.grazeLeft -= dt;
    this.nibble(dt, time);
    if (this.grazeLeft <= 0) this.#startWalking();
  }

  #walk(dt) {
    if (this.stepToward(this.target.x, this.target.z, WALK.speed, dt)) this.#startGrazing();
  }

  /** Head down, chewing on the spot. */
  nibble(dt, time) {
    this.#easeLegs(dt);
    const nod = Math.sin(time * GRAZE.nodsPerSecond + this.stride) * 0.08;
    this.neck.rotation.z = approach(this.neck.rotation.z, -GRAZE.headDip + nod, dt * 3);
  }

  /** Walks one frame towards a point, turning as it goes. True once it is there. */
  stepToward(x, z, speed, dt) {
    const { position, rotation } = this.group;
    const dx = x - position.x;
    const dz = z - position.z;
    if (Math.hypot(dx, dz) < WALK.arriveDistance) return true;
    const pace = speed / WALK.speed;
    rotation.y = turnToward(rotation.y, Math.atan2(-dz, dx), dt * WALK.turnPerSecond * pace);
    position.x += Math.cos(rotation.y) * speed * dt;
    position.z -= Math.sin(rotation.y) * speed * dt;

    this.stride += dt * WALK.stepsPerSecond * Math.sqrt(pace);
    const swing = Math.sin(this.stride) * WALK.legSwing;
    this.legs.forEach((leg, index) => { leg.rotation.z = index % 3 === 0 ? swing : -swing; });
    this.neck.rotation.z = approach(this.neck.rotation.z, 0, dt * 4);
    return false;
  }

  #hop(dt) {
    this.hopLeft -= dt;
    const progress = 1 - Math.max(0, this.hopLeft) / HOP.seconds;
    this.group.position.y = GROUND_Y + Math.sin(progress * Math.PI) * HOP.height;
  }

  #easeLegs(dt) {
    for (const leg of this.legs) leg.rotation.z = approach(leg.rotation.z, 0, dt * 4);
  }

  #startGrazing() {
    this.isGrazing = true;
    this.grazeLeft = randomBetween(GRAZE.minSeconds, GRAZE.maxSeconds);
  }

  #startWalking() {
    this.isGrazing = false;
    this.target = { x: randomBetween(this.field.x0, this.field.x1), z: randomBetween(this.field.z0, this.field.z1) };
    if (Math.random() < HOP.chance) this.hopLeft = HOP.seconds;
  }
}
