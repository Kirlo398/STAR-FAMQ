import * as THREE from 'three';

function finishTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createAsphaltRoadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Deep wet night asphalt base
  const baseGrad = ctx.createLinearGradient(0, 0, canvas.width, 0);
  baseGrad.addColorStop(0, '#141926');
  baseGrad.addColorStop(0.08, '#0c0f17');
  baseGrad.addColorStop(0.5, '#11141e');
  baseGrad.addColorStop(0.92, '#0c0f17');
  baseGrad.addColorStop(1, '#141926');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle asphalt grain + wet specular patches
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    const v = 16 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgba(${v}, ${v + 4}, ${v + 12}, 0.28)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Winter slush & frost streaks near outer curbs and tire grooves
  for (let i = 0; i < 42; i++) {
    const isLeft = i % 2 === 0;
    const x = isLeft ? 20 + Math.random() * 140 : canvas.width - 160 + Math.random() * 140;
    const y = Math.random() * canvas.height;
    const w = 18 + Math.random() * 52;
    const h = 45 + Math.random() * 110;
    const g = ctx.createRadialGradient(x, y, 2, x, y, Math.max(w, h) * 0.6);
    g.addColorStop(0, 'rgba(203, 213, 225, 0.14)');
    g.addColorStop(1, 'rgba(203, 213, 225, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - w, y - h, w * 2, h * 2);
  }

  // Outer ice-cyan / chrome highway edge lines
  ctx.fillStyle = 'rgba(125, 211, 252, 0.78)';
  ctx.fillRect(14, 0, 10, canvas.height);
  ctx.fillRect(canvas.width - 24, 0, 10, canvas.height);

  // 4-lane dividers (3 dashed dividers across 1024px)
  ctx.fillStyle = 'rgba(226, 232, 240, 0.56)';
  for (let lane = 1; lane <= 3; lane++) {
    const lx = (canvas.width / 4) * lane - 4;
    if (lane === 2) {
      // Center subtle double frost-amber line like GTA highways
      ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
      for (let y = 24; y < canvas.height; y += 128) {
        ctx.fillRect(lx - 7, y, 5, 74);
        ctx.fillRect(lx + 4, y, 5, 74);
      }
      ctx.fillStyle = 'rgba(226, 232, 240, 0.56)';
    } else {
      for (let y = 24; y < canvas.height; y += 128) {
        ctx.fillRect(lx, y, 8, 72);
      }
    }
  }

  const tex = finishTexture(canvas, maxAnisotropy, 1, 6);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createSnowGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#182235';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 480; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 8 + Math.random() * 34;
    const grad = ctx.createRadialGradient(x, y, 1, x, y, r);
    grad.addColorStop(0, 'rgba(226, 232, 240, 0.22)');
    grad.addColorStop(1, 'rgba(226, 232, 240, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = finishTexture(canvas, maxAnisotropy, 8, 18);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createStarFamqHoodTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Matte obsidian carbon weave base
  ctx.fillStyle = '#090a0f';
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
  for (let y = 0; y < 512; y += 8) {
    for (let x = (y % 16 === 0 ? 0 : 4); x < 512; x += 8) {
      ctx.fillRect(x, y, 3, 3);
    }
  }

  // Twin chrome-ice racing stripes
  ctx.fillStyle = 'rgba(125, 211, 252, 0.16)';
  ctx.fillRect(114, 0, 10, 512);
  ctx.fillRect(388, 0, 10, 512);

  // Subtle 4-point star emblem in upper hood
  ctx.save();
  ctx.translate(256, 152);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const rad = i % 2 === 0 ? 64 : 18;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const starGrad = ctx.createLinearGradient(0, -64, 0, 64);
  starGrad.addColorStop(0, '#ffffff');
  starGrad.addColorStop(0.5, '#cbd5e1');
  starGrad.addColorStop(1, '#7dd3fc');
  ctx.fillStyle = starGrad;
  ctx.fill();
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // Crisp bold STAR FAMQ wordmark (high contrast for chase cam visibility)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.shadowColor = 'rgba(56, 189, 248, 0.8)';
  ctx.shadowBlur = 18;
  ctx.font = '900 84px "Manrope", "Arial Black", sans-serif';
  const textGrad = ctx.createLinearGradient(0, 235, 0, 345);
  textGrad.addColorStop(0, '#ffffff');
  textGrad.addColorStop(0.55, '#e4e4e7');
  textGrad.addColorStop(1, '#7dd3fc');
  ctx.fillStyle = textGrad;
  ctx.fillText('STAR', 256, 282);

  ctx.font = '800 68px "Manrope", "Arial Black", sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('FAMQ', 256, 362);

  ctx.shadowBlur = 0;
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText('LOS SANTOS // ЗИМА 2026', 256, 434);

  return finishTexture(canvas, maxAnisotropy);
}

export function createStarFamqRoofSpoilerTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#07080c';
  ctx.fillRect(0, 0, 1024, 256);

  ctx.strokeStyle = 'rgba(125, 211, 252, 0.72)';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 1004, 236);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(56, 189, 248, 0.9)';
  ctx.shadowBlur = 22;
  ctx.font = '900 132px "Manrope", "Arial Black", sans-serif';
  const g = ctx.createLinearGradient(0, 40, 0, 215);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.5, '#e2e8f0');
  g.addColorStop(1, '#7dd3fc');
  ctx.fillStyle = g;
  ctx.fillText('STAR FAMQ', 512, 130);

  return finishTexture(canvas, maxAnisotropy);
}

