/**
 * Realistic side-view trailers (colorable). Coordinates match the realistic tractors:
 * deck y=176, wheels y=219, trailer starts at x0 (just behind the fifth wheel).
 *
 * Types: curtain, box, reefer, tanker, hazmat, flatbed, lowboy, tipper, container, double_trailer, carrier
 */
import type { Palette } from './trucks.realistic.shared';
import { lighten, darken, axleGroup, trailerSkirt } from './trucks.realistic.shared';

export const REALISTIC_TRAILER_TYPES = [
  'curtain',
  'box',
  'reefer',
  'tanker',
  'hazmat',
  'flatbed',
  'lowboy',
  'tipper',
  'container',
  'double_trailer',
  'carrier',
] as const;
const TRAILER_SET = new Set<string>(REALISTIC_TRAILER_TYPES);
export const hasRealisticTrailer = (t?: string | null) => !!t && TRAILER_SET.has(t);

export interface TrailerLayout {
  x1: number;
  axles: number[];
}

export function trailerLayout(type: string, x0: number): TrailerLayout {
  switch (type) {
    case 'double_trailer': {
      const x1 = x0 + 880;
      return { x1, axles: [x0 + 330, x0 + 376, x1 - 100, x1 - 54] };
    }
    case 'lowboy': {
      const x1 = x0 + 772;
      return { x1, axles: [x1 - 110, x1 - 60, x1 - 10] };
    }
    default: {
      const x1 = x0 + 772;
      return { x1, axles: [x1 - 154, x1 - 104, x1 - 54] };
    }
  }
}

/* ---------- shared pieces ---------- */
function dotConspicuityTape(xStart: number, xEnd: number, y: number): string {
  const segs: string[] = [];
  let alt = true;
  for (let x = xStart; x < xEnd - 12; x += 18) {
    segs.push(`<rect x="${x}" y="${y}" width="11" height="2.4" fill="${alt ? '#dc2626' : '#f1f5f9'}"/>`);
    alt = !alt;
  }
  return `<g opacity="0.88">${segs.join('')}</g>`;
}

