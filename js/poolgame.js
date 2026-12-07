// Opdracht 1: a first-person game of 8-ball against Menno, with solids ("hele") and stripes ("halve").
import * as THREE from 'three';

const TABLE = { length: 2.54, width: 1.27, railWidth: 0.13, railHeight: 0.04, floorY: -0.8 };
const BALL = { radius: 0.0286, restitution: 0.96 };
const POCKET = { cornerCapture: 0.078, sideCapture: 0.08, sideOffset: 0.02, cornerOffset: 0.01, drawRadius: 0.068 };
const PHYSICS = { step: 1 / 480, rollDeceleration: 0.32, drag: 0.12, stopSpeed: 0.01, cushionBounce: 0.76 };
const SHOT = { minSpeed: 0.5, maxSpeed: 8, chargeSeconds: 1.2 };
const AIM = { dragRadiansPerPixel: 0.004, keyRadiansPerSecond: 0.9, fineFactor: 0.2 };
const VIEW = { behindCue: 1.0, eyeHeight: 0.48, lookAhead: 0.7, topHeight: 3.3, glide: 5 };
const CUE = { length: 1.45, tipGap: 0.02, pullBack: 0.28, tilt: 0.07 };
const GUIDE = { height: 0.006, objectLength: 0.5, deflectLength: 0.25, bounceLength: 0.45, legal: 0xffd23a, illegal: 0xff4a3a };
const MENNO = { thinkSeconds: 1.5, aimError: 0.016, bigMissChance: 0.18, bigMissError: 0.07, maxCut: 1.15, handDistance: 0.35 };
const BALL_COLORS = ['#f2c21b', '#1f4fd1', '#d42a1e', '#6a2fa0', '#f07a1a', '#1f8a4c', '#7a1f1f', '#111111'];
const EIGHT = 8;
const HEAD_SPOT = { x: -TABLE.length / 4, z: 0 };
const FOOT_SPOT = { x: TABLE.length / 4, z: 0 };
// Row by row from the front ball, as in a standard 8-ball rack with the black in the middle
const RACK_ORDER = [4, 2, 9, 15, EIGHT, 13, 5, 12, 3, 14, 1, 11, 6, 10, 7];
const ROOM_WALL_X = -3;
const GROUP_NAMES = { solid: 'hele', stripe: 'halve' };
const OTHER = { player: 'menno', menno: 'player', solid: 'stripe', stripe: 'solid' };
const BANNER_MILLISECONDS = 3500;
const CONFETTI = { pieces: 70, clearAfterMilliseconds: 5000, colors: ['#ffd23a', '#ff5a3c', '#2f9bff', '#3dff8b', '#ff3fa4', '#ffffff'] };
const AIM_HELP = 'Richt met slepen of de pijltjes. Houd Stoot of de spatiebalk ingedrukt voor kracht en laat los.';

function groupOf(number) {
  if (number === 0 || number === EIGHT) return null;
  return number < EIGHT ? 'solid' : 'stripe';
}

function ballTexture(number) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const color = BALL_COLORS[(number - 1) % BALL_COLORS.length];
  const isStripe = number > EIGHT;
  ctx.fillStyle = number === 0 || isStripe ? '#f6f2e6' : color;
  ctx.fillRect(0, 0, 256, 128);
  if (isStripe) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 34, 256, 60);
  }
  if (number > 0) {
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const x of [64, 192]) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, 64, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111111';
      ctx.fillText(String(number), x, 66);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function pockets() {
  const halfLength = TABLE.length / 2 + POCKET.cornerOffset;
  const halfWidth = TABLE.width / 2 + POCKET.cornerOffset;
  const list = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) list.push({ x: sx * halfLength, z: sz * halfWidth, capture: POCKET.cornerCapture });
  }
  for (const sz of [-1, 1]) {
    list.push({ x: 0, z: sz * (TABLE.width / 2 + POCKET.sideOffset), capture: POCKET.sideCapture });
  }
  return list;
}

/** Flat arrow lying on the cloth, used to show where balls will travel. */
class GuideArrow {
  constructor(parent, color) {
    this.paint = new THREE.MeshBasicMaterial({ color });
    this.group = new THREE.Group();
    this.shaft = new THREE.Mesh(new THREE.BoxGeometry(1, 0.003, 0.012), this.paint);
    this.head = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.07, 12), this.paint);
    this.head.rotation.z = -Math.PI / 2;
    this.group.add(this.shaft, this.head);
    this.group.position.y = GUIDE.height;
    parent.add(this.group);
  }

  set(fromX, fromZ, toX, toZ, hasHead = true) {
    const length = Math.hypot(toX - fromX, toZ - fromZ);
    this.group.visible = length > 0.01;
    this.group.position.x = fromX;
    this.group.position.z = fromZ;
    this.group.rotation.y = -Math.atan2(toZ - fromZ, toX - fromX);
    this.shaft.scale.x = length;
    this.shaft.position.x = length / 2;
    this.head.visible = hasHead;
    this.head.position.x = length;
  }

  setColor(color) { this.paint.color.setHex(color); }

  hide() { this.group.visible = false; }
}

