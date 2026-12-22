/**
 * Technical product illustrations for the NexHaul OEM Spare Parts & Lubricants catalog.
 * Designed on a unified 180x104 studio frame for consistent marketplace grid alignment.
 */

export function getPartIllustrationSvg(partKey: string): string {
  switch (partKey) {
    case 'engine':
      return `
        <svg viewBox="0 0 180 104" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <linearGradient id="eng-metal" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#475569"/>
              <stop offset="100%" stop-color="#1e293b"/>
            </linearGradient>
          </defs>
          <!-- Sump & Oil Pan -->
          <path d="M52 74 H126 L120 88 H58 Z" fill="#0f172a" stroke="#64748b" stroke-width="1.4"/>
          <!-- Cylinder Block -->
          <rect x="44" y="34" width="84" height="40" rx="4" fill="url(#eng-metal)" stroke="#94a3b8" stroke-width="1.5"/>
          <!-- Cylinder Head & Valve Covers -->
          <rect x="48" y="20" width="76" height="14" rx="3" fill="#334155" stroke="#ffd700" stroke-width="1.3"/>
          <line x1="62" y1="20" x2="62" y2="34" stroke="#64748b" stroke-width="1"/>
          <line x1="78" y1="20" x2="78" y2="34" stroke="#64748b" stroke-width="1"/>
          <line x1="94" y1="20" x2="94" y2="34" stroke="#64748b" stroke-width="1"/>
          <line x1="110" y1="20" x2="110" y2="34" stroke="#64748b" stroke-width="1"/>
          <!-- Crank Pulley & Timing Belt -->
          <circle cx="44" cy="58" r="12" fill="#1e293b" stroke="#cbd5e1" stroke-width="1.8"/>
          <circle cx="44" cy="58" r="5" fill="#ffd700"/>
          <circle cx="44" cy="38" r="7" fill="#1e293b" stroke="#94a3b8" stroke-width="1.5"/>
          <!-- Turbocharger Snail -->
          <circle cx="132" cy="46" r="13" fill="#334155" stroke="#38bdf8" stroke-width="1.6"/>
          <circle cx="132" cy="46" r="6" fill="#0f172a" stroke="#7dd3fc" stroke-width="1"/>
          <path d="M124 34 L132 33 L132 24 H144" fill="none" stroke="#94a3b8" stroke-width="2.5" stroke-linecap="round"/>
          <!-- Intake Manifold Ribs -->
          <rect x="64" y="42" width="44" height="18" rx="2" fill="#0f172a" stroke="#475569" stroke-width="1"/>
          <line x1="74" y1="42" x2="74" y2="60" stroke="#475569" stroke-width="1"/>
          <line x1="86" y1="42" x2="86" y2="60" stroke="#475569" stroke-width="1"/>
          <line x1="98" y1="42" x2="98" y2="60" stroke="#475569" stroke-width="1"/>
        </svg>`;

    case 'transmission':
      return `
        <svg viewBox="0 0 180 104" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <!-- Bell Housing -->
          <path d="M36 26 L68 32 V72 L36 78 Z" fill="#334155" stroke="#94a3b8" stroke-width="1.5" stroke-linejoin="round"/>
          <ellipse cx="36" cy="52" rx="7" ry="26" fill="#1e293b" stroke="#cbd5e1" stroke-width="1.4"/>
          <!-- Main Gearbox Case -->
          <rect x="68" y="32" width="56" height="40" rx="4" fill="#475569" stroke="#cbd5e1" stroke-width="1.5"/>
          <!-- Cooling Fins -->
          <line x1="76" y1="36" x2="116" y2="36" stroke="#94a3b8" stroke-width="1.2"/>
          <line x1="76" y1="42" x2="116" y2="42" stroke="#94a3b8" stroke-width="1.2"/>
          <line x1="76" y1="62" x2="116" y2="62" stroke="#94a3b8" stroke-width="1.2"/>
          <line x1="76" y1="68" x2="116" y2="68" stroke="#94a3b8" stroke-width="1.2"/>
          <!-- Actuator Solenoid Module -->
          <rect x="78" y="19" width="34" height="13" rx="2.5" fill="#0f172a" stroke="#ffd700" stroke-width="1.3"/>
          <circle cx="88" cy="25.5" r="2.2" fill="#10b981"/>
          <circle cx="102" cy="25.5" r="2.2" fill="#ffd700"/>
          <!-- Rear Output Shaft & Flange -->
          <rect x="124" y="40" width="20" height="24" rx="2" fill="#334155" stroke="#94a3b8" stroke-width="1.4"/>
          <rect x="144" y="46" width="12" height="12" rx="1.5" fill="#cbd5e1" stroke="#64748b" stroke-width="1"/>
          <line x1="124" y1="52" x2="156" y2="52" stroke="#0f172a" stroke-width="1" stroke-dasharray="2 2"/>
        </svg>`;

    case 'suspension':
      return `
        <svg viewBox="0 0 180 104" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <!-- Leaf & Trailing Arm Beam -->
          <path d="M26 70 Q90 80 154 66" fill="none" stroke="#94a3b8" stroke-width="7" stroke-linecap="round"/>
          <path d="M26 70 Q90 80 154 66" fill="none" stroke="#cbd5e1" stroke-width="2" stroke-linecap="round"/>
          <!-- Air Spring Bellow -->
          <rect x="44" y="24" width="34" height="10" rx="2" fill="#cbd5e1" stroke="#64748b" stroke-width="1"/>
          <rect x="42" y="34" width="38" height="14" rx="7" fill="#1e293b" stroke="#ffd700" stroke-width="1.4"/>
          <rect x="42" y="48" width="38" height="14" rx="7" fill="#1e293b" stroke="#ffd700" stroke-width="1.4"/>
          <rect x="46" y="62" width="30" height="8" rx="2" fill="#475569"/>
          <!-- Hydraulic Damper / Shock Absorber -->
          <rect x="108" y="22" width="14" height="24" rx="2" fill="#f59e0b" stroke="#fbbf24" stroke-width="1.2"/>
          <rect x="112" y="46" width="6" height="24" fill="#e2e8f0" stroke="#64748b" stroke-width="1"/>
          <circle cx="115" cy="22" r="4.5" fill="#334155" stroke="#cbd5e1" stroke-width="1.2"/>
          <circle cx="115" cy="70" r="4.5" fill="#334155" stroke="#cbd5e1" stroke-width="1.2"/>
        </svg>`;

    case 'brakes':
      return `
        <svg viewBox="0 0 180 104" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <!-- Vented Brake Rotor -->
          <circle cx="84" cy="52" r="34" fill="#334155" stroke="#cbd5e1" stroke-width="2"/>
          <circle cx="84" cy="52" r="28" fill="none" stroke="#64748b" stroke-width="1" stroke-dasharray="3 3"/>
          <circle cx="84" cy="52" r="14" fill="#1e293b" stroke="#94a3b8" stroke-width="1.5"/>
          <circle cx="84" cy="52" r="6" fill="#0f172a" stroke="#475569" stroke-width="1"/>
          <!-- Lug Bolt Holes -->
          <circle cx="84" cy="43" r="1.8" fill="#cbd5e1"/>
          <circle cx="93" cy="52" r="1.8" fill="#cbd5e1"/>
          <circle cx="84" cy="61" r="1.8" fill="#cbd5e1"/>
          <circle cx="75" cy="52" r="1.8" fill="#cbd5e1"/>
          <!-- Heavy Pneumatic Caliper -->
          <path d="M100 22 C122 24 134 40 132 62 L112 68 C114 48 108 36 96 32 Z" fill="#dc2626" stroke="#fca5a5" stroke-width="1.5" stroke-linejoin="round"/>
          <rect x="116" y="38" width="12" height="16" rx="2" fill="#0f172a" stroke="#f87171" stroke-width="1"/>
          <!-- ABS Sensor Lead -->
          <path d="M128 46 H146 L154 56" fill="none" stroke="#ffd700" stroke-width="1.8" stroke-linecap="round"/>
        </svg>`;

    case 'tires':
      return `
        <svg viewBox="0 0 180 104" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <!-- Back Tire Shadow -->
          <circle cx="106" cy="52" r="32" fill="#0f172a" stroke="#475569" stroke-width="4"/>
          <circle cx="106" cy="52" r="17" fill="#334155" stroke="#94a3b8" stroke-width="1.5"/>
          <!-- Primary Commercial Steer/Drive Tire -->
          <circle cx="78" cy="52" r="34" fill="#18181b" stroke="#52525b" stroke-width="2"/>
          <circle cx="78" cy="52" r="30" fill="none" stroke="#27272a" stroke-width="6" stroke-dasharray="5 3"/>
          <!-- Forged Alloy Rim -->
          <circle cx="78" cy="52" r="19" fill="#94a3b8" stroke="#e2e8f0" stroke-width="1.6"/>
          <circle cx="78" cy="52" r="14" fill="#475569" stroke="#cbd5e1" stroke-width="1"/>
          <circle cx="78" cy="52" r="6" fill="#1e293b" stroke="#ffd700" stroke-width="1.3"/>
          <!-- Lug Nuts -->
          ${[0, 60, 120, 180, 240, 300].map(deg => {
            const rad = (deg * Math.PI) / 180;
            return `<circle cx="${(78 + Math.cos(rad) * 10).toFixed(1)}" cy="${(52 + Math.sin(rad) * 10).toFixed(1)}" r="1.4" fill="#f8fafc"/>`;
          }).join('')}
        </svg>`;

    case 'windshield':
      return `
        <svg viewBox="0 0 180 104" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <linearGradient id="glass-sheen" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.38"/>
              <stop offset="50%" stop-color="#bae6fd" stop-opacity="0.18"/>
              <stop offset="100%" stop-color="#0284c7" stop-opacity="0.32"/>
            </linearGradient>
          </defs>
          <!-- Panoramic Laminated Cab Windshield -->
          <path d="M32 30 Q90 22 148 30 L156 76 Q90 82 24 76 Z" fill="url(#glass-sheen)" stroke="#7dd3fc" stroke-width="2" stroke-linejoin="round"/>
          <!-- Rubber Perimeter Seal -->
          <path d="M36 33 Q90 26 144 33 L151 73 Q90 78 29 73 Z" fill="none" stroke="#1e293b" stroke-width="1.5"/>
          <!-- Reflection Diagonal Glints -->
          <path d="M48 36 L66 70" stroke="#e0f2fe" stroke-width="3" stroke-opacity="0.45" stroke-linecap="round"/>
          <path d="M60 35 L74 62" stroke="#e0f2fe" stroke-width="1.5" stroke-opacity="0.35" stroke-linecap="round"/>
          <!-- Acoustic Seal Tag -->
          <rect x="122" y="64" width="18" height="6" rx="1" fill="#0f172a" stroke="#38bdf8" stroke-width="0.8"/>
        </svg>`;

    case 'fuelFilter':
    case 'oilFilter':
    case 'airFilter': {
      const accent = partKey === 'fuelFilter' ? '#f59e0b' : partKey === 'oilFilter' ? '#38bdf8' : '#10b981';
      if (partKey === 'airFilter') {
        return `
          <svg viewBox="0 0 180 104" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <!-- Cylindrical Pleated Intake Element -->
            <ellipse cx="90" cy="24" rx="34" ry="8" fill="#1e293b" stroke="#94a3b8" stroke-width="1.5"/>
            <rect x="56" y="24" width="68" height="54" fill="#334155" stroke="#cbd5e1" stroke-width="1.4"/>
            ${[62, 69, 76, 83, 90, 97, 104, 111, 118].map(x => `<line x1="${x}" y1="26" x2="${x}" y2="76" stroke="#94a3b8" stroke-width="1.4"/>`).join('')}
            <ellipse cx="90" cy="78" rx="34" ry="8" fill="#0f172a" stroke="${accent}" stroke-width="1.8"/>
            <ellipse cx="90" cy="24" rx="16" ry="4" fill="#0f172a" stroke="${accent}" stroke-width="1.2"/>
          </svg>`;
      }
      return `
        <svg viewBox="0 0 180 104" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <!-- Spin-on Canister Body -->
          <rect x="64" y="24" width="52" height="56" rx="6" fill="#1e293b" stroke="#cbd5e1" stroke-width="1.6"/>
          <!-- Threaded Mounting Plate -->
          <ellipse cx="90" cy="24" rx="26" ry="6" fill="#475569" stroke="#e2e8f0" stroke-width="1.3"/>
          <ellipse cx="90" cy="24" rx="8" ry="2.2" fill="#0f172a" stroke="${accent}" stroke-width="1.2"/>
          <!-- OEM Label Band -->
          <rect x="64" y="42" width="52" height="22" fill="${accent}" fill-opacity="0.22" stroke="${accent}" stroke-width="1.2"/>
          <line x1="74" y1="50" x2="106" y2="50" stroke="#f8fafc" stroke-width="1.6" stroke-linecap="round"/>
          <line x1="78" y1="56" x2="102" y2="56" stroke="#94a3b8" stroke-width="1.2" stroke-linecap="round"/>
          <!-- Drain / Water Separator Valve -->
          ${partKey === 'fuelFilter' ? `<rect x="82" y="80" width="16" height="8" rx="2" fill="#f59e0b"/>` : ''}
        </svg>`;
    }

    case 'oil':
    case 'coolant':
    case 'adBlue': {
      const drumColor = partKey === 'oil' ? '#d97706' : partKey === 'coolant' ? '#10b981' : '#0284c7';
      const labelText = partKey === 'oil' ? '15W-40' : partKey === 'coolant' ? 'OAT' : 'DEF';
      return `
        <svg viewBox="0 0 180 104" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <!-- Industrial Drum / Jerrycan -->
          <rect x="60" y="18" width="60" height="68" rx="6" fill="#1e293b" stroke="#cbd5e1" stroke-width="1.6"/>
          <!-- Handle / Bung Caps -->
          <rect x="68" y="12" width="12" height="6" rx="1.5" fill="${drumColor}" stroke="#f8fafc" stroke-width="0.9"/>
          <rect x="100" y="13" width="8" height="5" rx="1.5" fill="#64748b"/>
          <!-- Drum Rib Rings -->
          <line x1="60" y1="32" x2="120" y2="32" stroke="#475569" stroke-width="2"/>
          <line x1="60" y1="72" x2="120" y2="72" stroke="#475569" stroke-width="2"/>
          <!-- Spec Band -->
          <rect x="62" y="38" width="56" height="28" fill="${drumColor}" fill-opacity="0.24" stroke="${drumColor}" stroke-width="1.3"/>
          <text x="90" y="56" text-anchor="middle" font-family="monospace" font-size="11" font-weight="900" fill="#f8fafc">${labelText}</text>
        </svg>`;
    }

    default:
      return `
        <svg viewBox="0 0 180 104" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <rect x="62" y="26" width="56" height="52" rx="8" fill="#1e293b" stroke="#94a3b8" stroke-width="1.6"/>
          <circle cx="90" cy="52" r="14" fill="none" stroke="#ffd700" stroke-width="2"/>
        </svg>`;
  }
}