function chassisBack(
  u: string,
  P: Palette,
  x0: number,
  x1: number,
  a0: number,
  beam = true,
  skirt = false,
  kingpinX?: number,
  cabRearX?: number
): string {
  const kp = kingpinX ?? x0 + 44;
  // Position landing gear cleanly behind rear tractor drive tires on all wheelbases (including 8x4 tridem)
  const gearX = x0 < 300 ? x0 + 164 : x0 + 150;
  const skirtStart = gearX + 42;
  const guardX = gearX + 42;
  const isCoupled = kingpinX !== undefined;
  const pogoX = cabRearX !== undefined ? Math.max(cabRearX + 10, x0 - 40) : x0 - 34;

  const hoses = isCoupled
    ? `
    <!-- Tractor frame-mounted pogo stick & coiled air/ABS suzie lines -->
    <line x1="${pogoX}" y1="194" x2="${pogoX}" y2="128" stroke="#334155" stroke-width="3" stroke-linecap="round"/>
    <circle cx="${pogoX}" cy="128" r="2.5" fill="#94a3b8"/>
    <path d="M${pogoX},130 Q${(pogoX + x0) / 2},156 ${x0 + 2},138" fill="none" stroke="#ef4444" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M${pogoX},134 Q${(pogoX + x0) / 2},162 ${x0 + 2},142" fill="none" stroke="#3b82f6" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M${pogoX},126 Q${(pogoX + x0) / 2},148 ${x0 + 2},134" fill="none" stroke="#facc15" stroke-width="2" stroke-dasharray="3 2" stroke-linecap="round"/>
    <rect x="${x0 - 2}" y="131" width="6" height="15" rx="1.5" fill="#1e293b" stroke="#64748b" stroke-width="0.8"/>`
    : '';

  const guardW = Math.max(40, a0 - 50 - guardX);
  const stanchions: string[] = [];
  for (let x = guardX + 18; x < guardX + guardW - 10; x += 68) {
    stanchions.push(`<rect x="${x}" y="182" width="3.5" height="32" fill="#2c3440"/>`);
  }
  const underrideGuard = `
  <rect x="${guardX}" y="182" width="${guardW}" height="10" fill="#0d1117" opacity="0.88"/>
  ${stanchions.join('')}
  <rect x="${guardX}" y="191" width="${guardW}" height="4.5" rx="1.5" fill="url(#${u}chrome)" stroke="#334155" stroke-width="0.6"/>
  <rect x="${guardX}" y="206" width="${guardW}" height="4.5" rx="1.5" fill="url(#${u}chrome)" stroke="#334155" stroke-width="0.6"/>
  <circle cx="${guardX + 26}" cy="208" r="1.6" fill="#ffa21a"/>
  <circle cx="${guardX + guardW - 26}" cy="208" r="1.6" fill="#ffa21a"/>`;

  return `
  ${beam ? `<rect x="${x0}" y="176" width="${x1 - x0}" height="15" fill="#12161c"/><rect x="${x0}" y="176" width="${x1 - x0}" height="2" fill="#3a414b"/><rect x="${x0}" y="188" width="${x1 - x0}" height="6" fill="#0a0d12"/>` : ''}
  ${skirt ? trailerSkirt(u, P, skirtStart, a0 - 46) : underrideGuard}

  <!-- Landing-gear upper frame gusset + retracted twin legs with sand-shoes & crank handle -->
  <rect x="${gearX - 8}" y="176" width="38" height="14" rx="1.5" fill="#14181f" stroke="#333c47" stroke-width="0.8"/>
  <rect x="${gearX}" y="182" width="7.5" height="22" rx="1.5" fill="#1e242c" stroke="#4b525a"/>
  <rect x="${gearX + 14}" y="182" width="7.5" height="22" rx="1.5" fill="#1e242c" stroke="#4b525a"/>
  <rect x="${gearX - 3}" y="203" width="13.5" height="3.5" rx="1" fill="#475569"/>
  <rect x="${gearX + 11}" y="203" width="13.5" height="3.5" rx="1" fill="#475569"/>
  <line x1="${gearX + 4}" y1="186" x2="${gearX + 18}" y2="196" stroke="#64748b" stroke-width="1.4"/>
  <circle cx="${gearX + 26}" cy="188" r="2.8" fill="#cbd5e1"/>

  ${hoses}

  <!-- Upper coupler skid plate & steel kingpin seated directly into fifth-wheel jaws -->
  <rect x="${kp - 18}" y="169" width="36" height="5" rx="1.2" fill="url(#${u}chromeH)" stroke="#2b3036"/>
  <rect x="${kp - 3.5}" y="173" width="7" height="6" rx="1" fill="#0f172a" stroke="#64748b"/>`;
}

function wheelsFront(
  u: string,
  axles: number[],
  moving: boolean,
  opts: { cy?: number; scale?: number } = {}
): string {
  const an = axles[axles.length - 1];
  const cy = opts.cy ?? 219;
  const scale = opts.scale ?? 1;
  return `
  <rect x="${an + Math.round(37 * scale)}" y="${cy - 18}" width="7" height="${Math.round(44 * scale)}" rx="2" fill="#0b0c0e" stroke="#2f3640" stroke-width="0.8"/>
  ${axleGroup(u, axles, moving, { flap: false, cy, scale, kind: 'drive' })}`;
}

function lightsAndTail(x0: number, x1: number): string {
  const lights: number[] = [];
  for (let x = x0 + 38; x < x1 - 60; x += 100) lights.push(x);
  return `<g fill="#ffa21a">${lights.map(x => `<circle cx="${x}" cy="171" r="2.5"/>`).join('')}</g>
  <rect x="${x1 - 5}" y="150" width="6" height="18" rx="2" fill="#d6141b"/>
  <!-- Deep Rear ICC Underrun Bumper Bar & Mounting Brackets -->
  <rect x="${x1 - 16}" y="176" width="12" height="38" rx="1.5" fill="#161b22" stroke="#4b5563" stroke-width="0.8"/>
  <rect x="${x1 - 24}" y="208" width="22" height="7" rx="1.5" fill="#1e242c" stroke="#64748b" stroke-width="0.8"/>
  <rect x="${x1 - 22}" y="210" width="9" height="3" fill="#dc2626"/>
  <rect x="${x1 - 13}" y="210" width="9" height="3" fill="#f1f5f9"/>`;
}

