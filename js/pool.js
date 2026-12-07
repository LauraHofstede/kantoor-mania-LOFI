import * as THREE from 'three';
import { COLORS } from './config.js';
import { slab, sphere, material } from './helpers.js';

const TABLE = { width: 1.3, length: 2.6, rail: 0.12, top: 0.8 };
const BALL_RADIUS = 0.048;
const POCKET_RADIUS = 0.1;
const SHOT_SPEED = 4.2;
const FRICTION = 0.9;
const STOP_SPEED = 0.04;
const CUSHION_BOUNCE = 0.8;
const BALL_COLORS = [0xf2c21b, 0x2046c9, 0xd42a1e, 0x6a2fa0, 0xf07a1a, 0x1f8a4c, 0x7a1f1f, 0x111111, 0xf2c21b, 0x2046c9];

/** Pool table with simple 2D ball physics in table-local coordinates (x across, z along). */
export class PoolTable {
  constructor(parent, centerX, centerZ) {
    this.group = new THREE.Group();
    this.group.position.set(centerX, 0, centerZ);
    parent.add(this.group);
    this.balls = [];
    this.#buildTable();
    this.rack();
  }

  get footprint() {
    const hw = TABLE.width / 2 + TABLE.rail;
    const hl = TABLE.length / 2 + TABLE.rail;
    const { x, z } = this.group.position;
    return { x0: x - hw, z0: z - hl, x1: x + hw, z1: z + hl };
  }

  get isMoving() {
    return this.balls.some((b) => b.active && (b.vx !== 0 || b.vz !== 0));
  }

  get ballsLeft() {
    return this.balls.filter((b) => b.active && !b.isCue).length;
  }

