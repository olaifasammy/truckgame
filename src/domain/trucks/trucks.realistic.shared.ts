/**
 * Shared helpers for the realistic truck SVGs: color math, gradients, wheels, curtainside trailer.
 */
import { getAnimationStyles } from './trucks.trailers.visuals';

export interface RealisticOpts {
  /** Cab paint color (hex). Anything that isn't a hex falls back to DEFAULT_PAINT. */
  paint?: string;
  /** Trailer body/curtain color (hex). Defaults to a dark shade of the paint. */
  trailerPaint?: string;
  /** Livery stripe color (hex). */
  accent?: string;
  isMoving?: boolean;
  /** Whether the trailer is currently carrying a load (shows cargo on open trailers like flatbed/lowboy). */
  hasCargo?: boolean;
}

export const DEFAULT_PAINT = '#2b4a6f';
export const DEFAULT_ACCENT = '#c9a24f';

export function toRgb(c: string): number[] | null {
  let h = String(c || '').trim().replace('#', '');
  if (!/^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(h)) return null;
  if (h.length === 3) h = h.split('').map(x => x + x).join('');
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
}

function mix(c: string, target: number, t: number, fallback: string): string {
  const rgb = toRgb(c) || toRgb(fallback)!;
  const out = rgb.map(v => Math.round(v + (target - v) * t));
  return '#' + out.map(v => v.toString(16).padStart(2, '0')).join('');
}

export const lighten = (c: string, t: number, fb = DEFAULT_PAINT) => mix(c, 255, t, fb);
export const darken = (c: string, t: number, fb = DEFAULT_PAINT) => mix(c, 0, t, fb);

/** Badge text color that stays readable on the paint (dark text on light paint). */
export function badgeColor(paint: string, light: string): string {
  const rgb = toRgb(paint) || toRgb(DEFAULT_PAINT)!;
  const lum = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
  return lum > 0.62 ? '#222831' : light;
}

let uid = 0;
/** Unique id prefix so several inline SVGs on one page don't share gradient ids. */
export const nextUid = () => `rt${++uid}`;

export interface Palette {
  paint: string;
  accent: string;
  trailerPaint: string;
  cabTop: string;
  cabMid: string;
  cabHorizon: string;
  cabLow: string;
  cabEdge: string;
  cabDark: string;
  bodyTop: string;
  bodyLow: string;
  strap: string;
  goldTop: string;
  goldLow: string;
}

export function makePalette(opts: RealisticOpts = {}): Palette {
  const paint = toRgb(opts.paint || '') ? opts.paint! : DEFAULT_PAINT;
  const accent = toRgb(opts.accent || '') ? opts.accent! : DEFAULT_ACCENT;
  const trailerPaint = toRgb(opts.trailerPaint || '') ? opts.trailerPaint! : darken(paint, 0.22);
  return {
    paint,
    accent,
    trailerPaint,
    cabTop: lighten(paint, 0.36),
    cabMid: paint,
    cabHorizon: darken(paint, 0.16),
    cabLow: darken(paint, 0.62),
    cabEdge: lighten(paint, 0.58),
    cabDark: darken(paint, 0.38),
    bodyTop: lighten(trailerPaint, 0.16),
    bodyLow: darken(trailerPaint, 0.48),
    strap: darken(trailerPaint, 0.68),
    goldTop: lighten(accent, 0.32, DEFAULT_ACCENT),
    goldLow: darken(accent, 0.38, DEFAULT_ACCENT),
  };
}

export const svgHead = (vbW: number, moving: boolean, maxH = 85) =>
  `<svg viewBox="0 0 ${vbW} 280" class="truck-blueprint" style="width:100%; height:100%; max-height:${maxH}px;" fill="none" xmlns="http://www.w3.org/2000/svg">\n  ${moving ? getAnimationStyles() : ''}`;

function wheelHandHoles(count: number, r: number): string {
  const items: string[] = [];
  for (let i = 0; i < count; i++) {
    const deg = (360 / count) * i;
    items.push(`<ellipse cx="0" cy="${-r}" rx="2.2" ry="3.4" transform="rotate(${deg})" fill="#11151b" stroke="#475569" stroke-width="0.45"/>`);
  }
  return items.join('');
}

function wheelLugs(count: number, r: number): string {
  const items: string[] = [];
  for (let i = 0; i < count; i++) {
    const rad = (Math.PI * 2 * i) / count;
    const x = (Math.cos(rad) * r).toFixed(2);
    const y = (Math.sin(rad) * r).toFixed(2);
    items.push(`<circle cx="${x}" cy="${y}" r="1.45" fill="#e2e8f0" stroke="#334155" stroke-width="0.45"/>`);
  }
  return items.join('');
}