/* ---------- curtainside ---------- */
function curtainBody(u: string, P: Palette, x0: number, x1: number): string {
  const w = x1 - x0;
  const pleats: number[] = [];
  for (let x = x0 + 13; x < x1 - 10; x += 17) pleats.push(x);
  const straps: number[] = [];
  for (let x = x0 + 32; x < x1 - 40; x += 64) straps.push(x);
  return `
  <rect x="${x0}" y="30" width="${w}" height="146" rx="3" fill="url(#${u}body)"/>
  <rect x="${x0}" y="30" width="${w}" height="146" rx="3" fill="url(#${u}sheen)"/>
  <g stroke="#ffffff" stroke-opacity=".06" stroke-width="2"><path d="${pleats.map(x => `M${x} 34V172`).join('')}"/></g>
  <g fill="${P.strap}">${straps.map(x => `<rect x="${x}" y="32" width="6" height="140"/>`).join('')}</g>
  <g fill="url(#${u}chrome)">${straps.map(x => `<rect x="${x - 1}" y="96" width="8" height="12" rx="1"/>`).join('')}</g>
  <rect x="${x0}" y="132" width="${w}" height="7" fill="url(#${u}gold)"/>
  <rect x="${x0}" y="143" width="${w}" height="2" fill="${P.goldLow}" opacity=".8"/>
  <rect x="${x0 - 2}" y="24" width="${w + 4}" height="9" rx="3" fill="url(#${u}chrome)"/>
  <rect x="${x0 - 2}" y="166" width="${w + 4}" height="11" rx="2" fill="url(#${u}chrome)"/>
  ${dotConspicuityTape(x0 + 14, x1 - 14, 169)}
  <rect x="${x1 - 6}" y="26" width="8" height="152" rx="2" fill="url(#${u}chromeH)"/>
  <rect x="${x0 - 2}" y="26" width="6" height="152" rx="2" fill="url(#${u}chromeH)"/>`;
}

/* ---------- box (dry van) ---------- */
function boxBody(u: string, P: Palette, xa: number, xb: number): string {
  const w = xb - xa;
  const ribs: number[] = [];
  for (let x = xa + 22; x < xb - 14; x += 34) ribs.push(x);
  return `
  <rect x="${xa}" y="30" width="${w}" height="146" rx="3" fill="url(#${u}body)"/>
  <rect x="${xa}" y="30" width="${w}" height="146" rx="3" fill="url(#${u}sheen)"/>
  <g fill="#ffffff" opacity=".08">${ribs.map(x => `<rect x="${x}" y="34" width="2" height="132"/>`).join('')}</g>
  <rect x="${xa}" y="132" width="${w}" height="7" fill="url(#${u}gold)"/>
  <rect x="${xa}" y="143" width="${w}" height="2" fill="${P.goldLow}" opacity=".8"/>
  <rect x="${xa - 2}" y="26" width="${w + 4}" height="8" rx="3" fill="url(#${u}chrome)"/>
  <rect x="${xa - 2}" y="166" width="${w + 4}" height="11" rx="2" fill="url(#${u}chrome)"/>
  ${dotConspicuityTape(xa + 14, xb - 14, 169)}
  <rect x="${xa - 2}" y="28" width="6" height="150" rx="2" fill="url(#${u}chromeH)"/>
  <rect x="${xb - 6}" y="28" width="8" height="150" rx="2" fill="url(#${u}chromeH)"/>
  <rect x="${xb - 34}" y="44" width="3" height="116" fill="url(#${u}chrome)"/>
  <rect x="${xb - 52}" y="44" width="3" height="116" fill="url(#${u}chrome)"/>
  <rect x="${xb - 36}" y="100" width="7" height="12" rx="1" fill="#2b3036"/>`;
}

function reeferUnit(u: string, x0: number): string {
  return `
  <!-- Thermo King / Carrier Refrigeration Unit -->
  <rect x="${x0 - 18}" y="36" width="18" height="78" rx="3" fill="#dce3ea" stroke="#64748b" stroke-width="1"/>
  <rect x="${x0 - 16}" y="40" width="14" height="28" rx="2" fill="#1e293b" stroke="#64748b" stroke-width="0.7"/>
  <circle cx="${x0 - 9}" cy="54" r="6" fill="#0f172a" stroke="#94a3b8"/>
  <path d="M${x0 - 9},48 L${x0 - 6},54 L${x0 - 9},60 L${x0 - 12},54 Z" fill="#7dd3fc" opacity=".88"/>
  <g stroke="#64748b" stroke-width="1.4"><path d="M${x0 - 15} 76H${x0 - 3}M${x0 - 15} 82H${x0 - 3}M${x0 - 15} 88H${x0 - 3}M${x0 - 15} 94H${x0 - 3}M${x0 - 15} 100H${x0 - 3}"/></g>
  <circle cx="${x0 - 6}" cy="107" r="1.8" fill="#22c55e"/>
  <!-- Under-chassis reefer auxiliary diesel tank -->
  <rect x="${x0 + 96}" y="191" width="52" height="16" rx="6" fill="url(#${u}chrome)" stroke="#334155" stroke-width="0.8"/>`;
}