export function createCarbonFiberTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0c0e14';
  ctx.fillRect(0, 0, 256, 256);

  const cell = 8;
  for (let y = 0; y < 256; y += cell) {
    for (let x = 0; x < 256; x += cell) {
      const diag = ((x + y) / cell) % 2 === 0;
      ctx.fillStyle = diag ? '#1a1e29' : '#10131b';
      ctx.fillRect(x, y, cell - 1, cell - 1);
      if (diag) {
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(x, y, cell - 1, 2);
      }
    }
  }

  return finishTexture(canvas, maxAnisotropy, 4, 4);
}

export function createStarFamqPlateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#08090f';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 176);

  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 26px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('BMW M5 F90 · LS', 256, 44);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 76px "JetBrains Mono", monospace';
  ctx.fillText('STAR FAMQ', 256, 132);

  return finishTexture(canvas, maxAnisotropy);
}

export function createLspdDoorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, 512, 30);
  ctx.fillRect(0, 226, 512, 30);

  ctx.fillStyle = '#0f172a';
  ctx.font = '900 108px "Manrope", "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LSPD', 256, 118);

  ctx.fillStyle = '#1d4ed8';
  ctx.font = '700 30px "JetBrains Mono", monospace';
  ctx.fillText('OBEY & SURVIVE', 256, 194);

  return finishTexture(canvas, maxAnisotropy);
}

export function createBuildingFacadeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#070911';
  ctx.fillRect(0, 0, 256, 512);

  const cols = 8;
  const rows = 24;
  const padX = 8;
  const padY = 6;
  const cellW = canvas.width / cols;
  const cellH = canvas.height / rows;

  for (let r = 1; r < rows - 1; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = Math.random();
      if (lit < 0.36) {
        ctx.fillStyle =
          lit < 0.14
            ? 'rgba(125, 211, 252, 0.72)'
            : lit < 0.24
              ? 'rgba(192, 132, 252, 0.64)'
              : 'rgba(241, 245, 249, 0.58)';
      } else {
        ctx.fillStyle = 'rgba(30, 41, 59, 0.35)';
      }
      ctx.fillRect(c * cellW + padX * 0.5, r * cellH + padY * 0.5, cellW - padX, cellH - padY);
    }
  }

  return finishTexture(canvas, maxAnisotropy);
}

export function createCashBadgeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 14;
  ctx.strokeRect(12, 12, 232, 232);

  ctx.fillStyle = '#6ee7b7';
  ctx.font = '900 148px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('$', 128, 134);

  return finishTexture(canvas, maxAnisotropy);
}

export function createSoftGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const g = ctx.createRadialGradient(128, 128, 4, 128, 128, 126);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.35, 'rgba(255, 255, 255, 0.55)');
  g.addColorStop(0.7, 'rgba(255, 255, 255, 0.14)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
