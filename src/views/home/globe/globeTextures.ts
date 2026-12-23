import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

/**
 * Rich royal-sapphire deep-space gradient backdrop matching the reference globe aesthetic.
 */
export function createSpaceBackdropTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  const grad = ctx.createRadialGradient(256, 256, 18, 256, 256, 368);
  grad.addColorStop(0.0, '#104a99');
  grad.addColorStop(0.32, '#0a3375');
  grad.addColorStop(0.68, '#051f4d');
  grad.addColorStop(1.0, '#031231');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Crisp sharp pinhole star sprite for crisp sparkling deep-space starfields.
 */
export function createStarSpriteTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(64, 64);
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.14, 'rgba(240, 249, 255, 0.96)');
  grad.addColorStop(0.32, 'rgba(186, 230, 253, 0.28)');
  grad.addColorStop(0.65, 'rgba(56, 189, 248, 0.04)');
  grad.addColorStop(1.0, 'rgba(56, 189, 248, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Tight, luminous cyan-turquoise atmospheric corona glow radiating closely around the Earth limb.
 */
export function createEarthCoronaTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  const grad = ctx.createRadialGradient(256, 256, 152, 256, 256, 256);
  grad.addColorStop(0.0, 'rgba(34, 211, 238, 0.0)');
  grad.addColorStop(0.24, 'rgba(56, 224, 255, 0.56)');
  grad.addColorStop(0.38, 'rgba(34, 211, 238, 0.36)');
  grad.addColorStop(0.64, 'rgba(14, 165, 233, 0.12)');
  grad.addColorStop(1.0, 'rgba(14, 165, 233, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Real-world major metropolitan light corridors: [lat, lon, spreadDeg, dotCount, intensity]
 * Carefully calibrated so night-side city lights appear as ultra-delicate sparkling 1px pinholes,
 * NEVER large blobby circles or squares covering continents.
 */
const NIGHT_METRO_CORRIDORS: Array<[number, number, number, number, number]> = [
  // North America East / Midwest / Sunbelt / West / Mexico
  [40.7, -74.0, 2.4, 28, 1.0],
  [42.3, -71.1, 1.6, 14, 0.85],
  [39.5, -75.5, 1.8, 16, 0.9],
  [38.9, -77.0, 1.7, 16, 0.9],
  [33.7, -84.4, 2.2, 16, 0.8],
  [27.8, -81.4, 2.4, 18, 0.8],
  [29.8, -95.4, 2.0, 16, 0.85],
  [32.8, -96.8, 2.2, 18, 0.85],
  [41.8, -87.7, 2.6, 22, 0.95],
  [42.3, -83.1, 2.0, 14, 0.8],
  [43.7, -79.4, 1.8, 14, 0.8],
  [45.5, -73.6, 1.4, 10, 0.7],
  [34.1, -118.2, 2.2, 22, 0.95],
  [37.7, -122.4, 1.8, 15, 0.85],
  [33.4, -112.1, 1.6, 10, 0.75],
  [47.6, -122.3, 1.5, 10, 0.75],
  [39.7, -105.0, 1.6, 9, 0.7],
  [19.4, -99.1, 2.0, 18, 0.9],
  [20.7, -103.3, 1.5, 10, 0.7],
  [25.7, -100.3, 1.4, 9, 0.7],
  // South America
  [-23.5, -46.6, 2.2, 20, 0.9],
  [-22.9, -43.2, 1.5, 12, 0.8],
  [-34.6, -58.4, 1.8, 14, 0.8],
  [-33.4, -70.6, 1.3, 8, 0.7],
  [4.7, -74.1, 1.4, 9, 0.7],
  [-12.0, -77.0, 1.2, 8, 0.65],
  [10.5, -66.9, 1.2, 8, 0.65],
  // Europe (delicate web along corridors, never a white wash)
  [51.5, -0.1, 2.2, 20, 0.95],
  [53.4, -2.2, 1.6, 12, 0.75],
  [48.9, 2.3, 2.0, 18, 0.9],
  [51.2, 4.5, 1.8, 18, 0.9],
  [51.4, 7.2, 2.0, 20, 0.9],
  [52.5, 13.4, 1.8, 14, 0.8],
  [48.1, 11.6, 1.8, 12, 0.75],
  [45.5, 9.2, 2.0, 18, 0.9],
  [41.9, 12.5, 1.6, 12, 0.8],
  [40.4, -3.7, 1.6, 12, 0.75],
  [41.4, 2.2, 1.4, 10, 0.75],
  [52.2, 21.0, 2.0, 12, 0.7],
  [55.8, 37.6, 2.4, 18, 0.85],
  [59.9, 30.3, 1.5, 10, 0.7],
  [41.0, 29.0, 1.7, 12, 0.8],
  [59.3, 18.1, 1.4, 8, 0.65],
  // Africa & Middle East
  [30.0, 31.2, 1.5, 16, 0.95],
  [27.2, 31.8, 2.2, 10, 0.65], // Nile valley ribbon
  [33.6, -7.6, 1.6, 9, 0.7],
  [36.7, 3.1, 1.4, 8, 0.65],
  [6.5, 3.4, 1.7, 12, 0.85],
  [5.6, -0.2, 1.1, 7, 0.65],
  [-1.3, 36.8, 1.2, 7, 0.65],
  [-26.2, 28.0, 1.8, 12, 0.8],
  [25.2, 55.3, 1.5, 12, 0.85],
  [24.7, 46.7, 1.8, 11, 0.75],
  [32.1, 34.8, 1.2, 10, 0.8],
  [35.7, 51.4, 1.7, 12, 0.75],
  // Asia & Oceania
  [28.6, 77.2, 2.6, 22, 0.95],
  [19.1, 72.9, 2.0, 16, 0.9],
  [12.9, 77.6, 1.9, 14, 0.8],
  [22.6, 88.4, 2.0, 16, 0.85],
  [24.9, 67.0, 1.6, 11, 0.75],
  [13.8, 100.5, 1.6, 12, 0.8],
  [10.8, 106.7, 1.4, 9, 0.7],
  [1.4, 103.8, 1.1, 9, 0.8],
  [-6.2, 106.8, 1.8, 14, 0.85],
  [14.6, 121.0, 1.3, 10, 0.8],
  [22.5, 114.1, 2.0, 22, 1.0],
  [31.2, 121.5, 2.6, 26, 1.0],
  [39.9, 116.4, 2.5, 22, 0.95],
  [30.6, 104.1, 2.0, 14, 0.75],
  [37.6, 127.0, 1.5, 14, 0.9],
  [35.7, 139.7, 1.6, 22, 1.0],
  [34.7, 135.5, 1.3, 14, 0.9],
  [25.0, 121.5, 1.1, 9, 0.8],
  [-33.9, 151.2, 1.2, 9, 0.75],
  [-37.8, 145.0, 1.1, 8, 0.7],
  [21.3, -157.8, 0.6, 5, 0.85], // Hawaii pinprick on Pacific night side
];

/**
 * High-resolution 2048x1024 pinpoint city-lights mask.
 * Uses strictly sub-pixel / 1px–1.8px circular sparkles so coastlines stay razor-sharp.
 */
export function createNightLightsTexture(): THREE.CanvasTexture {
  const W = 2048;
  const H = 1024;
  const [canvas, ctx] = createCanvas(W, H);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, W, H);

  let seed = 42069;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const gauss = () => (rand() + rand() + rand()) / 3 - 0.5;

  const drawPinpoint = (px: number, py: number, radius: number, alpha: number) => {
    const a = Math.max(0.08, Math.min(1, alpha));
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 228, 155, ${a.toFixed(3)})`;
    ctx.fill();
  };

  NIGHT_METRO_CORRIDORS.forEach(([lat, lon, spreadDeg, count, intensity]) => {
    const cx = ((lon + 180) / 360) * W;
    const cy = ((90 - lat) / 180) * H;
    const spreadX = (spreadDeg / 360) * W * 1.3;
    const spreadY = (spreadDeg / 180) * H;

    // Subtle tiny metro core glow (max 3.2px radius on 2048w = tiny realistic pinpoint)
    const coreR = Math.max(1.8, 3.0 * intensity);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR);
    g.addColorStop(0.0, `rgba(255, 236, 178, ${(0.82 * intensity).toFixed(2)})`);
    g.addColorStop(0.45, `rgba(251, 191, 36, ${(0.30 * intensity).toFixed(2)})`);
    g.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
    ctx.fill();

    // Organic pinpoint urban scatter
    for (let i = 0; i < count; i++) {
      const px = cx + gauss() * spreadX * 2.1;
      const py = cy + gauss() * spreadY * 1.9;
      const r = 0.55 + rand() * 0.72;
      drawPinpoint(px, py, r, (0.28 + rand() * 0.62) * intensity);
    }

    // Ultra-fine highway-like satellite dots around outer metro fringe
    const fringe = Math.round(count * 0.6);
    for (let i = 0; i < fringe; i++) {
      const px = cx + gauss() * spreadX * 3.8;
      const py = cy + gauss() * spreadY * 3.2;
      drawPinpoint(px, py, 0.48 + rand() * 0.35, (0.14 + rand() * 0.32) * intensity);
    }
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
