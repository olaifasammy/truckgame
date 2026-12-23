/**
 * Realistic side-view Rigid trucks (Box, Tipper, Tanker, Flatbed).
 */
import {
  makePalette,
  nextUid,
  baseDefs,
  svgHead,
  spinWheel,
  badgeColor,
  axleGroup,
  darken,
  lighten,
  groundShadow,
  cabInteriorSvg,
} from './trucks.realistic.shared';
import type { RealisticOpts } from './trucks.realistic.shared';
import { pickCabSpec } from './trucks.realistic.brands';

function rigidDriveAxles(axle: string): number[] {
  switch (axle) {
    case '4x2':
      return [344];
    case '8x4':
      return [266, 316, 366];
    default:
      return [304, 358];
  }
}

export function getRealisticRigidSvg(
  model: any,
  axle: string,
  trailerType: string,
  opts: RealisticOpts
): string {
  const spec = pickCabSpec(model);
  const u = nextUid();
  const moving = !!opts.isMoving;

  const vbW = 444;
  const driveX = rigidDriveAxles(axle);
  const isUs = spec?.family === 'american';
  const s = spec?.family === 'american' ? spec.us : spec?.family === 'euro' ? spec.euro : null;
  const P = makePalette({
    ...opts,
    paint: opts.paint || s?.paint || '#2b4a6f',
    accent: opts.accent || s?.accent || '#c9a24f',
  });
  const bc = badgeColor(P.paint, P.goldTop);

  const bodyX0 = isUs ? 176 : 168;
  const bodyW = vbW - bodyX0 - 18;
  const wheelList = [95, ...driveX];

  const cabPath = isUs
    ? `M30,206 L28,162 Q30,142 54,136 L112,126 L124,80 Q128,70 142,70 L170,70 L170,204 Z`
    : `M30,208 L26,150 Q26,128 40,116 L66,68 Q71,58 84,58 L160,58 Q164,58 164,66 L164,204 Z`;

  let bodyContent = '';
  switch (trailerType) {
    case 'rigid_tipper':
    case 'tipper': {
      const ribs = [0.22, 0.44, 0.66, 0.85]
        .map(p => `<line x1="${Math.round(bodyX0 + bodyW * p)}" y1="84" x2="${Math.round(bodyX0 + bodyW * p)}" y2="188" stroke="#000" stroke-opacity=".28" stroke-width="2.5"/>`)
        .join('');
      bodyContent = `
        <!-- Front hydraulic hoist ram -->
        <line x1="${bodyX0 + 8}" y1="186" x2="${bodyX0 + 22}" y2="96" stroke="url(#${u}chromeH)" stroke-width="8" stroke-linecap="round"/>
        <!-- Cab spill-guard canopy -->
        <path d="M${bodyX0 - 30},68 L${bodyX0 + 10},68 L${bodyX0 + 10},86 L${bodyX0 - 14},86 Z" fill="url(#${u}body)" stroke="#0b0c0e" stroke-width="1"/>
        <!-- Ribbed dump body -->
        <path d="M${bodyX0},80 L${vbW - 22},84 L${vbW - 28},190 L${bodyX0},190 Z" fill="url(#${u}body)" stroke="#0b0c0e" stroke-opacity=".65" stroke-width="1.2"/>
        ${ribs}
        <rect x="${bodyX0}" y="146" width="${bodyW - 6}" height="6" fill="url(#${u}gold)"/>
        <path d="M${bodyX0},80 L${vbW - 22},84" stroke="url(#${u}chrome)" stroke-width="4"/>`;
      break;
    }
    case 'rigid_tanker':
    case 'tanker':
      bodyContent = `
        <rect x="${bodyX0 + 24}" y="176" width="22" height="16" fill="#1e242c"/>
        <rect x="${vbW - 76}" y="176" width="22" height="16" fill="#1e242c"/>
        <rect x="${bodyX0 + 2}" y="72" width="${bodyW - 8}" height="108" rx="44" fill="url(#${u}chrome)" stroke="#334155" stroke-width="1.2"/>
        <rect x="${bodyX0 + 26}" y="82" width="${bodyW - 56}" height="5" rx="2.5" fill="#fff" opacity=".36"/>
        <rect x="${bodyX0 + 60}" y="66" width="${bodyW - 120}" height="4" fill="#1e242c"/>
        ${[0.3, 0.52, 0.74]
          .map(p => `<rect x="${Math.round(bodyX0 + bodyW * p - 10)}" y="62" width="20" height="8" rx="3" fill="#475569" stroke="#cbd5e1" stroke-width="0.7"/>`)
          .join('')}
        <rect x="${bodyX0 + 24}" y="124" width="${bodyW - 52}" height="7" fill="url(#${u}gold)"/>`;
      break;
    case 'rigid_flatbed':
    case 'flatbed':
      bodyContent = `
        <rect x="${bodyX0}" y="100" width="8" height="86" rx="2" fill="url(#${u}chromeH)"/>
        <rect x="${bodyX0}" y="178" width="${bodyW}" height="14" rx="2" fill="#1e242c" stroke="#64748b" stroke-width="1"/>
        <rect x="${bodyX0 + 18}" y="138" width="90" height="40" rx="2" fill="${lighten(P.trailerPaint, 0.12)}" stroke="#0b0c0e" stroke-opacity=".6"/>
        <rect x="${bodyX0 + 120}" y="126" width="110" height="52" rx="2" fill="${P.trailerPaint}" stroke="#0b0c0e" stroke-opacity=".6"/>
        <rect x="${bodyX0 + 58}" y="136" width="5" height="44" fill="${P.accent}"/>
        <rect x="${bodyX0 + 172}" y="124" width="5" height="56" fill="${P.accent}"/>`;
      break;
    case 'rigid_box':
    case 'curtain':
    case 'box':
    case 'reefer':
    default: {
      const panels = [0.22, 0.44, 0.66, 0.86]
        .map(p => `<line x1="${Math.round(bodyX0 + bodyW * p)}" y1="44" x2="${Math.round(bodyX0 + bodyW * p)}" y2="182" stroke="#fff" stroke-opacity=".07" stroke-width="2"/>`)
        .join('');
      bodyContent = `
        <rect x="${bodyX0}" y="176" width="${bodyW}" height="13" fill="#12161c"/>
        <rect x="${bodyX0}" y="40" width="${bodyW}" height="146" rx="3" fill="url(#${u}body)" stroke="#0b0c0e" stroke-opacity=".5"/>
        <rect x="${bodyX0}" y="40" width="${bodyW}" height="146" rx="3" fill="url(#${u}sheen)"/>
        ${panels}
        <rect x="${bodyX0}" y="138" width="${bodyW}" height="7" fill="url(#${u}gold)"/>
        <rect x="${bodyX0 - 2}" y="37" width="${bodyW + 4}" height="7" rx="2" fill="url(#${u}chrome)"/>
        <rect x="${bodyX0 - 2}" y="178" width="${bodyW + 4}" height="9" rx="2" fill="url(#${u}chrome)"/>
        <rect x="${vbW - 24}" y="42" width="7" height="144" rx="2" fill="url(#${u}chromeH)"/>
        <!-- Tail-lift hinge & amber marker LEDs -->
        <rect x="${vbW - 19}" y="160" width="5" height="14" rx="1.5" fill="#d6141b"/>
        <circle cx="${bodyX0 + 36}" cy="182" r="2.2" fill="#ffa21a"/>
        <circle cx="${bodyX0 + 132}" cy="182" r="2.2" fill="#ffa21a"/>`;
      break;
    }
  }

  const tankX1 = axle === '8x4' ? 218 : 254;
  const powerPack = s?.electric
    ? `<rect x="172" y="186" width="${tankX1 - 172}" height="28" rx="4" fill="#16202b" stroke="#475569"/>
       <path d="M196,191 L188,202 L194,202 L190,210 L202,198 L195,198 Z" fill="#3ddc97"/>`
    : `<rect x="172" y="188" width="${tankX1 - 172}" height="26" rx="7" fill="url(#${u}chrome)" stroke="#334155" stroke-width="0.7"/>
       <rect x="186" y="188" width="2.5" height="26" fill="#334155"/>`;

  const glassPath = isUs
    ? `M126,84 L158,84 L158,132 L114,132 Z`
    : `M46,120 L70,70 Q73,66 80,66 L124,66 L124,120 Z`;

  return `
${svgHead(vbW, moving)}
  <defs>
    ${baseDefs(u, P)}
    <path id="${u}cabpath" d="${cabPath}"/>
    <clipPath id="${u}cabclip"><use href="#${u}cabpath"/></clipPath>
    <path id="${u}rwin" d="${glassPath}"/>
    <clipPath id="${u}rwinclip"><use href="#${u}rwin"/></clipPath>
  </defs>

  ${groundShadow(u, 18, vbW - 14, wheelList)}

  <!-- CHASSIS & ENCLOSED UNDERBODY APRON -->
  <rect x="44" y="192" width="${vbW - 64}" height="15" fill="#12161c"/>
  <rect x="44" y="192" width="${vbW - 64}" height="2" fill="#3a414b"/>
  <rect x="128" y="186" width="${Math.max(40, driveX[0] - 166)}" height="32" rx="2" fill="#0d1117"/>
  <rect x="131" y="196" width="8" height="29" rx="1.5" fill="#0f1318" stroke="#333b45" stroke-width="0.9"/>
  ${powerPack}
  ${(() => {
    const skX0 = 138;
    const skX1 = driveX[0] - 42;
    const skW = skX1 - skX0;
    if (skW < 28) return '';
    const isClosedBody = trailerType === 'rigid_box' || trailerType === 'box' || trailerType === 'curtain' || trailerType === 'reefer';
    if (isClosedBody) {
      return `<rect x="${skX0}" y="184" width="${skW}" height="38" rx="3" fill="${darken(P.trailerPaint, 0.45)}" stroke="#0b0c0e" stroke-opacity=".65"/>
        <rect x="${skX0 + 2}" y="186" width="${skW - 4}" height="3" fill="#fff" opacity=".15"/>
        <rect x="${skX0 + 2}" y="212" width="${skW - 4}" height="2.4" rx="1" fill="url(#${u}chrome)"/>
        <rect x="${skX0 + 1}" y="215" width="${skW - 2}" height="7.5" rx="2" fill="#0c0f14" stroke="#262d36" stroke-width="0.8"/>
        <circle cx="${skX0 + 16}" cy="219" r="1.6" fill="#ffa21a"/>
        ${s?.electric ? `<path d="M${skX0 + Math.round(skW / 2) + 2},192 L${skX0 + Math.round(skW / 2) - 5},199 L${skX0 + Math.round(skW / 2)},199 L${skX0 + Math.round(skW / 2) - 2},205 L${skX0 + Math.round(skW / 2) + 6},197 L${skX0 + Math.round(skW / 2) + 1},197 Z" fill="#3ddc97"/>` : ''}`;
    }
    return `<rect x="${skX0}" y="189" width="${skW}" height="26" rx="2" fill="#171c23" stroke="#3c4552" stroke-width="0.9"/>
      <rect x="${skX0}" y="192" width="${skW}" height="4" rx="1" fill="url(#${u}chrome)"/>
      <rect x="${skX0}" y="206" width="${skW}" height="4" rx="1" fill="url(#${u}chrome)"/>
      <rect x="${skX0 + 8}" y="189" width="3" height="26" fill="#2c3440"/>
      <rect x="${skX1 - 11}" y="189" width="3" height="26" fill="#2c3440"/>
      <circle cx="${skX0 + 18}" cy="213" r="1.5" fill="#ffa21a"/>`;
  })()}
  ${axleGroup(u, driveX, moving, { color: P.cabDark, kind: 'drive' })}

  <!-- RIGID BODY -->
  ${bodyContent}

  <!-- CAB -->
  <use href="#${u}cabpath" fill="url(#${u}cab)"/>
  <use href="#${u}cabpath" fill="url(#${u}sheen)"/>
  <g clip-path="url(#${u}cabclip)">
    <circle cx="95" cy="219" r="38" fill="#06080b"/>
    <circle cx="95" cy="219" r="38" fill="none" stroke="#3a4049" stroke-width="2"/>
    <path d="M27,168 L${bodyX0},164 L${bodyX0},170 L27,174 Z" fill="url(#${u}gold)"/>
  </g>
  <use href="#${u}cabpath" fill="none" stroke="${P.cabEdge}" stroke-opacity=".55" stroke-width="1.3"/>

  <!-- GLASS + INTERIOR -->
  <use href="#${u}rwin" fill="url(#${u}glass)"/>
  <g clip-path="url(#${u}rwinclip)">
    ${cabInteriorSvg(isUs ? 138 : 94, isUs ? 124 : 68, isUs ? 132 : 120)}
    <path d="${isUs ? 'M130,86 L144,86 L128,132 L116,132 Z' : 'M78,68 L96,68 L72,120 L56,120 Z'}" fill="#fff" opacity=".18"/>
  </g>
  <use href="#${u}rwin" fill="none" stroke="#0a0f14" stroke-width="2.2"/>

  <!-- DOOR & STEP & MIRROR -->
  <path d="${isUs ? 'M116,134 L160,134 L160,196 L114,196 Z' : 'M46,124 L126,124 L126,198 L38,198 Z'}" fill="none" stroke="#0a0f14" stroke-width="1.5" opacity=".78"/>
  <rect x="${isUs ? 142 : 108}" y="140" width="12" height="4" rx="2" fill="url(#${u}chrome)"/>
  <rect x="40" y="194" width="42" height="5" rx="1" fill="#232830"/>
  <rect x="${isUs ? 104 : 40}" y="${isUs ? 92 : 90}" width="8" height="28" rx="3" fill="#0f141b" stroke="#475569"/>
  <rect x="${isUs ? 112 : 48}" y="${isUs ? 102 : 100}" width="10" height="2.6" fill="#0f141b"/>

  <!-- HEADLIGHT / GRILLE / BUMPER -->
  <path d="M26,150 L40,145 L41,160 L27,164 Z" fill="#18202b" stroke="#9aa3ad" stroke-width="1"/>
  <ellipse cx="34" cy="154" rx="3.4" ry="2.8" fill="#fffbeb"/>
  <rect x="28" y="168" width="14" height="24" rx="2" fill="#090c10" stroke="#5b636d"/>
  <g stroke="#6b737c" stroke-width="1"><path d="M30 172H40M30 177H40M30 182H40M30 187H40"/></g>
  <path d="M19,193 L55,193 L56,217 Q56,220 51,220 L23,220 Q19,220 19,215 Z" fill="url(#${u}cab)" stroke="${P.cabEdge}" stroke-opacity=".55" stroke-width="1"/>
  <rect x="20" y="194" width="30" height="11" rx="3" fill="url(#${u}chrome)" stroke="#334155" stroke-width="0.7"/>
  <rect x="19" y="213" width="37" height="6.5" rx="2" fill="#0c0f14" stroke="#262d36" stroke-width="0.8"/>
  <text x="${isUs ? 120 : 52}" y="160" font-family="Arial, sans-serif" font-weight="800" font-size="8" fill="${bc}" opacity=".94">${s?.badge || 'RIGID'}</text>

  ${spinWheel(u, 95, moving, 219, 'steer')}
  <rect x="${vbW - 22}" y="194" width="8" height="22" rx="2" fill="#151920" stroke="#475569" stroke-width="0.8"/>
  <rect x="${vbW - 22}" y="194" width="8" height="12" rx="2" fill="#d6141b"/>
  <rect x="${vbW - 28}" y="212" width="12" height="5" rx="1" fill="#dc2626" stroke="#e2e8f0" stroke-width="0.5"/>

  <line x1="0" y1="250" x2="${vbW}" y2="250" stroke="#ffffff" stroke-opacity=".08" stroke-dasharray="6 8"/>
</svg>`;
}

