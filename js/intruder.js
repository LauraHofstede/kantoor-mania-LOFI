// The cheeky goat that waits by the front door and slips inside behind the player, heading for the snack board.
// Walk up to it and it bolts back towards the door; leave it alone and it turns round again.
import { rect } from './helpers.js';
import { Goat, COATS } from './goats.js';

const WAITING_FIELD = rect(0.5, 12.9, 1.9, 14.4);
// From the doorstep to the kitchen worktop, through the front door and the hall
const ROUTE = [[2.55, 12.7], [2.55, 11.2], [2.55, 9.9], [4.1, 9.9], [4.1, 10.35]];
const OUTSIDE_SPOT = { x: 1.3, z: 13.4 };
const SPEED = { sneak: 0.95, bolt: 2.7 };
const SCARE = { distance: 1.15, seconds: 1.5 };

export class IntruderGoat {
  constructor(world) {
    this.goat = new Goat(world.root, { coat: COATS.brown, size: 0.85, field: WAITING_FIELD });
    world.interactables.push({ id: 'intruder', prompt: 'Aai de geit', zone: this.goat.zone, reach: 0.7, isPerson: true });
    world.pets.push({ id: 'intruder', animal: this.goat, sound: 'bleat', reaction: 'Mèèèh! Deze geit kijkt wel erg vaak naar de deur.' });
    this.isInside = false;
  }

  get x() { return this.goat.x; }
  get z() { return this.goat.z; }

  /** Starts the raid: the goat trots in through the front door. */
  sneakIn() {
    this.isInside = true;
    this.goat.isControlled = true;
    this.goat.petLeft = 0;
    this.nextStop = 0;
    this.boltLeft = 0;
    this.isLeaving = false;
  }

  /** Out of patience: the goat leaves by itself, whatever the player does. */
  sendOut() {
    this.isLeaving = true;
  }

  /** Call every frame. Returns true on the frame the goat is back outside. */
  update(dt, time, player) {
    this.goat.update(dt, time);
    if (!this.isInside) return false;
    const isScared = Math.hypot(player.x - this.x, player.z - this.z) < SCARE.distance;
    if (isScared) this.boltLeft = SCARE.seconds;
    this.boltLeft -= dt;
    if (this.isLeaving || this.boltLeft > 0) return this.#boltOut(dt);
    this.#sneakOn(dt, time);
    return false;
  }

  #sneakOn(dt, time) {
    if (this.nextStop === ROUTE.length) {
      this.goat.nibble(dt, time);
      return;
    }
    const [x, z] = ROUTE[this.nextStop];
    if (this.goat.stepToward(x, z, SPEED.sneak, dt)) this.nextStop++;
  }

  /** Runs the route backwards. Past its first point the goat is out of the door. */
  #boltOut(dt) {
    if (this.nextStop === 0) {
      if (!this.goat.stepToward(OUTSIDE_SPOT.x, OUTSIDE_SPOT.z, SPEED.bolt, dt)) return false;
      this.isInside = false;
      this.goat.isControlled = false;
      return true;
    }
    const [x, z] = ROUTE[this.nextStop - 1];
    if (this.goat.stepToward(x, z, SPEED.bolt, dt)) this.nextStop--;
    return false;
  }
}
