// The four people in the hangout and everything they do on their own.
import * as THREE from 'three';
import { RAMP, WEST } from './config.js';
import { cylinder, rect, isBlocked } from './helpers.js';
import { buildPerson, nameTag, bendForward, restPose, walkPose, wildDancePose, armsUpPose } from './people.js';
import { buildSkateboard, rampRide } from './player.js';

const LOOKS = {
  guus: { name: 'Guus', top: 0xb9b6ad, legs: 0x2c3a55, hair: 0x9a9690, hasGlasses: true, beard: 0xa9a59e },
  menno: { name: 'Menno', top: 0x1b1c1f, legs: 0x26282d, hair: 0x6b5a45, height: 1.06 },
  laura: { name: 'Laura', top: 0xf4f2ee, legs: 0x3f5f8f, hair: 0x4a2f22, hasLongHair: true },
  monique: { name: 'Monique', top: 0x20222b, legs: 0x2c2e36, hair: 0x241a16, hasLongHair: true },
};
const BODY_RADIUS = 0.2;
const TALK_ZONE = 0.25;
const OUT_OF_REACH = rect(-99, -99, -99, -99);
const MENNO = { margin: 0.55, speed: 0.7, pauseSeconds: 2, stopDistance: 1.5 };
const GUUS_PACE = { z: 2.4, fromX: WEST + 0.7, toX: 6.9, speed: 1.1, waitDistance: 0.8 };
// Once the DJ set is done Guus dances here, in front of the TV, facing the room
const DANCE_SPOT = { x: 5.15, z: 3.9, facing: -Math.PI / 2 };
// Guus is out of shape: slower than the player, and after every short sprint he has to stop and catch his breath
const CHASE = { speed: 2.1, sprintSeconds: 4, breatherSeconds: 2.2, hitDistance: 0.6, pauseAfterHit: 0.9, stuckSeconds: 0.5, ghostSeconds: 1.2 };
const PANT = { bend: 0.6, breathsPerSecond: 2.2, heave: 0.07, armsForward: -0.75 };
const SKATE_DEMO = { swingSpeed: 1.3, exitX: 4.2 };
const WINE_RED = 0x7a1f2f;
// Laura's dash from behind the bar to the cat outside: round the open end of the bar, through the inner door and the front door
const CAT_RUN = { speed: 3.4, route: [[3.3, 7.35], [2.55, 7.7], [2.55, 12.5]], petDistance: 0.55 };

function wineGlass(parent, isFull) {
  const glass = new THREE.Group();
  cylinder(glass, 0, 0, 0.035, 0, 0.012, 0xdfe9ee, { transparent: true, opacity: 0.6 });
  cylinder(glass, 0, 0, 0.008, 0.012, 0.09, 0xdfe9ee, { transparent: true, opacity: 0.6 });
  cylinder(glass, 0, 0, 0.045, 0.09, 0.19, 0xdfe9ee, { transparent: true, opacity: 0.3 });
  if (isFull) cylinder(glass, 0, 0, 0.038, 0.095, 0.15, WINE_RED, { roughness: 0.3 });
  parent.add(glass);
  return glass;
}

function angerMark() {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#e02020';
  ctx.font = 'bold 84px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('!!', 48, 52);
  const mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), depthTest: false }));
  mark.scale.set(0.5, 0.5, 1);
  mark.renderOrder = 31;
  return mark;
}

export class Npcs {
  constructor(scene, world) {
    this.world = world;
    this.clock = 0;
    this.isParty = false;
    this.isFinale = false;
    this.held = null;
    this.#addMenno(scene);
    this.#addLaura(scene);
    this.#addMonique(scene);
    this.#addGuus(scene);
  }

  // ---------- setup ----------

