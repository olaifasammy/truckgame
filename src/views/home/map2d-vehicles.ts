// Diverse top-down articulated vehicle renderer & OEM livery palette
// for the 2D Logistics HQ Compound and Interstate Highway.

export type VehicleBodyKind =
  | 'box'
  | 'double_box'
  | 'flatbed'
  | 'reefer'
  | 'tanker'
  | 'container'
  | 'curtain'
  | 'lowboy'
  | 'bobtail'
  | 'spotter'
  | 'van'
  | 'pickup'
  | 'sedan';

export type TrailerBodyKind =
  | 'box'
  | 'double_box'
  | 'flatbed'
  | 'reefer'
  | 'tanker'
  | 'container'
  | 'curtain'
  | 'lowboy';

/** Half-length in world px (center-to-bumper) used by the collision-free spacing engine. */
export function getVehicleHalfLength(kind: VehicleBodyKind): number {
  switch (kind) {
    case 'double_box':
      return 27;
    case 'box':
    case 'flatbed':
    case 'reefer':
    case 'tanker':
    case 'container':
    case 'curtain':
    case 'lowboy':
      return 19;
    case 'bobtail':
      return 9;
    case 'spotter':
      return 8.5;
    case 'van':
    case 'pickup':
      return 6.8;
    case 'sedan':
      return 5.8;
  }
}

export function normalizeTrailerKind(raw: string | null | undefined): TrailerBodyKind | null {
  if (!raw) return null;
  const k = raw.toLowerCase();
  if (k.includes('double') || k.includes('b-double') || k.includes('tandem') || k.includes('twin')) {
    return 'double_box';
  }
  if (k.includes('reefer') || k.includes('cold') || k.includes('fridge')) return 'reefer';
  if (k.includes('tank') || k.includes('hazmat') || k.includes('fuel') || k.includes('chem')) return 'tanker';
  if (k.includes('low') || k.includes('heavy')) return 'lowboy';
  if (k.includes('flat') || k.includes('deck') || k.includes('timber') || k.includes('steel')) return 'flatbed';
  if (k.includes('container') || k.includes('iso') || k.includes('chassis')) return 'container';
  if (k.includes('box') || k.includes('dry') || k.includes('van')) return 'box';
  return 'curtain';
}

const BRAND_LIVERIES: ReadonlyArray<{ match: string; colors: ReadonlyArray<string> }> = [
  { match: 'scania', colors: ['#dc2626', '#f8fafc', '#1e3a8a', '#facc15'] },
  { match: 'volvo', colors: ['#0284c7', '#cbd5e1', '#0f172a', '#e2e8f0'] },
  { match: 'mercedes', colors: ['#334155', '#f1f5f9', '#1d4ed8', '#64748b'] },
  { match: 'actros', colors: ['#334155', '#f1f5f9', '#1d4ed8'] },
  { match: 'man', colors: ['#facc15', '#1e293b', '#f8fafc', '#b91c1c'] },
  { match: 'daf', colors: ['#f97316', '#0369a1', '#f8fafc'] },
  { match: 'iveco', colors: ['#2563eb', '#f8fafc', '#ef4444'] },
  { match: 'renault', colors: ['#f8fafc', '#b91c1c', '#334155'] },
  { match: 'kenworth', colors: ['#065f46', '#991b1b', '#0f172a', '#f8fafc'] },
  { match: 'peterbilt', colors: ['#b91c1c', '#1e3a8a', '#f59e0b', '#f8fafc'] },
  { match: 'freightliner', colors: ['#475569', '#0284c7', '#f8fafc', '#0f172a'] },
  { match: 'tesla', colors: ['#e2e8f0', '#94a3b8', '#0ea5e9'] },
  { match: 'mack', colors: ['#15803d', '#facc15', '#1e293b'] },
];

const FALLBACK_LIVERIES = ['#f8fafc', '#facc15', '#38bdf8', '#dc2626', '#10b981', '#cbd5e1', '#f97316'];

export function resolveTruckCabColor(modelId: string | undefined, id: number): string {
  const m = (modelId || '').toLowerCase();
  const idx = Math.abs(Math.trunc(id || 0));
  for (const entry of BRAND_LIVERIES) {
    if (m.includes(entry.match)) {
      return entry.colors[idx % entry.colors.length];
    }
  }
  return FALLBACK_LIVERIES[idx % FALLBACK_LIVERIES.length];
}

