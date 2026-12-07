import * as THREE from 'three';
import { FORBIDDEN, HOUSE_CENTER, WALL, WEST } from './config.js';
import { distanceToRect } from './helpers.js';
import { HEAD_HEIGHT } from './people.js';
import { buildWorld } from './world.js';
import { updateDoors } from './walls.js';
import { Player } from './player.js';
import { PartyAudio } from './audio.js';
import { Hud } from './hud.js';
import { DrinkQuest } from './quest.js';
import { PoolGame } from './poolgame.js';
import { SkateChallenge } from './skatequest.js';
import { DjQuest } from './djquest.js';
import { Npcs } from './npcs.js';
import { DanceChallenge } from './dancequest.js';
import { CharacterCreator } from './creator.js';
import { SnackBoardQuest } from './snackquest.js';
import { HeaterPuzzle } from './heaterquest.js';
import { DartsGame } from './dartsgame.js';
import { KaraokeQuest } from './karaokequest.js';
import { Sfx } from './sfx.js';
import { IntruderGoat } from './intruder.js';
import { buildScenery } from './scenery.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { lookFrom, validChoices } from './looks.js';
import {
  Dialogue, SPEAKERS, lauraTakesOrders, MENNO_INVITES, MENNO_WAITS, MENNO_MID_GAME, MENNO_INJURED,
  GUUS_GRUMPY, GUUS_SAYS_DANCE, MONIQUE_TOO_HOT, smallTalk,
} from './dialogue.js';
import { mixUpWalkKeys, restoreWalkKeys, resolveWalkKey, resolveStick } from './controls.js';

// The camera hangs behind the player. `zoom` is its distance in metres; angle 0 looks north, into the house.
const CAMERA = {
  fieldOfView: 58, startAngle: 0, startPitch: 0.2, minPitch: 0.02, maxPitch: 1.05, lookHeight: 1.62,
  turnSpeed: 12, followSpeed: 14, easeOutSpeed: 5, keyTurnPerSecond: 2.3, autoTurnPerSecond: 1.2, buttonTurn: Math.PI / 4,
  dragTurn: 0.006, dragTilt: 0.004, wallMargin: 0.22, ceilingGap: 0.3, sampleStep: 0.1, hidePlayerWithin: 0.95,
};
const CAMERA_ARM = new THREE.Vector3();
const TOP_EASE = { turn: 6, follow: 5 };
const ZOOM_STEP = 1.15;
// Two points of view. `follow` walks along behind the player; `top` is the dollhouse view from above,
// where walls towards the camera drop away. Zoom is a distance in metres in one and the width of the view in the other.
const VIEWS = {
  follow: { label: 'POV: achter je', zoom: { start: 3.6, min: 1.8, max: 9 }, djZoom: 4.5, finaleZoom: 4.6 },
  top: { label: 'POV: van boven', zoom: { start: 11, min: 5, max: 20 }, djZoom: 15, finaleZoom: 7, distance: 30, height: 21.2, turnStep: Math.PI / 2 },
};
const SAVED_VIEW_KEY = 'kantoor-mania-pov';
const SCRATCH_COLOR = new THREE.Color();
// Where no grass blades should grow, besides inside the house
const POND_AREA = { x0: 9.5, z0: 13.2, x1: 12.9, z1: 16.6 };
const PATH_AREA = { x0: 2.0, z0: 12, x1: 3.1, z1: 17.2 };
const SKY = { day: new THREE.Color(0x9fc4e8), party: new THREE.Color(0x0b0d18) };
const WORLD_BOUNDS = { x0: -5, z0: -5, x1: 16, z1: 17 };
// The Amaretto Sour the player mixes in opdracht 2
const MIXED_DRINK = { name: 'Amaretto Sour', color: 0xe0a84a, makesTipsy: true, isQuestDrink: true };
const BEHIND_BAR = { x0: 3.5, z0: 6.8, x1: 5.7, z1: 7.8 };
const BAR_QUEST_PROMPT = "Opdracht 2: maak Laura's favoriete drankje";
const POOL_PROMPTS = { talkFirst: 'Praat eerst met Menno', needCue: 'Pak eerst een keu van de muur naast het dartbord', takeCue: 'Opdracht 1: pak een keu', resume: 'Verder met het potje poolen', play: 'Speel een potje pool' };
const MOVE_KEYS = { KeyW: [0, 1], KeyS: [0, -1], KeyA: [-1, 0], KeyD: [1, 0] };
const TURN_KEYS = { ArrowLeft: -1, ArrowRight: 1, KeyQ: -1, KeyR: 1 };
const DRAG_START_PIXELS = 6;
const PHONE = { pixelRatio: 1.5, shadowMapSize: 1024, stickDeadZone: 0.18 };
const SKATE_KEYS = ['ArrowUp', 'ArrowDown'];
const BROKEN_WRIST_SECONDS = 60;
// Which room lights each of the four console lamp buttons switches
const LAMP_GROUPS = [[0, 4], [1, 2], [3], [5]];
const LAMP_INTENSITY = 16;
const DRINK = { sips: 5, tipsySeconds: 30, fadeSeconds: 4 };
const TIPSY = { roll: 0.1, sway: 0.45, zoomPulse: 0.05, stagger: 0.6 };
const TIPSY_MESSAGE = 'Oeps, Laura gebruikt geen maatbeker. Het recept is iets te sterk';
const ORDERED_TIPSY_MESSAGE = 'Oei, die kwam harder aan dan gedacht';
// Conversation camera: stands where you stand and looks the other person in the face
const TALK_VIEW = { minDistance: 1.8, maxDistance: 2.7, behindPlayer: 0.9, height: 1.45, lookHeight: 1.3, sideShift: 0.5, fieldOfView: 44, fillLight: 5 };
const CHASE = { seconds: 20, hearts: 3, restSeconds: 8, blackoutMilliseconds: 1700 };
const WAKE_UP = { hash: '#wakker', spot: { x: 2.55, z: 13.5 }, thought: 'Huh, wat is er gebeurd?', thoughtSeconds: 6 };
const FRONT_DOOR_Z = 12.2;
const SMOKE_THOUGHT = { text: 'Wie heeft die J gerookt?', seconds: 5 };
const STAIRS_REACH = 0.3;
const GUUS_SKATE_SECONDS = 60;
const DANCE = { celebrateSeconds: 20, spot: { x: 4.2, z: 4.7 } };
const PET_SECONDS = 4;
const STEP_LENGTH = 0.55;
// A goat slips in behind the player: always the first time they come back inside, now and then after that
const GOAT_RAID = { seconds: 35, chanceAfterFirst: 0.35 };
// The day passes with the quests: noon at the start, night once all of them are done
const DAY = {
  quests: 9,
  driftPerSecond: 0.4,
  nightFrom: 0.7,
  lampPower: 13,
  lampsByDay: 0.4,
  stages: [
    { at: 0, sky: 0x9fc4e8, sun: 0xfff2dc, sunPower: 2.6, skyPower: 1.1 },
    { at: 0.45, sky: 0xf6c38a, sun: 0xffc98a, sunPower: 2.1, skyPower: 0.95 },
    { at: 0.75, sky: 0x7a5a8f, sun: 0xff9466, sunPower: 1.1, skyPower: 0.7 },
    { at: 1, sky: 0x101633, sun: 0x8fa8ff, sunPower: 0.75, skyPower: 0.7 },
  ],
};
const HOUSE_LAMPS = [[2.5, 4.5], [5, 6], [9.5, 8], [4.6, 9.8], [2.2, 10.6]];
const FIREFLIES = { count: 46, size: 5, color: 0xfff27a };
const FINALE = { delaySeconds: 4, danceSeconds: 6, creditsDelayMs: 900, facing: Math.PI * 1.25, centre: { x: 3.8, z: 4.6 }, spacing: 0.7, confettiPieces: 90 };
// Behind the start menu the camera circles slowly round the whole building
const MENU_VIEW = { zoom: 27, pitch: 0.6, turnPerSecond: 0.12 };
const SAVED_LOOK_KEY = 'kantoor-mania-poppetje';

