// Surface detail painted on small canvases, so nothing has to be downloaded. All textures tile.
import * as THREE from 'three';

const SIZE = 256;

function painted(paint) {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  paint(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

const shade = (base, spread) => Math.round(base + (Math.random() - 0.5) * spread);

/** Lawn seen from above: darker and lighter blades over a green base. */
export const grassTexture = () => painted((ctx) => {
  ctx.fillStyle = '#4f8537';
  ctx.fillRect(0, 0, SIZE, SIZE);
  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * SIZE;
    const y = Math.random() * SIZE;
    ctx.strokeStyle = `rgb(${shade(70, 44)}, ${shade(128, 56)}, ${shade(48, 34)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 4, y - 2 - Math.random() * 5);
    ctx.stroke();
  }
});

/** Grey speckle of a carpet. Light, so the material colour still decides the tint. */
export const carpetTexture = () => painted((ctx) => {
  const image = ctx.createImageData(SIZE, SIZE);
  for (let i = 0; i < image.data.length; i += 4) {
    const value = shade(226, 46);
    image.data.set([value, value, value, 255], i);
  }
  ctx.putImageData(image, 0, 0);
});

/** Floor tiles, four to a texture, with grout lines and a little variation per tile. */
export const tileTexture = () => painted((ctx) => {
  const tile = SIZE / 2;
  for (let row = 0; row < 2; row++) {
    for (let column = 0; column < 2; column++) {
      const value = shade(232, 18);
      ctx.fillStyle = `rgb(${value}, ${value}, ${value})`;
      ctx.fillRect(column * tile, row * tile, tile, tile);
    }
  }
  ctx.strokeStyle = 'rgb(168, 164, 158)';
  ctx.lineWidth = 3;
  for (let line = 0; line <= 2; line++) {
    ctx.beginPath();
    ctx.moveTo(line * tile, 0);
    ctx.lineTo(line * tile, SIZE);
    ctx.moveTo(0, line * tile);
    ctx.lineTo(SIZE, line * tile);
    ctx.stroke();
  }
});

/** Plastered wall: soft, barely visible blotches. */
export const plasterTexture = () => painted((ctx) => {
  ctx.fillStyle = 'rgb(244, 242, 238)';
  ctx.fillRect(0, 0, SIZE, SIZE);
  for (let i = 0; i < 260; i++) {
    const value = shade(238, 22);
    ctx.fillStyle = `rgba(${value}, ${value}, ${value}, 0.35)`;
    ctx.beginPath();
    ctx.arc(Math.random() * SIZE, Math.random() * SIZE, 4 + Math.random() * 18, 0, Math.PI * 2);
    ctx.fill();
  }
});

/** Gives one mesh its own tiled copy of `texture`: `tilesX` by `tilesZ` repeats across its top face. */
export function tile(mesh, texture, tilesX, tilesZ, color = 0xffffff) {
  const map = texture.clone();
  map.repeat.set(tilesX, tilesZ);
  map.needsUpdate = true;
  mesh.material = new THREE.MeshStandardMaterial({ color, map, roughness: 0.95 });
}
