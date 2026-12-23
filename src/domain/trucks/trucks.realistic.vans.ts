/**
 * Realistic side-view Sprinter / Cargo Van / Light Commercial Vehicle SVGs.
 */
import {
  makePalette,
  nextUid,
  baseDefs,
  svgHead,
  spinWheel,
  badgeColor,
  groundShadow,
  cabInteriorSvg,
} from './trucks.realistic.shared';
import type { RealisticOpts } from './trucks.realistic.shared';
import type { VanStyle } from './trucks.realistic.brands';

export function getRealisticVanSvg(s: VanStyle, opts: RealisticOpts): string {
  const u = nextUid();
  const P = makePalette({ ...opts, paint: opts.paint || s.paint, accent: opts.accent || s.accent });
  const moving = !!opts.isMoving;

  const vbW = s.boxBody ? 348 : 284;
  const roofY = s.highRoof ? 98 : 128;
  const frontX = 76;
  const rearX = s.boxBody ? 276 : 216;
  const wheelY = 222; // van wheels scaled 0.90 -> 222 + 31*0.90 = 249.9
  const wScale = 0.9;

  const cabPath = s.boxBody
    ? `M35,214 L28,172 Q28,145 52,130 L95,112 L112,112 L112,212 Z`
    : `M35,214 L28,172 Q28,145 52,130 L90,110 L105,${roofY} L244,${roofY} Q260,${roofY} 263,${roofY + 20} L266,212 Z`;

  const bc = badgeColor(P.paint, P.goldTop);

  const glassPath = s.boxBody
    ? `M48,138 L88,124 L104,124 L100,162 L48,162 Z`
    : `M48,138 L84,124 L102,116 L136,116 L131,162 L48,162 Z`;

  const boxBody = s.boxBody
    ? `
    <rect x="115" y="60" width="218" height="150" rx="4" fill="url(#${u}body)" stroke="#0b0c0e" stroke-opacity="0.45"/>
    <rect x="115" y="60" width="218" height="150" rx="4" fill="url(#${u}sheen)"/>
    <path d="M98,112 L118,60 L138,60 L118,112 Z" fill="url(#${u}cab)"/>
    <rect x="115" y="140" width="218" height="8" fill="url(#${u}gold)"/>
    <rect x="325" y="64" width="6" height="142" rx="2" fill="url(#${u}chromeH)"/>`
    : `
    <path d="M142,${roofY + 18} L240,${roofY + 18} L240,162 L142,162 Z" fill="url(#${u}cab)" stroke="#0b0c0e" stroke-opacity="0.22"/>
    <line x1="142" y1="164" x2="256" y2="164" stroke="#0b0c0e" stroke-opacity="0.5" stroke-width="1.8"/>`;

  const wheelArch = (wx: number) => `
    <path d="M${wx - 34},${wheelY} A34,34 0 0 1 ${wx + 34},${wheelY} Z" fill="#06080b"/>
    <path d="M${wx - 36},${wheelY} A36,36 0 0 1 ${wx + 36},${wheelY}" fill="none" stroke="#3a4049" stroke-width="2.2"/>`;

  return `
${svgHead(vbW, moving)}
  <defs>
    ${baseDefs(u, P)}
    <path id="${u}cabpath" d="${cabPath}"/>
    <clipPath id="${u}cabclip"><use href="#${u}cabpath"/></clipPath>
    <path id="${u}vwin" d="${glassPath}"/>
    <clipPath id="${u}vwinclip"><use href="#${u}vwin"/></clipPath>
  </defs>

  ${groundShadow(u, 22, vbW - 16, [frontX, rearX])}

  <!-- CHASSIS & LOWER UNDERBODY CLADDING -->
  <rect x="44" y="204" width="${vbW - 68}" height="18" fill="#10141a"/>
  <rect x="${frontX + 33}" y="204" width="${rearX - frontX - 66}" height="21" rx="2" fill="#13171e" stroke="#2d3540" stroke-width="0.8"/>
  <rect x="${frontX + 33}" y="219" width="${rearX - frontX - 66}" height="6" rx="1.5" fill="#0b0e13"/>
  <circle cx="${frontX + 52}" cy="221" r="1.4" fill="#ffa21a"/>
  <circle cx="${rearX - 52}" cy="221" r="1.4" fill="#ffa21a"/>
  ${s.boxBody
    ? `<rect x="${rearX + 34}" y="202" width="${vbW - rearX - 52}" height="20" rx="2" fill="#13171e" stroke="#2d3540" stroke-width="0.8"/>`
    : `<rect x="${rearX + 33}" y="204" width="22" height="19" rx="2" fill="#13171e" stroke="#2d3540" stroke-width="0.8"/>`}

  ${boxBody}

  <!-- CAB / BODY -->
  <use href="#${u}cabpath" fill="url(#${u}cab)"/>
  <use href="#${u}cabpath" fill="url(#${u}sheen)"/>
  <g clip-path="url(#${u}cabclip)">
    ${wheelArch(frontX)}
    ${s.boxBody ? '' : wheelArch(rearX)}
    <path d="M30,172 L${s.boxBody ? 112 : 266},168 L${s.boxBody ? 112 : 266},174 L30,178 Z" fill="url(#${u}gold)"/>
  </g>
  ${s.boxBody ? wheelArch(rearX) : ''}

  <!-- GLASS + INTERIOR -->
  <use href="#${u}vwin" fill="url(#${u}glass)"/>
  <g clip-path="url(#${u}vwinclip)">
    ${cabInteriorSvg(88, 66, 162)}
    <path d="M68,124 L86,124 L64,162 L50,162 Z" fill="#fff" opacity=".18"/>
  </g>
  <use href="#${u}vwin" fill="none" stroke="#0a0f14" stroke-width="2.2"/>

  <!-- DOOR HANDLE, MIRROR & BADGE -->
  <rect x="92" y="168" width="12" height="4" rx="2" fill="url(#${u}chrome)"/>
  <rect x="48" y="140" width="7" height="22" rx="2" fill="#0f141b" stroke="#475569"/>
  <rect x="54" y="148" width="7" height="2.4" fill="#0f141b"/>
  <text x="122" y="152" font-family="Arial, sans-serif" font-weight="800" font-size="8" fill="${bc}" opacity=".85" letter-spacing="1">${s.badge}</text>

  <!-- HEADLIGHT / GRILLE / TAILLIGHT -->
  <path d="M28,172 L42,166 L44,184 L30,192 Z" fill="#18202b" stroke="#9aa3ad" stroke-width="1"/>
  <ellipse cx="36" cy="178" rx="3.4" ry="3.2" fill="#fffbeb"/>
  <path d="M30,189 L42,184" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" fill="none"/>
  <rect x="28" y="196" width="16" height="14" rx="2" fill="#0b0e12" stroke="#64748b" stroke-width=".8"/>
  <path d="M27,208 L45,208 L45,222 Q45,224 41,224 L30,224 Q27,224 27,220 Z" fill="#12161c" stroke="#363e49" stroke-width="0.8"/>
  <line x1="30" y1="200" x2="40" y2="200" stroke="#94a3b8"/>
  <line x1="30" y1="204" x2="40" y2="204" stroke="#94a3b8"/>
  <rect x="${vbW - 22}" y="196" width="7" height="13" rx="2" fill="#d6141b"/>
  <rect x="${vbW - 24}" y="209" width="10" height="13" rx="2" fill="#12161c" stroke="#363e49" stroke-width="0.8"/>

  ${spinWheel(u, frontX, moving, wheelY, 'steer', wScale)}
  ${spinWheel(u, rearX, moving, wheelY, 'drive', wScale)}

  <line x1="0" y1="250" x2="${vbW}" y2="250" stroke="#ffffff" stroke-opacity=".08" stroke-dasharray="6 8"/>
</svg>`;
}