class Game {
  constructor(canvas, hud) {
    this.hud = hud;
    this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    // Phones have small, dense screens and less power: render a little coarser there
    this.isPhone = matchMedia('(pointer: coarse)').matches;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.isPhone ? PHONE.pixelRatio : 2));
    this.stick = { right: 0, forward: 0 };
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.9;

    this.scene = new THREE.Scene();
    this.scene.background = SKY.day.clone();
    this.followCamera = new THREE.PerspectiveCamera(CAMERA.fieldOfView, 1, 0.1, 700);
    this.topCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 160);
    this.viewMode = 'follow';
    // Soft reflections of a lit room on every surface, so materials do not look flat
    this.scene.environment = new THREE.PMREMGenerator(this.renderer).fromScene(new RoomEnvironment(), 0.04).texture;
    this.talkCamera = new THREE.PerspectiveCamera(TALK_VIEW.fieldOfView, 1, 0.1, 80);
    this.talk = null;
    // Soft light from the camera, so the face you talk to is never in shadow
    this.talkLight = new THREE.PointLight(0xfff1dd, 0, 7, 1.5);
    this.scene.add(this.talkLight);
    this.cameraAngle = CAMERA.startAngle;
    this.cameraAngleGoal = CAMERA.startAngle;
    this.cameraPitch = CAMERA.startPitch;
    this.cameraFocus = new THREE.Vector3();
    this.zoom = VIEWS.follow.zoom.start;
    this.cameraReach = this.zoom;

    this.#addLights();
    this.world = buildWorld(this.scene);
    this.scenery = buildScenery(this.scene, [...this.world.rooms, POND_AREA, PATH_AREA], this.isPhone);
    this.player = new Player(this.scene);
    this.npcs = new Npcs(this.scene, this.world);
    this.intruder = new IntruderGoat(this.world);
    this.goatRaid = null;
    this.hasHadGoatRaid = false;
    this.hasBeenInside = false;
    this.sfx = new Sfx();
    this.stepDistance = 0;
    this.dayNow = 0;
    this.daySky = new THREE.Color();
    this.daySun = new THREE.Color();
    this.finale = null;
    this.#addNightLights();
    this.cameraFocus.copy(this.player.group.position);
    this.audio = new PartyAudio();

    this.keys = new Set();
    this.moveTarget = null;
    this.stuckTime = 0;
    this.lightEnabled = this.world.partyLights.map(() => false);
    this.lightBrightness = 1;
    this.partyBlend = 0;
    this.isFrozen = false;
    this.djQuestDone = false;
    this.tvOn = false;
    this.clock = 0;
    this.score = { darts: 0, pool: 0, drinks: 0 };
    this.karaokeQuestDone = false;
    this.karaoke = new KaraokeQuest(document.getElementById('karaoke'), {
      onWin: () => this.#winKaraoke(),
      onFail: () => this.#failKaraoke(),
      onClose: () => this.#resume(),
    });
    this.dartsQuestDone = false;
    this.dartsGame = new DartsGame(document.getElementById('darts'), {
      onWin: () => this.#winDarts(),
      onLose: () => this.#loseDarts(),
      onClose: () => this.#resume(),
    });
    this.wasAtBarrier = false;
    this.isPaused = false;
    this.isInMenu = false;
    this.questDone = false;
    this.poolQuestDone = false;
    this.hasCue = false;
    this.hasAcceptedPool = false;
    this.dialogue = new Dialogue(document.getElementById('dialogue'));
    this.skateQuestDone = false;
    this.sipsLeft = 0;
    this.drinkInHand = null;
    this.pendingDrink = null;
    this.chase = null;
    this.chaseRestUntil = 0;
    this.thoughtUntil = null;
    this.wasOutside = false;
    this.wasAtStairs = false;
    this.danceQuestDone = false;
    this.celebrateUntil = null;
    this.danceChallenge = new DanceChallenge(document.getElementById('dance-hud'), {
      onPose: (code) => this.player.strikePose(code),
      onWin: () => this.#winDance(),
      onFail: () => this.#failDance(),
    });
    this.tipsyUntil = null;
    this.injuredUntil = null;
    this.skateChallenge = new SkateChallenge(document.getElementById('skate-hud'), {
      onHit: () => this.player.hop(),
      onWin: () => this.#winSkateQuest(),
      onFail: () => this.#failSkateRun(),
    });
    this.quest = new DrinkQuest(document.getElementById('quest'), {
      onComplete: () => this.#completeQuest(),
      onClose: () => this.#resume(),
    });
    this.snackQuestDone = false;
    this.heaterQuestDone = false;
    this.hasHeaterJob = false;
    this.heaterPuzzle = new HeaterPuzzle(document.getElementById('heater-puzzle'), {
      onWin: () => this.#winHeaterPuzzle(),
      onFail: () => this.#failHeaterPuzzle(),
      onClose: () => this.#resume(),
    });
    this.snackQuest = new SnackBoardQuest(document.getElementById('snacks'), {
      onComplete: () => this.#completeSnackQuest(),
      onClose: () => this.#resume(),
    });
    this.djQuest = new DjQuest(document.getElementById('dj'), {
      audio: this.audio,
      onLamp: (group, isOn) => LAMP_GROUPS[group].forEach((light) => { this.lightEnabled[light] = isOn; }),
      onBrightness: (level) => { this.lightBrightness = level; },
      onComplete: () => this.#completeDjQuest(),
      onClose: () => this.#leaveDjBooth(),
    });
    this.poolGame = new PoolGame(document.getElementById('pool-game'), {
      onComplete: () => this.#completePoolQuest(),
      onClose: () => this.#leavePoolTable(),
      onPot: (count) => {
        this.sfx.clack();
        this.score.pool += count;
        this.hud.setStat('pool', this.score.pool);
      },
    });
    this.actions = {
      skate: () => this.#toggleSkating(),
      dj: () => this.#useDjBooth(),
      tv: () => this.#singKaraoke(),
      bar: () => this.#orderDrink(),
      pool: () => this.#playPool(),
      cue: () => this.#takeCue(),
      menno: () => this.#talkToMenno(),
      guus: () => this.#talkToGuus(),
      darts: () => this.#playDarts(),
      kitchen: () => this.#makeSnackBoard(),
      monique: () => this.#talkToMonique(),
      heater: () => this.#useHeater(),
    };
    this.actions.laura = () => this.#talkTo('laura', smallTalk('laura', this.#progress()), () => {});
    this.poolGame.onStrike = () => this.sfx.clack();
    this.hud.onWarn = (tone) => this.sfx[{ good: 'success', bad: 'fail', note: 'notice' }[tone]]();
    for (const pet of this.world.pets) this.actions[pet.id] = () => this.#stroke(pet);
    for (const stool of this.world.stools) this.actions[stool.id] = () => this.#sitOn(stool);

    this.resize();
    if (location.hash === WAKE_UP.hash) this.#wakeUpOutside();
    this.renderer.setAnimationLoop((ms) => this.#frame(ms / 1000));
  }

  // ---------- input ----------

  /** Start menu: the world keeps living in the background, but nothing can be played yet. */
  enterMenu() {
    this.isInMenu = true;
    this.#pause(false);
    this.zoom = MENU_VIEW.zoom;
    this.cameraReach = MENU_VIEW.zoom;
  }

  /** Leaves the menu and drops the player into the world with the figure they put together. */
  join(look) {
    this.player.setLook(look);
    this.player.group.rotation.y = Math.PI; // back to the camera, looking at the house
    this.isInMenu = false;
    this.cameraAngle = CAMERA.startAngle;
    this.cameraAngleGoal = CAMERA.startAngle;
    this.cameraFocus.copy(this.player.group.position);
    this.zoom = VIEWS[this.viewMode].zoom.start;
    this.cameraReach = CAMERA.sampleStep;
    if (this.#isTopView) this.cameraAngleGoal = this.cameraAngle = this.#nearestDiagonal(this.cameraAngle);
    this.resize();
    this.#resume();
  }

  /** The camera in use: the menu always shows the house through the follow camera. */
  get camera() { return this.#isTopView ? this.topCamera : this.followCamera; }

  get #isTopView() { return this.viewMode === 'top' && !this.isInMenu; }

  /** Switches between walking along behind the player and the dollhouse view from above. */
  setViewMode(mode) {
    if (mode === this.viewMode) return;
    const zoomShare = this.zoom / VIEWS[this.viewMode].zoom.start; // keeps a temporary zoom, like at the DJ booth, in proportion
    this.viewMode = mode;
    if (this.isInMenu) return;
    this.zoom = VIEWS[mode].zoom.start * zoomShare;
    this.cameraReach = CAMERA.sampleStep;
    if (mode === 'top') this.cameraAngleGoal = this.#nearestDiagonal(this.cameraAngleGoal);
    this.player.group.visible = !this.talk;
    this.resize();
  }

  /** The dollhouse view only looks along the diagonals of the house. */
  #nearestDiagonal(angle) {
    const step = VIEWS.top.turnStep;
    return Math.round((angle - step / 2) / step) * step + step / 2;
  }

  /** Turns the view a step: -1 looks further left, 1 further right. From above, a step is a quarter turn of the house. */
  rotateCamera(direction) {
    if (this.#isTopView) this.cameraAngleGoal += direction * VIEWS.top.turnStep;
    else this.cameraAngleGoal -= direction * CAMERA.buttonTurn;
  }

  /** On-screen joystick: `right` and `forward` each run from -1 to 1; (0, 0) lets go. */
  setStick(right, forward) {
    this.stick.right = right;
    this.stick.forward = forward;
  }

  /** Mouse or finger drag: look round and up or down, following the pointer directly. */
  lookBy(pixelsRight, pixelsDown) {
    if (this.#isTopView) return;
    this.cameraAngleGoal -= pixelsRight * CAMERA.dragTurn;
    this.cameraAngle = this.cameraAngleGoal;
    this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + pixelsDown * CAMERA.dragTilt, CAMERA.minPitch, CAMERA.maxPitch);
  }

  changeZoom(direction) {
    const { min, max } = VIEWS[this.viewMode].zoom;
    this.zoom = THREE.MathUtils.clamp(this.zoom * (direction > 0 ? ZOOM_STEP : 1 / ZOOM_STEP), min, max);
    this.resize();
  }

  walkTo(clientX, clientY) {
    const bounds = this.renderer.domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((clientX - bounds.left) / bounds.width) * 2 - 1,
      -((clientY - bounds.top) / bounds.height) * 2 + 1,
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(pointer, this.camera);
    const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    if (!hit) return;
    this.moveTarget = { x: hit.x, z: hit.z };
    this.stuckTime = 0;
  }

  interact() {
    if (this.isPaused || this.chase) return;
    if (this.player.isSitting) {
      this.#actWhileSeated();
      return;
    }
    const target = this.#nearestInteractable();
    if (target) this.actions[target.id]();
    else if (this.sipsLeft > 0) this.#sip();
  }

  resize() {
    const canvas = this.renderer.domElement;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) return;
    this.renderer.setSize(width, height, false);
    const aspect = width / height;
    this.followCamera.aspect = aspect;
    this.followCamera.updateProjectionMatrix();
    this.topCamera.top = this.zoom / 2;
    this.topCamera.bottom = -this.zoom / 2;
    this.topCamera.left = (-this.zoom * aspect) / 2;
    this.topCamera.right = (this.zoom * aspect) / 2;
    this.topCamera.updateProjectionMatrix();
    this.talkCamera.aspect = aspect;
    this.talkCamera.updateProjectionMatrix();
  }

  // ---------- frame ----------

  #frame(time) {
    const dt = Math.min(0.05, time - this.clock || 0);
    this.clock = time;
    this.#updateInjury();
    this.#updatePendingDrink();
    this.#updateTipsy();
    if (this.isFrozen) return; // a full-screen quest covers the scene, so the last frame simply stays up

    if (this.player.isSkating) {
      this.player.skate(dt);
      this.skateChallenge.update(this.player.skatePhase);
    } else if (!this.isPaused) this.#movePlayer(dt);

    this.npcs.update(dt, this.player);
    this.#updateGoatRaid(dt);
    this.#updateFinale();
    this.player.animateSparkles(this.clock);
    this.player.animateHurt(dt);
    this.danceChallenge.update(dt);
    this.#updateCelebration();
    this.#updatePetting();
    this.#updateChase();
    this.#noticeSurroundings();
    for (const animate of this.world.animations) animate(this.clock);
    updateDoors(this.world.doors, [this.player, ...this.npcs.doorOpeners, ...this.#animalsOnTheMove()], dt);

    this.#updateCamera(dt);
    this.#updateMood(dt);
    this.#updatePrompt();
    const view = this.talk ? this.talkCamera : this.camera;
    this.#updateThought(view);
    this.renderer.render(this.scene, view);
  }

  #movePlayer(dt) {
    if (this.player.isSitting) {
      const [wantX, wantZ] = this.#moveDirection();
      if (wantX === 0 && wantZ === 0) return;
      this.player.standUp();
    }
    const [dirX, dirZ] = this.#stagger(...this.#moveDirection());
    // Walking sideways slowly swings the view along, so the camera ends up behind the player again
    if (!this.#isTopView && this.#heldTurn() === 0) this.cameraAngleGoal -= this.strafe * CAMERA.autoTurnPerSecond * dt;
    const before = { x: this.player.x, z: this.player.z };
    this.player.walk(dirX, dirZ, dt, this.world.colliders);
    const position = this.player.group.position;
    position.x = THREE.MathUtils.clamp(position.x, WORLD_BOUNDS.x0, WORLD_BOUNDS.x1);
    position.z = THREE.MathUtils.clamp(position.z, WORLD_BOUNDS.z0, WORLD_BOUNDS.z1);

    this.stepDistance += Math.hypot(position.x - before.x, position.z - before.z);
    if (this.stepDistance > STEP_LENGTH) {
      this.stepDistance = 0;
      this.sfx.step();
    }

    this.#guardForbiddenZone();

    if (!this.moveTarget) return;
    const moved = Math.hypot(this.player.x - before.x, this.player.z - before.z);
    this.stuckTime = moved < dt ? this.stuckTime + dt : 0;
    const remaining = Math.hypot(this.moveTarget.x - this.player.x, this.moveTarget.z - this.player.z);
    if (remaining < 0.15 || this.stuckTime > 0.4) this.moveTarget = null;
  }

  /** Keyboard input is relative to the screen; a clicked spot is walked to in a straight line. */
  #moveDirection() {
    let right = 0;
    let forward = 0;
    for (const code of this.keys) {
      const axis = MOVE_KEYS[resolveWalkKey(code)];
      if (axis) { right += axis[0]; forward += axis[1]; }
    }
    const [stickRight, stickForward] = resolveStick(this.stick.right, this.stick.forward);
    right += stickRight;
    forward += stickForward;
    this.strafe = THREE.MathUtils.clamp(right, -1, 1);
    if (right !== 0 || forward !== 0) {
      this.moveTarget = null;
      const sin = Math.sin(this.cameraAngleGoal);
      const cos = Math.cos(this.cameraAngleGoal);
      const x = right * cos - forward * sin;
      const z = -right * sin - forward * cos;
      const length = Math.hypot(x, z);
      return [x / length, z / length];
    }
    if (this.moveTarget) {
      const x = this.moveTarget.x - this.player.x;
      const z = this.moveTarget.z - this.player.z;
      const length = Math.hypot(x, z);
      if (length > 0.01) return [x / length, z / length];
    }
    return [0, 0];
  }

  /** Walking up to the closed-off junk room gets you the warning, and Guus coming after you. */
  #guardForbiddenZone() {
    const atBarrier = distanceToRect(this.player.x, this.player.z, FORBIDDEN.barrier) <= FORBIDDEN.alertDistance;
    if (atBarrier && !this.wasAtBarrier) {
      this.hud.warn(FORBIDDEN.message);
      this.#angerGuus();
    }
    this.wasAtBarrier = atBarrier;
  }

  // ---------- Guus defends his junk room ----------

  #angerGuus() {
    if (this.chase || this.clock < this.chaseRestUntil) return;
    this.chase = { until: this.clock + CHASE.seconds, hits: 0 };
    this.npcs.startChase((x, z) => this.#takeHitFromGuus(x, z));
  }

  #updateChase() {
    if (!this.chase) return;
    const secondsLeft = Math.ceil(this.chase.until - this.clock);
    this.hud.showChase(CHASE.hearts - this.chase.hits, CHASE.hearts, Math.max(0, secondsLeft));
    if (secondsLeft > 0) return;
    this.#endChase();
    this.hud.toast('Guus geeft het op. Blijf voortaan uit zijn hok.');
  }

  #endChase() {
    this.chase = null;
    this.chaseRestUntil = this.clock + CHASE.restSeconds;
    this.npcs.stopChase();
    this.hud.showChase(null);
  }

  #takeHitFromGuus(x, z) {
    this.chase.hits++;
    this.sfx.thud();
    this.player.takeHit(x, z, this.world.colliders);
    this.moveTarget = null;
    if (this.chase.hits < CHASE.hearts) {
      this.hud.toast('Au! Guus heeft je te pakken');
      return;
    }
    this.#endChase();
    this.#knockOut();
  }

  /** Too many hits: the screen goes black and the whole game starts over, with the player waking up outside. */
  #knockOut() {
    this.#pause(false);
    this.hud.setBlackout(true);
    setTimeout(() => {
      location.hash = WAKE_UP.hash;
      location.reload();
    }, CHASE.blackoutMilliseconds);
  }

  #wakeUpOutside() {
    const canvas = this.renderer.domElement;
    this.player.group.position.set(WAKE_UP.spot.x, 0, WAKE_UP.spot.z);
    this.cameraFocus.copy(this.player.group.position);
    this.wasOutside = true;
    this.hud.hideStartScreen();
    canvas.classList.add('groggy');
    // Two frames later, so the browser has painted the blurred state before it starts clearing
    requestAnimationFrame(() => requestAnimationFrame(() => canvas.classList.add('waking')));
    this.#think(WAKE_UP.thought, WAKE_UP.thoughtSeconds);
    history.replaceState?.(null, '', location.pathname + location.search);
  }

  // ---------- thoughts and things you notice ----------

  #think(text, seconds) {
    this.thoughtUntil = this.clock + seconds;
    this.hud.showThought(text);
  }

  #updateThought(view) {
    if (this.thoughtUntil === null) return;
    if (this.clock >= this.thoughtUntil || this.talk) {
      this.thoughtUntil = null;
      this.hud.hideThought();
      return;
    }
    const head = this.player.group.position.clone().setY(this.player.group.position.y + HEAD_HEIGHT + 0.35).project(view);
    const box = this.renderer.domElement.getBoundingClientRect();
    this.hud.placeThought(box.left + ((head.x + 1) / 2) * box.width, box.top + ((1 - head.y) / 2) * box.height);
  }

  /** The cigarette stub by the front door, and the stairs to Menno's room. */
  #noticeSurroundings() {
    const isOutside = this.player.z > FRONT_DOOR_Z;
    if (isOutside && !this.wasOutside) this.#think(SMOKE_THOUGHT.text, SMOKE_THOUGHT.seconds);
    const isWellInside = this.player.z < FRONT_DOOR_Z - 0.4;
    if (this.wasOutside && isWellInside) this.#maybeStartGoatRaid();
    if (isOutside || isWellInside) this.wasOutside = isOutside;

    const atStairs = distanceToRect(this.player.x, this.player.z, this.world.stairsFoot) <= STAIRS_REACH;
    if (atStairs && !this.wasAtStairs) this.hud.warn("Menno's hok", 'note');
    this.wasAtStairs = atStairs;
  }

  /**
   * Third-person camera: behind and above the player, at `cameraAngle` round them and `cameraPitch` up.
   * Arrow keys turn it, walls and the ceiling pull it in, and in the menu it circles the whole house instead.
   */
  #updateCamera(dt) {
    const ease = (speed) => (this.reducedMotion ? 1 : Math.min(1, speed * dt));
    this.#updateWalls(dt);
    if (this.#isTopView) {
      this.#updateTopCamera(ease);
      return;
    }
    if (this.isInMenu && !this.reducedMotion) this.cameraAngleGoal += MENU_VIEW.turnPerSecond * dt;
    if (!this.isPaused) this.cameraAngleGoal -= this.#heldTurn() * CAMERA.keyTurnPerSecond * dt;
    this.cameraAngle += (this.cameraAngleGoal - this.cameraAngle) * ease(CAMERA.turnSpeed);

    const focus = this.isInMenu ? HOUSE_CENTER : this.player.group.position;
    this.cameraFocus.x += (focus.x - this.cameraFocus.x) * ease(CAMERA.followSpeed);
    this.cameraFocus.z += (focus.z - this.cameraFocus.z) * ease(CAMERA.followSpeed);
    this.cameraFocus.y = CAMERA.lookHeight + (this.isInMenu ? 0 : this.player.group.position.y);

    const pitch = this.isInMenu ? MENU_VIEW.pitch : this.cameraPitch;
    CAMERA_ARM.set(Math.sin(this.cameraAngle) * Math.cos(pitch), Math.sin(pitch), Math.cos(this.cameraAngle) * Math.cos(pitch));
    const reach = this.isInMenu ? this.zoom : this.#clearReach(this.cameraFocus, CAMERA_ARM, this.zoom);
    // Pull in at once when something is in the way, ease back out when it is clear again
    this.cameraReach += (reach - this.cameraReach) * (reach < this.cameraReach ? 1 : ease(CAMERA.easeOutSpeed));
    this.camera.position.copy(this.cameraFocus).addScaledVector(CAMERA_ARM, this.cameraReach);
    this.camera.lookAt(this.cameraFocus);
    if (!this.talk && !this.isInMenu) this.player.group.visible = this.cameraReach > CAMERA.hidePlayerWithin;
    this.#wobbleCamera();
  }

  /** The dollhouse view: a fixed, tilted look from far away that glides after the player. */
  #updateTopCamera(ease) {
    const { distance, height } = VIEWS.top;
    const focus = this.player.group.position;
    this.cameraAngle += (this.cameraAngleGoal - this.cameraAngle) * ease(TOP_EASE.turn);
    this.cameraFocus.x += (focus.x - this.cameraFocus.x) * ease(TOP_EASE.follow);
    this.cameraFocus.z += (focus.z - this.cameraFocus.z) * ease(TOP_EASE.follow);
    this.topCamera.position.set(
      this.cameraFocus.x + Math.sin(this.cameraAngle) * distance,
      height,
      this.cameraFocus.z + Math.cos(this.cameraAngle) * distance,
    );
    this.topCamera.lookAt(this.cameraFocus.x, 0.8, this.cameraFocus.z);
    this.#wobbleCamera();
  }

  /**
   * From above, walls between the camera and the rooms drop to a low stub and the roof comes off, like a dollhouse.
   * Walking along behind the player, everything stands at full height.
   */
  #updateWalls(dt) {
    const isCutAway = this.#isTopView && !this.talk; // in a conversation the walls stay up as backdrop
    const towardCameraX = Math.sin(this.cameraAngleGoal);
    const towardCameraZ = Math.cos(this.cameraAngleGoal);
    for (const wall of this.world.walls.values()) {
      const side = (wall.center.x - HOUSE_CENTER.x) * towardCameraX + (wall.center.z - HOUSE_CENTER.z) * towardCameraZ;
      const isLowered = isCutAway && side > 0.3;
      const goal = isLowered ? WALL.loweredScale : 1;
      wall.group.scale.y += (goal - wall.group.scale.y) * Math.min(1, 10 * dt);
      wall.decor.visible = !isLowered;
    }
    // The outside stairs would hide the sofa corner whenever the camera looks in over the west wall
    this.world.stairs.visible = this.world.walls.get('west').decor.visible;
    this.world.ceiling.visible = this.viewMode === 'follow' && !this.isInMenu;
  }

  /** -1, 0 or 1 for the turn keys held right now. */
  #heldTurn() {
    let turn = 0;
    for (const code of this.keys) turn += TURN_KEYS[code] ?? 0;
    return Math.sign(turn);
  }

  /** How far the camera can sit from `origin` along `arm` before it would be inside a wall or the ceiling. */
  #clearReach(origin, arm, wanted) {
    const { rooms, cameraBlockers } = this.world;
    const within = (area, x, z, margin) => x > area.x0 - margin && x < area.x1 + margin && z > area.z0 - margin && z < area.z1 + margin;
    for (let reach = CAMERA.sampleStep; reach <= wanted; reach += CAMERA.sampleStep) {
      const x = origin.x + arm.x * reach;
      const y = origin.y + arm.y * reach;
      const z = origin.z + arm.z * reach;
      const isInCeiling = y > WALL.height - CAMERA.ceilingGap && y < WALL.height + CAMERA.ceilingGap && rooms.some((room) => within(room, x, z, 0.1));
      const isInWall = y < WALL.height && cameraBlockers.some((wall) => within(wall, x, z, CAMERA.wallMargin));
      if (isInCeiling || isInWall) return Math.max(CAMERA.sampleStep, reach - CAMERA.sampleStep);
    }
    return wanted;
  }

  #aimTalkCamera(person) {
    const them = person.group.position;
    let dirX = this.player.x - them.x;
    let dirZ = this.player.z - them.z;
    const length = Math.hypot(dirX, dirZ);
    if (length < 0.3) {
      dirX = Math.sin(person.group.rotation.y);
      dirZ = Math.cos(person.group.rotation.y);
    } else {
      dirX /= length;
      dirZ /= length;
    }
    // The camera stands just behind where the player was, so it does not end up inside a wall or sofa
    const distance = THREE.MathUtils.clamp(length + TALK_VIEW.behindPlayer, TALK_VIEW.minDistance, TALK_VIEW.maxDistance);
    // Shift the aim sideways so the person stands left of centre, clear of the answer buttons on the right
    const aimX = them.x + dirZ * TALK_VIEW.sideShift;
    const aimZ = them.z - dirX * TALK_VIEW.sideShift;
    this.talkCamera.position.set(aimX + dirX * distance, them.y + TALK_VIEW.height, aimZ + dirZ * distance);
    this.talkCamera.lookAt(aimX, them.y + TALK_VIEW.lookHeight, aimZ);
    this.talkLight.position.copy(this.talkCamera.position);
    this.talkLight.intensity = TALK_VIEW.fillLight;
  }

  /** How drunk the player is right now, from 0 to 1; it fades out over the last few seconds. */
  get #tipsiness() {
    if (this.tipsyUntil === null) return 0;
    return THREE.MathUtils.clamp((this.tipsyUntil - this.clock) / DRINK.fadeSeconds, 0, 1);
  }

  #wobbleCamera() {
    const strength = this.reducedMotion ? 0 : this.#tipsiness;
    const time = this.clock;
    this.camera.position.x += Math.sin(time * 0.9) * TIPSY.sway * strength;
    this.camera.position.z += Math.cos(time * 0.7) * TIPSY.sway * strength;
    this.camera.rotateZ(Math.sin(time * 1.3) * TIPSY.roll * strength);
    this.camera.zoom = 1 + Math.sin(time * 1.9) * TIPSY.zoomPulse * strength;
    this.camera.updateProjectionMatrix();
  }

  /** Bends the walking direction left and right while tipsy, so the player walks a crooked line. */
  #stagger(dirX, dirZ) {
    const angle = Math.sin(this.clock * 1.7) * TIPSY.stagger * this.#tipsiness;
    if (angle === 0) return [dirX, dirZ];
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return [dirX * cos - dirZ * sin, dirX * sin + dirZ * cos];
  }

  #updateTipsy() {
    if (this.tipsyUntil === null) return;
    if (this.clock < this.tipsyUntil) {
      this.hud.showTipsy(Math.ceil(this.tipsyUntil - this.clock));
      return;
    }
    this.tipsyUntil = null;
    restoreWalkKeys();
    this.hud.showTipsy(null);
    this.renderer.domElement.classList.remove('tipsy');
    this.hud.toast('Je bent weer nuchter');
  }

  #sip() {
    this.sipsLeft--;
    this.player.setDrink(this.sipsLeft > 0 ? this.sipsLeft / DRINK.sips : null);
    if (this.sipsLeft > 0) {
      this.hud.toast('Slok');
      return;
    }
    const finished = this.drinkInHand;
    this.drinkInHand = null;
    if (!finished.makesTipsy) {
      this.hud.toast('Je glas is leeg');
      return;
    }
    this.tipsyUntil = this.clock + DRINK.tipsySeconds;
    mixUpWalkKeys(); // on purpose without any on-screen hint; the keys are back to normal once sober
    this.renderer.domElement.classList.add('tipsy');
    if (finished.isQuestDrink) this.hud.setQuestStatus('drink', 'Voltooid', true);
    this.hud.warn(finished.isQuestDrink ? TIPSY_MESSAGE : ORDERED_TIPSY_MESSAGE, 'note');
  }

  #updateMood(dt) {
    const goal = this.lightEnabled.some(Boolean) ? Math.max(0.35, this.lightBrightness) : 0;
    this.partyBlend += (goal - this.partyBlend) * Math.min(1, 3 * dt);
    const blend = this.partyBlend;
    const day = this.#dayLight(dt);
    this.sun.color.copy(this.daySun);
    this.sun.intensity = THREE.MathUtils.lerp(day.sunPower, 0.2, blend);
    this.sky.intensity = THREE.MathUtils.lerp(day.skyPower, 0.25, blend);
    this.scenery.update({ top: this.daySky, night: day.night, cameraPosition: this.camera.position, dt });
    this.scene.environmentIntensity = THREE.MathUtils.lerp(0.5, 0.12, day.night) * (1 - blend * 0.6);
    // Under the ceiling the rooms need their lamps by day as well, only brighter at night
    for (const lamp of this.houseLamps) lamp.intensity = DAY.lampPower * Math.max(DAY.lampsByDay, day.night) * (1 - blend * 0.7);
    this.fireflies.material.opacity = day.night;
    this.fireflies.position.y = this.reducedMotion ? 0 : Math.sin(this.clock * 0.8) * 0.15;

    this.world.partyLights.forEach((light, i) => {
      const pulse = this.reducedMotion ? 1 : 0.7 + 0.3 * Math.sin(this.clock * 6.5 + i * 1.7);
      const target = this.lightEnabled[i] ? LAMP_INTENSITY * this.lightBrightness * pulse : 0;
      light.intensity += (target - light.intensity) * Math.min(1, 8 * dt);
    });

    const screen = this.world.tvScreen.material;
    if (this.tvOn) screen.emissive.setHSL((this.clock * 0.15) % 1, 0.7, 0.45);
    else screen.emissive.setRGB(0, 0, 0);
  }

  /** Where the day stands, drifting towards the share of quests done. Fills daySky and daySun. */
  #dayLight(dt) {
    const goal = this.#questsDone() / DAY.quests;
    this.dayNow += (goal - this.dayNow) * Math.min(1, DAY.driftPerSecond * dt);
    const next = DAY.stages.findIndex((stage) => stage.at >= this.dayNow);
    const to = DAY.stages[Math.max(1, next)];
    const from = DAY.stages[Math.max(1, next) - 1];
    const share = THREE.MathUtils.clamp((this.dayNow - from.at) / (to.at - from.at), 0, 1);
    this.daySky.setHex(from.sky).lerp(SCRATCH_COLOR.setHex(to.sky), share);
    this.daySun.setHex(from.sun).lerp(SCRATCH_COLOR.setHex(to.sun), share);
    return {
      sunPower: THREE.MathUtils.lerp(from.sunPower, to.sunPower, share),
      skyPower: THREE.MathUtils.lerp(from.skyPower, to.skyPower, share),
      night: THREE.MathUtils.smoothstep(this.dayNow, 0.55, 1),
    };
  }

  /** What has been achieved so far; small talk and the time of day both follow from it. */
  #progress() {
    return {
      pool: this.poolQuestDone, drink: this.questDone, skate: this.skateQuestDone, dj: this.djQuestDone,
      dance: this.danceQuestDone, snacks: this.snackQuestDone, heater: this.heaterQuestDone,
      darts: this.dartsQuestDone, karaoke: this.karaokeQuestDone,
      isNight: this.dayNow > DAY.nightFrom, isWithCat: this.npcs.isLauraWithCat,
    };
  }

  #questsDone() {
    const { isNight, isWithCat, ...quests } = this.#progress();
    return Object.values(quests).filter(Boolean).length;
  }

  #updatePrompt() {
    if (this.isPaused || this.chase) {
      this.hud.showPrompt(null);
      return;
    }
    if (this.player.isSkating) {
      this.hud.showPrompt('Stop met skaten');
      return;
    }
    if (this.player.isSitting) {
      this.hud.showPrompt(this.#seatedPrompt());
      return;
    }
    const target = this.#nearestInteractable();
    if (target) this.hud.showPrompt(this.#promptFor(target));
    else this.hud.showPrompt(this.sipsLeft > 0 ? `Neem een slok (nog ${this.sipsLeft})` : null);
  }

  #promptFor(target) {
    if (target.id === 'bar' && this.npcs.isLauraBehindBar) return 'Bestel een drankje bij Laura';
    if (target.id === 'bar' && !this.questDone) return BAR_QUEST_PROMPT;
    if (target.id === 'skate' && !this.skateQuestDone) return 'Opdracht 3: skaten';
    if (target.id === 'monique' && !this.heaterQuestDone) return 'Opdracht 7: praat met Monique';
    if (target.id === 'heater') return this.heaterQuestDone ? 'De verwarming staat uit' : 'Opdracht 7: zet de verwarming uit';
    if (target.id === 'darts') return this.dartsQuestDone ? 'Nog een potje darten tegen Guus' : 'Opdracht 8: darten tegen Guus';
    if (target.id === 'tv') return this.karaokeQuestDone ? 'Nog een keer karaoke' : 'Opdracht 9: karaoke op de tv';
    if (target.id === 'kitchen') return this.snackQuestDone ? 'De borrelplank staat op de bar' : 'Opdracht 6: maak de borrelplank klaar';
    if (target.id === 'dj') return this.djQuestDone ? 'Open de DJ-tafel' : 'Opdracht 4: mix de muziek en bedien de lampen';
    if (target.id === 'guus' && this.djQuestDone && !this.danceQuestDone) return 'Opdracht 5: praat met Guus';
    if (target.id === 'pool' || target.id === 'cue') {
      if (this.poolGame.isInProgress) return POOL_PROMPTS.resume;
      if (!this.hasAcceptedPool) return POOL_PROMPTS.talkFirst;
      if (!this.hasCue) return target.id === 'cue' ? POOL_PROMPTS.takeCue : POOL_PROMPTS.needCue;
      return POOL_PROMPTS.play;
    }
    return target.prompt;
  }

  #nearestInteractable() {
    if (this.player.isSkating) return this.world.interactables.find((item) => item.id === 'skate');
    let best = null;
    let bestDistance = Infinity;
    for (const item of this.world.interactables) {
      if (item.id === 'guus' && this.npcs.isGuusBusy) continue;
      const distance = distanceToRect(this.player.x, this.player.z, item.zone);
      if (distance > item.reach) continue;
      // Someone standing next to you comes before the furniture around them
      const rank = item.isPerson ? distance - 10 : distance;
      if (rank < bestDistance) {
        best = item;
        bestDistance = rank;
      }
    }
    return best;
  }

  // ---------- actions ----------

  #toggleSkating() {
    this.moveTarget = null;
    if (this.player.isSkating) {
      this.skateChallenge.cancel();
      this.player.stopSkating();
      return;
    }
    if (this.#isInjured) {
      this.hud.toast(`Met een gebroken pols kun je niet skaten. Nog ${this.#injurySecondsLeft} seconden.`);
      return;
    }
    if (this.npcs.guusMode === 'skate') {
      this.hud.toast('Guus is aan het skaten. Kijk en leer.');
      return;
    }
    if (this.tipsyUntil !== null) {
      this.#breakWrist('Dronken de skatebaan op: je pols is gebroken');
      return;
    }
    this.player.startSkating();
    if (!this.skateQuestDone) this.skateChallenge.start();
  }

  #winSkateQuest() {
    this.skateQuestDone = true;
    this.player.stopSkating();
    this.player.setSparkling(true);
    this.hud.setQuestStatus('skate', 'Voltooid', true);
    this.hud.warn('Je bent cool', 'good');
  }

  /** Failing the skate run: a broken wrist, and Guus takes the ramp for a minute to show how it is done. */
  #failSkateRun() {
    this.#breakWrist();
    this.npcs.startSkateDemo(GUUS_SKATE_SECONDS);
    this.hud.toast('Guus doet het wel even voor');
  }

  /** Bad ending: a minute in a cast, with no skating and no pool. */
  #breakWrist(message = 'Au! Je pols is gebroken') {
    this.player.stopSkating();
    this.player.setInjured(true);
    this.injuredUntil = this.clock + BROKEN_WRIST_SECONDS;
    if (!this.skateQuestDone) this.hud.setQuestStatus('skate', 'Mislukt. Probeer het opnieuw als je pols genezen is', false);
    this.hud.warn(message);
  }

  get #isInjured() { return this.injuredUntil !== null; }

  get #injurySecondsLeft() { return Math.ceil(this.injuredUntil - this.clock); }

  #updateInjury() {
    if (!this.#isInjured) return;
    if (this.clock < this.injuredUntil) {
      this.hud.showInjury(this.#injurySecondsLeft);
      return;
    }
    this.injuredUntil = null;
    this.player.setInjured(false);
    this.hud.showInjury(null);
    if (!this.skateQuestDone) this.hud.setQuestStatus('skate', 'Je pols is genezen. Ga naar de miniramp', false);
    this.hud.toast('Je pols is genezen');
  }

  /** The console sits over the bottom of the screen, so the room and its lamps stay visible while you mix. */
  #useDjBooth() {
    this.#pause(false);
    this.zoomBeforeDj = this.zoom;
    this.zoom = Math.max(this.zoom, VIEWS[this.viewMode].djZoom);
    this.resize();
    this.djQuest.open();
  }

  #leaveDjBooth() {
    this.zoom = this.zoomBeforeDj;
    this.resize();
    this.#resume();
  }

  #completeDjQuest() {
    this.djQuestDone = true;
    this.npcs.startParty();
    this.hud.setQuestStatus('dj', 'Voltooid', true);
    if (!this.danceQuestDone) this.hud.setQuestStatus('dance', 'Praat met Guus bij de tv', false);
    this.hud.warn('De tent staat op zijn kop', 'good');
  }

  // ---------- opdracht 7: the heating ----------

  #talkToMonique() {
    this.#talkTo('monique', this.heaterQuestDone ? smallTalk('monique', this.#progress()) : MONIQUE_TOO_HOT, (answer) => {
      if (answer !== 'go') return;
      this.hasHeaterJob = true;
      this.hud.setQuestStatus('heater', 'Ga naar de verwarming in de poolkamer', false);
    });
  }

  #useHeater() {
    if (this.heaterQuestDone) {
      this.hud.toast('De verwarming staat uit.');
      return;
    }
    if (!this.hasHeaterJob) {
      this.hud.toast('De verwarming staat loeiheet. Monique heeft er last van.');
      return;
    }
    this.#pause(false);
    this.heaterPuzzle.open();
  }

  #winHeaterPuzzle() {
    this.heaterQuestDone = true;
    this.world.heaterGlow.emissiveIntensity = 0;
    this.hud.setQuestStatus('heater', 'Voltooid', true);
    this.hud.warn('Verwarming uit. Monique kan weer ademen', 'good');
    this.#resume();
  }

  /** Out of time: the heating stays on. Another try starts at the radiator. */
  #failHeaterPuzzle() {
    this.hud.setQuestStatus('heater', 'Te laat. Probeer het opnieuw bij de verwarming', false);
    this.hud.warn('Te laat! Monique smelt weg');
    this.#resume();
  }

  #makeSnackBoard() {
    if (this.snackQuestDone) {
      this.hud.toast('De borrelplank staat al op de bar. Tast toe.');
      return;
    }
    this.#pause(false);
    this.snackQuest.open();
  }

  #completeSnackQuest() {
    this.snackQuestDone = true;
    this.world.snackBoard.visible = true;
    this.hud.setQuestStatus('snacks', 'Voltooid', true);
    this.hud.warn('De borrelplank staat op de bar', 'good');
  }

  // ---------- sound ----------

  /** Silences or restores everything that makes sound: effects, the DJ's music and the karaoke notes. */
  setMuted(isMuted) {
    this.sfx.setMuted(isMuted);
    this.audio.setMuted(isMuted);
    this.karaoke.isMuted = isMuted;
  }

  // ---------- the goat that sneaks inside ----------

  #maybeStartGoatRaid() {
    if (!this.hasBeenInside) {
      this.hasBeenInside = true; // the game starts in the garden: walking in for the first time is not a raid yet
      return;
    }
    if (this.intruder.isInside || this.chase || this.finale?.stage) return;
    if (this.hasHadGoatRaid && Math.random() > GOAT_RAID.chanceAfterFirst) return;
    this.hasHadGoatRaid = true;
    this.intruder.sneakIn();
    this.goatRaid = { secondsLeft: GOAT_RAID.seconds, isSeenByGuus: false };
    this.hud.warn('Er glipt een geit mee naar binnen! Jaag hem weg voordat Guus het ziet', 'note');
  }

  /** Runs the goat and the clock on it. Time only counts while the player is free to do something about it. */
  #updateGoatRaid(dt) {
    const isBackOutside = this.intruder.update(dt, this.clock, this.player);
    const raid = this.goatRaid;
    if (!raid) return;
    if (isBackOutside) {
      this.goatRaid = null;
      this.hud.showGoat(null);
      if (!raid.isSeenByGuus) this.hud.warn('De geit staat weer buiten. Guus heeft niets gemerkt', 'good');
      return;
    }
    if (raid.isSeenByGuus) return;
    if (!this.isPaused) raid.secondsLeft -= dt;
    this.hud.showGoat(Math.max(0, Math.ceil(raid.secondsLeft)));
    if (raid.secondsLeft > 0) return;
    raid.isSeenByGuus = true;
    this.intruder.sendOut();
    this.hud.showGoat(null);
    this.hud.warn('GUUS: "WIE LAAT DIE GEIT BINNEN?!"');
    this.#angerGuus();
  }

  /** Animals that doors should open for. */
  #animalsOnTheMove() {
    const animals = [];
    if (this.world.cat.isFollowing) animals.push(this.world.cat);
    if (this.intruder.isInside) animals.push(this.intruder);
    return animals;
  }

  // ---------- the end scene ----------

  /** Once every quest is done: a moment to read the last banner, then everyone gathers for the group photo. */
  #updateFinale() {
    if (!this.finale) {
      if (this.#questsDone() === DAY.quests) this.finale = { stage: 'waiting', startAt: this.clock + FINALE.delaySeconds };
      return;
    }
    const finale = this.finale;
    const isFree = !this.isPaused && !this.chase && !this.player.isSkating;
    if (finale.stage === 'waiting' && this.clock >= finale.startAt && isFree) this.#startFinale();
    if (finale.stage === 'dancing' || finale.stage === 'credits') this.player.danceWild(this.clock, finale.facing);
    if (finale.stage === 'dancing' && this.clock >= finale.photoAt) this.#takeGroupPhoto();
  }

  #startFinale() {
    const finale = this.finale;
    const facing = FINALE.facing;
    // A row across the screen: perpendicular to the direction the camera looks from
    const spots = [-2, -1, 0, 1, 2].map((place) => ({
      x: FINALE.centre.x + Math.cos(facing) * place * FINALE.spacing,
      z: FINALE.centre.z - Math.sin(facing) * place * FINALE.spacing,
    }));
    const towardCamera = { x: Math.sin(facing), z: Math.cos(facing) };
    finale.stage = 'dancing';
    finale.facing = facing;
    finale.photoAt = this.clock + FINALE.danceSeconds;
    finale.zoomBefore = this.zoom;

    if (this.player.isSitting) this.player.standUp();
    this.#pause(false);
    if (this.intruder.isInside) this.intruder.sendOut();
    this.goatRaid = null;
    this.hud.showGoat(null);
    this.npcs.startFinale([spots[0], spots[1], spots[3], spots[4]], facing);
    this.player.group.position.set(spots[2].x, 0, spots[2].z);
    const cat = this.world.cat;
    cat.group.position.x = spots[2].x + towardCamera.x * 0.7;
    cat.group.position.z = spots[2].z + towardCamera.z * 0.7;
    cat.release();
    cat.sitFacing(cat.x + towardCamera.x, cat.z + towardCamera.z);

    this.cameraAngleGoal = facing;
    this.zoom = VIEWS[this.viewMode].finaleZoom;
    this.resize();
    this.lightEnabled.fill(true);
    this.audio.start();
    this.hud.startConfetti(FINALE.confettiPieces);
    this.hud.warn('Alle opdrachten voltooid!', 'good');
    this.sfx.fanfare();
  }

  #takeGroupPhoto() {
    this.finale.stage = 'credits';
    this.sfx.shutter();
    this.hud.flash();
    setTimeout(() => this.hud.showCredits({
      onContinue: () => this.#endFinale(),
      onRestart: () => location.reload(),
    }), FINALE.creditsDelayMs);
  }

  /** "Verder spelen": the party goes on and the player can walk around again. */
  #endFinale() {
    this.finale.stage = 'over';
    this.npcs.endFinale();
    this.world.cat.release();
    this.hud.stopConfetti();
    this.player.stopDancing();
    this.zoom = this.finale.zoomBefore;
    this.resize();
    this.#resume();
  }

  // ---------- sitting at the bar ----------

  #sitOn(stool) {
    this.moveTarget = null;
    this.keys.clear();
    this.player.sitOn(stool);
    this.hud.toast('Je zit aan de bar. Loop weg om weer op te staan.');
  }

  /** From a stool you can drink what you hold, or order from Laura when she tends the bar. */
  #seatedPrompt() {
    if (this.sipsLeft > 0) return `Neem een slok (nog ${this.sipsLeft})`;
    return this.npcs.isLauraBehindBar ? 'Bestel een drankje bij Laura' : null;
  }

  #actWhileSeated() {
    if (this.sipsLeft > 0) this.#sip();
    else if (this.npcs.isLauraBehindBar) this.#orderDrink();
  }

  // ---------- opdracht 9: karaoke ----------

  #singKaraoke() {
    this.tvOn = true;
    this.#pause(false);
    this.karaoke.open();
  }

  #winKaraoke() {
    this.karaokeQuestDone = true;
    this.hud.setQuestStatus('karaoke', 'Voltooid', true);
    this.hud.warn('Wat een stem! De hele hangout zingt mee', 'good');
    this.#resume();
  }

  #failKaraoke() {
    if (!this.karaokeQuestDone) this.hud.setQuestStatus('karaoke', 'Vals. Probeer het opnieuw bij de tv', false);
    this.hud.warn('Dat was vals. Guus houdt zijn oren dicht');
    this.#resume();
  }

  /** Until Laura takes her place behind the bar, the bar is only there for mixing her drink yourself. */
  #orderDrink() {
    if (this.pendingDrink) this.hud.toast(`Laura is je ${this.pendingDrink.name} nog aan het shaken`);
    else if (this.npcs.isLauraBehindBar) this.#orderFromLaura();
    else if (!this.questDone) this.#startQuest();
    else if (this.danceQuestDone) this.hud.toast('Laura is buiten bij Sukkeltje.');
    else this.hud.toast('Er staat niemand achter de bar. Als het feest losbarst, schenkt Laura in.');
  }

  #orderFromLaura() {
    this.#talkTo('laura', lauraTakesOrders(!this.questDone), (order) => {
      if (order?.mixHerDrink) this.#startQuest();
      if (!order?.drink) return;
      if (order.drink.shakeSeconds) this.#waitForShakenDrink(order.drink);
      else this.#carryDrink(order.drink);
    });
  }

  #waitForShakenDrink(drink) {
    this.pendingDrink = { ...drink, readyAt: this.clock + drink.shakeSeconds, shownSecond: null, isAnnounced: false };
    this.npcs.shakeFor(drink.shakeSeconds);
  }

  /** Counts down while Laura shakes, then hands the drink over as soon as the player is at the bar. */
  #updatePendingDrink() {
    const drink = this.pendingDrink;
    if (!drink) return;
    const secondsLeft = Math.ceil(drink.readyAt - this.clock);
    if (secondsLeft > 0) {
      if (secondsLeft !== drink.shownSecond) this.hud.toast(`Laura shaket je ${drink.name}: nog ${secondsLeft} s`);
      drink.shownSecond = secondsLeft;
      return;
    }
    const bar = this.world.interactables.find((item) => item.id === 'bar');
    if (distanceToRect(this.player.x, this.player.z, bar.zone) <= bar.reach) {
      this.pendingDrink = null;
      this.#carryDrink(drink);
    } else if (!drink.isAnnounced) {
      drink.isAnnounced = true;
      this.hud.toast(`Je ${drink.name} staat klaar. Haal hem op bij de bar.`);
    }
  }

  /** Puts a full glass of `drink` ({ name, color, makesTipsy, isQuestDrink }) in the player's hand. */
  #carryDrink(drink) {
    this.sipsLeft = DRINK.sips;
    this.drinkInHand = drink;
    this.player.setDrink(1, drink.color);
    this.score.drinks++;
    this.hud.setStat('drinks', this.score.drinks);
    if (!drink.isQuestDrink) this.hud.toast(`${drink.name} van Laura. Drink met E.`);
  }

  #startQuest() {
    if (distanceToRect(this.player.x, this.player.z, BEHIND_BAR) > 0) {
      this.hud.toast('Loop eerst achter de bar. De opening zit aan de kant van de DJ-tafel.');
      return;
    }
    this.#pause();
    this.quest.start();
  }

  #completeQuest() {
    this.questDone = true;
    this.world.laurasDrink.visible = true;
    this.#carryDrink(MIXED_DRINK);
    this.hud.setQuestStatus('drink', 'Loop rond en drink je glas leeg met E', false);
  }

  #completePoolQuest() {
    this.poolQuestDone = true;
    this.player.setSparkling(true);
    this.hud.setQuestStatus('pool', 'Voltooid', true);
  }

  /** Bends down to stroke an animal for a few seconds. */
  #stroke(pet) {
    pet.animal.enjoyPetting(this.player.x, this.player.z, PET_SECONDS);
    this.sfx[pet.sound]();
    this.petting = { pet, animal: pet.animal, until: this.clock + PET_SECONDS };
    this.#pause(false);
    this.hud.toast(pet.reaction);
  }

  #updatePetting() {
    if (!this.petting) return;
    if (this.clock < this.petting.until) {
      this.player.pet(this.clock, this.petting.animal.x, this.petting.animal.z);
      return;
    }
    if (this.petting.pet.followsAfterwards) this.petting.animal.follow(this.player);
    this.petting = null;
    this.player.stopDancing();
    this.#resume();
  }

  /** Stops player input. Full-screen quests also freeze the 3D view behind them. */
  #pause(freezeView = true) {
    this.isPaused = true;
    this.isFrozen = freezeView;
    this.keys.clear();
    this.moveTarget = null;
  }

  #resume() {
    this.isPaused = false;
    this.isFrozen = false;
  }

  /**
   * Opens a conversation as a 3D scene: the camera looks at `name` from where the player stands,
   * with the room as backdrop. `onEnd` receives the answer that closed it.
   */
  #talkTo(name, script, onEnd) {
    const person = this.npcs.personFor(name);
    this.#pause(false);
    this.talk = { person };
    this.npcs.hold(name, this.player.x, this.player.z);
    this.npcs.setTagsVisible(false);
    this.player.group.visible = false;
    document.body.classList.add('talking');
    this.#aimTalkCamera(person);
    this.dialogue.open(SPEAKERS[name], script, 'start', (answer) => {
      this.talk = null;
      this.talkLight.intensity = 0;
      this.npcs.release();
      this.npcs.setTagsVisible(true);
      this.player.group.visible = true;
      document.body.classList.remove('talking');
      this.#resume();
      onEnd(answer);
    });
  }

  // ---------- opdracht 5: dancing with Guus ----------

  #talkToGuus() {
    const script = !this.djQuestDone ? GUUS_GRUMPY : this.danceQuestDone ? smallTalk('guus', this.#progress()) : GUUS_SAYS_DANCE;
    this.#talkTo('guus', script, (answer) => {
      if (answer === 'dance') this.#startDance();
    });
  }

  /** The player steps onto the dance floor beside Guus, facing the camera, and follows the arrows. */
  #startDance() {
    this.#pause(false);
    this.player.group.position.set(DANCE.spot.x, 0, DANCE.spot.z);
    this.player.group.rotation.set(0, this.cameraAngleGoal, 0);
    this.danceChallenge.start();
  }

  /** Good ending: twenty seconds of dancing as wildly as Guus, and the lamps are (back) on. */
  #winDance() {
    this.danceQuestDone = true;
    this.celebrateUntil = this.clock + DANCE.celebrateSeconds;
    this.lightEnabled.fill(true);
    this.hud.setQuestStatus('dance', 'Voltooid', true);
    this.hud.warn('Wat een moves!', 'good');
  }

  /** Bad ending: the disco lamps go out. Talking to Guus again gives another try. */
  #failDance() {
    this.lightEnabled.fill(false);
    this.player.stopDancing();
    if (!this.danceQuestDone) this.hud.setQuestStatus('dance', 'Mislukt. Praat opnieuw met Guus', false);
    this.hud.warn('De discolampen gaan uit');
    this.#resume();
  }

  #updateCelebration() {
    if (this.celebrateUntil === null) return;
    if (this.clock < this.celebrateUntil) {
      this.player.danceWild(this.clock, this.cameraAngleGoal);
      return;
    }
    this.celebrateUntil = null;
    this.player.stopDancing();
    this.#resume();
    this.npcs.sendLauraToCat(this.world.cat);
    this.hud.warn('Laura: “SUKKELTJE!”', 'note');
  }

  /** The game of pool starts with a chat: Menno invites you, and explains the rules if you ask. */
  #talkToMenno() {
    const script = this.#isInjured ? MENNO_INJURED
      : this.poolGame.isInProgress ? MENNO_MID_GAME
        : this.poolQuestDone ? smallTalk('menno', this.#progress())
          : this.hasAcceptedPool ? MENNO_WAITS : MENNO_INVITES;
    this.#talkTo('menno', script, (answer) => {
      if (answer !== 'accept' || this.hasAcceptedPool) return;
      this.hasAcceptedPool = true;
      if (!this.poolQuestDone) this.hud.setQuestStatus('pool', 'Pak een keu naast het dartbord', false);
    });
  }

  /** Taking a cue off the wall rack is what starts the game of pool. */
  #takeCue() {
    if (this.hasAcceptedPool && !this.hasCue && !this.#isInjured) {
      this.hasCue = true;
      this.world.rackCues[1].visible = false;
    }
    this.#playPool();
  }

  #playPool() {
    if (this.#isInjured) {
      this.hud.toast(`Met een gebroken pols kun je niet poolen. Nog ${this.#injurySecondsLeft} seconden.`);
      return;
    }
    if (!this.hasAcceptedPool) {
      this.hud.toast('Praat eerst met Menno. Hij staat naast de pooltafel.');
      return;
    }
    if (!this.hasCue) {
      this.hud.toast(POOL_PROMPTS.needCue);
      return;
    }
    this.#pause();
    this.poolGame.start();
  }

  #leavePoolTable() {
    this.#resume();
    if (this.poolGame.isInProgress && !this.poolQuestDone) {
      this.hud.setQuestStatus('pool', 'Gepauzeerd. Ga terug naar de tafel om verder te spelen', false);
    }
  }

  // ---------- opdracht 8: darts ----------

  #playDarts() {
    if (this.#isInjured) {
      this.hud.toast(`Met een gebroken pols kun je niet darten. Nog ${this.#injurySecondsLeft} seconden.`);
      return;
    }
    this.#pause(false);
    this.dartsGame.open(this.tipsyUntil !== null);
  }

  #winDarts() {
    this.score.darts++;
    this.hud.setStat('darts', this.score.darts);
    this.dartsQuestDone = true;
    this.hud.setQuestStatus('darts', 'Voltooid', true);
    this.hud.warn('101 uit! Guus is er stil van', 'good');
    this.#resume();
  }

  #loseDarts() {
    if (!this.dartsQuestDone) this.hud.setQuestStatus('darts', 'Verloren. Daag Guus opnieuw uit bij het dartbord', false);
    this.hud.warn('Guus wint met darten');
    this.#resume();
  }

  /** Lamps inside and fireflies in the garden. Both stay dark until the day turns to evening. */
  #addNightLights() {
    this.houseLamps = HOUSE_LAMPS.map(([x, z]) => {
      const lamp = new THREE.PointLight(0xffd9a0, 0, 8, 1.6);
      lamp.position.set(x, 2.3, z);
      this.scene.add(lamp);
      return lamp;
    });
    const spots = [];
    while (spots.length < FIREFLIES.count * 3) {
      const x = WORLD_BOUNDS.x0 - 3 + Math.random() * (WORLD_BOUNDS.x1 - WORLD_BOUNDS.x0 + 6);
      const z = WORLD_BOUNDS.z0 - 3 + Math.random() * (WORLD_BOUNDS.z1 - WORLD_BOUNDS.z0 + 6);
      const isInTheHouse = x > WEST - 0.5 && x < 12.5 && z > -0.5 && z < 12.5;
      if (!isInTheHouse) spots.push(x, 0.4 + Math.random() * 1.2, z);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
    const glow = new THREE.PointsMaterial({ color: FIREFLIES.color, size: FIREFLIES.size, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false });
    this.fireflies = new THREE.Points(geometry, glow);
    this.scene.add(this.fireflies);
  }

  #addLights() {
    this.sky = new THREE.HemisphereLight(0xffffff, 0x6b7a5a, 1.1);
    this.sun = new THREE.DirectionalLight(0xfff2dc, 2.6);
    this.sun.position.set(HOUSE_CENTER.x - 9, 16, HOUSE_CENTER.z - 5);
    this.sun.target.position.set(HOUSE_CENTER.x, 0, HOUSE_CENTER.z);
    this.sun.castShadow = true;
    const shadowMapSize = this.isPhone ? PHONE.shadowMapSize : 2048;
    this.sun.shadow.mapSize.set(shadowMapSize, shadowMapSize);
    const shadowCamera = this.sun.shadow.camera;
    shadowCamera.left = -13; shadowCamera.right = 13;
    shadowCamera.top = 13; shadowCamera.bottom = -13;
    shadowCamera.far = 50;
    this.sun.shadow.bias = -0.0005;
    this.scene.add(this.sky, this.sun, this.sun.target);
  }
}

