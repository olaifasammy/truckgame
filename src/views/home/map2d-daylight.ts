/**
 * Dynamic Daylight, Cast Shadow, Twilight & Night Practical Lighting Renderer
 * for the 2D Logistics HQ Compound & Surrounding Port City (driven by game simulation time).
 */

import { DaylightState } from '../../domain/simulation/solar';
import {
  CAMPUS_BOTTOM,
  CAMPUS_TOP,
  CityWorldData,
  FUEL_TANKS,
  HW_CENTER_X,
  WORLD_W,
} from './map2d-city-data';

/**
 * Draws moving directional sun cast shadows for HQ compound structures, fuel tanks,
 * and surrounding city buildings in world space.
 */
export function drawDynamicBuildingShadows(
  c: CanvasRenderingContext2D,
  daylight: DaylightState,
  world: CityWorldData
) {
  if (daylight.shadowAlpha <= 0.015) return;

  const isGolden = daylight.goldenFactor > 0.25;
  const col = isGolden
    ? `rgba(26, 20, 44, ${daylight.shadowAlpha.toFixed(3)})`
    : `rgba(11, 20, 38, ${daylight.shadowAlpha.toFixed(3)})`;

  c.save();
  c.fillStyle = col;

  for (const b of world.shadowCasters) {
    const dx = daylight.shadowDirX * b.height * daylight.shadowLengthScale;
    const dy = daylight.shadowDirY * b.height * daylight.shadowLengthScale;

    c.beginPath();
    c.moveTo(b.x, b.y);
    c.lineTo(b.x + b.w, b.y);
    c.lineTo(b.x + b.w + dx, b.y + dy);
    c.lineTo(b.x + b.w + dx, b.y + b.h + dy);
    c.lineTo(b.x + dx, b.y + b.h + dy);
    c.lineTo(b.x, b.y + b.h);
    c.closePath();
    c.fill();
  }

  for (const tk of FUEL_TANKS) {
    const dx = daylight.shadowDirX * 10 * daylight.shadowLengthScale;
    const dy = daylight.shadowDirY * 10 * daylight.shadowLengthScale;
    c.beginPath();
    c.arc(tk.x + dx, tk.y + dy, tk.r * 1.02, 0, Math.PI * 2);
    c.fill();
  }

  c.restore();
}

/**
 * Applies realistic ocean sun/moon shimmer along the coastal water outside the island.
 */