/* ---------- tanker / hazmat ---------- */
function tankBody(u: string, P: Palette, x0: number, x1: number, hazard: boolean): string {
  const tx0 = x0 + 2;
  const tx1 = x1 - 16;
  const ty0 = 54;
  const ty1 = 170;
  const h = ty1 - ty0;
  const rings: number[] = [];
  for (let x = x0 + 120; x < x1 - 80; x += 130) rings.push(x);
  const saddles = [x0 + 90, x0 + 380, x1 - 150];
  return `
  <defs>
    <linearGradient id="${u}tank" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${lighten(P.trailerPaint, 0.65)}"/>
      <stop offset=".26" stop-color="${lighten(P.trailerPaint, 0.22)}"/>
      <stop offset=".52" stop-color="${P.trailerPaint}"/>
      <stop offset="1" stop-color="${darken(P.trailerPaint, 0.58)}"/>
    </linearGradient>
    <pattern id="${u}haz" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="7" height="14" fill="#111"/><rect x="7" width="7" height="14" fill="#f5c400"/>
    </pattern>
  </defs>
  ${saddles.map(x => `<rect x="${x}" y="160" width="26" height="18" fill="#1a1e24" stroke="#334155" stroke-width="0.7"/>`).join('')}
  <rect x="${tx0}" y="${ty0}" width="${tx1 - tx0}" height="${h}" rx="${h / 2}" fill="url(#${u}tank)" stroke="#334155" stroke-width="0.8"/>
  <g fill="${darken(P.trailerPaint, 0.35)}" opacity=".55">${rings.map(x => `<rect x="${x}" y="${ty0 + 3}" width="4" height="${h - 6}"/>`).join('')}</g>
  <rect x="${tx0 + 34}" y="${ty0 + 9}" width="${tx1 - tx0 - 68}" height="7" rx="3.5" fill="#fff" opacity=".32"/>
  <rect x="${tx0 + 80}" y="${ty0 - 6}" width="${tx1 - tx0 - 160}" height="4" fill="#20252a"/>
  ${[x0 + 200, x0 + 400, x0 + 600].map(x => `<rect x="${x}" y="${ty0 - 14}" width="24" height="9" rx="3" fill="url(#${u}chrome)"/>`).join('')}
  <rect x="${tx0 + 40}" y="118" width="${tx1 - tx0 - 80}" height="7" fill="url(#${u}gold)"/>
  <rect x="${x1 - 18}" y="146" width="18" height="28" rx="3" fill="url(#${u}chromeH)"/>
  <rect x="${x1 - 34}" y="164" width="18" height="6" fill="#4b525a"/>
  ${
    hazard
      ? `
    <rect x="${tx0 + 70}" y="140" width="${tx1 - tx0 - 140}" height="10" fill="url(#${u}haz)"/>
    ${[x0 + 160, x0 + 330, x0 + 500]
      .map(
        cx => `
    <g transform="translate(${cx},92)">
      <polygon points="0,-22 22,0 0,22 -22,0" fill="#ff6a00" stroke="#111" stroke-width="2"/>
      <rect x="-2" y="-11" width="4" height="14" fill="#111"/><circle cy="8" r="2.4" fill="#111"/>
    </g>`
      )
      .join('')}`
      : ''
  }`;
}