function drawTrailerSegmentBody(
  c: CanvasRenderingContext2D,
  xOffset: number,
  len: number,
  wid: number,
  kind: TrailerBodyKind,
  accentColor?: string
) {
  // Ground drop shadow
  c.fillStyle = 'rgba(2, 6, 23, 0.28)';
  c.fillRect(xOffset + 1.1, -wid / 2 + 1.3, len, wid);

  if (kind === 'reefer') {
    c.fillStyle = '#f8fafc';
    c.fillRect(xOffset, -wid / 2, len, wid);
    c.strokeStyle = '#94a3b8';
    c.lineWidth = 0.65;
    c.strokeRect(xOffset, -wid / 2, len, wid);
    // Sky-blue cold-chain stripes
    c.fillStyle = '#0284c7';
    c.fillRect(xOffset, -wid / 2, len, 1.25);
    c.fillRect(xOffset, wid / 2 - 1.25, len, 1.25);
    // Front nose refrigeration unit
    c.fillStyle = '#cbd5e1';
    c.fillRect(xOffset + len - 2.6, -wid * 0.36, 2.3, wid * 0.72);
    c.fillStyle = '#475569';
    c.fillRect(xOffset + len - 1.9, -wid * 0.24, 1.1, wid * 0.48);
  } else if (kind === 'tanker') {
    c.fillStyle = '#334155';
    c.fillRect(xOffset, -wid * 0.36, len, wid * 0.72);
    const tg = c.createLinearGradient(0, -wid / 2, 0, wid / 2);
    tg.addColorStop(0, '#94a3b8');
    tg.addColorStop(0.42, '#f8fafc');
    tg.addColorStop(1, '#64748b');
    c.fillStyle = tg;
    c.beginPath();
    c.roundRect(xOffset + 0.5, -wid * 0.46, len - 1.0, wid * 0.92, 3);
    c.fill();
    c.fillStyle = '#334155';
    for (const frac of [0.24, 0.5, 0.76]) {
      c.beginPath();
      c.arc(xOffset + len * frac, 0, 1.05, 0, Math.PI * 2);
      c.fill();
    }
  } else if (kind === 'flatbed') {
    // Timber & steel flatbed deck
    c.fillStyle = '#78350f';
    c.fillRect(xOffset, -wid / 2, len, wid);
    c.strokeStyle = '#d97706';
    c.lineWidth = 0.75;
    c.strokeRect(xOffset, -wid / 2, len, wid);
    // Lumber stack + strapped steel coils
    c.fillStyle = '#b45309';
    c.fillRect(xOffset + 2, -wid * 0.34, len * 0.42, wid * 0.68);
    c.fillStyle = '#64748b';
    c.fillRect(xOffset + len * 0.52, -wid * 0.34, len * 0.34, wid * 0.68);
    c.strokeStyle = '#94a3b8';
    c.lineWidth = 0.6;
    c.strokeRect(xOffset + len * 0.52, -wid * 0.34, len * 0.34, wid * 0.68);
    // Bright yellow cargo ratchet straps
    c.fillStyle = '#facc15';
    for (const frac of [0.2, 0.36, 0.62, 0.78]) {
      c.fillRect(xOffset + len * frac, -wid / 2, 0.95, wid);
    }
    // Front bulkhead headache rack
    c.fillStyle = '#cbd5e1';
    c.fillRect(xOffset + len - 1.5, -wid / 2, 1.5, wid);
  } else if (kind === 'lowboy') {
    c.fillStyle = '#334155';
    c.fillRect(xOffset, -wid / 2, len, wid);
    c.strokeStyle = '#facc15';
    c.lineWidth = 0.75;
    c.strokeRect(xOffset, -wid / 2, len, wid);
    // Heavy yellow machinery / generator payload
    c.fillStyle = '#eab308';
    c.fillRect(xOffset + len * 0.22, -wid * 0.36, len * 0.48, wid * 0.72);
    c.fillStyle = '#1e293b';
    c.fillRect(xOffset + len * 0.3, -wid * 0.2, len * 0.24, wid * 0.4);
    c.fillStyle = '#facc15';
    c.fillRect(xOffset + len * 0.16, -wid / 2, 0.9, wid);
    c.fillRect(xOffset + len * 0.74, -wid / 2, 0.9, wid);
  } else if (kind === 'container') {
    c.fillStyle = accentColor || '#0369a1';
    c.fillRect(xOffset, -wid / 2, len, wid);
    c.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    c.lineWidth = 0.55;
    for (let sx = xOffset + 2; sx < xOffset + len - 1.5; sx += 2.8) {
      c.beginPath();
      c.moveTo(sx, -wid / 2 + 0.5);
      c.lineTo(sx, wid / 2 - 0.5);
      c.stroke();
    }
    // Corner ISO castings
    c.fillStyle = '#0f172a';
    c.fillRect(xOffset, -wid / 2, 1.1, 1.1);
    c.fillRect(xOffset, wid / 2 - 1.1, 1.1, 1.1);
    c.fillRect(xOffset + len - 1.1, -wid / 2, 1.1, 1.1);
    c.fillRect(xOffset + len - 1.1, wid / 2 - 1.1, 1.1, 1.1);
  } else if (kind === 'box' || kind === 'double_box') {
    c.fillStyle = accentColor || '#f1f5f9';
    c.fillRect(xOffset, -wid / 2, len, wid);
    c.strokeStyle = '#64748b';
    c.lineWidth = 0.65;
    c.strokeRect(xOffset, -wid / 2, len, wid);
    // Subtle roof ribs & fleet trim
    c.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    c.lineWidth = 0.5;
    for (let rx = xOffset + 3.5; rx < xOffset + len - 2; rx += 4) {
      c.beginPath();
      c.moveTo(rx, -wid / 2 + 0.6);
      c.lineTo(rx, wid / 2 - 0.6);
      c.stroke();
    }
    c.fillStyle = '#0284c7';
    c.fillRect(xOffset + 1.8, -0.95, len - 3.6, 1.9);
  } else {
    // Curtainsider tautliner
    c.fillStyle = accentColor || '#e2e8f0';
    c.fillRect(xOffset, -wid / 2, len, wid);
    c.strokeStyle = '#64748b';
    c.lineWidth = 0.65;
    c.strokeRect(xOffset, -wid / 2, len, wid);
    c.fillStyle = '#1d4ed8';
    c.fillRect(xOffset + 2, -1.2, len - 4, 2.4);
  }
}