export function drawOceanLightShimmer(
  c: CanvasRenderingContext2D,
  daylight: DaylightState,
  visMinX: number,
  visMinY: number,
  visMaxX: number,
  visMaxY: number,
  nowMs: number
) {
  const isDayGlint = daylight.daylightFactor > 0.15;
  const isMoonGlint = daylight.nightFactor > 0.35;
  if (!isDayGlint && !isMoonGlint) return;

  const w = visMaxX - visMinX;
  const h = visMaxY - visMinY;
  // Glint drifts east -> west matching the sun's apparent sky track
  const focusX = isDayGlint
    ? WORLD_W * 0.45 + Math.cos(daylight.azimuthRad) * 320
    : 140 + Math.sin(nowMs * 0.00012) * 40;
  const focusY = (CAMPUS_TOP + CAMPUS_BOTTOM) * 0.48 - Math.sin(daylight.azimuthRad) * 180;

  c.save();
  const rad = Math.max(260, Math.min(620, w * 0.55));
  const g = c.createRadialGradient(focusX, focusY, 18, focusX, focusY, rad);
  if (isDayGlint) {
    const alpha = 0.12 * daylight.daylightFactor + 0.12 * daylight.goldenFactor;
    const rgb = daylight.goldenFactor > 0.25 ? '255, 204, 138' : '226, 244, 255';
    g.addColorStop(0, `rgba(${rgb}, ${alpha.toFixed(3)})`);
    g.addColorStop(0.55, `rgba(${rgb}, ${(alpha * 0.38).toFixed(3)})`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
  } else {
    const alpha = 0.11 * daylight.nightFactor;
    g.addColorStop(0, `rgba(186, 212, 255, ${alpha.toFixed(3)})`);
    g.addColorStop(0.55, `rgba(120, 162, 232, ${(alpha * 0.34).toFixed(3)})`);
    g.addColorStop(1, 'rgba(120, 162, 232, 0)');
  }
  c.fillStyle = g;
  c.fillRect(visMinX, visMinY, w, h);
  c.restore();
}

/**
 * Applies screen-wide simulation time-of-day atmospheric color grading and draws
 * practical night illumination (floodlights, city streetlights, highway lamps, lit windows).
 */
export function drawCompoundAtmosphereAndLights(
  c: CanvasRenderingContext2D,
  daylight: DaylightState,
  world: CityWorldData,
  transform: { drawScale: number; originX: number; originY: number },
  viewW: number,
  viewH: number,
  visMinY: number,
  visMaxY: number
) {
  const [ar, ag, ab] = daylight.ambientRgb;
  const needsMultiply = ar < 252 || ag < 250 || ab < 245;

  // 1. Physically tinted ambient daylight/dusk/night multiply veil
  if (needsMultiply) {
    c.save();
    c.globalCompositeOperation = 'multiply';
    c.fillStyle = `rgb(${ar}, ${ag}, ${ab})`;
    c.fillRect(0, 0, viewW, viewH);
    c.restore();
  }

  // 2. Directional sunrise / golden hour / blue hour atmospheric scatter gradient
  if (daylight.sunWashAlpha > 0.01) {
    const [wr, wg, wb] = daylight.sunWashRgb;
    const isMorning = daylight.simHour < 12;
    const x0 = isMorning ? viewW * 1.05 : -viewW * 0.05;
    const x1 = isMorning ? viewW * 0.0 : viewW * 1.0;

    c.save();
    c.globalCompositeOperation = 'screen';
    const wash = c.createLinearGradient(x0, viewH * 0.15, x1, viewH * 0.85);
    wash.addColorStop(0, `rgba(${wr}, ${wg}, ${wb}, ${daylight.sunWashAlpha.toFixed(3)})`);
    wash.addColorStop(0.55, `rgba(${wr}, ${wg}, ${wb}, ${(daylight.sunWashAlpha * 0.35).toFixed(3)})`);
    wash.addColorStop(1, `rgba(${wr}, ${wg}, ${wb}, 0)`);
    c.fillStyle = wash;
    c.fillRect(0, 0, viewW, viewH);
    c.restore();
  }

  // 3. Practical Night Lighting (HQ high-mast floodlights, city streetlights, highway lamps, windows)
  const glow = daylight.nightFactor;
  if (glow <= 0.03) return;

  c.save();
  c.translate(transform.originX, transform.originY);
  c.scale(transform.drawScale, transform.drawScale);
  c.globalCompositeOperation = 'screen';

  for (const lamp of world.nightLamps) {
    const g = c.createRadialGradient(lamp.x, lamp.y, 1.5, lamp.x, lamp.y, lamp.r);
    if (lamp.warm) {
      g.addColorStop(0, `rgba(255, 224, 150, ${(0.42 * glow).toFixed(3)})`);
      g.addColorStop(0.35, `rgba(245, 190, 92, ${(0.18 * glow).toFixed(3)})`);
      g.addColorStop(1, 'rgba(245, 170, 60, 0)');
    } else {
      g.addColorStop(0, `rgba(218, 240, 255, ${(0.38 * glow).toFixed(3)})`);
      g.addColorStop(0.35, `rgba(125, 200, 255, ${(0.15 * glow).toFixed(3)})`);
      g.addColorStop(1, 'rgba(90, 170, 255, 0)');
    }
    c.fillStyle = g;
    c.beginPath();
    c.arc(lamp.x, lamp.y, lamp.r, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = lamp.warm
      ? `rgba(255, 244, 206, ${(0.88 * glow).toFixed(3)})`
      : `rgba(232, 248, 255, ${(0.85 * glow).toFixed(3)})`;
    c.beginPath();
    c.arc(lamp.x, lamp.y, 2.2, 0, Math.PI * 2);
    c.fill();
  }

  // East Interstate Highway sodium-amber streetlights (every 120px along median)
  const startY = Math.floor(visMinY / 120) * 120;
  for (let y = startY; y <= visMaxY + 120; y += 120) {
    const hg = c.createRadialGradient(HW_CENTER_X, y, 1, HW_CENTER_X, y, 58);
    hg.addColorStop(0, `rgba(255, 214, 128, ${(0.34 * glow).toFixed(3)})`);
    hg.addColorStop(0.45, `rgba(245, 172, 74, ${(0.12 * glow).toFixed(3)})`);
    hg.addColorStop(1, 'rgba(245, 158, 11, 0)');
    c.fillStyle = hg;
    c.beginPath();
    c.arc(HW_CENTER_X, y, 58, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = `rgba(255, 243, 199, ${(0.82 * glow).toFixed(3)})`;
    c.beginPath();
    c.arc(HW_CENTER_X, y, 1.8, 0, Math.PI * 2);
    c.fill();
  }

  // Illuminated office windows, glass atriums, & showroom bays
  for (const win of world.windowStrips) {
    c.fillStyle = win.cool
      ? `rgba(148, 222, 255, ${(0.36 * glow).toFixed(3)})`
      : `rgba(255, 218, 132, ${(0.52 * glow).toFixed(3)})`;
    c.fillRect(win.x, win.y, win.w, win.h);
  }

  c.restore();
}