/* ---------- flatbed ---------- */
function flatbedBody(u: string, P: Palette, x0: number, x1: number, hasCargo: boolean): string {
  const crates: string[] = [];
  if (hasCargo) {
    const cw = 134;
    for (let i = 0; i < 5; i++) {
      const x = x0 + 34 + i * (cw + 6);
      crates.push(
        `<rect x="${x}" y="116" width="${cw}" height="52" rx="2" fill="${i % 2 ? lighten(P.trailerPaint, 0.1) : P.trailerPaint}" stroke="#0b0c0e" stroke-opacity=".65"/>`
      );
      if (i < 4)
        crates.push(
          `<rect x="${x + 10}" y="64" width="${cw - 20}" height="52" rx="2" fill="${i % 2 ? P.trailerPaint : lighten(P.trailerPaint, 0.1)}" stroke="#0b0c0e" stroke-opacity=".65"/>`
        );
    }
  }
  const winches = [x0 + 160, x0 + 260, x0 + 360, x0 + 460, x0 + 560, x0 + 660];
  return `
  <rect x="${x0}" y="168" width="${x1 - x0}" height="10" fill="#2b3037"/>
  <rect x="${x0}" y="168" width="${x1 - x0}" height="2" fill="#6b737c"/>
  <rect x="${x0}" y="176" width="${x1 - x0}" height="12" fill="#12161c"/>
  ${dotConspicuityTape(x0 + 20, x1 - 20, 178)}
  ${
    hasCargo
      ? `
    ${crates.join('')}
    <g fill="${P.accent}" opacity=".94">${[x0 + 120, x0 + 330, x0 + 560].map(x => `<rect x="${x}" y="62" width="5" height="108"/>`).join('')}</g>
  `
      : ''
  }
  <rect x="${x0 + 2}" y="96" width="8" height="74" rx="2" fill="url(#${u}chromeH)"/>
  <rect x="${x0 + 10}" y="138" width="4" height="30" fill="#2b3037"/>
  ${winches.map(x => `<rect x="${x}" y="168" width="6" height="10" fill="#4b525a"/>`).join('')}
  ${[x0 + 200, x0 + 400, x0 + 600].map(x => `<rect x="${x}" y="176" width="5" height="8" fill="#4b525a"/>`).join('')}`;
}

/* ---------- lowboy ---------- */
function lowboyBody(u: string, P: Palette, x0: number, x1: number, hasCargo: boolean): string {
  const g1 = x0 + 110;
  const g2 = x0 + 140;
  const l1 = x1 - 200;
  const l2 = x1 - 170;
  const deck = `M${x0},170 L${g1},170 L${g2},200 L${l1},200 L${l2},170 L${x1},170 L${x1},186 L${l2 + 10},186 L${l1 + 8},214 L${g2 - 8},214 L${g1 - 6},186 L${x0},186 Z`;
  const tx0 = g2 + 40;
  const tx1 = l1 - 30;
  const fins: number[] = [];
  for (let x = tx0 + 18; x < tx1 - 10; x += 12) fins.push(x);
  const planks: number[] = [];
  for (let x = g2 + 16; x < l1 - 10; x += 36) planks.push(x);
  return `
  <path d="${deck}" fill="#1a1f26" stroke="#475569" stroke-width="1.5"/>
  <path d="M${g2},200 L${l1},200" stroke="#6b737c" stroke-width="2"/>
  <g stroke="#2d343d" stroke-width="2">${planks.map(x => `<path d="M${x} 201V212"/>`).join('')}</g>
  ${
    hasCargo
      ? `
    <defs><linearGradient id="${u}xf" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${lighten(P.trailerPaint, 0.3)}"/><stop offset="1" stop-color="${darken(P.trailerPaint, 0.5)}"/>
    </linearGradient></defs>
    <rect x="${tx0}" y="108" width="${tx1 - tx0}" height="92" rx="4" fill="url(#${u}xf)" stroke="#0b0c0e" stroke-opacity=".65"/>
    <g stroke="#000" stroke-opacity=".3" stroke-width="2">${fins.map(x => `<path d="M${x} 116V194"/>`).join('')}</g>
    ${[0.25, 0.5, 0.75]
      .map(p => {
        const cx = Math.round(tx0 + (tx1 - tx0) * p);
        return `<rect x="${cx - 6}" y="84" width="12" height="26" rx="2" fill="#e8e2d4" stroke="#7c8791"/><ellipse cx="${cx}" cy="84" rx="9" ry="4" fill="#cfc8b8" stroke="#7c8791"/>`;
      })
      .join('')}
    <rect x="${tx0 - 4}" y="124" width="${tx1 - tx0 + 8}" height="6" fill="url(#${u}gold)"/>
    <g stroke="#f5c400" stroke-width="3"><path d="M${tx0 + 20} 108L${tx0 - 6} 198M${tx1 - 20} 108L${tx1 + 6} 198"/></g>
  `
      : ''
  }
  <rect x="${x0 + 30}" y="150" width="20" height="20" rx="3" fill="#2b3037"/>`;
}