export function drawTopDownTractor(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle: number,
  cabColor: string,
  opts?: { repairPulse?: number; showroom?: boolean; spotter?: boolean }
) {
  c.save();
  c.translate(cx, cy);
  c.rotate(angle);

  const chassisLen = opts?.spotter ? 11.5 : 15.5;
  c.fillStyle = 'rgba(2, 6, 23, 0.34)';
  c.fillRect(-chassisLen * 0.5 + 1, -3.5 + 1.2, chassisLen, 7.6);

  // Chassis rails + dual rear drive wheels + fifth-wheel coupling plate
  c.fillStyle = '#1e293b';
  c.fillRect(-chassisLen * 0.5, -2.7, chassisLen * 0.5, 5.4);
  c.fillStyle = '#0f172a';
  c.fillRect(-chassisLen * 0.44, -3.9, 4.4, 1.25);
  c.fillRect(-chassisLen * 0.44, 2.65, 4.4, 1.25);
  c.fillStyle = '#64748b';
  c.beginPath();
  c.arc(-chassisLen * 0.28, 0, 1.65, 0, Math.PI * 2);
  c.fill();

  // Cab body
  const cabX = -1.0;
  const cabLen = opts?.spotter ? 6.6 : 9.0;
  c.fillStyle = cabColor;
  c.beginPath();
  c.roundRect(cabX, -3.7, cabLen, 7.4, 1.8);
  c.fill();
  c.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  c.lineWidth = 0.65;
  c.stroke();

  // Side mirrors
  c.fillStyle = '#0f172a';
  c.fillRect(cabX + cabLen - 2.6, -4.4, 1.2, 0.9);
  c.fillRect(cabX + cabLen - 2.6, 3.5, 1.2, 0.9);

  // Windshield
  c.fillStyle = '#0f172a';
  c.fillRect(cabX + cabLen - 3.3, -2.65, 1.8, 5.3);

  if (opts?.showroom) {
    c.fillStyle = '#38bdf8';
    c.fillRect(cabX + 1.2, -2.1, 3.0, 4.2);
  }

  if (opts?.repairPulse !== undefined) {
    const a = 0.42 + 0.52 * Math.sin(opts.repairPulse * 0.008);
    c.strokeStyle = `rgba(245, 158, 11, ${a.toFixed(2)})`;
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(2.2, 0, 5.2, 0, Math.PI * 2);
    c.stroke();
  }

  c.restore();
}