function tireTreadNotches(count: number): string {
  const items: string[] = [];
  for (let i = 0; i < count; i++) {
    const deg = (360 / count) * i;
    items.push(`<line x1="0" y1="-31" x2="0" y2="-28.6" transform="rotate(${deg})" stroke="#26292e" stroke-width="1.3"/>`);
  }
  return items.join('');
}

/** Gradients + distinct Steer & Drive Alcoa wheel symbols. Put inside <defs>. */
export function baseDefs(u: string, P: Palette): string {
  const treads = tireTreadNotches(28);
  const holes = wheelHandHoles(10, 14.2);
  const lugs = wheelLugs(10, 10.6);

  return `
    <!-- Clear-coat 5-stop metallic automotive paint -->
    <linearGradient id="${u}cab" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${P.cabTop}"/>
      <stop offset=".2" stop-color="${lighten(P.paint, 0.14)}"/>
      <stop offset=".48" stop-color="${P.cabMid}"/>
      <stop offset=".55" stop-color="${P.cabHorizon}"/>
      <stop offset=".85" stop-color="${P.cabDark}"/>
      <stop offset="1" stop-color="${P.cabLow}"/>
    </linearGradient>
    <linearGradient id="${u}sheen" x1="0" y1="0" x2="1" y2="0.6">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.24"/>
      <stop offset=".45" stop-color="#ffffff" stop-opacity="0.06"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
    <!-- Photorealistic tinted automotive cabin glass -->
    <linearGradient id="${u}glass" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#9ad0f5"/>
      <stop offset=".32" stop-color="#3a6b90"/>
      <stop offset=".7" stop-color="#14283a"/>
      <stop offset="1" stop-color="#09131c"/>
    </linearGradient>
    <!-- Horizon-split polished chrome (vertical reflection) -->
    <linearGradient id="${u}chrome" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f8fafc"/>
      <stop offset=".38" stop-color="#cfd8e3"/>
      <stop offset=".5" stop-color="#333c47"/>
      <stop offset=".68" stop-color="#a6b1bd"/>
      <stop offset="1" stop-color="#47505a"/>
    </linearGradient>
    <!-- Horizon-split polished chrome (horizontal cylindrical reflection) -->
    <linearGradient id="${u}chromeH" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#3e4650"/>
      <stop offset=".28" stop-color="#e9eef3"/>
      <stop offset=".48" stop-color="#ffffff"/>
      <stop offset=".62" stop-color="#626c77"/>
      <stop offset="1" stop-color="#2e353d"/>
    </linearGradient>
    <linearGradient id="${u}steel" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#8b95a1"/>
      <stop offset=".45" stop-color="#4a535e"/>
      <stop offset="1" stop-color="#242930"/>
    </linearGradient>
    <linearGradient id="${u}body" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${P.bodyTop}"/>
      <stop offset=".52" stop-color="${P.trailerPaint}"/>
      <stop offset="1" stop-color="${P.bodyLow}"/>
    </linearGradient>
    <linearGradient id="${u}gold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${P.goldTop}"/>
      <stop offset=".5" stop-color="${P.accent}"/>
      <stop offset="1" stop-color="${P.goldLow}"/>
    </linearGradient>
    <radialGradient id="${u}rim" cx=".38" cy=".32" r=".78">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset=".45" stop-color="#c3ccd6"/>
      <stop offset=".78" stop-color="#7c8591"/>
      <stop offset="1" stop-color="#3a4149"/>
    </radialGradient>
    <radialGradient id="${u}dishRim" cx=".42" cy=".38" r=".75">
      <stop offset="0" stop-color="#262c34"/>
      <stop offset=".55" stop-color="#68727d"/>
      <stop offset=".85" stop-color="#d5dde5"/>
      <stop offset="1" stop-color="#4b535c"/>
    </radialGradient>
    <radialGradient id="${u}tireG" cx=".5" cy=".42" r=".55">
      <stop offset="0" stop-color="#24272c"/>
      <stop offset=".7" stop-color="#131518"/>
      <stop offset="1" stop-color="#090a0c"/>
    </radialGradient>
    <filter id="${u}blur"><feGaussianBlur stdDeviation="5.5"/></filter>

    <!-- STEER WHEEL (convex Alcoa aluminum rim + domed hubcap) -->
    <g id="${u}w">
      <circle r="31" fill="url(#${u}tireG)"/>
      <g>${treads}</g>
      <circle r="30.4" fill="none" stroke="#2c3036" stroke-width="1.2"/>
      <circle r="24.5" fill="none" stroke="#1e2126" stroke-width="1.2"/>
      <circle r="22" fill="none" stroke="#2a2f37" stroke-width="0.8" stroke-dasharray="6 4"/>
      <circle r="18.2" fill="#0d1014"/>
      <circle r="17.6" fill="url(#${u}rim)" stroke="#e2e8f0" stroke-width="0.6"/>
      <circle r="14.2" fill="none" stroke="#475569" stroke-width="0.5"/>
      ${holes}
      <circle r="9.4" fill="url(#${u}rim)" stroke="#64748b" stroke-width="0.7"/>
      <circle r="5.5" fill="#94a3b8" stroke="#e2e8f0" stroke-width="0.5"/>
      <circle r="2.2" fill="#334155"/>
      ${lugs}
    </g>

    <!-- DUAL DRIVE / TRAILER WHEEL (deep-dish concave rim + heavy hub + brake drum hint) -->
    <g id="${u}wd">
      <circle r="31" fill="url(#${u}tireG)"/>
      <g>${treads}</g>
      <circle r="30.4" fill="none" stroke="#2c3036" stroke-width="1.2"/>
      <circle r="24.5" fill="none" stroke="#1d2025" stroke-width="1.2"/>
      <circle r="22" fill="none" stroke="#282d34" stroke-width="0.8" stroke-dasharray="5 5"/>
      <circle r="18.2" fill="#0c0f13"/>
      <circle r="17.6" fill="url(#${u}dishRim)" stroke="#cbd5e1" stroke-width="0.6"/>
      <!-- Brake drum / rotor hint behind holes -->
      <circle r="15.2" fill="none" stroke="#4b5563" stroke-width="2" stroke-dasharray="2 3" opacity="0.55"/>
      ${holes}
      <circle r="9.2" fill="#1e242b" stroke="#64748b" stroke-width="0.8"/>
      <circle r="6.8" fill="url(#${u}rim)" stroke="#475569" stroke-width="0.7"/>
      <circle r="3.4" fill="#272e36"/>
      ${lugs}
    </g>`;
}