/** Phones and tablets: a joystick to walk with, and landscape orientation where the browser lets us ask for it. */
function setUpTouchControls(game, hud) {
  if (!game.isPhone) return;
  document.body.classList.add('touch');
  const base = document.getElementById('stick');
  const knob = document.getElementById('stick-knob');
  const release = () => {
    knob.style.transform = '';
    game.setStick(0, 0);
  };
  const steer = (event) => {
    const area = base.getBoundingClientRect();
    const radius = area.width / 2;
    let x = (event.clientX - area.left - radius) / radius;
    let y = (event.clientY - area.top - radius) / radius;
    const length = Math.hypot(x, y);
    if (length > 1) { x /= length; y /= length; }
    knob.style.transform = `translate(${x * radius * 0.6}px, ${y * radius * 0.6}px)`;
    if (length < PHONE.stickDeadZone) game.setStick(0, 0);
    else game.setStick(x, -y);
  };
  base.addEventListener('pointerdown', (event) => {
    base.setPointerCapture(event.pointerId);
    hud.hideStartScreen();
    steer(event);
  });
  base.addEventListener('pointermove', (event) => { if (base.hasPointerCapture(event.pointerId)) steer(event); });
  base.addEventListener('pointerup', release);
  base.addEventListener('pointercancel', release);

  // Full screen in landscape, where allowed (Android). Elsewhere the rotate hint asks the player to turn the phone.
  document.getElementById('menu-start').addEventListener('click', async () => {
    try {
      await document.documentElement.requestFullscreen();
      await screen.orientation.lock('landscape');
    } catch {
      // Not supported or not permitted here: playing still works, the hint covers portrait
    }
  });
}

