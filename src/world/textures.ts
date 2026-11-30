import * as THREE from 'three';

function cfgColor(tex: THREE.CanvasTexture, maxAniso: number, rx = 1, ry = 1): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function cfgData(tex: THREE.CanvasTexture, maxAniso: number, rx = 1, ry = 1): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function createGrassTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#4ADE80';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle mowed lawn bands
  ctx.fillStyle = 'rgba(22, 163, 74, 0.14)';
  ctx.fillRect(0, 0, 128, 256);

  // Organic grass tuft & clover variation
  for (let i = 0; i < 420; i++) {
    const x = (i * 53 + (i % 7) * 19) % 252;
    const y = (i * 97 + (i % 5) * 23) % 252;
    ctx.fillStyle =
      i % 5 === 0
        ? '#16A34A'
        : i % 3 === 0
          ? '#86EFAC'
          : i % 7 === 0
            ? '#34D399'
            : '#22C55E';
    ctx.fillRect(x, y, 3, 7);
    if (i % 19 === 0) {
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(x + 1, y + 1, 3, 3);
    }
  }
  return cfgColor(new THREE.CanvasTexture(c), maxAniso, 28, 28);
}

export function createGrassBumpTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const v = 96 + ((i * 37) % 120);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect((i * 59) % 252, (i * 83) % 252, 3, 5);
  }
  return cfgData(new THREE.CanvasTexture(c), maxAniso, 28, 28);
}

export function createRoadTexture(maxAniso: number, rx = 1, ry = 8): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle tire track darkening in left & right lanes
  ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
  ctx.fillRect(48, 0, 44, 256);
  ctx.fillRect(164, 0, 44, 256);

  // Asphalt mineral aggregate grain
  for (let i = 0; i < 480; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.12)';
    ctx.fillRect((i * 71) % 253, (i * 43) % 253, 3, 3);
  }

  // Crisp gutter shadow + edge white lines
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(0, 0, 8, 256);
  ctx.fillRect(248, 0, 8, 256);
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(10, 0, 7, 256);
  ctx.fillRect(239, 0, 7, 256);

  // Dashed yellow center divider with double-tone crispness
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(123, 14, 10, 94);
  ctx.fillRect(123, 142, 10, 94);

  return cfgColor(new THREE.CanvasTexture(c), maxAniso, rx, ry);
}

export function createAsphaltBumpTexture(maxAniso: number, rx = 1, ry = 8): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 800; i++) {
    const v = 90 + ((i * 53) % 100);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect((i * 73) % 254, (i * 37) % 254, 2, 2);
  }
  return cfgData(new THREE.CanvasTexture(c), maxAniso, rx, ry);
}

export function createSidewalkTexture(maxAniso: number, rx = 1, ry = 1): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle tile-to-tile tone variation
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      const shade = ((x / 64 + y / 64) % 2 === 0) ? 'rgba(255,255,255,0.22)' : 'rgba(148,163,184,0.14)';
      ctx.fillStyle = shade;
      ctx.fillRect(x, y, 64, 64);
    }
  }

  for (let i = 0; i < 200; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(15,23,42,0.04)' : 'rgba(255,255,255,0.12)';
    ctx.fillRect((i * 61) % 252, (i * 89) % 252, 3, 3);
  }

  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 4;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  return cfgColor(new THREE.CanvasTexture(c), maxAniso, rx, ry);
}

export function createCrosswalkTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#F8FAFC';
  for (let x = 14; x < 244; x += 44) {
    ctx.fillRect(x, 12, 26, 232);
    ctx.fillStyle = 'rgba(51,65,85,0.08)';
    ctx.fillRect(x + 4, 80, 18, 96);
    ctx.fillStyle = '#F8FAFC';
  }
  return cfgColor(new THREE.CanvasTexture(c), maxAniso, 1, 1);
}

export function createRoofTileTexture(hex: string, maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, 256, 256);

  // Scalloped / overlapping architectural shingle rows
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
    ctx.fillRect(0, y + 27, 256, 5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.fillRect(0, y, 256, 3);
    const offset = (y / 32) % 2 === 0 ? 0 : 16;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    for (let x = offset; x < 256; x += 32) {
      ctx.fillRect(x, y, 3, 28);
    }
  }
  return cfgColor(new THREE.CanvasTexture(c), maxAniso, 3, 3);
}

export function createRoofTileBumpTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#A0A0A0';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = '#404040';
    ctx.fillRect(0, y + 27, 256, 5);
    ctx.fillStyle = '#D8D8D8';
    ctx.fillRect(0, y, 256, 4);
    const offset = (y / 32) % 2 === 0 ? 0 : 16;
    ctx.fillStyle = '#585858';
    for (let x = offset; x < 256; x += 32) {
      ctx.fillRect(x, y, 3, 28);
    }
  }
  return cfgData(new THREE.CanvasTexture(c), maxAniso, 3, 3);
}

export function createCorrugatedMetalTexture(hex: string, maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = x % 32 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.18)';
    ctx.fillRect(x, 0, 8, 256);
  }
  // Horizontal seam & rivet dots
  ctx.fillStyle = 'rgba(15,23,42,0.22)';
  ctx.fillRect(0, 126, 256, 4);
  for (let x = 8; x < 256; x += 16) {
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(x, 118, 2, 2);
    ctx.fillRect(x, 134, 2, 2);
  }
  return cfgColor(new THREE.CanvasTexture(c), maxAniso, 2, 1);
}

export function createCorrugatedBumpTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = x % 32 === 0 ? '#E0E0E0' : '#505050';
    ctx.fillRect(x, 0, 8, 256);
    ctx.fillStyle = '#909090';
    ctx.fillRect(x + 8, 0, 8, 256);
  }
  return cfgData(new THREE.CanvasTexture(c), maxAniso, 2, 1);
}

export function createSignTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  fgHex: string,
  accentHex: string,
  maxAniso: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 256);

  // Inner beveled frame & corner rivets
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 492, 236);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, 468, 212);

  ctx.fillStyle = fgHex;
  ctx.font = 'bold 54px "Fredoka", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 118);

  ctx.fillStyle = accentHex;
  ctx.font = 'bold 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subtitle, 256, 184);

  return cfgColor(new THREE.CanvasTexture(c), maxAniso, 1, 1);
}