/* ---------- tipper (end-dump) ---------- */
function tipperBody(u: string, _P: Palette, x0: number, x1: number): string {
  const ribs: number[] = [];
  for (let x = x0 + 70; x < x1 - 20; x += 80) ribs.push(x);
  return `
  <rect x="${x0}" y="176" width="${x1 - x0}" height="12" fill="#12161c"/>
  <line x1="${x0 + 52}" y1="180" x2="${x0 + 84}" y2="112" stroke="#4b525a" stroke-width="12" stroke-linecap="round"/>
  <line x1="${x0 + 52}" y1="180" x2="${x0 + 84}" y2="112" stroke="url(#${u}chromeH)" stroke-width="7" stroke-linecap="round"/>
  <path d="M${x0},48 L${x0 + 30},42 L${x1 - 14},62 L${x1 - 8},166 Q${x1 - 10},178 ${x1 - 24},178 L${x0 + 12},178 Q${x0},176 ${x0},166 Z" fill="url(#${u}body)" stroke="#0b0c0e" stroke-opacity=".55"/>
  <g stroke="#000" stroke-opacity=".22" stroke-width="2">${ribs.map(x => `<path d="M${x} 56V172"/>`).join('')}</g>
  <g stroke="#fff" stroke-opacity=".1" stroke-width="2"><path d="M${x0 + 6} 86H${x1 - 12}M${x0 + 6} 116H${x1 - 10}M${x0 + 6} 146H${x1 - 10}"/></g>
  <path d="M${x0 + 30},42 L${x1 - 14},62" stroke="url(#${u}chrome)" stroke-width="5"/>
  <rect x="${x0 + 6}" y="130" width="${x1 - x0 - 20}" height="7" fill="url(#${u}gold)" opacity=".95"/>
  <rect x="${x1 - 18}" y="56" width="10" height="16" rx="2" fill="#2b3036"/>
  <rect x="${x1 - 14}" y="150" width="8" height="14" rx="2" fill="url(#${u}chrome)"/>
  <rect x="${x0 + 24}" y="38" width="8" height="12" fill="#2b3036"/>`;
}

/* ---------- container ---------- */
function containerBody(u: string, P: Palette, x0: number, x1: number): string {
  const cx0 = x0 + 20;
  const cx1 = x1 - 20;
  const corr: number[] = [];
  for (let x = cx0 + 10; x < cx1 - 56; x += 8) corr.push(x);
  return `
  <rect x="${x0}" y="176" width="${x1 - x0}" height="12" fill="#12161c"/>
  <rect x="${x0}" y="176" width="${x1 - x0}" height="2" fill="#3a4049"/>
  <defs><linearGradient id="${u}cont" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${lighten(P.trailerPaint, 0.22)}"/><stop offset=".5" stop-color="${P.trailerPaint}"/><stop offset="1" stop-color="${darken(P.trailerPaint, 0.44)}"/>
  </linearGradient></defs>
  <rect x="${cx0}" y="24" width="${cx1 - cx0}" height="152" rx="2" fill="url(#${u}cont)"/>
  <g stroke="#000" stroke-opacity=".22" stroke-width="3">${corr.map(x => `<path d="M${x} 32V168"/>`).join('')}</g>
  <g stroke="#fff" stroke-opacity=".1" stroke-width="1.5">${corr.map(x => `<path d="M${x + 3} 32V168"/>`).join('')}</g>
  <rect x="${cx0}" y="24" width="${cx1 - cx0}" height="8" fill="${darken(P.trailerPaint, 0.4)}"/>
  <rect x="${cx0}" y="168" width="${cx1 - cx0}" height="8" fill="${darken(P.trailerPaint, 0.5)}"/>
  ${[
    [cx0, 24],
    [cx1 - 12, 24],
    [cx0, 166],
    [cx1 - 12, 166],
  ]
    .map(([x, y]) => `<rect x="${x}" y="${y}" width="12" height="10" fill="#1a1e24" stroke="#facc15" stroke-width="0.6"/>`)
    .join('')}
  <rect x="${cx1 - 56}" y="32" width="56" height="136" fill="${darken(P.trailerPaint, 0.2)}"/>
  ${[cx1 - 48, cx1 - 36, cx1 - 24, cx1 - 12].map(x => `<rect x="${x}" y="36" width="3" height="128" fill="url(#${u}chrome)"/>`).join('')}
  <rect x="${cx0 + 40}" y="70" width="150" height="40" rx="3" fill="#fff" opacity=".14"/>
  <rect x="${cx0 + 40}" y="118" width="150" height="6" fill="url(#${u}gold)"/>`;
}