/** The figure the player made earlier, or null. Storage can be unavailable, so every access is guarded. */
function loadSavedChoices() {
  try {
    return JSON.parse(localStorage.getItem(SAVED_LOOK_KEY));
  } catch {
    return null;
  }
}

function saveChoices(choices) {
  try {
    localStorage.setItem(SAVED_LOOK_KEY, JSON.stringify(choices));
  } catch {
    // Without storage the figure simply is not remembered for next time
  }
}

/** First visit: title screen and character creator. Waking up after a knock-out skips straight back into the world. */
function openMenu(game, hud, isWakingUp) {
  const savedChoices = loadSavedChoices();
  if (isWakingUp) {
    game.player.setLook(lookFrom(validChoices(savedChoices)));
    return;
  }
  document.body.classList.add('menu');
  game.enterMenu();
  const creator = new CharacterCreator(document.getElementById('menu'), {
    savedChoices,
    onJoin: (choices) => {
      saveChoices(choices);
      document.body.classList.remove('menu');
      game.join(lookFrom(choices));
      hud.showStartScreen();
    },
  });
  creator.open();
}

function start() {
  const hud = new Hud(document);
  const canvas = document.getElementById('game');
  const isWakingUp = location.hash === WAKE_UP.hash; // read first: the game clears the hash once it has used it
  const game = new Game(canvas, hud);
  window.game = game;
  openMenu(game, hud, isWakingUp);

  addEventListener('resize', () => game.resize());
  addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (game.danceChallenge.isActive) {
      if (event.code.startsWith('Arrow')) {
        event.preventDefault();
        game.danceChallenge.press(event.code);
      }
      return;
    }
    if (game.isPaused) return;
    game.keys.add(event.code);
    if (event.code === 'KeyE' || event.code === 'Space' || event.code === 'Enter') {
      event.preventDefault();
      hud.hideStartScreen();
      game.interact();
    }
    if (event.code in TURN_KEYS) {
      event.preventDefault(); // behind the player, held turn keys are read every frame by the camera
      if (game.viewMode === 'top') game.rotateCamera(TURN_KEYS[event.code]);
    }
    if (SKATE_KEYS.includes(event.code)) {
      event.preventDefault();
      game.skateChallenge.press(event.code);
    }
    if (event.code in MOVE_KEYS) { event.preventDefault(); hud.hideStartScreen(); }
  });
  addEventListener('keyup', (event) => game.keys.delete(event.code));
  addEventListener('blur', () => game.keys.clear());
  // Drag on the view to look around; a click or tap without dragging walks to that spot
  let drag = null;
  canvas.addEventListener('pointerdown', (event) => {
    if (game.isPaused) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { x: event.clientX, y: event.clientY, travelled: 0 };
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    drag.travelled += Math.hypot(dx, dy);
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (drag.travelled > DRAG_START_PIXELS) game.lookBy(dx, dy);
  });
  const endDrag = (event) => {
    if (drag && drag.travelled <= DRAG_START_PIXELS && !game.isPaused) game.walkTo(event.clientX, event.clientY);
    drag = null;
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', () => { drag = null; });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    game.changeZoom(Math.sign(event.deltaY));
  }, { passive: false });

  const onClick = (id, handler) => document.getElementById(id).addEventListener('click', handler);
  onClick('start-button', () => hud.hideStartScreen());
  onClick('action-button', () => game.interact());
  onClick('rotate-left', () => game.rotateCamera(-1));
  onClick('rotate-right', () => game.rotateCamera(1));
  onClick('zoom-in', () => game.changeZoom(-1));
  onClick('zoom-out', () => game.changeZoom(1));

  // Dev mode shows a skip button in every mini-game. Opening the page with #dev turns it on from the start.
  const devToggle = document.getElementById('dev-toggle');
  const setDevMode = (isOn) => {
    document.body.classList.toggle('dev', isOn);
    devToggle.setAttribute('aria-pressed', String(isOn));
    hud.toast(isOn ? 'Dev-modus aan: elke minigame heeft een knop naar de eindscène' : 'Dev-modus uit');
  };
  devToggle.addEventListener('click', () => setDevMode(!document.body.classList.contains('dev')));

  // Sound may only start after a click or key press; the title tune plays on the Start button
  const unlockSound = () => game.sfx.unlock();
  addEventListener('pointerdown', unlockSound);
  addEventListener('keydown', unlockSound);
  onClick('menu-start', () => game.sfx.titleTune());
  setUpTouchControls(game, hud);

  // Point of view: remembered between visits, switched with the button or the V key
  const viewToggle = document.getElementById('view-toggle');
  const showView = (mode) => {
    game.setViewMode(mode);
    viewToggle.textContent = VIEWS[mode].label;
    try {
      localStorage.setItem(SAVED_VIEW_KEY, mode);
    } catch {
      // Without storage the choice simply is not remembered
    }
  };
  // Not in the middle of a minigame or conversation: those set the camera up for themselves
  const switchView = () => {
    if (!game.isPaused || game.isInMenu) showView(game.viewMode === 'follow' ? 'top' : 'follow');
  };
  viewToggle.addEventListener('click', switchView);
  addEventListener('keydown', (event) => { if (event.code === 'KeyV') switchView(); });
  try {
    if (localStorage.getItem(SAVED_VIEW_KEY) === 'top') showView('top');
  } catch {
    // Start behind the player
  }

  const muteToggle = document.getElementById('mute-toggle');
  muteToggle.addEventListener('click', () => {
    const isMuted = muteToggle.getAttribute('aria-pressed') !== 'true';
    muteToggle.setAttribute('aria-pressed', String(isMuted));
    muteToggle.textContent = isMuted ? 'Geluid aan' : 'Geluid uit';
    game.setMuted(isMuted);
  });
  if (location.hash === '#dev') setDevMode(true);
}

start();