export type WheelKind = 'steer' | 'drive';

export function spinWheel(
  u: string,
  x: number,
  moving: boolean,
  y = 219,
  kind: WheelKind = 'steer',
  scale = 1
): string {
  const sym = kind === 'drive' ? `${u}wd` : `${u}w`;
  const sAttr = scale !== 1 ? ` scale(${scale})` : '';
  return moving
    ? `<g transform="translate(${x},${y})${sAttr}"><g style="animation: spinWheel 0.48s linear infinite; transform-origin: 0px 0px;"><use href="#${sym}"/></g></g>`
    : `<use href="#${sym}" transform="translate(${x},${y})${sAttr}"/>`;
}

/** Realistic ground ambient shadow + crisp tire contact shadows along y=250. */
export function groundShadow(u: string, xStart: number, xEnd: number, wheelXs: number[]): string {
  const w = Math.max(80, xEnd - xStart);
  const cx = xStart + w / 2;
  const contacts = wheelXs
    .map(x => `<ellipse cx="${x}" cy="250.5" rx="22" ry="3.2" fill="#000" opacity=".72"/>`)
    .join('');
  return `
    <ellipse cx="${cx}" cy="252" rx="${w / 2}" ry="7.5" fill="#000" opacity=".42" filter="url(#${u}blur)"/>
    ${contacts}`;
}