export class PoolGame {
  constructor(root, { onComplete, onClose, onPot }) {
    this.root = root;
    this.onPot = onPot;
    this.onComplete = onComplete;
    this.onClose = onClose;
    this.canvas = root.querySelector('#pool-canvas');
    this.info = root.querySelector('#pool-info');
    this.message = root.querySelector('#pool-message');
    this.powerFill = root.querySelector('#pool-power-fill');
    this.shootButton = root.querySelector('#pool-shoot');
    this.viewButton = root.querySelector('#pool-view');
    this.backButton = root.querySelector('#pool-back');
    this.banner = root.querySelector('#pool-banner');
    this.confetti = root.querySelector('#pool-confetti');
    this.pockets = pockets();
    this.balls = [];
    this.keys = new Set();
    this.isBuilt = false;
    this.frame = null;
    this.state = 'idle';
  }

  get isOpen() { return !this.root.hidden; }

  /** True while a game is under way, including while it is paused. */
  get isInProgress() { return ['aim', 'rolling', 'placing', 'thinking'].includes(this.state); }

  /** Opens the table. A paused game carries on exactly where it was left. */
  start() {
    this.root.hidden = false;
    if (!this.isBuilt) this.#build();
    if (!this.isInProgress) this.#newGame();
    this.power = 0;
    this.chargeClock = null;
    this.#resize();
    this.last = performance.now();
    this.frame = requestAnimationFrame((now) => this.#frame(now));
  }

  #newGame() {
    this.backButton.hidden = true;
    this.#rackBalls();
    this.groups = { player: null, menno: null };
    this.turn = 'player';
    this.isBreak = true;
    this.state = 'aim';
    this.shots = 0;
    this.aim = 0;
    this.power = 0;
    this.chargeClock = null;
    this.cue.visible = true;
    this.#say(`Jij stoot af. ${AIM_HELP}`);
    this.#showInfo();
    this.camera.position.set(HEAD_SPOT.x - VIEW.behindCue, VIEW.eyeHeight + 0.4, 0);
    this.lookTarget.set(0, 0, 0);
  }

  /** Dev shortcut: clear the table and play the winning ending. */
  skipToEnding() {
    if (this.state === 'over') return;
    for (const ball of this.balls) {
      if (ball === this.cueBall) continue;
      ball.active = false;
      ball.mesh.visible = false;
    }
    this.#end('player', 'Dev-modus: tafel leeggemaakt.');
  }

  /** Pauses: the balls stay where they are until the table is opened again. */
  close() {
    cancelAnimationFrame(this.frame);
    this.keys.clear();
    this.root.hidden = true;
    this.onClose();
  }

  // ---------- scene ----------

