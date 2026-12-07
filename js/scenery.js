// Everything beyond the garden that makes the world feel like a place when seen at eye level:
// a sky dome with stars and clouds, distant hills and trees, and grass blades around the house.
import * as THREE from 'three';
import { blob, cylinder, rect } from './helpers.js';

const SKY = { radius: 320, stars: 520, starRadius: 300 };
const CLOUDS = { count: 13, nearest: 70, furthest: 190, lowest: 38, highest: 62, driftPerSecond: 0.7 };
const HILLS = { count: 24, nearest: 85, furthest: 125 };
const FAR_TREES = { count: 46, nearest: 24, furthest: 62 };
const GRASS = { blades: 16000, bladesOnPhones: 7000, area: rect(-16, -16, 28, 30), bladeHeight: 0.17, bladeRadius: 0.022 };
const FOG = { near: 45, far: 210 };
const GROUND_Y = -0.02;
const WHITE = new THREE.Color(0xffffff);

const between = (low, high) => low + Math.random() * (high - low);
const isIn = (area, x, z) => x > area.x0 && x < area.x1 && z > area.z0 && z < area.z1;

/** `keepClear` are rectangles (house, pond, path) where no grass blades may stand. Phones get fewer blades. */
export function buildScenery(scene, keepClear, isPhone) {
  scene.fog = new THREE.Fog(0xffffff, FOG.near, FOG.far);
  const dome = buildDome(scene);
  const stars = buildStars(scene);
  const clouds = buildClouds(scene);
  buildHills(scene);
  buildFarTrees(scene);
  buildGrassBlades(scene, keepClear, isPhone ? GRASS.bladesOnPhones : GRASS.blades);
  const horizon = new THREE.Color();

  return {
    /**
     * Call every frame. `top` is the sky colour overhead, `night` runs from 0 (day) to 1 (night),
     * and the dome is kept centred on the camera so its edge can never be reached.
     */
    update({ top, night, cameraPosition, dt }) {
      horizon.copy(top).lerp(WHITE, THREE.MathUtils.lerp(0.55, 0.12, night));
      dome.material.uniforms.top.value.copy(top);
      dome.material.uniforms.horizon.value.copy(horizon);
      dome.position.copy(cameraPosition);
      stars.position.copy(cameraPosition);
      stars.material.opacity = night;
      scene.fog.color.copy(horizon);
      scene.background.copy(horizon);
      clouds.material.color.copy(WHITE).lerp(horizon, 0.3).multiplyScalar(1 - night * 0.72);
      for (const cloud of clouds.children) {
        cloud.position.x += CLOUDS.driftPerSecond * dt;
        if (cloud.position.x > CLOUDS.furthest) cloud.position.x = -CLOUDS.furthest;
      }
    },
  };
}

function buildDome(scene) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() } },
    vertexShader: 'varying float height; void main() { height = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 top; uniform vec3 horizon; varying float height;
      void main() {
        vec3 color = mix(horizon, top, pow(clamp(height, 0.0, 1.0), 0.55));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(SKY.radius, 32, 16), material);
  dome.renderOrder = -2;
  scene.add(dome);
  return dome;
}

function buildStars(scene) {
  const spots = [];
  while (spots.length < SKY.stars * 3) {
    const direction = new THREE.Vector3().randomDirection();
    if (direction.y > 0.08) spots.push(...direction.multiplyScalar(SKY.starRadius).toArray());
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  const material = new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const stars = new THREE.Points(geometry, material);
  stars.renderOrder = -1;
  scene.add(stars);
  return stars;
}

/** Flat puffs high up. They share one unlit material, tinted every frame to match the time of day. */
function buildClouds(scene) {
  const clouds = new THREE.Group();
  clouds.material = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, transparent: true, opacity: 0.93 });
  const puff = new THREE.SphereGeometry(1, 12, 8);
  for (let i = 0; i < CLOUDS.count; i++) {
    const cloud = new THREE.Group();
    const angle = (i / CLOUDS.count) * Math.PI * 2 + between(-0.2, 0.2);
    const distance = between(CLOUDS.nearest, CLOUDS.furthest);
    cloud.position.set(Math.sin(angle) * distance, between(CLOUDS.lowest, CLOUDS.highest), Math.cos(angle) * distance);
    const size = between(6, 13);
    for (let part = 0; part < 5; part++) {
      const mesh = new THREE.Mesh(puff, clouds.material);
      mesh.position.set((part - 2) * size * 0.55 + between(-1, 1), between(-0.6, 0.8), between(-2, 2));
      mesh.scale.set(size * between(0.5, 0.8), size * between(0.22, 0.34), size * between(0.4, 0.6));
      cloud.add(mesh);
    }
    clouds.add(cloud);
  }
  scene.add(clouds);
  return clouds;
}

function buildHills(scene) {
  const greens = [0x4f7f45, 0x5a8a4c, 0x46733f];
  for (let i = 0; i < HILLS.count; i++) {
    const angle = (i / HILLS.count) * Math.PI * 2 + between(-0.1, 0.1);
    const distance = between(HILLS.nearest, HILLS.furthest);
    const size = between(16, 30);
    const hill = blob(scene, 6 + Math.sin(angle) * distance, -2, 6 + Math.cos(angle) * distance, size, size * between(0.28, 0.5), size, greens[i % greens.length]);
    hill.castShadow = false;
  }
}

function buildFarTrees(scene) {
  const greens = [0x3f8a45, 0x4c9a4e, 0x357a3d];
  for (let i = 0; i < FAR_TREES.count; i++) {
    const angle = between(0, Math.PI * 2);
    const distance = between(FAR_TREES.nearest, FAR_TREES.furthest);
    const x = 6 + Math.sin(angle) * distance;
    const z = 6 + Math.cos(angle) * distance;
    const size = between(1, 1.9);
    for (const part of [
      cylinder(scene, x, z, 0.16 * size, GROUND_Y, 1.6 * size, 0x7a5636),
      blob(scene, x, 2.2 * size, z, 1.05 * size, 1.0 * size, 1.05 * size, greens[i % 3]),
      blob(scene, x + 0.4 * size, 2.9 * size, z - 0.2 * size, 0.7 * size, 0.6 * size, 0.7 * size, greens[(i + 1) % 3]),
    ]) part.castShadow = false;
  }
}

/** Thousands of little blades in one draw call. They only stand where nothing else does. */
function buildGrassBlades(scene, keepClear, count) {
  const blade = new THREE.ConeGeometry(GRASS.bladeRadius, GRASS.bladeHeight, 3);
  blade.translate(0, GRASS.bladeHeight / 2, 0);
  const blades = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ roughness: 1 }), count);
  const place = new THREE.Object3D();
  const color = new THREE.Color();
  let planted = 0;
  while (planted < count) {
    const x = between(GRASS.area.x0, GRASS.area.x1);
    const z = between(GRASS.area.z0, GRASS.area.z1);
    if (keepClear.some((area) => isIn(area, x, z))) continue;
    place.position.set(x, GROUND_Y, z);
    place.rotation.set(between(-0.25, 0.25), between(0, Math.PI), between(-0.25, 0.25));
    place.scale.set(1, between(0.5, 1.5), 1);
    place.updateMatrix();
    blades.setMatrixAt(planted, place.matrix);
    blades.setColorAt(planted, color.setRGB(between(0.1, 0.2), between(0.3, 0.46), between(0.06, 0.13)));
    planted++;
  }
  blades.receiveShadow = true;
  scene.add(blades);
}
