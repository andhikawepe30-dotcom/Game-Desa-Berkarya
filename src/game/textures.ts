import * as THREE from 'three';

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Indonesian village grass turf with warm sunlit variations and soft blades.
 */
export function createGrassTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size);

  ctx.fillStyle = '#74bd4b';
  ctx.fillRect(0, 0, size, size);

  // Subtle organic patches
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 8 + rand() * 20;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(143, 211, 86, 0.35)' : 'rgba(90, 163, 53, 0.30)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stylized grass tufts
  for (let i = 0; i < 90; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.strokeStyle = rand() > 0.4 ? '#87d459' : '#58a136';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 3, y - 6);
    ctx.moveTo(x + 2, y);
    ctx.lineTo(x + 4, y - 7);
    ctx.stroke();
  }

  return finalizeColorTexture(canvas, 18, 18, maxAnisotropy);
}

/**
 * Indonesian village interlocking paving block (conblock) texture.
 */
export function createPavingBlockTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size);

  // Mortar base
  ctx.fillStyle = '#7e7971';
  ctx.fillRect(0, 0, size, size);

  const cols = 4;
  const rows = 8;
  const blockW = size / cols;
  const blockH = size / rows;
  const pad = 2.5;

  let seed = 109;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const palette = ['#b8b3aa', '#c4beb3', '#a9a399', '#ccc6bc', '#b69d8b'];

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 1 ? blockW * 0.5 : 0;
    for (let c = -1; c <= cols; c++) {
      const x = c * blockW + offset + pad;
      const y = r * blockH + pad;
      const w = blockW - pad * 2;
      const h = blockH - pad * 2;

      const colorIdx = Math.floor(rand() * palette.length);
      ctx.fillStyle = palette[colorIdx];
      ctx.fillRect(x, y, w, h);

      // Subtle bevel highlight
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(x, y, w, 3);
      ctx.fillStyle = 'rgba(0,0,0,0.10)';
      ctx.fillRect(x, y + h - 3, w, 3);
    }
  }

  return finalizeColorTexture(canvas, 3, 7, maxAnisotropy);
}

/**
 * Terracotta clay roof tile (genteng kampung) pattern.
 */
export function createClayTileTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size);

  ctx.fillStyle = '#c85a32';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 8;
  const tileW = size / cols;
  const tileH = size / rows;

  for (let r = 0; r < rows; r++) {
    const shift = r % 2 === 0 ? 0 : tileW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const x = c * tileW + shift;
      const y = r * tileH;
      ctx.fillStyle = (r + c) % 3 === 0 ? '#d4663c' : '#be512a';
      ctx.fillRect(x + 1, y + 1, tileW - 2, tileH - 3);
      ctx.fillStyle = 'rgba(72, 24, 10, 0.25)';
      ctx.fillRect(x, y + tileH - 3, tileW, 3);
    }
  }

  return finalizeColorTexture(canvas, 3, 2, maxAnisotropy);
}

/**
 * Striped red-and-cream canvas awning (tenda warung) texture.
 */
export function createAwningTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size);

  const stripes = 8;
  const w = size / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#d9483b' : '#fff5e4';
    ctx.fillRect(i * w, 0, w, size);
  }

  return finalizeColorTexture(canvas, 1, 1, maxAnisotropy);
}

/**
 * Warm village wood plank texture.
 */
export function createWoodTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = createCanvas(size);

  ctx.fillStyle = '#8b5a34';
  ctx.fillRect(0, 0, size, size);

  const planks = 4;
  const h = size / planks;
  for (let i = 0; i < planks; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#936038' : '#80512d';
    ctx.fillRect(0, i * h + 1, size, h - 2);
    ctx.fillStyle = 'rgba(40, 20, 8, 0.28)';
    ctx.fillRect(0, (i + 1) * h - 2, size, 2);
  }

  return finalizeColorTexture(canvas, 1, 1, maxAnisotropy);
}

/**
 * Soft radial gradient texture for grounded contact shadows.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = createCanvas(size);

  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(20, 32, 16, 0.65)');
  grad.addColorStop(0.55, 'rgba(20, 32, 16, 0.28)');
  grad.addColorStop(1, 'rgba(20, 32, 16, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
