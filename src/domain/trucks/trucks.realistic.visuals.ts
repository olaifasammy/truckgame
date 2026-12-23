/**
 * Realistic side-view trucks with a changeable paint color.
 * getRealisticTruckSvg() returns null when a model/trailer isn't covered yet,
 * so callers can fall back to the old silhouette renderer.
 *
 * Cab styles live in trucks.realistic.brands.ts (per brand / per model).
 * Trailers live in trucks.realistic.trailers.ts.
 * TODO (one by one): asian cab-over, rigids, vans.
 */
import type { RealisticOpts } from './trucks.realistic.shared';
import {
  makePalette,
  nextUid,
  baseDefs,
  svgHead,
  spinWheel,
  badgeColor,
  axleGroup,
  groundShadow,
  cabInteriorSvg,
} from './trucks.realistic.shared';
import { getRealisticAmericanSvg } from './trucks.realistic.american';
import { getRealisticVanSvg } from './trucks.realistic.vans';
import { getRealisticRigidSvg } from './trucks.realistic.rigids';
import { hasRealisticTrailer, trailerLayout, renderRealisticTrailer } from './trucks.realistic.trailers';
import { pickCabSpec } from './trucks.realistic.brands';
import type { EuroStyle } from './trucks.realistic.brands';

export type { RealisticOpts } from './trucks.realistic.shared';
export { DEFAULT_PAINT } from './trucks.realistic.shared';
export { pickCabSpec } from './trucks.realistic.brands';

export type TruckFamily = 'euro' | 'american' | 'van' | null;

export function pickTruckFamily(model: any): TruckFamily {
  const spec = pickCabSpec(model);
  return spec ? spec.family : null;
}

export function hasRealisticTruck(model: any, trailerType?: string | null): boolean {
  if (!pickCabSpec(model)) return false;
  if (!trailerType || trailerType === 'none') return true;
  return hasRealisticTrailer(trailerType);
}

export function getRealisticTruckSvg(
  model: any,
  axle: string = '6x4',
  trailerType?: string | null,
  opts: RealisticOpts = {}
): string | null {
  const spec = pickCabSpec(model);
  if (!spec) return null;

  const isRigid =
    (spec.family === 'euro' && spec.euro.rigid) ||
    (spec.family === 'american' && spec.us.rigid) ||
    (!!trailerType && trailerType.startsWith('rigid_'));

  if (isRigid && (spec.family === 'euro' || spec.family === 'american')) {
    return getRealisticRigidSvg(model, axle, trailerType || 'rigid_box', opts);
  }

  if (spec.family === 'van') return getRealisticVanSvg(spec.van, opts);
  if (!hasRealisticTruck(model, trailerType)) return null;
  if (spec.family === 'american') return getRealisticAmericanSvg(spec.us, axle, trailerType, opts);
  return getRealisticEuroSvg(spec.euro, axle, trailerType, opts);
}

function euroDriveAxles(axle: string): { xs: number[]; kingpinX: number } {
  switch (axle) {
    case '4x2':
      return { xs: [290], kingpinX: 290 };
    case '6x2':
      return { xs: [256, 314], kingpinX: 285 };
    case '8x4':
      return { xs: [238, 290, 342], kingpinX: 290 };
    default:
      return { xs: [262, 316], kingpinX: 289 };
  }
}