  #addMenno(scene) {
    const table = this.world.pool.footprint;
    const m = MENNO.margin;
    this.menno = buildPerson(scene, LOOKS.menno);
    cylinder(this.menno.group, 0.32, 0.1, 0.012, 0, 1.45, 0xc79a5a, { roughness: 0.5 });
    this.mennoRoute = [[table.x0 - m, table.z0 - m], [table.x1 + m, table.z0 - m], [table.x1 + m, table.z1 + m], [table.x0 - m, table.z1 + m]];
    this.mennoTableCenter = { x: (table.x0 + table.x1) / 2, z: (table.z0 + table.z1) / 2 };
    this.mennoStop = 1;
    this.mennoPause = 0;
    this.mennoStride = 0;
    this.menno.group.position.set(this.mennoRoute[0][0], 0, this.mennoRoute[0][1]);
    this.mennoZone = rect(0, 0, 0, 0);
    this.world.interactables.push({ id: 'menno', prompt: 'Praat met Menno', zone: this.mennoZone, reach: 0.8, isPerson: true });
  }

  #addLaura(scene) {
    const { barStool, behindBar } = this.world.seats;
    this.lauraSeated = buildPerson(scene, LOOKS.laura, barStool.height);
    this.lauraSeated.group.position.set(barStool.x, 0, barStool.z);

    // Once the party is going she gets up and swings behind the bar, facing the room
    this.lauraBehindBar = buildPerson(scene, LOOKS.laura);
    this.lauraBehindBar.group.position.set(behindBar.x, 0, behindBar.z);
    this.lauraBehindBar.group.rotation.y = Math.PI;
    this.lauraBehindBar.group.visible = false;
    this.lauraHomeX = behindBar.x;
    this.lauraMode = 'bar';
    this.lauraStride = 0;
    this.shakeSecondsLeft = 0;
    // Cocktail shaker in her right hand, only shown while she is shaking a drink
    this.shaker = new THREE.Group();
    cylinder(this.shaker, 0, 0, 0.05, -0.62, -0.44, 0xc9ccd1, { metalness: 0.7, roughness: 0.3 });
    cylinder(this.shaker, 0, 0, 0.035, -0.68, -0.62, 0xc9ccd1, { metalness: 0.7, roughness: 0.3 });
    this.shaker.visible = false;
    this.lauraBehindBar.arms[1].add(this.shaker);
    this.lauraZone = rect(0, 0, 0, 0);
    // A short reach, so the stools next to hers stay free to sit on
    this.world.interactables.push({ id: 'laura', prompt: 'Praat met Laura', zone: this.lauraZone, reach: 0.35, isPerson: true });
  }

  #addMonique(scene) {
    const { sofa, ottoman, coffeeTable } = this.world.seats;
    // On the sofa with a glass of red wine in her hand
    this.moniqueSeated = buildPerson(scene, LOOKS.monique, sofa.height);
    this.moniqueSeated.group.position.set(sofa.x, 0, sofa.z);
    this.moniqueSeated.group.rotation.y = Math.PI / 2;
    const holding = this.moniqueSeated.arms[1];
    holding.rotation.x = -1.1;
    const wine = wineGlass(holding, true);
    wine.position.set(0, -0.44, 0.04);
    wine.rotation.x = 1.1;

    // When the party starts she climbs onto the loose sofa piece; her glass is left empty on the table
    this.moniqueDancing = buildPerson(scene, LOOKS.monique);
    this.moniqueDancing.group.position.set(ottoman.x, ottoman.height, ottoman.z);
    this.moniqueDancing.group.rotation.y = Math.PI / 4;
    this.moniqueDancing.group.visible = false;
    this.emptyGlass = wineGlass(scene, false);
    this.emptyGlass.position.set(coffeeTable.x + 0.25, coffeeTable.height, coffeeTable.z - 0.15);
    this.emptyGlass.visible = false;
    this.moniqueZone = rect(0, 0, 0, 0);
    this.world.interactables.push({ id: 'monique', prompt: 'Praat met Monique', zone: this.moniqueZone, reach: 0.9, isPerson: true });
  }

  #addGuus(scene) {
    this.guus = buildPerson(scene, LOOKS.guus);
    this.guus.group.position.set(GUUS_PACE.fromX, 0, Math.max(GUUS_PACE.z, RAMP.z1 + 0.45));
    this.guusMode = 'pace';
    this.guusDirection = 1;
    this.guusStride = 0;
    this.guusBoard = buildSkateboard(0x7d4fa3);
    this.guusBoard.visible = false;
    this.guus.group.add(this.guusBoard);
    this.angerMark = angerMark();
    this.angerMark.position.y = 2.45;
    this.angerMark.visible = false;
    this.guus.group.add(this.angerMark);
    this.pantTag = nameTag('hijg… hijg…');
    this.pantTag.position.y = 2.4;
    this.pantTag.visible = false;
    this.guus.group.add(this.pantTag);
    this.guusZone = rect(0, 0, 0, 0);
    this.world.interactables.push({ id: 'guus', prompt: 'Praat met Guus', zone: this.guusZone, reach: 0.9, isPerson: true });
  }

  // ---------- what the game can ask of them ----------

  get isLauraBehindBar() { return this.lauraBehindBar.group.visible && this.lauraMode === 'bar'; }

  get isLauraWithCat() { return this.lauraMode === 'withCat'; }

  /** Everyone besides the player that doors should open for. */
  get doorOpeners() { return this.lauraMode === 'runToCat' ? [this.lauraBehindBar.group.position] : []; }

  get isGuusChasing() { return this.guusMode === 'chase'; }

  /** True while Guus is too busy to talk: chasing, skating or walking somewhere. */
  get isGuusBusy() { return !['pace', 'dance'].includes(this.guusMode); }

  get isGuusDancing() { return this.guusMode === 'dance'; }

  /** The figure to point the conversation camera at. */
  personFor(name) {
    if (name === 'laura') return this.lauraBehindBar.group.visible ? this.lauraBehindBar : this.lauraSeated;
    if (name === 'monique') return this.isParty ? this.moniqueDancing : this.moniqueSeated;
    return this[name];
  }

  /** Keeps someone standing still and facing a point, for the length of a conversation. */
  hold(name, x, z) { this.held = { name, x, z }; }

  release() { this.held = null; }

  setTagsVisible(isVisible) {
    for (const person of [this.menno, this.guus, this.lauraSeated, this.lauraBehindBar, this.moniqueSeated, this.moniqueDancing]) {
      person.tag.visible = isVisible;
    }
  }

  /** From now on Monique dances on the loose sofa piece, Guus in front of the TV, and Laura tends the bar. */
  startParty() {
    this.isParty = true;
    this.moniqueSeated.group.visible = false;
    this.moniqueDancing.group.visible = true;
    this.emptyGlass.visible = true;
    if (this.guusMode === 'pace') this.guusMode = 'return';
  }

  /** Laura drops everything and runs outside to the cat, then stays there petting it. */
  sendLauraToCat(cat) {
    if (this.lauraMode !== 'bar') return;
    this.cat = cat;
    this.lauraMode = 'runToCat';
    this.lauraStop = 0;
    this.lauraSeated.group.visible = false;
    this.lauraBehindBar.group.visible = true;
    this.lauraBehindBar.group.rotation.set(0, 0, 0);
    this.lauraBehindBar.upper.rotation.set(0, 0, 0);
    this.shaker.visible = false;
  }

  /**
   * End scene: all four line up at `spots` ([{ x, z }], in the order Monique, Laura, Guus, Menno), facing `facing`,
   * and dance until endFinale.
   */
  startFinale(spots, facing) {
    if (this.guusMode === 'chase') this.stopChase();
    this.isFinale = true;
    this.finaleFacing = facing;
    this.guusBoard.visible = false;
    this.lauraSeated.group.visible = false;
    this.moniqueSeated.group.visible = false;
    this.shaker.visible = false;
    this.finaleCast = [this.moniqueDancing, this.lauraBehindBar, this.guus, this.menno];
    this.finaleCast.forEach((person, index) => {
      restPose(person);
      person.group.visible = true;
      person.group.position.set(spots[index].x, 0, spots[index].z);
    });
  }

  /** Back to the party as it was: Monique on her sofa piece, Laura behind the bar, Guus and Menno walking off. */
  endFinale() {
    const { ottoman, behindBar } = this.world.seats;
    this.isFinale = false;
    this.isParty = true;
    this.emptyGlass.visible = true;
    this.moniqueDancing.group.position.set(ottoman.x, ottoman.height, ottoman.z);
    this.moniqueDancing.group.rotation.set(0, Math.PI / 4, 0);
    this.lauraMode = 'bar';
    this.lauraBehindBar.group.position.set(behindBar.x, 0, behindBar.z);
    this.lauraBehindBar.group.rotation.set(0, Math.PI, 0);
    this.guusMode = 'return';
    for (const person of this.finaleCast) restPose(person);
  }

  #danceInLine() {
    this.finaleCast.forEach((person, index) => {
      const time = this.clock + index * 0.37;
      const isWild = index % 2 === 0;
      const { hop, twist } = isWild ? wildDancePose(person, time) : { hop: Math.abs(Math.sin(time * 7)) * 0.1, twist: Math.sin(time * 3.5) * 0.3 };
      if (!isWild) armsUpPose(person, time);
      person.group.position.y = hop;
      person.group.rotation.set(0, this.finaleFacing + twist, 0);
    });
  }

  /** Laura shakes a cocktail for this many seconds before going back to swinging. */
  shakeFor(seconds) { this.shakeSecondsLeft = seconds; }

  /** Guus storms after the player. `onHit(x, z)` is called each time he catches them. */
  startChase(onHit) {
    this.onHit = onHit;
    this.guusMode = 'chase';
    this.chasePause = 0;
    this.chaseBreather = 0;
    this.chaseSprint = 0;
    this.chaseStuck = 0;
    this.chaseGhost = 0;
    this.angerMark.visible = true;
    this.guusBoard.visible = false;
    this.guus.group.position.y = 0;
    this.guus.group.rotation.set(0, 0, 0);
  }

  stopChase() {
    if (this.guusMode !== 'chase') return;
    this.#endBreather();
    this.angerMark.visible = false;
    this.guusMode = 'return';
  }

  /** Guus shows how it is done on the mini ramp for a while. */
  startSkateDemo(seconds) {
    if (this.guusMode === 'chase') return;
    this.guusMode = 'skate';
    this.skateSecondsLeft = seconds;
    this.skateClock = 0;
    this.guusBoard.visible = true;
    restPose(this.guus);
  }

  // ---------- every frame ----------

  update(dt, player) {
    this.clock += dt;
    if (this.isFinale) {
      this.#danceInLine();
      return;
    }
    this.shakeSecondsLeft = Math.max(0, this.shakeSecondsLeft - dt);
    this.#updateMenno(dt, player);
    this.#updateGuus(dt, player);
    this.#placeLauraZone();
    const monique = this.personFor('monique').group.position;
    Object.assign(this.moniqueZone, rect(monique.x - TALK_ZONE, monique.z - TALK_ZONE, monique.x + TALK_ZONE, monique.z + TALK_ZONE));
    if (this.lauraMode === 'runToCat') this.#runToCat(dt);
    if (this.lauraMode === 'withCat') this.#petCat();
    if (!this.isParty) return;
    armsUpPose(this.moniqueDancing, this.clock);
    if (this.isGuusDancing) this.lauraSeated.group.visible = false;
    if (!this.lauraSeated.group.visible && this.lauraMode === 'bar') this.#swingLaura();
  }

  #isHeld(name) { return this.held?.name === name; }

  #face(person, x, z) {
    const position = person.group.position;
    person.group.rotation.set(0, Math.atan2(x - position.x, z - position.z), 0);
  }

  /** Walks a figure straight to a point, through furniture if need be. True once it has arrived. */
  #stepToward(person, x, z, speed, dt) {
    const position = person.group.position;
    const dx = x - position.x;
    const dz = z - position.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 0.04) return true;
    const step = Math.min(distance, speed * dt);
    position.x += (dx / distance) * step;
    position.z += (dz / distance) * step;
    this.#face(person, x, z);
    return false;
  }

  #stride(person, key, dt, speed) {
    this[key] += dt * speed * 9;
    walkPose(person, this[key]);
    person.group.position.y = Math.abs(Math.sin(this[key])) * 0.03;
  }

  #stand(person) {
    restPose(person);
    person.group.position.y = 0;
  }

  // ---------- Menno ----------

  /** Menno strolls around the pool table, stopping at each corner to study it, and waits when you come close. */
  #updateMenno(dt, player) {
    const menno = this.menno;
    const position = menno.group.position;
    const playerIsNear = Math.hypot(player.x - position.x, player.z - position.z) < MENNO.stopDistance;
    if (this.#isHeld('menno')) {
      this.#face(menno, this.held.x, this.held.z);
      this.#stand(menno);
    } else if (playerIsNear) {
      this.#face(menno, player.x, player.z);
      this.#stand(menno);
    } else if (this.mennoPause > 0) {
      this.mennoPause -= dt;
      this.#face(menno, this.mennoTableCenter.x, this.mennoTableCenter.z);
      this.#stand(menno);
    } else {
      const [x, z] = this.mennoRoute[this.mennoStop];
      const hasArrived = this.#stepToward(menno, x, z, MENNO.speed, dt);
      this.#stride(menno, 'mennoStride', dt, MENNO.speed);
      if (hasArrived) {
        this.mennoStop = (this.mennoStop + 1) % this.mennoRoute.length;
        this.mennoPause = MENNO.pauseSeconds;
      }
    }
    Object.assign(this.mennoZone, rect(position.x - TALK_ZONE, position.z - TALK_ZONE, position.x + TALK_ZONE, position.z + TALK_ZONE));
  }

  // ---------- Guus ----------

  #updateGuus(dt, player) {
    const guus = this.guus;
    const position = guus.group.position;
    if (this.#isHeld('guus')) {
      this.#face(guus, this.held.x, this.held.z);
      this.#stand(guus);
    } else if (this.guusMode === 'chase') this.#chase(dt, player);
    else if (this.guusMode === 'skate') this.#skateDemo(dt);
    else if (this.guusMode === 'return') this.#returnToRoutine(dt);
    else if (this.guusMode === 'dance') {
      const { hop, twist } = wildDancePose(guus, this.clock);
      position.y = hop;
      guus.group.rotation.set(0, DANCE_SPOT.facing + twist, 0);
    } else this.#pace(dt, player);
    Object.assign(this.guusZone, rect(position.x - TALK_ZONE, position.z - TALK_ZONE, position.x + TALK_ZONE, position.z + TALK_ZONE));
  }

  /** Back and forth beside the ramp, waiting while the player stands in his way. */
  #pace(dt, player) {
    const guus = this.guus;
    const position = guus.group.position;
    const ahead = (player.x - position.x) * this.guusDirection;
    const isInTheWay = ahead > 0 && ahead < GUUS_PACE.waitDistance && Math.abs(player.z - position.z) < 0.6;
    if (isInTheWay) {
      this.#stand(guus);
      return;
    }
    position.x += this.guusDirection * GUUS_PACE.speed * dt;
    if (position.x >= GUUS_PACE.toX) this.guusDirection = -1;
    if (position.x <= GUUS_PACE.fromX) this.guusDirection = 1;
    guus.group.rotation.set(0, (this.guusDirection * Math.PI) / 2, 0);
    this.#stride(guus, 'guusStride', dt, GUUS_PACE.speed);
  }

  /** After a chase or a skate he walks back: to the dance spot during the party, otherwise to his path by the ramp. */
  #returnToRoutine(dt) {
    const guus = this.guus;
    const goal = this.isParty
      ? DANCE_SPOT
      : { x: THREE.MathUtils.clamp(guus.group.position.x, GUUS_PACE.fromX, GUUS_PACE.toX), z: GUUS_PACE.z };
    const hasArrived = this.#stepToward(guus, goal.x, goal.z, GUUS_PACE.speed * 1.6, dt);
    this.#stride(guus, 'guusStride', dt, GUUS_PACE.speed * 1.6);
    if (!hasArrived) return;
    this.#stand(guus);
    this.guusMode = this.isParty ? 'dance' : 'pace';
  }

  /** Runs at the player, sliding along furniture. If he gets wedged he barges straight through for a moment. */
  #chase(dt, player) {
    const guus = this.guus;
    const position = guus.group.position;
    if (this.chaseBreather > 0) {
      this.#catchBreath(dt);
      return;
    }
    if (this.chasePause > 0) {
      this.chasePause -= dt;
      this.#stand(guus);
      return;
    }
    const dx = player.x - position.x;
    const dz = player.z - position.z;
    const distance = Math.hypot(dx, dz);
    if (distance < CHASE.hitDistance) {
      this.chasePause = CHASE.pauseAfterHit;
      this.onHit(position.x, position.z);
      return;
    }
    this.chaseSprint += dt;
    if (this.chaseSprint > CHASE.sprintSeconds) {
      this.chaseSprint = 0;
      this.chaseBreather = CHASE.breatherSeconds;
      return;
    }
    const step = CHASE.speed * dt;
    const before = { x: position.x, z: position.z };
    const colliders = this.chaseGhost > 0 ? [] : this.world.colliders;
    const nextX = position.x + (dx / distance) * step;
    const nextZ = position.z + (dz / distance) * step;
    if (!isBlocked(nextX, position.z, BODY_RADIUS, colliders)) position.x = nextX;
    if (!isBlocked(position.x, nextZ, BODY_RADIUS, colliders)) position.z = nextZ;

    const moved = Math.hypot(position.x - before.x, position.z - before.z);
    this.chaseGhost = Math.max(0, this.chaseGhost - dt);
    this.chaseStuck = moved < step * 0.3 ? this.chaseStuck + dt : 0;
    if (this.chaseStuck > CHASE.stuckSeconds) {
      this.chaseGhost = CHASE.ghostSeconds;
      this.chaseStuck = 0;
    }
    this.#face(guus, player.x, player.z);
    this.#stride(guus, 'guusStride', dt, CHASE.speed);
    this.angerMark.scale.setScalar(0.45 + Math.abs(Math.sin(this.clock * 10)) * 0.15);
  }

  /** Out of breath: bent over with his hands on his knees, chest heaving, until he can run again. */
  #catchBreath(dt) {
    const guus = this.guus;
    this.chaseBreather -= dt;
    const breath = Math.sin(this.clock * PANT.breathsPerSecond * Math.PI * 2);
    this.#stand(guus);
    bendForward(guus, PANT.bend + breath * PANT.heave);
    guus.upper.scale.setScalar(1 + breath * 0.025);
    guus.arms.forEach((arm) => { arm.rotation.x = PANT.armsForward; });
    this.angerMark.visible = false;
    this.pantTag.visible = true;
    if (this.chaseBreather <= 0) this.#endBreather();
  }

  #endBreather() {
    this.chaseBreather = 0;
    this.guus.upper.scale.setScalar(1);
    this.pantTag.visible = false;
    this.angerMark.visible = this.guusMode === 'chase';
    restPose(this.guus);
  }

  #skateDemo(dt) {
    const guus = this.guus;
    this.skateClock += dt;
    this.skateSecondsLeft -= dt;
    const ride = rampRide(this.skateClock * SKATE_DEMO.swingSpeed);
    guus.group.position.set(ride.x, ride.y + 0.08, ride.z);
    guus.group.rotation.set(0, 0, ride.lean);
    guus.arms.forEach((arm, i) => { arm.rotation.z = (i === 0 ? -1 : 1) * (1.2 + Math.sin(this.skateClock * 3 + i) * 0.3); });
    if (this.skateSecondsLeft > 0) return;
    this.guusBoard.visible = false;
    guus.group.position.set(SKATE_DEMO.exitX, 0, GUUS_PACE.z);
    guus.group.rotation.set(0, 0, 0);
    this.#stand(guus);
    this.guusMode = 'return';
  }

  // ---------- Laura ----------

  /** Laura can be chatted with on her stool and beside the cat. Behind the bar, the bar itself takes her orders. */
  #placeLauraZone() {
    const isFree = !this.isLauraBehindBar && this.lauraMode !== 'runToCat';
    const { x, z } = this.personFor('laura').group.position;
    const reach = isFree ? TALK_ZONE : 0;
    Object.assign(this.lauraZone, isFree ? rect(x - reach, z - reach, x + reach, z + reach) : OUT_OF_REACH);
  }

  #runToCat(dt) {
    const laura = this.lauraBehindBar;
    const isPastRoute = this.lauraStop >= CAT_RUN.route.length;
    const [x, z] = isPastRoute ? [this.cat.x, this.cat.z] : CAT_RUN.route[this.lauraStop];
    const hasArrived = this.#stepToward(laura, x, z, CAT_RUN.speed, dt);
    this.#stride(laura, 'lauraStride', dt, CAT_RUN.speed);
    if (!isPastRoute) {
      if (hasArrived) this.lauraStop++;
      return;
    }
    const position = laura.group.position;
    if (Math.hypot(this.cat.x - position.x, this.cat.z - position.z) > CAT_RUN.petDistance) return;
    this.lauraMode = 'withCat';
    this.cat.sitFacing(position.x, position.z);
    this.#stand(laura);
    this.#face(laura, this.cat.x, this.cat.z);
  }

  /** Bent over the cat, stroking it with one hand. */
  #petCat() {
    const laura = this.lauraBehindBar;
    bendForward(laura, 0.75);
    laura.arms[1].rotation.x = -0.9 + Math.sin(this.clock * 5) * 0.25;
  }

  /** A relaxed swing behind the bar; with a shaker in her hands while she mixes a drink. */
  #swingLaura() {
    this.lauraBehindBar.group.visible = true;
    const time = this.clock;
    const laura = this.lauraBehindBar;
    laura.group.position.x = this.lauraHomeX + Math.sin(time * 3.2) * 0.07;
    laura.group.rotation.z = Math.sin(time * 3.2) * 0.06;
    laura.upper.rotation.y = Math.sin(time * 3.2) * 0.3;
    const isShaking = this.shakeSecondsLeft > 0;
    this.shaker.visible = isShaking;
    laura.arms.forEach((arm, i) => {
      // Shaking: both hands up in front, pumping fast. Otherwise the arms swing loosely along.
      arm.rotation.x = isShaking
        ? -1.9 + Math.sin(time * 28) * 0.3
        : -0.5 + Math.sin(time * 6.4 + i * Math.PI) * 0.35;
      arm.rotation.z = isShaking ? (i === 0 ? 0.45 : -0.45) : (i === 0 ? -0.08 : 0.08);
    });
  }
}