/** Wheel well + dual/tridem wheels + sculpted fender lip + rubber mudflap for one rear axle group. */
export function axleGroup(
  u: string,
  xs: number[],
  moving: boolean,
  opts: { cy?: number; flap?: boolean; color?: string; scale?: number; kind?: WheelKind } = {}
): string {
  const cy = opts.cy ?? 219;
  const scale = opts.scale ?? 1;
  const kind = opts.kind ?? 'drive';
  const color = opts.color ?? '#171b21';
  const rOuter = Math.round(38 * scale);
  const rLip = Math.round(41 * scale);
  const rInner = Math.round(34 * scale);
  const xa = xs[0];
  const xb = xs[xs.length - 1];

  const well = `<path d="M${xa - rOuter},${cy + 5} L${xa - rOuter},${cy} A${rOuter},${rOuter} 0 0 1 ${xa},${cy - rOuter} L${xb},${cy - rOuter} A${rOuter},${rOuter} 0 0 1 ${xb + rOuter},${cy} L${xb + rOuter},${cy + 5} Z" fill="#06080b"/>`;
  const lip = `<path d="M${xa - rLip},${cy + 3} L${xa - rLip},${cy} A${rLip},${rLip} 0 0 1 ${xa},${cy - rLip} L${xb},${cy - rLip} A${rLip},${rLip} 0 0 1 ${xb + rLip},${cy} L${xb + rLip},${cy + 3} L${xb + rInner},${cy + 3} L${xb + rInner},${cy} A${rInner},${rInner} 0 0 0 ${xb},${cy - rInner} L${xa},${cy - rInner} A${rInner},${rInner} 0 0 0 ${xa - rInner},${cy} L${xa - rInner},${cy + 3} Z" fill="${color}" stroke="#3e4651" stroke-width="1.2"/>
  <path d="M${xa - rLip},${cy} A${rLip},${rLip} 0 0 1 ${xa},${cy - rLip} L${xb},${cy - rLip}" fill="none" stroke="#ffffff" stroke-opacity=".18" stroke-width="1.3"/>`;
  // Front quarter-fender mudguard apron sealing lower forward edge of the axle bogie
  const frontApron = `<rect x="${xa - rLip - 1}" y="${cy + 1}" width="${Math.round(8 * scale)}" height="${Math.round(24 * scale)}" rx="1.5" fill="#11151b" stroke="#363d47" stroke-width="0.9"/>
  <rect x="${xa - rLip}" y="${cy + 1}" width="${Math.round(6 * scale)}" height="3" fill="url(#${u}chrome)"/>`;
  // Enclosed lower mudguard valance panel behind hub line connecting rear outer rim down to flap bracket
  const innerBacking = xs.length > 1
    ? `<rect x="${xa + Math.round(20 * scale)}" y="${cy - 4}" width="${xb - xa - Math.round(40 * scale)}" height="${Math.round(18 * scale)}" fill="#0a0d12"/>`
    : '';
  const flap =
    opts.flap === false
      ? ''
      : `<rect x="${xb + rOuter - 1}" y="${cy - 3}" width="6.5" height="${Math.round(33 * scale)}" rx="1.5" fill="#0b0c0e" stroke="#2f3640" stroke-width="0.9"/>
         <rect x="${xb + rOuter}" y="${cy - 3}" width="5" height="3" fill="url(#${u}chrome)"/>
         <rect x="${xb + rOuter + 0.5}" y="${cy + Math.round(24 * scale)}" width="4" height="2" fill="#e2e8f0" opacity="0.5"/>`;

  return `${well}${innerBacking}${xs.map(x => spinWheel(u, x, moving, cy, kind, scale)).join('')}${lip}${frontApron}${flap}`;
}

/** Full-height aerodynamic side skirt panel enclosing under-trailer space down to realistic road clearance. */
export function trailerSkirt(u: string, P: Palette, xa: number, xb: number): string {
  if (xb - xa < 36) return '';
  const w = xb - xa;
  const ribs: string[] = [];
  for (let x = xa + 28; x < xb - 14; x += 48) {
    ribs.push(`<rect x="${x}" y="182" width="1.8" height="34"/>`);
  }
  const markers: string[] = [];
  for (let x = xa + 24; x < xb - 20; x += 96) {
    markers.push(`<circle cx="${x}" cy="221" r="1.8" fill="#ffa21a"/>`);
  }
  return `<g>
  <rect x="${xa}" y="179" width="${w}" height="46" rx="3" fill="${darken(P.trailerPaint, 0.52)}" stroke="#0b0c0e" stroke-opacity=".65"/>
  <rect x="${xa}" y="179" width="${w}" height="4" fill="#ffffff" opacity=".14"/>
  <rect x="${xa + 1}" y="188" width="${w - 2}" height="26" fill="#000" opacity=".12"/>
  <g fill="#000" opacity=".28">${ribs.join('')}</g>
  <rect x="${xa}" y="216" width="${w}" height="2.8" rx="1.4" fill="url(#${u}chrome)"/>
  <rect x="${xa + 1}" y="219" width="${w - 2}" height="7.5" rx="2" fill="#0c0f14" stroke="#262d36" stroke-width="0.8"/>
  ${markers.join('')}
  </g>`;
}

/** Subtle interior cabin silhouettes (seat, steering wheel, dash cowl) clipped to glass area. */
export function cabInteriorSvg(seatX: number, wheelX: number, sillY: number): string {
  return `
    <g opacity="0.52">
      <!-- Air-ride driver seat & headrest -->
      <path d="M${seatX},${sillY} L${seatX + 3},${sillY - 34} Q${seatX + 6},${sillY - 40} ${seatX + 12},${sillY - 39} L${seatX + 14},${sillY - 29} L${seatX + 11},${sillY} Z" fill="#070b10"/>
      <!-- Steering wheel & column -->
      <line x1="${wheelX + 2}" y1="${sillY}" x2="${wheelX - 6}" y2="${sillY - 14}" stroke="#080d14" stroke-width="2.4" stroke-linecap="round"/>
      <ellipse cx="${wheelX - 6}" cy="${sillY - 15}" rx="8.5" ry="2.2" transform="rotate(-24 ${wheelX - 6} ${sillY - 15})" fill="none" stroke="#0c131d" stroke-width="2.2"/>
      <!-- Dashboard cowl -->
      <path d="M${wheelX - 20},${sillY} Q${wheelX - 16},${sillY - 9} ${wheelX - 4},${sillY - 6} L${wheelX + 6},${sillY} Z" fill="#06090e"/>
    </g>`;
}