/* ---------- car carrier ---------- */
const CAR_COLORS = ['#c0392b', '#2e86c1', '#e9edef', '#f1c40f', '#7f8c8d', '#27ae60'];
function car(x: number, yBase: number, c: string): string {
  return `<g transform="translate(${x},${yBase - 80})">
    <path d="M4,74 L4,52 Q4,44 18,42 L70,38 Q96,8 132,8 L178,8 Q202,12 216,40 L230,44 Q238,48 238,60 L238,74 Z" fill="${c}" stroke="#0b0c0e" stroke-width="1.5"/>
    <path d="M84,38 Q104,16 132,16 L172,16 Q190,18 202,38 Z" fill="#7fb6d6" stroke="#0b0c0e"/>
    <rect x="136" y="40" width="3" height="30" fill="#000" opacity=".25"/>
    <circle cx="52" cy="72" r="14" fill="#0d0d0e"/><circle cx="52" cy="72" r="7" fill="#9aa3ad"/>
    <circle cx="190" cy="72" r="14" fill="#0d0d0e"/><circle cx="190" cy="72" r="7" fill="#9aa3ad"/>
    <rect x="3" y="54" width="8" height="6" fill="#fff8d6"/>
  </g>`;
}

function carrierBody(u: string, _P: Palette, x0: number, x1: number): string {
  const posts = [x0 + 36, x0 + 262, x0 + 494, x1 - 44];
  const splitX = x0 + 492;
  const lowerX = [x0 + 12, x0 + 252];
  const upperX = [x0 + 40, x0 + 288, x0 + 520];
  return `
  <!-- Stepped lower deck: drops low between gooseneck & bogie, rises cleanly above rear bogie wheel arches -->
  <path d="M${x0},186 L${splitX},186 L${splitX + 22},166 L${x1 - 6},166 L${x1 - 6},174 L${splitX + 24},174 L${splitX + 2},194 L${x0},194 Z" fill="#1c2026" stroke="#475569"/>
  ${posts.map(x => `<rect x="${x}" y="105" width="6" height="81" fill="#2b3037"/>`).join('')}
  <g stroke="#2b3037" stroke-width="3">${posts.slice(0, -1).map((x, i) => `<path d="M${x + 6} 186L${posts[i + 1]} 105"/>`).join('')}</g>
  ${lowerX.map((x, i) => car(x, 186, CAR_COLORS[i % CAR_COLORS.length])).join('')}
  <!-- 3rd lower car elevated cleanly above rear bogie -->
  ${car(x0 + 516, 166, CAR_COLORS[2])}
  <rect x="${x0 + 30}" y="98" width="${x1 - x0 - 66}" height="7" fill="#1c2026" stroke="#475569"/>
  ${upperX.map((x, i) => car(x, 98, CAR_COLORS[(i + 3) % CAR_COLORS.length])).join('')}
  <rect x="${x0}" y="12" width="8" height="182" fill="url(#${u}chromeH)"/>
  <rect x="${x0}" y="12" width="${x1 - x0 - 120}" height="5" fill="#2b3037"/>
  <g stroke="url(#${u}chrome)" stroke-width="6"><path d="M${x0 + 150} 186L${x0 + 150} 160M${x0 + 420} 186L${x0 + 420} 160"/></g>
  <rect x="${x1 - 10}" y="60" width="4" height="108" fill="#4b525a"/>
  <rect x="${x0 + 140}" y="194" width="${splitX - x0 - 160}" height="5" rx="2" fill="url(#${u}gold)"/>`;
}

