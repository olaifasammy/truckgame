/**
 * Deterministic stylized driver portrait SVG avatar (100% offline, zero external dependencies).
 * Gives every driver a unique face, skin tone, hair/cap style, and uniform accent.
 */

const SKIN_TONES = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#f5cba7', '#a5694f'];
const SHIRT_COLORS = ['#1e3a8a', '#0f766e', '#92400e', '#334155', '#1e293b', '#3730a3'];
const HAIR_COLORS = ['#1e293b', '#3f2e21', '#78350f', '#475569', '#0f172a', '#9a3412'];

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function renderDriverPortraitSvg(name: string, accentBorder = '#ffd700'): string {
  const h = hashStr(String(name || 'Driver'));
  const skin = SKIN_TONES[h % SKIN_TONES.length];
  const shirt = SHIRT_COLORS[(h >> 3) % SHIRT_COLORS.length];
  const hair = HAIR_COLORS[(h >> 6) % HAIR_COLORS.length];
  const hasCap = (h >> 9) % 3 === 0;
  const hasBeard = (h >> 11) % 3 === 0;

  return `
    <svg viewBox="0 0 48 48" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="drvBg${h % 97}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#1e293b"/>
          <stop offset="100%" stop-color="#090f1d"/>
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="11" fill="url(#drvBg${h % 97})"/>
      <!-- Shoulders / Uniform -->
      <path d="M8 48 C9 36, 16 33, 24 33 C32 33, 39 36, 40 48 Z" fill="${shirt}"/>
      <path d="M20 33 L24 39 L28 33" fill="#f8fafc" opacity="0.85"/>
      <!-- Neck -->
      <rect x="20.5" y="27" width="7" height="7" rx="3" fill="${skin}"/>
      <!-- Head -->
      <circle cx="24" cy="21" r="9.5" fill="${skin}"/>
      ${hasBeard ? `<path d="M15.5 22 C16 29, 20 31.5, 24 31.5 C28 31.5, 32 29, 32.5 22 C30.5 25, 27.5 26, 24 26 C20.5 26, 17.5 25, 15.5 22 Z" fill="${hair}" opacity="0.88"/>` : ''}
      <!-- Eyes -->
      <circle cx="20.5" cy="20.5" r="1.2" fill="#0f172a"/>
      <circle cx="27.5" cy="20.5" r="1.2" fill="#0f172a"/>
      <!-- Smile -->
      <path d="M21.5 24.5 Q24 26.2 26.5 24.5" fill="none" stroke="#0f172a" stroke-width="1.2" stroke-linecap="round" opacity="0.7"/>
      ${hasCap ? `
        <!-- Trucker Cap -->
        <path d="M14 17 C14 10.5, 34 10.5, 34 17 Z" fill="#0f172a"/>
        <rect x="13" y="15.5" width="24" height="2.6" rx="1.3" fill="${accentBorder}"/>
        <circle cx="24" cy="13.5" r="1.5" fill="${accentBorder}"/>
      ` : `
        <!-- Hair -->
        <path d="M14.5 19 C14.5 11, 33.5 11, 33.5 19 C31 15, 17 15, 14.5 19 Z" fill="${hair}"/>
      `}
    </svg>
  `;
}