/* ---------- euro cab pieces ---------- */
function headlightSvg(s: EuroStyle): string {
  const fill = 'fill="#18202b" stroke="#9aa3ad" stroke-width="1"';
  let lamp: string;
  switch (s.headlight) {
    case 'slim':
      lamp = `<path d="M26,148 L41,142 L42,152 L27,156 Z" ${fill}/>
              <ellipse cx="32" cy="150" rx="3" ry="2.2" fill="#fffbeb"/>
              <ellipse cx="38" cy="148" rx="2.3" ry="1.8" fill="#fef3c7"/>`;
      break;
    case 'tall':
      lamp = `<path d="M26,138 L38,134 L41,160 L27,163 Z" ${fill}/>
              <ellipse cx="33" cy="147" rx="3" ry="4" fill="#fffbeb"/>
              <ellipse cx="34" cy="156" rx="2.5" ry="2.5" fill="#fef3c7"/>`;
      break;
    case 'rect':
      lamp = `<path d="M26,140 L41,138 L42,157 L27,159 Z" ${fill}/>
              <rect x="29" y="143" width="10" height="7" rx="1.5" fill="#fffbeb"/>
              <rect x="29" y="152" width="10" height="4" rx="1" fill="#fef3c7"/>`;
      break;
    case 'round':
      lamp = `<circle cx="33" cy="151" r="8" fill="#18202b" stroke="#cbd5e1" stroke-width="1.2"/>
              <circle cx="33" cy="151" r="5.5" fill="#fffbeb"/>
              <circle cx="31.5" cy="149.5" r="2" fill="#ffffff" opacity=".85"/>`;
      break;
    default:
      lamp = `<path d="M26,146 L40,142 L42,160 L27,162 Z" ${fill}/>
              <ellipse cx="32" cy="151" rx="3.2" ry="3.2" fill="#fffbeb"/>
              <ellipse cx="38" cy="149" rx="2.2" ry="2.5" fill="#fef3c7"/>`;
  }
  let drl = '';
  if (s.drl === 'v') drl = `<path d="M27,157 L33,153 L41,144" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" fill="none"/>`;
  if (s.drl === 'hammer') drl = `<path d="M31,138 L31,160 M27,142 L38,141" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" fill="none"/>`;
  if (s.drl === 'bar') drl = `<path d="M27,161 L41,156" stroke="#ffffff" stroke-width="1.9" stroke-linecap="round" fill="none"/>`;
  // Bumper fog lamp
  const fog = `<rect x="25" y="191" width="8" height="4.5" rx="1.5" fill="#fef08a" stroke="#64748b" stroke-width="0.7"/>`;
  return lamp + drl + fog;
}

function grilleSvg(s: EuroStyle): string {
  const frame = `<rect x="28" y="166" width="14" height="29" rx="2" fill="#090c10" stroke="#5b636d" stroke-width="0.9"/>`;
  const slats = `<g stroke="#6b737c" stroke-width="1"><path d="M30 170H40M30 174H40M30 178H40M30 182H40M30 186H40M30 190H40"/></g>`;
  switch (s.grille) {
    case 'volvo':
      return `${frame}<path d="M30,170 H40 M30,190 H40" stroke="#6b737c"/><path d="M28,168 L42,193" stroke="#e2e8f0" stroke-width="2.6"/><circle cx="35" cy="181" r="3.4" fill="#090c10" stroke="#e2e8f0" stroke-width="1.4"/>`;
    case 'merc':
      return `${frame}<g stroke="#9aa3ad" stroke-width="2.1"><path d="M30 171H40M30 176H40M30 186H40M30 191H40"/></g><circle cx="35" cy="181" r="4.6" fill="#0b0e12" stroke="#e2e6ea" stroke-width="1.4"/><path d="M35,177 L35,185 M31,183 L35,181 L39,183" stroke="#e2e6ea" stroke-width="1"/>`;
    case 'man': {
      const dots: string[] = [];
      for (let y = 170; y <= 192; y += 4) for (let x = 31; x <= 40; x += 3.5) dots.push(`<circle cx="${x}" cy="${y}" r=".9" fill="#7c8791"/>`);
      return `${frame}${dots.join('')}<rect x="30" y="178" width="10" height="5" rx="1" fill="#1a1e24" stroke="#cfd6dc" stroke-width=".8"/>`;
    }
    case 'daf':
      return `${frame}<g stroke="#e2e8f0" stroke-width="2.8"><path d="M29 172H41M29 181H41M29 190H41"/></g><rect x="31" y="176" width="8" height="10" fill="#1d4f9c" stroke="#e2e6ea" stroke-width=".8"/>`;
    case 'iveco':
      return `${frame}${slats}<path d="M28,181 H42" stroke="#e2e6ea" stroke-width="2.8"/><rect x="31" y="179" width="8" height="4" fill="#1d4f9c"/>`;
    case 'renault':
      return `${frame}${slats}<path d="M35,174 L40,181 L35,188 L30,181 Z" fill="#e8c34a" stroke="#fff3b0" stroke-width=".8"/>`;
    case 'hino':
      return `${frame}<g stroke="#d6dce2" stroke-width="2.4"><path d="M29 171H41M29 177H41M29 183H41M29 189H41"/></g><circle cx="35" cy="180" r="3.4" fill="#d2481f" stroke="#fff" stroke-width=".8"/>`;
    case 'isuzu':
      return `${frame}<g stroke="#d6dce2" stroke-width="3"><path d="M29 172H41M29 190H41"/></g><rect x="30" y="177" width="10" height="9" fill="#c0392b" stroke="#fff" stroke-width=".8"/>`;
    case 'fuso':
      return `${frame}${slats}<g fill="#d6dce2"><path d="M35,172 L38,177 L35,182 L32,177 Z"/><path d="M31,181 L34,186 L31,191 L28.5,186 Z"/><path d="M39,181 L42,186 L39,191 L36.5,186 Z"/></g>`;
    case 'howo': {
      const m: string[] = [];
      for (let y = 169; y <= 193; y += 3) m.push(`M29 ${y}H41`);
      return `${frame}<path d="${m.join('')}" stroke="#6b737c" stroke-width=".9"/><rect x="29" y="176" width="12" height="7" rx="1" fill="#e2e6ea" stroke="#5b636d"/>`;
    }
    case 'faw':
      return `${frame}<g stroke="#d6dce2" stroke-width="2"><path d="M29 171H41M29 176H41M29 186H41M29 191H41"/></g><ellipse cx="35" cy="181" rx="5.5" ry="3.6" fill="#1d4f9c" stroke="#e2e6ea" stroke-width=".9"/>`;
    case 'nikola':
      return `${frame}<path d="M30,171 L40,171 M30,177 L40,177 M30,185 L40,185" stroke="#38bdf8" stroke-width="1.4"/><polygon points="35,174 39,181 35,188 31,181" fill="#38bdf8" stroke="#e0f2fe" stroke-width="0.7"/>`;
    case 'hyundai':
      return `${frame}<g stroke="#94a3b8" stroke-width="1.6"><path d="M30 170H40M30 175H40M30 187H40M30 192H40"/></g><ellipse cx="35" cy="181" rx="5" ry="3.5" fill="#0ea5e9" stroke="#e2e8f0" stroke-width="1"/>`;
    case 'scania':
      return `${frame}${slats}<rect x="28" y="166" width="14" height="3.2" fill="#e2e8f0"/>`;
    default:
      return `${frame}${slats}`;
  }
}