export function drawTopDownTrailer(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle: number,
  trailerType: string,
  accentColor?: string
) {
  const kind = normalizeTrailerKind(trailerType) || 'curtain';
  c.save();
  c.translate(cx, cy);
  c.rotate(angle);

  if (kind === 'double_box') {
    // Draw twin shorter trailers connected by a dark converter dolly
    drawTrailerSegmentBody(c, -18.5, 16.5, 7.2, 'box', accentColor);
    c.fillStyle = '#0f172a';
    c.fillRect(-2.0, -1.6, 3.2, 3.2);
    drawTrailerSegmentBody(c, 1.2, 16.5, 7.2, 'box', accentColor);
  } else {
    drawTrailerSegmentBody(c, -12, 24, 7.4, kind, accentColor);
  }

  c.restore();
}

/**
 * Draws an articulated tractor + trailer(s) rig pivoted around the tractor fifth-wheel kingpin.
 * For `double_box`, draws a realistic B-double / twin-trailer train with visible converter dolly!
 */
export function drawArticulatedVehicle(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  cabAngle: number,
  trailerAngle: number,
  kind: VehicleBodyKind,
  cabColor: string,
  opts?: {
    trailerColor?: string;
    reversing?: boolean;
    braking?: boolean;
    blink?: boolean;
    showHeadlights?: boolean;
    headlightBeam?: number;
  }
) {
  c.save();
  c.translate(x, y);

  if (kind === 'van' || kind === 'pickup' || kind === 'sedan') {
    c.rotate(cabAngle);
    const len = kind === 'van' ? 13 : kind === 'pickup' ? 12.2 : 10.8;
    const wid = 5.6;
    c.fillStyle = 'rgba(2, 6, 23, 0.32)';
    c.fillRect(-len * 0.5 + 1.2, -wid * 0.5 + 1.4, len, wid);
    c.fillStyle = cabColor;
    c.beginPath();
    c.roundRect(-len * 0.5, -wid * 0.5, len, wid, 1.6);
    c.fill();
    c.fillStyle = '#0f172a';
    c.fillRect(len * 0.08, -wid * 0.36, len * 0.22, wid * 0.72);
    if (kind === 'pickup') {
      c.fillStyle = '#334155';
      c.fillRect(-len * 0.42, -wid * 0.36, len * 0.36, wid * 0.72);
    }
    const beam = Math.max(0, Math.min(1, opts?.headlightBeam ?? 0));
    if (opts?.braking || beam > 0.15) {
      c.fillStyle = opts?.braking ? '#ef4444' : `rgba(239, 68, 68, ${(0.45 + 0.45 * beam).toFixed(2)})`;
      c.fillRect(-len * 0.54, -wid * 0.42, opts?.braking ? 1.5 : 0.9, wid * 0.84);
    }
    if (opts?.showHeadlights !== false) {
      if (beam > 0.04) {
        const coneLen = 14 + beam * 18;
        const g = c.createLinearGradient(len * 0.48, 0, len * 0.48 + coneLen, 0);
        g.addColorStop(0, `rgba(255, 245, 196, ${(0.38 * beam).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255, 245, 196, 0)');
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(len * 0.48, -wid * 0.36);
        c.lineTo(len * 0.48 + coneLen, -wid * 1.45);
        c.lineTo(len * 0.48 + coneLen, wid * 1.45);
        c.lineTo(len * 0.48, wid * 0.36);
        c.closePath();
        c.fill();
      }
      c.fillStyle = '#fef08a';
      c.fillRect(len * 0.46, -wid * 0.38, 0.9, 1.2);
      c.fillRect(len * 0.46, wid * 0.38 - 1.2, 0.9, 1.2);
    }
    c.restore();
    return;
  }

  if (kind === 'bobtail' || kind === 'spotter') {
    drawTopDownTractor(c, 0, 0, cabAngle, cabColor, { spotter: kind === 'spotter' });
    if (opts?.braking) {
      c.save();
      c.rotate(cabAngle);
      c.fillStyle = '#ef4444';
      c.fillRect(-7.6, -2.8, 1.3, 5.6);
      c.restore();
    }
    c.restore();
    return;
  }

  // Articulated trailer(s)
  c.save();
  c.rotate(trailerAngle);

  const rearX = kind === 'double_box' ? -36.5 : -21.5;
  if (kind === 'double_box') {
    // Rear pup trailer (B-double)
    drawTrailerSegmentBody(c, -36.5, 16.5, 7.2, 'box', opts?.trailerColor);
    // Converter dolly coupling bar + dual dolly tires
    c.fillStyle = '#0f172a';
    c.fillRect(-20.0, -1.5, 3.2, 3.0);
    c.fillRect(-19.5, -3.5, 2.2, 0.9);
    c.fillRect(-19.5, 2.6, 2.2, 0.9);
    // Lead trailer
    drawTrailerSegmentBody(c, -17.0, 17.5, 7.2, 'box', opts?.trailerColor);
  } else {
    drawTrailerSegmentBody(c, -21.5, 22.5, 7.4, kind, opts?.trailerColor);
  }

  // Rear lights: blinking amber hazards on reverse, crisp red bar when braking
  const beam = Math.max(0, Math.min(1, opts?.headlightBeam ?? 0));
  if (opts?.reversing && opts.blink) {
    c.fillStyle = '#f59e0b';
    c.beginPath();
    c.arc(rearX, -3.1, 1.5, 0, Math.PI * 2);
    c.arc(rearX, 3.1, 1.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ffffff';
    c.fillRect(rearX - 0.6, -1.5, 1.1, 3.0);
  } else if (opts?.braking || beam > 0.15) {
    c.fillStyle = opts?.braking ? '#ef4444' : `rgba(239, 68, 68, ${(0.45 + 0.45 * beam).toFixed(2)})`;
    c.fillRect(rearX - 0.7, -3.2, opts?.braking ? 1.4 : 0.95, 6.4);
  }
  c.restore();

  // Tractor cab segment pivoted on fifth-wheel
  c.save();
  c.rotate(cabAngle);
  c.fillStyle = 'rgba(2, 6, 23, 0.34)';
  c.fillRect(-2, -3.4 + 1.3, 10, 7.2);
  c.fillStyle = cabColor;
  c.beginPath();
  c.roundRect(-2, -3.6, 10, 7.2, 1.8);
  c.fill();
  c.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  c.lineWidth = 0.6;
  c.stroke();
  // Side mirrors
  c.fillStyle = '#0f172a';
  c.fillRect(5.2, -4.3, 1.1, 0.85);
  c.fillRect(5.2, 3.45, 1.1, 0.85);
  // Windshield
  c.fillStyle = '#0f172a';
  c.fillRect(4.8, -2.6, 1.85, 5.2);
  // Headlights + soft tapered low-beam cones at dusk/night
  if (opts?.showHeadlights !== false) {
    if (beam > 0.04) {
      const coneLen = 18 + beam * 26;
      const g = c.createLinearGradient(8.2, 0, 8.2 + coneLen, 0);
      g.addColorStop(0, `rgba(255, 244, 190, ${(0.42 * beam).toFixed(3)})`);
      g.addColorStop(0.55, `rgba(255, 238, 175, ${(0.16 * beam).toFixed(3)})`);
      g.addColorStop(1, 'rgba(255, 238, 175, 0)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(8.0, -2.9);
      c.lineTo(8.0 + coneLen, -9.8);
      c.lineTo(8.0 + coneLen, 9.8);
      c.lineTo(8.0, 2.9);
      c.closePath();
      c.fill();
    }
    c.fillStyle = '#fef08a';
    c.fillRect(7.5, -2.85, 0.9, 1.35);
    c.fillRect(7.5, 1.5, 0.9, 1.35);
  }
  c.restore();

  c.restore();
}