  #build() {
    this.isBuilt = true;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x14121a);
    this.camera = new THREE.PerspectiveCamera(52, 1, 0.05, 30);
    this.lookTarget = new THREE.Vector3();
    this.raycaster = new THREE.Raycaster();

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x3a3340, 0.55));
    const lamp = new THREE.SpotLight(0xfff4e0, 16, 9, 0.75, 0.5, 1.2);
    lamp.position.set(0, 2.6, 0);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(1024, 1024);
    this.scene.add(lamp, lamp.target);

    this.#buildRoom();
    this.#buildTable();
    this.#buildCueAndGuides();
    this.#bindInput();
  }

  #box(sizeX, sizeY, sizeZ, x, y, z, color, roughness = 0.8) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(sizeX, sizeY, sizeZ),
      new THREE.MeshStandardMaterial({ color, roughness }),
    );
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    return mesh;
  }

  #buildRoom() {
    this.#box(14, 0.1, 14, 0, TABLE.floorY - 0.05, 0, 0x8a7762, 1);
    this.#box(0.1, 3, 8, ROOM_WALL_X, 0.7, 0, 0xd9d2c2, 1);
  }

  #buildTable() {
    const { length, width, railWidth, railHeight } = TABLE;
    const outerLength = length + railWidth * 2;
    const outerWidth = width + railWidth * 2;
    this.#box(outerLength, 0.02, outerWidth, 0, -0.01, 0, 0x1c8fe0, 1);
    this.#box(outerLength, 0.24, outerWidth, 0, -0.14, 0, 0x3b2218);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        this.#box(0.16, 0.56, 0.16, sx * (outerLength / 2 - 0.2), -0.52, sz * (outerWidth / 2 - 0.2), 0x3b2218);
      }
    }
    // Rails: a cloth-covered cushion on the inside, wood on the outside
    for (const side of [-1, 1]) {
      this.#box(length, railHeight, 0.045, 0, railHeight / 2, side * (width / 2 + 0.0225), 0x1778be, 1);
      this.#box(outerLength, railHeight + 0.004, railWidth - 0.045, 0, railHeight / 2, side * (width / 2 + 0.045 + (railWidth - 0.045) / 2), 0x4a2a1c, 0.5);
      this.#box(0.045, railHeight, width, side * (length / 2 + 0.0225), railHeight / 2, 0, 0x1778be, 1);
      this.#box(railWidth - 0.045, railHeight + 0.004, outerWidth, side * (length / 2 + 0.045 + (railWidth - 0.045) / 2), railHeight / 2, 0, 0x4a2a1c, 0.5);
    }
    const hole = new THREE.MeshBasicMaterial({ color: 0x050505 });
    const holeShape = new THREE.CylinderGeometry(POCKET.drawRadius, POCKET.drawRadius, railHeight + 0.01, 24);
    for (const pocket of this.pockets) {
      const mesh = new THREE.Mesh(holeShape, hole);
      mesh.position.set(pocket.x, railHeight / 2 + 0.001, pocket.z);
      this.scene.add(mesh);
    }
  }

  #buildCueAndGuides() {
    // The cue pivots at its tip, so aiming and pulling back are single transforms
    this.cue = new THREE.Group();
    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.015, CUE.length, 12),
      new THREE.MeshStandardMaterial({ color: 0xc79a5a, roughness: 0.5 }),
    );
    stick.rotation.z = Math.PI / 2;
    stick.position.x = -CUE.length / 2;
    stick.castShadow = true;
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.0062, 0.0062, 0.015, 12), new THREE.MeshStandardMaterial({ color: 0x2f6fb0 }));
    tip.rotation.z = Math.PI / 2;
    tip.position.x = -0.0075;
    this.cueStick = new THREE.Group();
    this.cueStick.add(stick, tip);
    this.cueStick.rotation.z = -CUE.tilt;
    this.cue.add(this.cueStick);
    this.scene.add(this.cue);

    this.aimLine = new GuideArrow(this.scene, 0xffffff);
    this.objectArrow = new GuideArrow(this.scene, GUIDE.legal);
    this.deflectArrow = new GuideArrow(this.scene, 0xffffff);
    this.ghost = new THREE.Mesh(
      new THREE.SphereGeometry(BALL.radius, 20, 14),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 }),
    );
    this.ghost.position.y = BALL.radius;
    this.scene.add(this.ghost);
  }

  #rackBalls() {
    for (const ball of this.balls) this.scene.remove(ball.mesh);
    this.balls = [];
    this.#addBall(0, HEAD_SPOT.x, HEAD_SPOT.z);
    const spacing = BALL.radius * 2 + 0.0006;
    let index = 0;
    for (let row = 0; row < 5; row++) {
      for (let i = 0; i <= row; i++) {
        const x = FOOT_SPOT.x + row * spacing * Math.cos(Math.PI / 6);
        const z = (i - row / 2) * spacing;
        this.#addBall(RACK_ORDER[index++], x, z);
      }
    }
    this.cueBall = this.balls[0];
  }

  #addBall(number, x, z) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(BALL.radius, 28, 20),
      new THREE.MeshStandardMaterial({ map: ballTexture(number), roughness: 0.18 }),
    );
    mesh.castShadow = true;
    mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    mesh.position.set(x, BALL.radius, z);
    this.scene.add(mesh);
    this.balls.push({ number, x, z, vx: 0, vz: 0, active: true, mesh });
  }

  // ---------- input ----------

  get #isPlayersShot() { return this.state === 'aim' && this.turn === 'player'; }

  #bindInput() {
    let dragX = null;
    this.canvas.addEventListener('pointerdown', (event) => {
      if (this.state === 'placing') {
        this.#moveCueBallTo(event);
        this.#confirmPlacement();
        return;
      }
      dragX = event.clientX;
      this.canvas.setPointerCapture(event.pointerId);
    });
    this.canvas.addEventListener('pointermove', (event) => {
      if (this.state === 'placing') { this.#moveCueBallTo(event); return; }
      if (dragX === null || !this.#isPlayersShot) return;
      const fine = event.shiftKey ? AIM.fineFactor : 1;
      this.aim += (event.clientX - dragX) * AIM.dragRadiansPerPixel * fine;
      dragX = event.clientX;
    });
    const endDrag = () => { dragX = null; };
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);

    document.addEventListener('keydown', (event) => {
      if (!this.isOpen) return;
      if (['ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
      if (event.code === 'Space' && !event.repeat) this.#beginCharge();
      if (event.code === 'KeyV' && !event.repeat) this.#toggleView();
      this.keys.add(event.code);
    });
    document.addEventListener('keyup', (event) => {
      if (!this.isOpen) return;
      this.keys.delete(event.code);
      if (event.code === 'Space') this.#releaseShot();
    });

    this.shootButton.addEventListener('pointerdown', (event) => { event.preventDefault(); this.#beginCharge(); });
    for (const type of ['pointerup', 'pointerleave', 'pointercancel']) {
      this.shootButton.addEventListener(type, () => this.#releaseShot());
    }
    this.viewButton.addEventListener('click', () => this.#toggleView());
    this.root.querySelector('#pool-close').addEventListener('click', () => this.close());
    this.root.querySelector('#pool-restart').addEventListener('click', () => this.#newGame());
    this.root.querySelector('#pool-skip').addEventListener('click', () => this.skipToEnding());
    this.backButton.addEventListener('click', () => this.close());
    addEventListener('resize', () => { if (this.isOpen) this.#resize(); });
  }

  #beginCharge() {
    if (!this.#isPlayersShot || this.chargeClock !== null) return;
    this.chargeClock = 0;
  }

  #releaseShot() {
    if (this.chargeClock === null) return;
    const power = this.power;
    this.chargeClock = null;
    this.power = 0;
    if (this.#isPlayersShot && power > 0.03) this.shoot(power);
  }

  /** The player's shot, with `power` from 0 to 1. */
  shoot(power) {
    this.shots++;
    this.#strike(this.aim, SHOT.minSpeed + power * (SHOT.maxSpeed - SHOT.minSpeed));
  }

  #strike(angle, speed) {
    this.onStrike?.();
    this.shot = {
      firstHit: null,
      potted: [],
      scratched: false,
      legalNumbers: this.#legalTargets(this.turn).map((ball) => ball.number),
      hadClearedGroup: this.groups[this.turn] !== null && this.#ballsLeft(this.turn) === 0,
    };
    this.cueBall.vx = Math.cos(angle) * speed;
    this.cueBall.vz = Math.sin(angle) * speed;
    this.state = 'rolling';
    this.cue.visible = false;
    this.#hideGuides();
    this.#showInfo();
  }

  #toggleView() {
    this.isTopView = !this.isTopView;
    this.viewButton.textContent = this.isTopView ? 'Achter de keu' : 'Bovenaanzicht';
  }

  // ---------- ball in hand ----------

  #tablePointUnder(event) {
    const box = this.canvas.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((event.clientX - box.left) / box.width) * 2 - 1,
      -((event.clientY - box.top) / box.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(pointer, this.camera);
    return this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
  }

  #isFreeSpot(x, z) {
    const maxX = TABLE.length / 2 - BALL.radius;
    const maxZ = TABLE.width / 2 - BALL.radius;
    if (Math.abs(x) > maxX || Math.abs(z) > maxZ) return false;
    return this.balls.every((ball) => ball === this.cueBall || !ball.active
      || Math.hypot(ball.x - x, ball.z - z) > BALL.radius * 2.05);
  }

  #setCueBall(x, z) {
    const ball = this.cueBall;
    ball.active = true;
    ball.mesh.visible = true;
    ball.x = x;
    ball.z = z;
    ball.vx = 0;
    ball.vz = 0;
    ball.mesh.position.set(x, BALL.radius, z);
  }

  #moveCueBallTo(event) {
    const point = this.#tablePointUnder(event);
    if (point && this.#isFreeSpot(point.x, point.z)) this.#setCueBall(point.x, point.z);
  }

  #confirmPlacement() {
    this.state = 'aim';
    this.cue.visible = true;
    this.#aimAtNearestLegalBall();
    this.#say(`De witte ligt. ${AIM_HELP}`);
  }

  /** Puts the cue ball on the head spot, or just behind it when that spot is taken. */
  #respotCueBall() {
    let x = HEAD_SPOT.x;
    while (!this.#isFreeSpot(x, HEAD_SPOT.z) && x > -TABLE.length / 2 + BALL.radius * 2) x -= BALL.radius;
    this.#setCueBall(x, HEAD_SPOT.z);
  }

  // ---------- frame ----------

  #frame(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.#isPlayersShot) this.#updateAim(dt);
    if (this.state === 'rolling') this.#roll(dt);
    if (this.state === 'thinking') this.#mennoThinks(dt);
    this.#updateCamera(dt);
    this.powerFill.style.width = `${this.power * 100}%`;
    this.shootButton.disabled = !this.#isPlayersShot;
    this.renderer.render(this.scene, this.camera);
    this.frame = requestAnimationFrame((time) => this.#frame(time));
  }

  #updateAim(dt) {
    const fine = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? AIM.fineFactor : 1;
    const turn = (this.keys.has('ArrowRight') || this.keys.has('KeyD') ? 1 : 0)
      - (this.keys.has('ArrowLeft') || this.keys.has('KeyA') ? 1 : 0);
    this.aim += turn * AIM.keyRadiansPerSecond * fine * dt;

    if (this.chargeClock !== null) {
      this.chargeClock += dt / SHOT.chargeSeconds;
      const phase = this.chargeClock % 2;
      this.power = phase <= 1 ? phase : 2 - phase;
    }

    const { x, z } = this.cueBall;
    this.cue.position.set(x, BALL.radius, z);
    this.cue.rotation.y = -this.aim;
    this.cueStick.position.x = -(BALL.radius + CUE.tipGap + this.power * CUE.pullBack);
    this.#updateGuides();
  }

  #roll(dt) {
    let remaining = dt;
    while (remaining > 0) {
      this.#physicsStep(Math.min(PHYSICS.step, remaining));
      remaining -= PHYSICS.step;
    }
    for (const ball of this.balls) ball.mesh.position.set(ball.x, BALL.radius, ball.z);
    if (this.balls.every((ball) => !ball.active || (ball.vx === 0 && ball.vz === 0))) this.#finishShot();
  }

  #physicsStep(dt) {
    const maxX = TABLE.length / 2 - BALL.radius;
    const maxZ = TABLE.width / 2 - BALL.radius;
    for (const ball of this.balls) {
      if (!ball.active) continue;
      const speed = Math.hypot(ball.vx, ball.vz);
      if (speed === 0) continue;
      ball.x += ball.vx * dt;
      ball.z += ball.vz * dt;
      ball.mesh.rotateOnWorldAxis(new THREE.Vector3(ball.vz / speed, 0, -ball.vx / speed), (speed * dt) / BALL.radius);
      const slowed = speed - (PHYSICS.rollDeceleration + PHYSICS.drag * speed) * dt;
      if (slowed <= PHYSICS.stopSpeed) { ball.vx = 0; ball.vz = 0; } else {
        ball.vx *= slowed / speed;
        ball.vz *= slowed / speed;
      }
      if (this.pockets.some((pocket) => Math.hypot(ball.x - pocket.x, ball.z - pocket.z) < pocket.capture)) {
        this.#pot(ball);
        continue;
      }
      if (Math.abs(ball.x) > maxX) { ball.x = Math.sign(ball.x) * maxX; ball.vx *= -PHYSICS.cushionBounce; }
      if (Math.abs(ball.z) > maxZ) { ball.z = Math.sign(ball.z) * maxZ; ball.vz *= -PHYSICS.cushionBounce; }
    }
    this.#collideBalls();
  }

  #collideBalls() {
    const live = this.balls.filter((ball) => ball.active);
    const diameter = BALL.radius * 2;
    for (let i = 0; i < live.length; i++) {
      for (let j = i + 1; j < live.length; j++) {
        const a = live[i];
        const b = live[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const distance = Math.hypot(dx, dz);
        if (distance === 0 || distance >= diameter) continue;
        // The cue ball is always first in the list, so `a` is the cue ball in any cue-ball contact
        if (a === this.cueBall && this.shot.firstHit === null) this.shot.firstHit = b.number;
        const nx = dx / distance;
        const nz = dz / distance;
        const overlap = (diameter - distance) / 2;
        a.x -= nx * overlap; a.z -= nz * overlap;
        b.x += nx * overlap; b.z += nz * overlap;
        const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        if (closing <= 0) continue;
        const impulse = (closing * (1 + BALL.restitution)) / 2;
        a.vx -= impulse * nx; a.vz -= impulse * nz;
        b.vx += impulse * nx; b.vz += impulse * nz;
      }
    }
  }

  #pot(ball) {
    ball.vx = 0;
    ball.vz = 0;
    ball.active = false;
    ball.mesh.visible = false;
    if (ball === this.cueBall) this.shot.scratched = true;
    else this.shot.potted.push(ball.number);
  }

  // ---------- 8-ball rules ----------

  #ballsLeft(who) {
    const group = this.groups[who];
    return this.balls.filter((ball) => ball.active && groupOf(ball.number) === group).length;
  }

  /** The balls `who` may legally hit first: any coloured ball on an open table, otherwise their own, then the 8. */
  #legalTargets(who) {
    const group = this.groups[who];
    const live = this.balls.filter((ball) => ball.active && ball !== this.cueBall);
    if (group === null) return live.filter((ball) => ball.number !== EIGHT);
    const own = live.filter((ball) => groupOf(ball.number) === group);
    return own.length > 0 ? own : live.filter((ball) => ball.number === EIGHT);
  }

  #finishShot() {
    const shooter = this.turn;
    const opponent = OTHER[shooter];
    const { firstHit, potted, scratched, legalNumbers, hadClearedGroup } = this.shot;
    const name = shooter === 'player' ? 'Jij' : 'Menno';

    const hitWrongBall = firstHit !== null && !legalNumbers.includes(firstHit);
    const isFoul = scratched || firstHit === null || hitWrongBall;
    const foulText = scratched ? 'de witte ging erin'
      : firstHit === null ? 'geen bal geraakt'
        : `eerst bal ${firstHit} geraakt, en die mocht niet als eerste`;

    if (potted.includes(EIGHT)) {
      if (this.isBreak) {
        this.#rackBalls();
        this.#say('De zwarte 8 viel bij de afstoot. De ballen staan opnieuw op, je stoot nog een keer af.');
        this.#beginTurn('player', false);
        return;
      }
      const isLegalWin = hadClearedGroup && !isFoul;
      const reason = isLegalWin ? 'De zwarte 8 zit erin.'
        : hadClearedGroup ? `De 8 ging erin met een fout (${foulText}).`
          : 'De zwarte 8 ging er te vroeg in.';
      this.#end(isLegalWin ? shooter : opponent, reason);
      return;
    }

    const groupBefore = this.groups[shooter];
    let keepsTurn = false;
    let story = '';
    if (isFoul) {
      story = `Fout van ${shooter === 'player' ? 'jou' : 'Menno'}: ${foulText}.`;
    } else if (this.isBreak) {
      keepsTurn = potted.length > 0;
      story = keepsTurn ? `${name} pot bij de afstoot. De tafel is nog open.` : 'Niets gepot bij de afstoot.';
    } else if (groupBefore === null && potted.length > 0) {
      const group = groupOf(potted[0]);
      this.groups[shooter] = group;
      this.groups[opponent] = OTHER[group];
      this.#announceGroups();
      keepsTurn = true;
      story = shooter === 'player'
        ? `Bal ${potted[0]} zit erin: jij speelt de ${GROUP_NAMES[group]} ballen.`
        : `Menno pot bal ${potted[0]} en speelt de ${GROUP_NAMES[group]} ballen. Jij hebt de ${GROUP_NAMES[OTHER[group]]}.`;
    } else if (groupBefore !== null && potted.some((number) => groupOf(number) === groupBefore)) {
      keepsTurn = true;
      story = `${name} pot een ${GROUP_NAMES[groupBefore]} bal.`;
    } else {
      story = potted.length > 0 ? `${name} pot alleen een bal van de ander.` : `${name} pot niets.`;
    }

    if (shooter === 'player') {
      const own = potted.filter((number) => groupOf(number) === this.groups.player).length;
      if (own > 0 && !isFoul) this.onPot(own);
    }
    this.isBreak = false;
    this.#say(story);
    this.#beginTurn(keepsTurn ? shooter : opponent, isFoul);
  }

  /** Hands the table to `who`. After a foul they get ball in hand and may put the cue ball anywhere. */
  #beginTurn(who, hasBallInHand) {
    this.turn = who;
    if (!this.cueBall.active) this.#respotCueBall();
    this.#showInfo();
    if (who === 'menno') {
      if (hasBallInHand) this.#mennoPlacesCueBall();
      this.state = 'thinking';
      this.thinkSeconds = MENNO.thinkSeconds;
      this.#say(`${this.message.textContent} Menno is aan de beurt.`);
      return;
    }
    if (hasBallInHand) {
      this.state = 'placing';
      this.#say(`${this.message.textContent} Klik op de tafel om de witte neer te leggen.`);
      return;
    }
    this.state = 'aim';
    this.cue.visible = true;
    this.#aimAtNearestLegalBall();
    const target = this.#legalTargets('player')[0]?.number === EIGHT && this.groups.player !== null ? ' Nu de zwarte 8.' : '';
    this.#say(`${this.message.textContent} Jij bent aan de beurt.${target}`);
  }

  #aimAtNearestLegalBall() {
    const cue = this.cueBall;
    const targets = this.#legalTargets('player');
    if (targets.length === 0) return;
    const nearest = targets.reduce((best, ball) =>
      (Math.hypot(ball.x - cue.x, ball.z - cue.z) < Math.hypot(best.x - cue.x, best.z - cue.z) ? ball : best));
    this.aim = Math.atan2(nearest.z - cue.z, nearest.x - cue.x);
  }

  #end(winner, reason) {
    this.state = 'over';
    this.cue.visible = false;
    this.#hideGuides();
    this.#showInfo();
    this.backButton.hidden = false;
    if (winner === 'player') {
      this.#say(`${reason} Je hebt Menno verslagen in ${this.shots} stoten. Opdracht 1 voltooid.`);
      this.#showBanner('Gewonnen!', 'Je hebt Menno verslagen', 'win');
      this.#throwConfetti();
      this.onComplete();
    } else {
      this.#say(`${reason} Menno wint dit potje. Met Opnieuw opzetten krijg je revanche.`);
      this.#showBanner('Verloren', 'Menno wint dit potje', 'lose');
    }
  }

  // ---------- Menno ----------

  #mennoThinks(dt) {
    this.thinkSeconds -= dt;
    if (this.thinkSeconds > 0) return;
    const plan = this.#mennoPlan();
    this.#strike(plan.angle, plan.speed);
  }

  /** True when no ball other than the ignored ones lies in the way between two points. */
  #isPathClear(fromX, fromZ, toX, toZ, ignored) {
    const dx = toX - fromX;
    const dz = toZ - fromZ;
    const lengthSquared = dx * dx + dz * dz;
    return this.balls.every((ball) => {
      if (!ball.active || ignored.includes(ball)) return true;
      const along = Math.max(0, Math.min(1, ((ball.x - fromX) * dx + (ball.z - fromZ) * dz) / lengthSquared));
      return Math.hypot(ball.x - (fromX + dx * along), ball.z - (fromZ + dz * along)) > BALL.radius * 2;
    });
  }

  /** Every way Menno could pot a legal ball: which ball, which pocket, and where the cue ball must strike it. */
  #mennoOptions() {
    const options = [];
    for (const ball of this.#legalTargets('menno')) {
      for (const pocket of this.pockets) {
        const toPocket = Math.hypot(pocket.x - ball.x, pocket.z - ball.z);
        const ux = (pocket.x - ball.x) / toPocket;
        const uz = (pocket.z - ball.z) / toPocket;
        if (!this.#isPathClear(ball.x, ball.z, pocket.x, pocket.z, [ball, this.cueBall])) continue;
        options.push({ ball, ux, uz, toPocket, ghostX: ball.x - ux * BALL.radius * 2, ghostZ: ball.z - uz * BALL.radius * 2 });
      }
    }
    return options;
  }

  /** Picks the easiest pot, with a human amount of aiming error. With nothing on, he just plays at his nearest ball. */
  #mennoPlan() {
    const cue = this.cueBall;
    let best = null;
    for (const option of this.#mennoOptions()) {
      const aimX = option.ghostX - cue.x;
      const aimZ = option.ghostZ - cue.z;
      const toGhost = Math.hypot(aimX, aimZ);
      if (toGhost < 0.01) continue;
      const cut = Math.acos(Math.max(-1, Math.min(1, (aimX * option.ux + aimZ * option.uz) / toGhost)));
      if (cut > MENNO.maxCut) continue;
      if (!this.#isPathClear(cue.x, cue.z, option.ghostX, option.ghostZ, [cue, option.ball])) continue;
      const difficulty = cut * 1.5 + toGhost * 0.3 + option.toPocket * 0.5;
      if (best && difficulty >= best.difficulty) continue;
      const speed = (1.2 + toGhost * 0.9 + option.toPocket * 1.8) / Math.max(Math.cos(cut), 0.4);
      best = { difficulty, angle: Math.atan2(aimZ, aimX), speed: Math.max(1.5, Math.min(6.5, speed)) };
    }
    const error = Math.random() < MENNO.bigMissChance ? MENNO.bigMissError : MENNO.aimError;
    const wobble = (Math.random() * 2 - 1) * error;
    if (best) return { angle: best.angle + wobble, speed: best.speed };

    const targets = this.#legalTargets('menno');
    const nearest = targets.reduce((closest, ball) =>
      (Math.hypot(ball.x - cue.x, ball.z - cue.z) < Math.hypot(closest.x - cue.x, closest.z - cue.z) ? ball : closest));
    return { angle: Math.atan2(nearest.z - cue.z, nearest.x - cue.x) + wobble, speed: 3 };
  }

  /** With ball in hand Menno lines the cue ball up straight behind his easiest pot. */
  #mennoPlacesCueBall() {
    const options = this.#mennoOptions().sort((a, b) => a.toPocket - b.toPocket);
    for (const option of options) {
      const x = option.ball.x - option.ux * MENNO.handDistance;
      const z = option.ball.z - option.uz * MENNO.handDistance;
      if (!this.#isFreeSpot(x, z)) continue;
      this.#setCueBall(x, z);
      return;
    }
    this.#respotCueBall();
  }

  // ---------- aiming guides ----------

  #updateGuides() {
    const { x, z } = this.cueBall;
    const dirX = Math.cos(this.aim);
    const dirZ = Math.sin(this.aim);
    const ballHit = this.#firstBallOnPath(x, z, dirX, dirZ);
    const cushion = this.#cushionOnPath(x, z, dirX, dirZ);

    if (ballHit && ballHit.distance < cushion.distance) {
      const ghostX = x + dirX * ballHit.distance;
      const ghostZ = z + dirZ * ballHit.distance;
      const normalX = (ballHit.ball.x - ghostX) / (BALL.radius * 2);
      const normalZ = (ballHit.ball.z - ghostZ) / (BALL.radius * 2);
      const along = dirX * normalX + dirZ * normalZ;
      const tangentX = dirX - normalX * along;
      const tangentZ = dirZ - normalZ * along;
      const tangentLength = Math.hypot(tangentX, tangentZ);
      const isLegal = this.#legalTargets('player').includes(ballHit.ball);
      this.aimLine.set(x, z, ghostX, ghostZ, false);
      this.ghost.visible = true;
      this.ghost.position.set(ghostX, BALL.radius, ghostZ);
      // Red arrow: hitting this ball first would be a foul
      this.objectArrow.setColor(isLegal ? GUIDE.legal : GUIDE.illegal);
      this.objectArrow.set(ballHit.ball.x, ballHit.ball.z,
        ballHit.ball.x + normalX * GUIDE.objectLength * along, ballHit.ball.z + normalZ * GUIDE.objectLength * along);
      if (tangentLength > 0.08) {
        this.deflectArrow.set(ghostX, ghostZ,
          ghostX + (tangentX / tangentLength) * GUIDE.deflectLength, ghostZ + (tangentZ / tangentLength) * GUIDE.deflectLength);
      } else this.deflectArrow.hide();
      return;
    }

    const hitX = x + dirX * cushion.distance;
    const hitZ = z + dirZ * cushion.distance;
    const bounceX = cushion.flipsX ? -dirX : dirX;
    const bounceZ = cushion.flipsX ? dirZ : -dirZ;
    this.aimLine.set(x, z, hitX, hitZ, false);
    this.deflectArrow.set(hitX, hitZ, hitX + bounceX * GUIDE.bounceLength, hitZ + bounceZ * GUIDE.bounceLength);
    this.objectArrow.hide();
    this.ghost.visible = false;
  }

  #firstBallOnPath(x, z, dirX, dirZ) {
    let first = null;
    const reach = BALL.radius * 2;
    for (const ball of this.balls) {
      if (!ball.active || ball === this.cueBall) continue;
      const toX = ball.x - x;
      const toZ = ball.z - z;
      const along = toX * dirX + toZ * dirZ;
      if (along <= 0) continue;
      const offsetSquared = toX * toX + toZ * toZ - along * along;
      if (offsetSquared >= reach * reach) continue;
      const distance = along - Math.sqrt(reach * reach - offsetSquared);
      if (!first || distance < first.distance) first = { ball, distance };
    }
    return first;
  }

  #cushionOnPath(x, z, dirX, dirZ) {
    const maxX = TABLE.length / 2 - BALL.radius;
    const maxZ = TABLE.width / 2 - BALL.radius;
    const toX = dirX === 0 ? Infinity : ((dirX > 0 ? maxX : -maxX) - x) / dirX;
    const toZ = dirZ === 0 ? Infinity : ((dirZ > 0 ? maxZ : -maxZ) - z) / dirZ;
    return toX < toZ ? { distance: toX, flipsX: true } : { distance: toZ, flipsX: false };
  }

  #hideGuides() {
    this.aimLine.hide();
    this.objectArrow.hide();
    this.deflectArrow.hide();
    this.ghost.visible = false;
  }

  // ---------- camera and text ----------

  #updateCamera(dt) {
    const blend = Math.min(1, VIEW.glide * dt);
    const goal = new THREE.Vector3();
    const look = new THREE.Vector3();
    const watchesFromAbove = this.isTopView || this.turn === 'menno' || this.state === 'placing' || this.state === 'over';
    if (watchesFromAbove) {
      goal.set(0, VIEW.topHeight, 0.01);
      look.set(0, 0, 0);
    } else if (this.state === 'aim') {
      const dirX = Math.cos(this.aim);
      const dirZ = Math.sin(this.aim);
      goal.set(this.cueBall.x - dirX * VIEW.behindCue, VIEW.eyeHeight, this.cueBall.z - dirZ * VIEW.behindCue);
      look.set(this.cueBall.x + dirX * VIEW.lookAhead, 0, this.cueBall.z + dirZ * VIEW.lookAhead);
    } else {
      // While your own shot rolls you stay where you stood and watch the table
      goal.copy(this.camera.position);
      look.set(0, 0, 0);
    }
    this.camera.position.lerp(goal, blend);
    this.lookTarget.lerp(look, blend);
    this.camera.up.set(0, 1, 0);
    if (Math.abs(this.camera.position.x - this.lookTarget.x) < 0.2 && Math.abs(this.camera.position.z - this.lookTarget.z) < 0.2) {
      this.camera.up.set(0, 0, -1);
    }
    this.camera.lookAt(this.lookTarget);
  }

  #resize() {
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (width === 0 || height === 0) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  #say(text) { this.message.textContent = text.trim(); }

  /** Shows large on screen which balls are yours, the moment the table stops being open. */
  #announceGroups() {
    const isSolid = this.groups.player === 'solid';
    this.#showBanner(
      `Jij hebt de ${GROUP_NAMES[this.groups.player]} ballen`,
      isSolid ? 'Bal 1 tot en met 7. Menno speelt de halve.' : 'Bal 9 tot en met 15. Menno speelt de hele.',
      'info',
    );
  }

  #showBanner(title, subtitle, tone) {
    this.banner.querySelector('strong').textContent = title;
    this.banner.querySelector('span').textContent = subtitle;
    this.banner.dataset.tone = tone;
    this.banner.classList.add('visible');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => this.banner.classList.remove('visible'), BANNER_MILLISECONDS);
  }

  /** A short burst of paper confetti over the table for a win. */
  #throwConfetti() {
    const pieces = Array.from({ length: CONFETTI.pieces }, (_, i) => {
      const piece = document.createElement('i');
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.background = CONFETTI.colors[i % CONFETTI.colors.length];
      piece.style.animationDelay = `${Math.random() * 0.8}s`;
      piece.style.animationDuration = `${2.2 + Math.random() * 1.6}s`;
      return piece;
    });
    this.confetti.replaceChildren(...pieces);
    setTimeout(() => this.confetti.replaceChildren(), CONFETTI.clearAfterMilliseconds);
  }

  #showInfo() {
    if (this.groups.player === null) {
      this.info.textContent = 'Tafel open: wie na de afstoot het eerst een bal pot, krijgt die soort';
      return;
    }
    const line = (who, label) => {
      const left = this.#ballsLeft(who);
      return `${label}: ${GROUP_NAMES[this.groups[who]]} ballen, ${left > 0 ? `nog ${left}` : 'nu de zwarte 8'}`;
    };
    this.info.textContent = `${line('player', 'Jij')} · ${line('menno', 'Menno')}`;
  }
}