function deflectorSvg(u: string, s: EuroStyle): string {
  const { roofY: y, rake: rk, rearX: R } = s;
  const fx = 88 + rk * 0.5;
  if (s.deflector === 'wedge')
    return `<path d="M${56 + rk},${y + 15} Q${64 + rk},${y - 13} ${R - 48},${y - 18} L${R - 4},${y - 13} L${R - 2},${y + 1} L${fx},${y + 3} Z" fill="url(#${u}cab)" stroke="DEFEDGE" stroke-opacity=".6" stroke-width="1"/>
  <path d="M${64 + rk},${y + 1} Q${72 + rk},${y - 11} ${R - 48},${y - 15}" fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width="1.3"/>`;
  if (s.deflector === 'fairing')
    return `<path d="M${60 + rk},${y + 12} Q${86 + rk},${y - 20} ${R - 40},${y - 14} Q${R - 8},${y - 12} ${R - 2},${y + 2} L${fx},${y + 3} Z" fill="url(#${u}cab)" stroke="DEFEDGE" stroke-opacity=".6" stroke-width="1"/>
  <path d="M${72 + rk},${y - 2} Q${96 + rk},${y - 15} ${R - 44},${y - 11}" fill="none" stroke="#ffffff" stroke-opacity=".5" stroke-width="1.3"/>`;
  if (s.deflector === 'spoiler')
    return `<path d="M${76 + rk},${y + 4} L${R - 40},${y - 8} L${R - 2},${y - 4} L${R - 2},${y + 2} L${fx},${y + 3} Z" fill="url(#${u}cab)" stroke="DEFEDGE" stroke-opacity=".6" stroke-width="1"/>`;
  return '';
}

