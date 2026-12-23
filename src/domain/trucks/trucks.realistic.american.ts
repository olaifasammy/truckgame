/**
 * American conventional tractors (Kenworth / Peterbilt / Freightliner / Mack / Ford).
 * Style comes from trucks.realistic.brands.ts (AmericanStyle). Faces left.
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
import { trailerLayout, renderRealisticTrailer } from './trucks.realistic.trailers';
import type { AmericanStyle } from './trucks.realistic.brands';

const HOOD = {
  long: {
    path: 'M26,202 L22,148 Q22,128 40,122 L164,117 L168,202 Z',
    top: 122,
    front: 22,
    gridTop: 136,
    edge: 'M40,122 L164,117',
    stripe: 'M20,150 L168,146 L168,153 L20,157 Z',
  },
  aero: {
    path: 'M30,202 L24,160 Q25,142 52,136 L166,116 L168,202 Z',
    top: 138,
    front: 24,
    gridTop: 148,
    edge: 'M52,136 L166,116',
    stripe: 'M20,168 L168,142 L168,149 L20,175 Z',
  },
  short: {
    path: 'M62,202 L58,150 Q58,134 76,130 L164,121 L168,202 Z',
    top: 132,
    front: 58,
    gridTop: 142,
    edge: 'M76,130 L164,121',
    stripe: 'M50,154 L168,148 L168,155 L50,161 Z',
  },
} as const;

function usDriveAxles(axle: string): { xs: number[]; kingpinX: number } {
  switch (axle) {
    case '4x2':
      return { xs: [456], kingpinX: 456 };
    case '6x2':
      return { xs: [426, 484], kingpinX: 455 };
    case '8x4':
      return { xs: [402, 456, 510], kingpinX: 456 };
    default:
      return { xs: [428, 484], kingpinX: 456 };
  }
}

function grilleSvg(s: AmericanStyle, fx: number, gt: number, chromeHId: string): string {
  const h = 194 - gt;
  const x = fx - 5;
  switch (s.grille) {
    case 'pete':
      return `<rect x="${x - 1}" y="${gt - 2}" width="15" height="${h + 4}" rx="3" fill="url(#${chromeHId})" stroke="#5b636d" stroke-width="1"/>
  <rect x="${x + 2}" y="${gt + 2}" width="9" height="${h - 4}" rx="1.5" fill="#0b0e12"/>
  <path d="M${x + 6.5} ${gt + 2}V${gt + h - 2}" stroke="#cfd6dc" stroke-width="1.6"/>
  <ellipse cx="${x + 6.5}" cy="${gt + 6}" rx="3.2" ry="1.8" fill="#c0392b" stroke="#e2e8f0" stroke-width="0.6"/>`;
    case 'fl': {
      const lines: string[] = [];
      for (let y = gt + 4; y < gt + h - 2; y += 4) lines.push(`M${x + 2} ${y}H${x + 11}`);
      return `<rect x="${x}" y="${gt}" width="13" height="${h}" rx="4" fill="#0b0e12" stroke="#cfd6dc" stroke-width="1.4"/>
  <path d="${lines.join('')}" stroke="#4b525a" stroke-width="1.2"/>`;
    }
    case 'mack':
      return `<rect x="${x}" y="${gt}" width="13" height="${h}" rx="2" fill="url(#${chromeHId})" stroke="#5b636d" stroke-width="1"/>
  <rect x="${x + 2}" y="${gt + 3}" width="9" height="${h - 6}" rx="1" fill="#0b0e12"/>
  <path d="M${x + 2} ${gt + h / 2}H${x + 11}" stroke="#e2e6ea" stroke-width="2.4"/>`;
    case 'volvo_us':
      return `<rect x="${x}" y="${gt}" width="13" height="${h}" rx="3" fill="#090c10" stroke="#cbd5e1" stroke-width="1.2"/>
  <path d="M${x + 2},${gt + 5} L${x + 11},${gt + h - 4}" stroke="#e2e8f0" stroke-width="2.2"/>
  <circle cx="${x + 6.5}" cy="${gt + h / 2}" r="2.8" fill="#090c10" stroke="#e2e8f0" stroke-width="1.1"/>`;
    case 'tesla':
      return '';
    default:
      return `<rect x="${x}" y="${gt}" width="13" height="${h}" rx="3" fill="url(#${chromeHId})" stroke="#5b636d" stroke-width="1"/>
  <g stroke="#3a4049" stroke-width="1.2"><path d="M${x + 3} ${gt + 5}V${gt + h - 4}M${x + 7} ${gt + 5}V${gt + h - 4}M${x + 11} ${gt + 5}V${gt + h - 4}"/></g>`;
  }
}

function getTeslaSemiSvg(
  s: AmericanStyle,
  axle: string,
  trailerType: string | null | undefined,
  opts: RealisticOpts
): string {
  const u = nextUid();
  const P = makePalette({ ...opts, paint: opts.paint || s.paint, accent: opts.accent || s.accent });
  const moving = !!opts.isMoving;
  const hasTrailer = !!trailerType && trailerType !== 'none';
  const { xs: driveX, kingpinX } = usDriveAxles(axle);
  const d0 = driveX[0];
  const dn = driveX[driveX.length - 1];
  const layout = hasTrailer ? trailerLayout(trailerType!, 414) : null;
  const vbW = layout ? layout.x1 + 36 : 560;
  const R = 336;
  const y = 36;
  const bc = badgeColor(P.paint, '#38bdf8');
  const wheelList = [105, ...driveX, ...(layout ? layout.axles : [])];

  const bodyPath = `M24,202 L20,170 Q22,148 48,136 L146,96 L186,42 Q194,30 214,30 L${R - 14},30 Q${R},30 ${R},46 L${R},194 L168,202 Z`;

  return `
${svgHead(vbW, moving)}
  <defs>
    ${baseDefs(u, P)}
    <path id="${u}tsbody" d="${bodyPath}"/>
    <clipPath id="${u}tsclip"><use href="#${u}tsbody"/></clipPath>
    <path id="${u}tswin" d="M138,104 L188,44 L238,44 L238,118 L142,118 Z"/>
    <clipPath id="${u}tswclip"><use href="#${u}tswin"/></clipPath>
  </defs>

  ${groundShadow(u, 16, vbW - 18, wheelList)}
  ${hasTrailer ? renderRealisticTrailer(trailerType!, u, P, 414, moving, !!opts.hasCargo, kingpinX, R) : ''}

  <rect x="64" y="196" width="${hasTrailer ? 456 : 466}" height="14" fill="#12161c"/>
  <!-- Enclosed under-floor belly pan & rear axle housing apron -->
  <rect x="138" y="186" width="${d0 - 172}" height="35" rx="2" fill="#0c1016"/>
  <rect x="${d0 - 20}" y="192" width="${dn - d0 + 58}" height="18" fill="#0c1016"/>
  <!-- Front steer arch rear lower mudguard -->
  <rect x="140" y="196" width="8" height="29" rx="1.5" fill="#0f1318" stroke="#333b45" stroke-width="0.9"/>
  <!-- Under-floor Megawatt Battery Pack & Continuous Flush Aero Side Skirts -->
  <rect x="142" y="176" width="${d0 - 178}" height="47" rx="5" fill="url(#${u}cab)" stroke="${P.cabEdge}" stroke-opacity="0.52" stroke-width="1.1"/>
  <rect x="146" y="179" width="${d0 - 186}" height="3.5" fill="#fff" opacity="0.2"/>
  <line x1="256" y1="180" x2="256" y2="215" stroke="#090d12" stroke-opacity="0.55" stroke-width="1.2"/>
  <rect x="143" y="214" width="${d0 - 180}" height="2.4" rx="1" fill="url(#${u}chrome)"/>
  <rect x="142" y="217" width="${d0 - 178}" height="7.5" rx="2" fill="#0c0f14" stroke="#262d36" stroke-width="0.8"/>
  <circle cx="164" cy="221" r="1.8" fill="#ffa21a"/>
  <circle cx="${d0 - 54}" cy="221" r="1.8" fill="#ffa21a"/>
  <path d="M196,191 L184,203 L192,203 L187,212 L203,197 L194,197 Z" fill="#3ddc97"/>
  <rect x="${d0 - 30}" y="172" width="${dn - d0 + 60}" height="8" rx="2" fill="#272d35"/>
  <path d="M${kingpinX - 18},173 L${kingpinX - 10},166 L${kingpinX + 10},166 L${kingpinX + 18},173 Z" fill="#161b22" stroke="#64748b"/>
  ${axleGroup(u, driveX, moving, { color: P.cabDark, kind: 'drive' })}

  <use href="#${u}tsbody" fill="url(#${u}cab)"/>
  <use href="#${u}tsbody" fill="url(#${u}sheen)"/>
  <g clip-path="url(#${u}tsclip)">
    <circle cx="105" cy="219" r="38" fill="#06080b"/>
    <circle cx="105" cy="219" r="38" fill="none" stroke="#3a4049" stroke-width="2"/>
    <path d="M20,162 L${R},154 L${R},160 L20,168 Z" fill="url(#${u}gold)"/>
  </g>
  <use href="#${u}tsbody" fill="none" stroke="${P.cabEdge}" stroke-opacity="0.55" stroke-width="1.4"/>

  <!-- Bullet Glass with centered driving seat silhouette -->
  <use href="#${u}tswin" fill="url(#${u}glass)"/>
  <g clip-path="url(#${u}tswclip)">
    ${cabInteriorSvg(208, 186, 118)}
    <path d="M172,46 L196,46 L160,118 L144,118 Z" fill="#fff" opacity=".2"/>
  </g>
  <use href="#${u}tswin" fill="none" stroke="#0a0f14" stroke-width="2.2"/>

  <!-- Flush LED Headlight Blade + Deep Aero Nose Chin Spoiler + Camera Arm -->
  <path d="M21,158 L46,144 L48,150 L22,163 Z" fill="#f8fafc" stroke="#38bdf8" stroke-width="0.9"/>
  <path d="M20,192 L67,192 L67,221 Q67,223 62,223 L26,223 Q20,223 20,217 Z" fill="url(#${u}cab)" stroke="${P.cabEdge}" stroke-opacity="0.55"/>
  <rect x="21" y="216" width="46" height="6.5" rx="2" fill="#0c0f14" stroke="#262d36" stroke-width="0.8"/>
  <rect x="132" y="106" width="16" height="4" rx="2" fill="#0f172a" stroke="#475569"/>
  <text x="262" y="180" font-family="Arial, sans-serif" font-weight="800" font-size="9" fill="${bc}" letter-spacing="1.2">SEMI EV</text>
  ${spinWheel(u, 105, moving, 219, 'steer')}
  <line x1="0" y1="250" x2="${vbW}" y2="250" stroke="#ffffff" stroke-opacity=".08" stroke-dasharray="6 8"/>
</svg>`;
}

export function getRealisticAmericanSvg(
  s: AmericanStyle,
  axle: string,
  trailerType: string | null | undefined,
  opts: RealisticOpts = {}
): string {
  if (s.teslaAero) {
    return getTeslaSemiSvg(s, axle, trailerType, opts);
  }

  const u = nextUid();
  const P = makePalette({ ...opts, paint: opts.paint || s.paint, accent: opts.accent || s.accent });
  const moving = !!opts.isMoving;
  const hasTrailer = !!trailerType && trailerType !== 'none';
  const { xs: driveX, kingpinX } = usDriveAxles(axle);
  const d0 = driveX[0];
  const dn = driveX[driveX.length - 1];
  const layout = hasTrailer ? trailerLayout(trailerType!, 414) : null;
  const vbW = layout ? layout.x1 + 36 : 560;
  const is8x4 = axle === '8x4';
  const is6x2 = axle === '6x2';

  const H = HOOD[s.hood];
  const y = s.roofY;
  const R = s.sleeper ? Math.round(238 + s.sleeperIn * 1.35) : 250;
  const longSleeper = s.sleeper && s.sleeperIn >= 80;
  const wW = longSleeper ? 54 : 40;
  const fx = H.front;
  const gt = H.gridTop;
  const sx = s.sleeper ? 240 : R + 4;

  const cabPath = `M166,192 L168,124 L190,${y + 10} Q194,${y} 206,${y} L${R - 12},${y} Q${R},${y} ${R},${y + 14} L${R},192 Z`;

  const tank = s.electric
    ? `<rect x="196" y="190" width="74" height="34" rx="4" fill="#16202b" stroke="#4b525a"/>
  <g stroke="#2d3b4e" stroke-width="2"><path d="M214 192V222M233 192V222M252 192V222"/></g>
  <path d="M236,196 L224,210 L232,210 L228,221 L243,204 L235,204 Z" fill="#3ddc97"/>`
    : `<rect x="196" y="194" width="74" height="30" rx="12" fill="url(#${u}chrome)" stroke="#334155" stroke-width="0.8"/>
  <rect x="204" y="199" width="58" height="2.2" fill="#fff" opacity=".46"/>
  <rect x="220" y="194" width="3" height="30" fill="#334155" opacity=".8"/>
  <rect x="246" y="194" width="3" height="30" fill="#334155" opacity=".8"/>
  <circle cx="208" cy="200" r="2.2" fill="#475569" stroke="#cbd5e1" stroke-width="0.6"/>`;

  // Chrome exhaust stacks with heat shields & slash-cut curved tips
  let stacks = '';
  if (s.stacks >= 1) {
    stacks += `<path d="M${sx},${y - 10} Q${sx + 2},${y - 20} ${sx + 12},${y - 22} L${sx + 14},${y - 15} Q${sx + 9},${y - 13} ${sx + 10},${y - 6} L${sx + 10},192 L${sx},192 Z" fill="url(#${u}chromeH)"/>
  <rect x="${sx - 1}" y="${y + 26}" width="12" height="72" rx="2" fill="url(#${u}chromeH)" stroke="#475569" stroke-width="0.6"/>
  <rect x="${sx}" y="150" width="10" height="3" fill="#3a4049" opacity=".75"/>`;
  }
  if (s.stacks === 2) {
    stacks += `<path d="M${sx + 15},${y - 6} Q${sx + 17},${y - 16} ${sx + 26},${y - 17} L${sx + 27},${y - 11} Q${sx + 22},${y - 9} ${sx + 23},192 L${sx + 15},192 Z" fill="url(#${u}chromeH)" opacity=".92"/>`;
  }
  if (s.stacks === 0 && !s.electric) {
    stacks += `<rect x="${R + 2}" y="${y + 6}" width="7" height="${186 - (y + 6)}" rx="3" fill="url(#${u}chromeH)"/>`;
  }

  // External chrome Vortox air cleaners on classic long-nose hoods
  const airCleaners = s.airCleaners
    ? `<rect x="150" y="132" width="16" height="44" rx="4" fill="url(#${u}chromeH)" stroke="#334155" stroke-width="0.8"/>
       <rect x="152" y="136" width="12" height="8" rx="1" fill="#1e242c"/>
       <rect x="153" y="176" width="10" height="4" fill="#334155"/>`
    : '';

  const bumper =
    s.bumper === 'steel'
      ? `<rect x="${fx - 14}" y="186" width="${Math.max(40, 67 - (fx - 14))}" height="28" rx="3" fill="#1f242b" stroke="#5b636d" stroke-width="1"/>
         <rect x="${fx - 14}" y="186" width="${Math.max(40, 67 - (fx - 14))}" height="3.5" fill="#7c8791"/>
         <rect x="${fx - 12}" y="211" width="${Math.max(36, 65 - (fx - 12))}" height="7" rx="2" fill="#101419" stroke="#3f4752" stroke-width="0.8"/>
         <circle cx="${fx - 4}" cy="203" r="2.4" fill="#9aa3ad"/>`
      : s.bumper === 'aero'
        ? `<path d="M${fx - 10},192 L67,192 L67,221 L${fx - 4},221 Q${fx - 10},221 ${fx - 10},215 Z" fill="url(#${u}cab)" stroke="${P.cabEdge}" stroke-opacity=".58"/>
           <rect x="${fx - 9}" y="215" width="${Math.max(30, 76 - fx)}" height="6.5" rx="2" fill="#0c0f14" stroke="#262d36" stroke-width="0.8"/>`
        : `<rect x="${fx - 12}" y="195" width="${Math.max(34, 67 - (fx - 12))}" height="17" rx="3" fill="url(#${u}chrome)" stroke="#334155" stroke-width="0.7"/>
           <rect x="${fx - 11}" y="210" width="${Math.max(32, 65 - (fx - 11))}" height="8" rx="2" fill="#101419" stroke="#363e49" stroke-width="0.8"/>`;

  const louvres =
    s.hood === 'aero'
      ? `<path d="M118,134 L158,127" stroke="#000" stroke-opacity=".28" stroke-width="1.6"/>`
      : `<path d="M110,${H.top + 12} L144,${H.top + 11} M110,${H.top + 16} L144,${H.top + 15} M110,${H.top + 20} L144,${H.top + 19}" stroke="#000" stroke-opacity=".3" stroke-width="1.6"/>`;

  const bulldog = s.bulldog
    ? `<path transform="translate(${fx + 8},${H.top - 1})" d="M0,0 L0,-9 Q3,-15 9,-13 L15,-15 L17,-9 L13,-5 L11,0 Z" fill="${P.goldTop}" stroke="${P.goldLow}" stroke-width=".8"/>`
    : '';

  const sleeperBits = s.sleeper
    ? `
  <rect x="${R - 20 - wW}" y="${y + 32}" width="${wW}" height="30" rx="3" fill="url(#${u}glass)" stroke="#0a0f14" stroke-width="2"/>
  <rect x="${R - 20 - wW}" y="${y + 72}" width="${wW}" height="3" fill="#0a0f14" opacity=".5"/>
  <rect x="${R - 20 - wW}" y="${y + 78}" width="${wW}" height="3" fill="#0a0f14" opacity=".5"/>
  ${
    longSleeper
      ? `<rect x="${R - 20 - wW}" y="${y + 86}" width="${wW}" height="22" rx="2" fill="#000" opacity=".18"/>
         <rect x="${R - 70}" y="${y - 4}" width="26" height="5" rx="2" fill="url(#${u}chrome)"/>`
      : ''
  }
  ${
    s.fairing
      ? `<path d="M${R},${y + 12} L${R + 16},${y + 30} L${R + 16},176 L${R},184 Z" fill="${P.cabDark}" stroke="${P.cabEdge}" stroke-opacity=".5" stroke-width="1"/>
         <path d="M${R + 4},${y + 24} L${R + 12},${y + 36}" stroke="#fff" stroke-opacity=".28" stroke-width="1.2"/>
         <path d="M180,${y + 12} Q232,${y - 22} ${R - 4},${y - 10} L${R - 4},${y + 2} L206,${y + 3} Z" fill="url(#${u}cab)" stroke="${P.cabEdge}" stroke-opacity=".6" stroke-width="1"/>
         <path d="M196,${y - 2} Q236,${y - 22} ${R - 10},${y - 12}" fill="none" stroke="#fff" stroke-opacity=".48" stroke-width="1.3"/>`
      : ''
  }`
    : '';

  const bc = badgeColor(P.paint, P.goldTop);
  const badge =
    `<text x="180" y="187" font-family="Arial, sans-serif" font-weight="800" font-size="8" fill="${bc}" opacity=".94" letter-spacing=".6">${s.badge}</text>` +
    (s.v8 && s.sleeper ? `<text x="${R - 36}" y="187" font-family="Arial, sans-serif" font-weight="800" font-size="9" fill="${bc}" opacity=".94" letter-spacing="1">V8</text>` : '') +
    (s.electric ? `<text x="${s.sleeper ? R - 36 : R - 32}" y="187" font-family="Arial, sans-serif" font-weight="800" font-size="9" fill="#3ddc97" letter-spacing="1">EV</text>` : '');

  const grille = grilleSvg(s, fx, gt, `${u}chromeH`);
  const headlight =
    s.grille === 'volvo_us'
      ? `<path d="M${fx - 6},${gt - 14} L${fx + 10},${gt - 18} L${fx + 10},${gt - 4} L${fx - 5},${gt - 2} Z" fill="#18202b" stroke="#9aa3ad"/><path d="M${fx - 3},${gt - 10} L${fx + 7},${gt - 13}" stroke="#ffffff" stroke-width="1.6"/>`
      : `<rect x="${fx - 6}" y="${gt - 12}" width="14" height="10" rx="3" fill="#18202b" stroke="#9aa3ad" stroke-width="1"/><ellipse cx="${fx}" cy="${gt - 7}" rx="4" ry="3" fill="#fffbeb"/>`;
  const wheelList = [105, ...driveX, ...(layout ? layout.axles : [])];

  return `
${svgHead(vbW, moving)}
  <defs>
    ${baseDefs(u, P)}
    <path id="${u}hood" d="${H.path}"/>
    <clipPath id="${u}hoodclip"><use href="#${u}hood"/></clipPath>
    <path id="${u}cabp" d="${cabPath}"/>
    <clipPath id="${u}cabclip"><use href="#${u}cabp"/></clipPath>
    <path id="${u}uswin" d="M178,124 L196,${y + 14} L232,${y + 14} L232,124 Z"/>
    <clipPath id="${u}uswinclip"><use href="#${u}uswin"/></clipPath>
  </defs>

  ${groundShadow(u, 16, vbW - 18, wheelList)}
  ${hasTrailer ? renderRealisticTrailer(trailerType!, u, P, 414, moving, !!opts.hasCargo, kingpinX, R) : ''}

  <!-- CHASSIS, UNDERBODY BELLY PAN & FIFTH WHEEL -->
  <rect x="60" y="196" width="${hasTrailer ? 470 : 476}" height="14" fill="#12161c"/>
  <rect x="60" y="196" width="${hasTrailer ? 470 : 476}" height="2" fill="#3a414b"/>
  <!-- Continuous dark structural belly pan eliminating exposed skeleton gaps between steer and drive wheels -->
  <rect x="138" y="188" width="${d0 - 170}" height="32" rx="2" fill="#0c1016"/>
  <rect x="${d0 - 20}" y="192" width="${dn - d0 + 58}" height="18" fill="#0c1016"/>
  <!-- Rear steer mudguard apron sealing wheel well to side skirt -->
  <rect x="140" y="196" width="8" height="29" rx="1.5" fill="#0f1318" stroke="#333b45" stroke-width="0.9"/>

  ${s.fairing || s.electric || s.hood === 'aero'
    ? `
    <!-- Continuous Full-Depth Aero Side Chassis Fairing Skirt -->
    <rect x="142" y="186" width="${d0 - 178}" height="37" rx="4" fill="url(#${u}cab)" stroke="${P.cabEdge}" stroke-opacity="0.68" stroke-width="1.1"/>
    <rect x="146" y="189" width="${d0 - 186}" height="3" fill="#fff" opacity="0.22"/>
    <line x1="196" y1="189" x2="196" y2="215" stroke="#090d12" stroke-opacity="0.58" stroke-width="1.2"/>
    <line x1="274" y1="189" x2="274" y2="215" stroke="#090d12" stroke-opacity="0.58" stroke-width="1.2"/>
    <rect x="144" y="213" width="${d0 - 182}" height="2.4" rx="1" fill="url(#${u}chrome)"/>
    <rect x="143" y="216" width="${d0 - 180}" height="7.5" rx="2" fill="#0c0f14" stroke="#262d36" stroke-width="0.8"/>
    <circle cx="168" cy="220" r="1.7" fill="#ffa21a"/>
    <circle cx="242" cy="220" r="1.7" fill="#ffa21a"/>
    <circle cx="${d0 - 52}" cy="220" r="1.7" fill="#ffa21a"/>
    ${s.electric
      ? `<rect x="214" y="194" width="42" height="17" rx="3" fill="#0f172a" stroke="#3ddc97" stroke-width="0.85"/>
         <path d="M237,196 L229,203 L235,203 L232,209 L242,200 L236,200 Z" fill="#3ddc97"/>`
      : `<rect x="156" y="195" width="32" height="4" rx="1" fill="#181e26" stroke="#3f4752" stroke-width="0.6"/>
         <rect x="156" y="203" width="32" height="4" rx="1" fill="#181e26" stroke="#3f4752" stroke-width="0.6"/>`}`
    : `
    <!-- Classic Enclosed Under-Cab Step Box, Skirted Tank Cradle & Side Locker -->
    <rect x="144" y="192" width="50" height="29" rx="3" fill="#1a1f26" stroke="#3e4652" stroke-width="1"/>
    <rect x="148" y="196" width="42" height="4" rx="1" fill="url(#${u}chrome)"/>
    <rect x="148" y="205" width="42" height="4" rx="1" fill="url(#${u}chrome)"/>
    <rect x="195" y="213" width="76" height="9" rx="2" fill="#0d1117" stroke="#2c333d" stroke-width="0.8"/>
    ${tank}
    <rect x="272" y="188" width="${d0 - 308}" height="32" rx="3" fill="#1b2027" stroke="#47515e" stroke-width="0.9"/>
    <rect x="276" y="191" width="${Math.max(20, d0 - 316)}" height="3" fill="#fff" opacity=".12"/>
    <rect x="274" y="214" width="${Math.max(24, d0 - 312)}" height="7" rx="2" fill="#0c0f14" stroke="#262d36" stroke-width="0.8"/>
    <rect x="296" y="198" width="14" height="4" rx="2" fill="url(#${u}chrome)"/>
    <circle cx="${d0 - 52}" cy="218" r="1.6" fill="#ffa21a"/>`}

  <!-- Fifth-wheel slide plate + locking saddle jaws centered at kingpinX -->
  <rect x="${d0 - 30}" y="172" width="${dn - d0 + 60}" height="8" rx="2" fill="#272d35"/>
  <rect x="${d0 - 30}" y="172" width="${dn - d0 + 60}" height="2" fill="#5b636d"/>
  <path d="M${kingpinX - 18},173 L${kingpinX - 10},166 L${kingpinX + 10},166 L${kingpinX + 18},173 Z" fill="#161b22" stroke="#64748b" stroke-width="1"/>
  ${is6x2 ? `<circle cx="426" cy="219" r="9" fill="#334155" stroke="#94a3b8" stroke-width="1"/>` : ''}

  ${axleGroup(u, driveX, moving, { color: P.cabDark, kind: 'drive' })}

  <!-- HOOD -->
  <use href="#${u}hood" fill="url(#${u}cab)"/>
  <use href="#${u}hood" fill="url(#${u}sheen)"/>
  <g clip-path="url(#${u}hoodclip)">
    <circle cx="105" cy="219" r="38" fill="#06080b"/>
    <circle cx="105" cy="219" r="38" fill="none" stroke="#3a4049" stroke-width="2"/>
    <path d="${H.stripe}" fill="url(#${u}gold)"/>
    ${louvres}
  </g>
  <path d="${H.edge}" stroke="${P.cabEdge}" stroke-opacity=".75" stroke-width="1.6"/>
  ${bulldog}
  ${airCleaners}
  <!-- Front sculpted fender -->
  <path d="M58,206 Q58,168 105,166 Q152,168 152,206 L146,206 Q146,180 105,180 Q64,180 64,206 Z" fill="url(#${u}cab)" stroke="${P.cabEdge}" stroke-opacity=".6" stroke-width="1"/>
  ${grille}
  ${headlight}
  <rect x="${fx - 5}" y="${gt + 34}" width="5" height="8" fill="#ffa21a"/>
  ${bumper}

  <!-- CAB + SLEEPER -->
  <use href="#${u}cabp" fill="url(#${u}cab)"/>
  <use href="#${u}cabp" fill="url(#${u}sheen)"/>
  <path d="M168,124 L190,${y + 10} Q194,${y} 206,${y} L${R - 12},${y}" fill="none" stroke="${P.cabEdge}" stroke-opacity=".65" stroke-width="1.5"/>
  <path d="M166,190 L${R},190" stroke="#000" stroke-opacity=".5" stroke-width="2"/>
  <path d="M166,166 L${R},164 L${R},170 L166,172 Z" fill="url(#${u}gold)" clip-path="url(#${u}cabclip)"/>

  <!-- Main Door Glass with Interior Seat & Steering Wheel -->
  <use href="#${u}uswin" fill="url(#${u}glass)"/>
  <g clip-path="url(#${u}uswinclip)">
    ${cabInteriorSvg(208, 186, 124)}
    <path d="M200,${y + 16} L216,${y + 16} L194,124 L180,124 Z" fill="#fff" opacity=".18"/>
  </g>
  <use href="#${u}uswin" fill="none" stroke="#0a0f14" stroke-width="2"/>

  <!-- Door shut line & chrome handle -->
  <path d="M174,128 L238,128 L238,192 L168,192 Z" fill="none" stroke="#0a0f14" stroke-width="1.5" opacity=".78"/>
  <rect x="215" y="139" width="14" height="5" rx="2" fill="#0d1117"/>
  <rect x="216" y="140" width="12" height="3" rx="1.5" fill="url(#${u}chrome)"/>
  <rect x="238" y="${y}" width="1.6" height="${192 - y}" fill="#0a0f14" opacity=".65"/>
  ${sleeperBits}
  ${s.visor ? `<path d="M182,${y + 18} Q186,${y + 6} 196,${y + 4} L232,${y + 4} L232,${y + 10} L196,${y + 10} Z" fill="${P.cabDark}" stroke="${P.cabEdge}" stroke-opacity=".5"/>` : ''}
  <!-- Cab roof clearance amber lights -->
  <circle cx="204" cy="${y + 2}" r="1.8" fill="#fbbf24"/>
  <circle cx="224" cy="${y + 2}" r="1.8" fill="#fbbf24"/>

  <rect x="172" y="192" width="48" height="5" rx="1" fill="#232830"/>
  <!-- West-coast chrome mirror + spotter -->
  <rect x="158" y="${y + 36}" width="9" height="36" rx="3" fill="url(#${u}chrome)" stroke="#334155" stroke-width="0.9"/>
  <rect x="159" y="${y + 64}" width="7" height="7" rx="2" fill="#1e293b" stroke="#cbd5e1" stroke-width="0.6"/>
  <rect x="167" y="${y + 42}" width="13" height="2.4" fill="url(#${u}chrome)"/>
  <rect x="167" y="${y + 62}" width="13" height="2.4" fill="url(#${u}chrome)"/>

  ${badge}
  ${stacks}
  ${spinWheel(u, 105, moving, 219, 'steer')}

  <line x1="0" y1="250" x2="${vbW}" y2="250" stroke="#ffffff" stroke-opacity=".08" stroke-dasharray="6 8"/>
</svg>`;
}

