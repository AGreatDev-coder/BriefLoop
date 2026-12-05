import * as THREE from 'three';

export interface BriefTextureSet {
  map: THREE.CanvasTexture;
  alphaMap: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
  dispose: () => void;
}

/**
 * Generates a small tiling paper-fibre normal map in code (offline, zero external assets).
 */
export function createPaperFibreNormalMap(): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const n1 = Math.sin(x * 0.45 + y * 0.17) * Math.cos(y * 0.52 - x * 0.21);
      const n2 = Math.sin((x * 1.7 + y * 2.3) * 0.35);
      const nx = Math.floor(128 + (n1 * 18 + n2 * 10));
      const ny = Math.floor(128 + (n2 * 18 - n1 * 10));
      data[idx] = Math.max(96, Math.min(160, nx));
      data[idx + 1] = Math.max(96, Math.min(160, ny));
      data[idx + 2] = 248; // +Z normal
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 6);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a tiling roughness map (0.78..0.95) for subtle matte paper fibre variation.
 */
export function createPaperRoughnessMap(): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const n = Math.sin(x * 0.63 + y * 0.29) * Math.cos(y * 0.47 - x * 0.37);
      const grain = Math.sin((x * 3.1 + y * 2.7) * 0.9) * 0.5;
      const val = Math.floor(220 + n * 18 + grain * 12);
      const clamped = Math.max(190, Math.min(250, val));
      data[idx] = clamped;
      data[idx + 1] = clamped;
      data[idx + 2] = clamped;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 7);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Draws the open Brief sheet onto a 2048px CanvasTexture + matching alphaMap
 * so the two Missing punched holes are real see-through cut-outs.
 */
export function createBriefCanvasTextures(contentOpacity = 1): BriefTextureSet {
  const width = 2048;
  const height = 2560;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const alphaCanvas = document.createElement('canvas');
  alphaCanvas.width = width;
  alphaCanvas.height = height;
  const actx = alphaCanvas.getContext('2d')!;

  // Base sand-100 paper
  ctx.fillStyle = '#F3EAD7';
  ctx.fillRect(0, 0, width, height);

  // Subtle warm fibre speckles
  for (let i = 0; i < 4500; i++) {
    const px = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const py = (Math.sin(i * 78.233) * 24634.6345) % 1;
    const x = Math.abs(px) * width;
    const y = Math.abs(py) * height;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(196, 85, 58, 0.04)' : 'rgba(18, 40, 138, 0.035)';
    ctx.fillRect(x, y, 3, 2);
  }

  // Opaque white alpha everywhere initially
  actx.fillStyle = '#FFFFFF';
  actx.fillRect(0, 0, width, height);

  // Safe margin >= 8%
  const padX = Math.round(width * 0.095); // ~195px
  const padY = Math.round(height * 0.095); // ~243px
  const contentW = width - padX * 2;

  ctx.save();
  ctx.globalAlpha = contentOpacity;

  // Header tag
  ctx.fillStyle = '#9C3A22';
  ctx.font = '500 38px "DM Mono", monospace';
  ctx.fillText('BRIEF · E-COMMERCE', padX, padY + 40);

  // Title
  ctx.fillStyle = '#12288A';
  ctx.font = '700 84px "Fraunces", Georgia, serif';
  ctx.fillText('Brief 74% complete', padX, padY + 150);

  // Rule
  ctx.strokeStyle = '#C9B68F';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(padX, padY + 205);
  ctx.lineTo(padX + contentW, padY + 205);
  ctx.stroke();

  // Confirmed section label
  ctx.fillStyle = '#1A3BB8';
  ctx.font = '500 36px "DM Mono", monospace';
  ctx.fillText('CONFIRMED (3)', padX, padY + 285);

  const confirmedLines = [
    {
      title: 'Storefront pages',
      quote: '"4 pages: Home, Shop, About, Contact"',
    },
    {
      title: 'Order flow',
      quote: '"WhatsApp order button"',
    },
    {
      title: 'Content & assets',
      quote: '"Photos by Friday"',
    },
  ];

  let cursorY = padY + 380;
  for (const item of confirmedLines) {
    ctx.fillStyle = '#12288A';
    ctx.font = '600 44px "Instrument Sans", sans-serif';
    ctx.fillText(item.title, padX, cursorY);

    // Cobalt-600 highlighter swipe at 85% opacity behind quote
    ctx.font = '400 42px "Instrument Sans", sans-serif';
    const textMetrics = ctx.measureText(item.quote);
    const swipeW = Math.min(contentW - 20, textMetrics.width + 44);
    ctx.fillStyle = 'rgba(26, 59, 184, 0.85)';
    ctx.fillRect(padX - 8, cursorY + 24, swipeW, 64);

    ctx.fillStyle = '#FAF5E9';
    ctx.fillText(item.quote, padX + 12, cursorY + 70);

    cursorY += 210;
  }

  // Missing section label
  cursorY += 40;
  ctx.fillStyle = '#9C3A22';
  ctx.font = '500 36px "DM Mono", monospace';
  ctx.fillText('MISSING (2)', padX, cursorY);

  const missingLines = [
    { label: 'Budget', hint: 'Approved range & split' },
    { label: 'Launch date', hint: 'Exact calendar date needed' },
  ];

  cursorY += 105;
  for (const m of missingLines) {
    const holeX = padX + 46;
    const holeY = cursorY - 12;
    const holeR = 38;

    // Terracotta-500 ring around hole
    ctx.beginPath();
    ctx.arc(holeX, holeY, holeR + 12, 0, Math.PI * 2);
    ctx.fillStyle = '#C4553A';
    ctx.fill();

    // Real cut-out in alphaMap (#000000 = transparent)
    actx.beginPath();
    actx.arc(holeX, holeY, holeR, 0, Math.PI * 2);
    actx.fillStyle = '#000000';
    actx.fill();

    // Label & hint
    ctx.fillStyle = '#9C3A22';
    ctx.font = '700 46px "Instrument Sans", sans-serif';
    ctx.fillText(m.label, padX + 120, cursorY - 4);

    ctx.fillStyle = '#12288A';
    ctx.font = '400 38px "Instrument Sans", sans-serif';
    ctx.fillText(m.hint, padX + 120, cursorY + 52);

    cursorY += 185;
  }

  ctx.restore();

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const alphaMap = new THREE.CanvasTexture(alphaCanvas);
  alphaMap.anisotropy = 8;
  alphaMap.needsUpdate = true;

  const normalMap = createPaperFibreNormalMap();
  const roughnessMap = createPaperRoughnessMap();

  return {
    map,
    alphaMap,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      alphaMap.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}