function getRealisticEuroSvg(
  s: EuroStyle,
  axle: string,
  trailerType: string | null | undefined,
  opts: RealisticOpts
): string {
  const u = nextUid();
  const P = makePalette({ ...opts, paint: opts.paint || s.paint, accent: opts.accent || s.accent });
  const moving = !!opts.isMoving;
  const hasTrailer = !!trailerType && trailerType !== 'none';
  const { xs: driveX, kingpinX } = euroDriveAxles(axle);
  const layout = hasTrailer ? trailerLayout(trailerType!, 236) : null;
  const vbW = layout ? layout.x1 + 36 : 400;
  const d0 = driveX[0];
  const dn = driveX[driveX.length - 1];
  const { roofY: y, rake: rk, rearX: R, roofRound: rr } = s;
  const fx = 88 + rk * 0.5;
  const sleeper = R >= 170;
  const my = y + 43;
  const is8x4 = axle === '8x4';
  const is6x2 = axle === '6x2';

  const cabPath =
    `M30,208 L26,152 Q26,130 40,118 L${68 + rk},${y + 15} Q${73 + rk},${y + 3} ${fx},${y + 2} L${R - 24 - rr},${y} Q${R - 4},${y} ${R - 2},${y + 19 + rr} L${R},204 Z`;

  // Tank / EV Battery / Hydrogen H2 rack cleanly clear of tridem 8x4 axle (d0 = 238 -> wheel well starts x=200)
  let tankOrPower = '';
  if (is8x4) {
    tankOrPower = `<rect x="182" y="185" width="16" height="26" rx="3" fill="#1d242c" stroke="#475569"/>
      <rect x="185" y="191" width="10" height="3" fill="#94a3b8"/>`;
  } else if (s.hydrogen) {
    tankOrPower = `<rect x="184" y="184" width="54" height="31" rx="6" fill="#17202b" stroke="#38bdf8" stroke-width="1"/>
      <rect x="190" y="189" width="42" height="9" rx="4" fill="url(#${u}chrome)"/>
      <rect x="190" y="201" width="42" height="9" rx="4" fill="url(#${u}chrome)"/>
      <text x="204" y="197" font-family="Arial, sans-serif" font-weight="800" font-size="7" fill="#0ea5e9">H₂</text>`;
  } else if (s.electric) {
    tankOrPower = `<rect x="182" y="184" width="60" height="32" rx="4" fill="#16202b" stroke="#475569"/>
      <g stroke="#2d3b4e" stroke-width="2"><path d="M198 186V214M212 186V214M226 186V214"/></g>
      <path d="M214,190 L204,203 L211,203 L207,212 L219,198 L212,198 Z" fill="#3ddc97"/>`;
  } else {
    tankOrPower = `<rect x="182" y="184" width="60" height="32" rx="8" fill="url(#${u}chrome)" stroke="#334155" stroke-width="0.8"/>
      <rect x="190" y="189" width="44" height="2" fill="#ffffff" opacity=".48"/>
      <rect x="200" y="184" width="2.5" height="32" fill="#334155"/>
      <rect x="224" y="184" width="2.5" height="32" fill="#334155"/>
      <circle cx="191" cy="189" r="2.2" fill="#475569" stroke="#cbd5e1" stroke-width="0.6"/>`;
  }

  // Behind-cab hardware: Hydrogen FCEV tank rack OR Heavy-Haul SLT Cooling Tower OR Vertical Exhaust Stack
  let rearCabHardware = '';
  if (s.hydrogen) {
    rearCabHardware = `
      <rect x="${R + 1}" y="${y + 16}" width="18" height="${184 - (y + 16)}" rx="3" fill="#18222e" stroke="#475569" stroke-width="1"/>
      <rect x="${R + 4}" y="${y + 22}" width="12" height="14" rx="5" fill="#e2e8f0" stroke="#38bdf8" stroke-width="0.8"/>
      <rect x="${R + 4}" y="${y + 42}" width="12" height="14" rx="5" fill="#e2e8f0" stroke="#38bdf8" stroke-width="0.8"/>
      <rect x="${R + 4}" y="${y + 62}" width="12" height="14" rx="5" fill="#e2e8f0" stroke="#38bdf8" stroke-width="0.8"/>`;
  } else if (s.sltTower) {
    rearCabHardware = `
      <rect x="${R + 1}" y="${y + 10}" width="22" height="${186 - (y + 10)}" rx="3" fill="#1e242c" stroke="#64748b" stroke-width="1"/>
      <rect x="${R + 4}" y="${y + 16}" width="16" height="38" rx="2" fill="#0b0f14" stroke="#475569"/>
      <circle cx="${R + 12}" cy="${y + 35}" r="6" fill="#334155" stroke="#94a3b8" stroke-width="0.8"/>
      <rect x="${R + 4}" y="${y + 62}" width="16" height="44" rx="2" fill="url(#${u}chrome)"/>`;
  } else if (!s.electric) {
    rearCabHardware = `
      <rect x="${R + 2}" y="${y + 21}" width="7" height="${188 - (y + 21)}" rx="3" fill="url(#${u}chromeH)"/>
      <rect x="${R - 1}" y="${y + 13}" width="13" height="10" rx="3" fill="url(#${u}chromeH)"/>`;
  }

  const bumper = s.steelBumper
    ? `<rect x="14" y="187" width="42" height="27" rx="3" fill="#1f242b" stroke="#5b636d" stroke-width="1"/>
       <rect x="14" y="187" width="42" height="3.5" fill="#7c8791"/>
       <rect x="16" y="211" width="40" height="7" rx="2" fill="#101419" stroke="#3f4752" stroke-width="0.9"/>
       <rect x="17" y="199" width="9" height="5" rx="1.5" fill="#0b0e12" stroke="#64748b" stroke-width="0.8"/>`
    : `<path d="M21,195 L56,195 L57,219 Q57,222 52,222 L24,222 Q20,222 20,217 Z" fill="url(#${u}cab)" stroke="${P.cabEdge}" stroke-opacity="0.55" stroke-width="1"/>
       <rect x="22" y="196" width="32" height="10" rx="2.5" fill="url(#${u}chrome)" stroke="#334155" stroke-width="0.7"/>
       <rect x="21" y="215" width="36" height="6.5" rx="2" fill="#0c0f14" stroke="#2c333d" stroke-width="0.8"/>
       <rect x="25" y="209" width="22" height="3" rx="1" fill="#0b0e12" opacity="0.72"/>`;

  const camX = Math.round(40 + ((118 - (y + 30)) / (118 - (y + 15))) * (28 + rk));
  const mirrors = s.mirrorCam
    ? `<rect x="${camX - 12}" y="${y + 29}" width="16" height="4" rx="2" fill="#0e131a" stroke="#475569"/>
       <rect x="${camX - 17}" y="${y + 27}" width="8" height="10" rx="2" fill="#0e131a" stroke="#475569"/>
       <circle cx="${camX - 13}" cy="${y + 32}" r="1.4" fill="#38bdf8"/>`
    : `<rect x="42" y="${my}" width="9" height="30" rx="3" fill="#0f141b" stroke="#475569" stroke-width="1"/>
       <rect x="43.5" y="${my + 2}" width="2" height="26" rx="1" fill="#94a3b8" opacity=".4"/>
       <rect x="50" y="${my + 9}" width="12" height="3" fill="#0f141b"/>
       <rect x="50" y="${my + 21}" width="10" height="2.2" fill="#0f141b"/>`;

  const bc = badgeColor(P.paint, P.goldTop);
  const badge =
    `<text x="52" y="158" font-family="Arial, sans-serif" font-weight="800" font-size="8" fill="${bc}" opacity=".94" letter-spacing=".6">${s.badge}</text>` +
    (s.v8 && sleeper ? `<text x="${R - 34}" y="190" font-family="Arial, sans-serif" font-weight="800" font-size="9" fill="${bc}" opacity=".94" letter-spacing="1">V8</text>` : '') +
    (s.hydrogen
      ? `<text x="${R - 38}" y="190" font-family="Arial, sans-serif" font-weight="800" font-size="9" fill="#38bdf8" letter-spacing="0.8">H₂</text>`
      : s.electric
        ? `<text x="${R - 36}" y="190" font-family="Arial, sans-serif" font-weight="800" font-size="9" fill="#3ddc97" letter-spacing="1">EV</text>`
        : '');

  const deflector = deflectorSvg(u, s).replace(/DEFEDGE/g, P.cabEdge);
  const aeroFairingX1 = is8x4 ? 197 : Math.min(254, d0 - 35);
  const skirtW = aeroFairingX1 - 134;
  const skirtMidX = Math.round(134 + skirtW * 0.55);
  const wheelList = [95, ...driveX, ...(layout ? layout.axles : [])];

  return `
${svgHead(vbW, moving)}
  <defs>
    ${baseDefs(u, P)}
    <path id="${u}cabpath" d="${cabPath}"/>
    <clipPath id="${u}cabclip"><use href="#${u}cabpath"/></clipPath>
    <path id="${u}winmain" d="M46,122 L${72 + rk},${y + 21} Q${74 + rk},${y + 17} ${80 + rk},${y + 17} L128,${y + 17} L128,122 Z"/>
    <clipPath id="${u}winclip"><use href="#${u}winmain"/></clipPath>
  </defs>

  ${groundShadow(u, 18, vbW - 18, wheelList)}
  ${hasTrailer ? renderRealisticTrailer(trailerType!, u, P, 236, moving, !!opts.hasCargo, kingpinX, R) : ''}

  <!-- TRACTOR CHASSIS, UNDERBODY BELLY PAN & FIFTH WHEEL -->
  <rect x="60" y="192" width="305" height="14" fill="#12161c"/>
  <rect x="60" y="192" width="305" height="2" fill="#3a414b"/>
  <!-- Enclosed structural belly pan between steer & drive arches (eliminates exposed frame-rail gaps) -->
  <rect x="128" y="186" width="${Math.max(40, d0 - 162)}" height="34" rx="2" fill="#0d1117"/>
  <!-- Rear bogie axle-frame shroud -->
  <rect x="${d0 - 20}" y="192" width="${dn - d0 + 58}" height="18" fill="#0c1016"/>
  ${tankOrPower}

  <!-- Steer wheel rear mudguard apron sealing arch to side skirt -->
  <rect x="131" y="196" width="8" height="29" rx="1.5" fill="#0f1318" stroke="#333b45" stroke-width="0.9"/>

  <!-- Full-Depth Aero Side Chassis Fairing Skirt -->
  <rect x="134" y="178" width="${skirtW}" height="45" rx="4" fill="url(#${u}cab)" stroke="${P.cabEdge}" stroke-opacity="0.68" stroke-width="1.1"/>
  <rect x="138" y="181" width="${skirtW - 8}" height="3.5" fill="#fff" opacity="0.24"/>
  <!-- Recessed panel seam / inspection access -->
  ${skirtW > 64 ? `<line x1="${skirtMidX}" y1="181" x2="${skirtMidX}" y2="215" stroke="#0a0e14" stroke-opacity="0.6" stroke-width="1.2"/>` : ''}
  <!-- Lower dark rubber aero lip & chrome trim rail -->
  <rect x="136" y="213" width="${skirtW - 4}" height="2.4" rx="1" fill="url(#${u}chrome)"/>
  <rect x="135" y="216" width="${skirtW - 2}" height="7.5" rx="2" fill="#0c0f14" stroke="#262d36" stroke-width="0.8"/>
  <circle cx="152" cy="220" r="1.7" fill="#ffa21a"/>
  ${skirtW > 72 ? `<circle cx="${aeroFairingX1 - 14}" cy="220" r="1.7" fill="#ffa21a"/>` : ''}
  <!-- Visible powertrain emblem on skirt for EV / Hydrogen rigs -->
  ${s.hydrogen
    ? `<rect x="${skirtMidX - 18}" y="192" width="36" height="15" rx="3" fill="#0f172a" stroke="#38bdf8" stroke-width="0.8"/><text x="${skirtMidX}" y="203" text-anchor="middle" font-family="Arial, sans-serif" font-weight="800" font-size="8" fill="#38bdf8">H₂</text>`
    : s.electric
      ? `<rect x="${skirtMidX - 14}" y="191" width="28" height="17" rx="3" fill="#0f172a" stroke="#3ddc97" stroke-width="0.8"/><path d="M${skirtMidX + 2},194 L${skirtMidX - 5},201 L${skirtMidX},201 L${skirtMidX - 2},206 L${skirtMidX + 6},198 L${skirtMidX + 1},198 Z" fill="#3ddc97"/>`
      : ''}

  <rect x="332" y="194" width="30" height="11" rx="5.5" fill="url(#${u}chromeH)"/>
  ${rearCabHardware}

  <!-- Fifth-wheel mount plate + locking saddle jaws centered at kingpinX -->
  <rect x="${d0 - 30}" y="172" width="${dn - d0 + 60}" height="7" rx="2" fill="#272d35"/>
  <rect x="${d0 - 30}" y="172" width="${dn - d0 + 60}" height="2" fill="#5b636d"/>
  <path d="M${kingpinX - 18},173 L${kingpinX - 10},166 L${kingpinX + 10},166 L${kingpinX + 18},173 Z" fill="#161b22" stroke="#64748b" stroke-width="1"/>
  ${is6x2 ? `<circle cx="256" cy="219" r="9" fill="#334155" stroke="#94a3b8" stroke-width="1"/>` : ''}

  ${axleGroup(u, driveX, moving, { color: P.cabDark, kind: 'drive' })}

  <!-- CAB BODY -->
  <use href="#${u}cabpath" fill="url(#${u}cab)"/>
  <use href="#${u}cabpath" fill="url(#${u}sheen)"/>
  <g clip-path="url(#${u}cabclip)">
    <circle cx="95" cy="219" r="38" fill="#06080b"/>
    <circle cx="95" cy="219" r="38" fill="none" stroke="#3a4049" stroke-width="2"/>
    ${s.skirt ? `<path d="M34,188 L${R},186 L${R},204 L38,204 Z" fill="#000" opacity=".24"/>` : ''}
    <path d="M27,170 L${R},166 L${R},172 L27,176 Z" fill="url(#${u}gold)"/>
    <path d="M36,132 L${R - 4},130" stroke="#ffffff" stroke-opacity=".18" stroke-width="1.2"/>
  </g>
  <path d="M40,118 L${68 + rk},${y + 15} Q${73 + rk},${y + 3} ${fx},${y + 2} L${R - 24 - rr},${y}" fill="none" stroke="${P.cabEdge}" stroke-opacity=".65" stroke-width="1.5"/>
  <path d="M30,206 L${R},204" stroke="#000" stroke-opacity=".55" stroke-width="2"/>
  ${deflector}

  <!-- Roof clearance amber LEDs -->
  <circle cx="${fx + 6}" cy="${y + 4}" r="1.8" fill="#fbbf24"/>
  <circle cx="${R - 28}" cy="${y + 3}" r="1.8" fill="#fbbf24"/>

  <!-- MAIN WINDOW WITH INTERIOR SILHOUETTES -->
  <use href="#${u}winmain" fill="url(#${u}glass)"/>
  <g clip-path="url(#${u}winclip)">
    ${cabInteriorSvg(96, 68, 122)}
    <path d="M${82 + rk},${y + 19} L${104 + rk},${y + 19} L76,122 L56,122 Z" fill="#fff" opacity=".18"/>
  </g>
  <use href="#${u}winmain" fill="none" stroke="#0a0f14" stroke-width="2.2"/>
  <!-- Wiper blade resting at windshield base -->
  <line x1="30" y1="119" x2="45" y2="115" stroke="#0b0e12" stroke-width="1.8" stroke-linecap="round"/>

  ${s.sleeperWindow && sleeper ? `<path d="M138,${y + 29} L${R - 12},${y + 29} L${R - 12},${y + 61} L138,${y + 61} Z" fill="url(#${u}glass)" stroke="#0a0f14" stroke-width="2"/>` : ''}
  <!-- Door shut line & recessed chrome handle -->
  <path d="M46,126 L130,126 L130,200 L38,200 Z" fill="none" stroke="#0a0f14" stroke-width="1.5" opacity=".75"/>
  <rect x="111" y="133" width="13" height="5" rx="2" fill="#0d1117"/>
  <rect x="112" y="134" width="11" height="3" rx="1.5" fill="url(#${u}chrome)"/>
  ${sleeper ? `<rect x="140" y="124" width="1.5" height="80" fill="#0a0f14" opacity=".65"/>` : ''}
  <!-- Stepped cab entry -->
  <rect x="40" y="196" width="48" height="5" rx="1" fill="#232830" stroke="#475569" stroke-width="0.6"/>
  <rect x="46" y="190" width="34" height="3.5" rx="1" fill="#181c22"/>

  ${mirrors}
  ${badge}
  ${headlightSvg(s)}
  ${grilleSvg(s)}
  ${bumper}
  <rect x="26" y="130" width="3" height="9" fill="#ffa21a"/>
  ${spinWheel(u, 95, moving, 219, 'steer')}

  <line x1="0" y1="250" x2="${vbW}" y2="250" stroke="#ffffff" stroke-opacity=".08" stroke-dasharray="6 8"/>
</svg>`;
}