  rack() {
    for (const ball of this.balls) this.group.remove(ball.mesh);
    this.balls = [this.#addBall(0, TABLE.length / 4, COLORS.white, true)];
    let index = 0;
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i <= row; i++) {
        const x = (i - row / 2) * BALL_RADIUS * 2.05;
        const z = -TABLE.length / 4 - row * BALL_RADIUS * 1.8;
        this.#addBall(x, z, BALL_COLORS[index++ % BALL_COLORS.length], false);
      }
    }
  }

  /** Strikes the cue ball towards the nearest ball. Returns false while balls are still rolling. */
  shoot() {
    if (this.isMoving) return false;
    if (this.ballsLeft === 0) this.rack();
    const cue = this.balls[0];
    const targets = this.balls.filter((b) => b.active && !b.isCue);
    const target = targets.reduce((best, b) =>
      (Math.hypot(b.x - cue.x, b.z - cue.z) < Math.hypot(best.x - cue.x, best.z - cue.z) ? b : best));
    const angle = Math.atan2(target.z - cue.z, target.x - cue.x) + (Math.random() - 0.5) * 0.08;
    cue.vx = Math.cos(angle) * SHOT_SPEED;
    cue.vz = Math.sin(angle) * SHOT_SPEED;
    return true;
  }

  /** Advances the simulation and returns how many balls were potted during this frame. */
  update(dt) {
    if (!this.isMoving) return 0;
    let potted = 0;
    const steps = 4;
    for (let i = 0; i < steps; i++) potted += this.#step(dt / steps);
    for (const ball of this.balls) ball.mesh.position.set(ball.x, TABLE.top + BALL_RADIUS, ball.z);
    return potted;
  }

  #step(dt) {
    let potted = 0;
    const maxX = TABLE.width / 2 - BALL_RADIUS;
    const maxZ = TABLE.length / 2 - BALL_RADIUS;
    const drag = Math.exp(-FRICTION * dt);
    for (const ball of this.balls) {
      if (!ball.active) continue;
      ball.x += ball.vx * dt;
      ball.z += ball.vz * dt;
      ball.vx *= drag;
      ball.vz *= drag;
      if (Math.hypot(ball.vx, ball.vz) < STOP_SPEED) { ball.vx = 0; ball.vz = 0; }
      if (this.#inPocket(ball)) { potted += this.#pot(ball); continue; }
      if (Math.abs(ball.x) > maxX) { ball.x = Math.sign(ball.x) * maxX; ball.vx *= -CUSHION_BOUNCE; }
      if (Math.abs(ball.z) > maxZ) { ball.z = Math.sign(ball.z) * maxZ; ball.vz *= -CUSHION_BOUNCE; }
    }
    this.#collideBalls();
    return potted;
  }

  #inPocket(ball) {
    const hw = TABLE.width / 2;
    const hl = TABLE.length / 2;
    return [-hl, 0, hl].some((pz) => [-hw, hw].some((px) =>
      Math.hypot(ball.x - px, ball.z - pz) < POCKET_RADIUS));
  }

  #pot(ball) {
    ball.vx = 0;
    ball.vz = 0;
    if (ball.isCue) {
      ball.x = 0;
      ball.z = TABLE.length / 4;
      return 0;
    }
    ball.active = false;
    ball.mesh.visible = false;
    return 1;
  }

  #collideBalls() {
    const live = this.balls.filter((b) => b.active);
    for (let i = 0; i < live.length; i++) {
      for (let j = i + 1; j < live.length; j++) {
        const a = live[i];
        const b = live[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const distance = Math.hypot(dx, dz);
        if (distance === 0 || distance >= BALL_RADIUS * 2) continue;
        const nx = dx / distance;
        const nz = dz / distance;
        const overlap = BALL_RADIUS * 2 - distance;
        a.x -= nx * overlap / 2; a.z -= nz * overlap / 2;
        b.x += nx * overlap / 2; b.z += nz * overlap / 2;
        const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        if (closing <= 0) continue;
        a.vx -= closing * nx; a.vz -= closing * nz;
        b.vx += closing * nx; b.vz += closing * nz;
      }
    }
  }

  #addBall(x, z, color, isCue) {
    const mesh = sphere(this.group, x, TABLE.top + BALL_RADIUS, z, BALL_RADIUS, color, { roughness: 0.25 });
    const ball = { mesh, x, z, vx: 0, vz: 0, isCue, active: true };
    this.balls.push(ball);
    return ball;
  }

  #buildTable() {
    const g = this.group;
    const hw = TABLE.width / 2;
    const hl = TABLE.length / 2;
    const outerW = hw + TABLE.rail;
    const outerL = hl + TABLE.rail;
    slab(g, -outerW, -outerL, outerW, outerL, 0.5, TABLE.top - 0.02, COLORS.poolWood);
    slab(g, -hw, -hl, hw, hl, TABLE.top - 0.02, TABLE.top, COLORS.poolCloth, { roughness: 1 });
    const railTop = TABLE.top + 0.06;
    slab(g, -outerW, -outerL, outerW, -hl, TABLE.top - 0.02, railTop, COLORS.poolWood);
    slab(g, -outerW, hl, outerW, outerL, TABLE.top - 0.02, railTop, COLORS.poolWood);
    slab(g, -outerW, -hl, -hw, hl, TABLE.top - 0.02, railTop, COLORS.poolWood);
    slab(g, hw, -hl, outerW, hl, TABLE.top - 0.02, railTop, COLORS.poolWood);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const x = sx * (outerW - 0.2);
        const z = sz * (outerL - 0.25);
        slab(g, x - 0.1, z - 0.1, x + 0.1, z + 0.1, 0, 0.5, COLORS.poolWood);
      }
    }
    const pocketGeometry = new THREE.CircleGeometry(POCKET_RADIUS * 0.75, 16);
    for (const pz of [-hl, 0, hl]) {
      for (const px of [-hw, hw]) {
        const pocket = new THREE.Mesh(pocketGeometry, material(COLORS.black));
        pocket.rotation.x = -Math.PI / 2;
        pocket.position.set(px, TABLE.top + 0.002, pz);
        g.add(pocket);
      }
    }
    this.glow = new THREE.PointLight(0x2a6bff, 2.5, 4, 2);
    this.glow.position.set(0, 0.25, 0);
    g.add(this.glow);
  }
}