/* ---------- double (LCV) ---------- */
function doubleBody(u: string, P: Palette, x0: number, x1: number, axles: number[], moving: boolean): string {
  const aEnd = x0 + 395;
  const bStart = x0 + 425;
  const [a1, a2, b1, b2] = axles;
  return `
  <rect x="${x0}" y="176" width="${aEnd - x0}" height="12" fill="#12161c"/>
  <rect x="${bStart}" y="176" width="${x1 - bStart}" height="12" fill="#12161c"/>
  <!-- A-train converter dolly drawbar & turntable -->
  <path d="M${aEnd},182 L${bStart + 18},182" stroke="#6b737c" stroke-width="5"/>
  <rect x="${bStart - 8}" y="175" width="24" height="6" rx="1.5" fill="url(#${u}chromeH)"/>
  ${boxBody(u, P, x0, aEnd)}
  ${boxBody(u, P, bStart, x1)}
  <rect x="${a2 + 38}" y="190" width="6" height="40" rx="2" fill="#0b0c0e"/>
  <rect x="${b2 + 38}" y="190" width="7" height="44" rx="2" fill="#0b0c0e"/>
  ${axleGroup(u, [a1, a2], moving, { flap: false, kind: 'drive' })}
  ${axleGroup(u, [b1, b2], moving, { flap: false, kind: 'drive' })}
  ${lightsAndTail(x0, x1)}`;
}

/* ---------- entry point ---------- */
export function renderRealisticTrailer(
  type: string,
  u: string,
  P: Palette,
  x0: number,
  moving: boolean,
  hasCargo: boolean = false,
  kingpinX?: number,
  cabRearX?: number
): string | null {
  if (!hasRealisticTrailer(type)) return null;
  const { x1, axles } = trailerLayout(type, x0);
  const a0 = axles[0];

  switch (type) {
    case 'curtain':
      return `${chassisBack(u, P, x0, x1, a0, true, true, kingpinX, cabRearX)}${curtainBody(u, P, x0, x1)}${lightsAndTail(x0, x1)}${wheelsFront(u, axles, moving)}`;
    case 'box':
      return `${chassisBack(u, P, x0, x1, a0, true, true, kingpinX, cabRearX)}${boxBody(u, P, x0, x1)}${lightsAndTail(x0, x1)}${wheelsFront(u, axles, moving)}`;
    case 'reefer':
      return `${chassisBack(u, P, x0, x1, a0, true, true, kingpinX, cabRearX)}${boxBody(u, P, x0, x1)}${reeferUnit(u, x0)}${lightsAndTail(x0, x1)}${wheelsFront(u, axles, moving)}`;
    case 'tanker':
      return `${chassisBack(u, P, x0, x1, a0, true, false, kingpinX, cabRearX)}${tankBody(u, P, x0, x1, false)}${lightsAndTail(x0, x1)}${wheelsFront(u, axles, moving)}`;
    case 'hazmat':
      return `${chassisBack(u, P, x0, x1, a0, true, false, kingpinX, cabRearX)}${tankBody(u, P, x0, x1, true)}${lightsAndTail(x0, x1)}${wheelsFront(u, axles, moving)}`;
    case 'flatbed':
      return `${chassisBack(u, P, x0, x1, a0, false, false, kingpinX, cabRearX)}${flatbedBody(u, P, x0, x1, hasCargo)}${lightsAndTail(x0, x1)}${wheelsFront(u, axles, moving)}`;
    case 'lowboy':
      // High-load compact dual tires (scale 0.88, cy 222.7 -> 222.7 + 31*0.88 = 250.0 exact ground line)
      return `${chassisBack(u, P, x0, x1, a0, false, false, kingpinX, cabRearX)}${lowboyBody(u, P, x0, x1, hasCargo)}${lightsAndTail(x0, x1)}${wheelsFront(u, axles, moving, { cy: 222.7, scale: 0.88 })}`;
    case 'tipper':
      return `${chassisBack(u, P, x0, x1, a0, false, false, kingpinX, cabRearX)}${tipperBody(u, P, x0, x1)}${lightsAndTail(x0, x1)}${wheelsFront(u, axles, moving)}`;
    case 'container':
      return `${chassisBack(u, P, x0, x1, a0, false, false, kingpinX, cabRearX)}${containerBody(u, P, x0, x1)}${lightsAndTail(x0, x1)}${wheelsFront(u, axles, moving)}`;
    case 'carrier':
      return `${chassisBack(u, P, x0, x1, a0, false, false, kingpinX, cabRearX)}${carrierBody(u, P, x0, x1)}${wheelsFront(u, axles, moving)}`;
    case 'double_trailer':
      return `${chassisBack(u, P, x0, x0 + 395, axles[0], false, true, kingpinX, cabRearX)}${doubleBody(u, P, x0, x1, axles, moving)}`;
    default:
      return null;
  }
}

