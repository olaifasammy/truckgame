import { dur } from '../../core/ui';
import { getDrivingStateBadge } from '../../domain/trucks/trucks.telematics';

export interface ConvoyStripInput {
  truckId: number;
  from: string;
  to: string;
  km: number;
  cargo: string;
  isFlash?: boolean;
  isDeadhead?: boolean;
  isEv?: boolean;
  isH2?: boolean;
  pct: number;
  start: number;
  end: number;
  now: number;
  speedKmh: number;
  state: string;
  stateLabel: string;
  stateBadgeColor: string;
  phase: string;
  stopTimeRemainingMs: number;
  stageEndsAt?: number;
  driverName?: string;
}

export function renderConvoyStrip(c: ConvoyStripInput): string {
  const remainingMs = Math.max(0, c.end - c.now);
  const clampedPct = Math.min(100, Math.max(0, c.pct));
  const isPaused = c.state === 'resting' || c.state === 'refueling' || c.state === 'customs_hold';
  const fillBg = isPaused
    ? 'linear-gradient(90deg, #475569, #64748b)'
    : c.isFlash
      ? 'linear-gradient(90deg, #f59e0b, #ffd700)'
      : 'linear-gradient(90deg, #0284c7, #38bdf8)';

  const truckBadge = c.isEv ? '⚡' : c.isH2 ? '💧' : '🚚';

  return `
    <div style="background:linear-gradient(155deg, rgba(15,23,42,0.96), rgba(9,14,28,0.98)); border:1px solid ${c.isFlash ? 'rgba(255,215,0,0.45)' : `${c.stateBadgeColor}66`}; border-radius:12px; padding:11px 12px; margin-bottom:10px;">
      <!-- Top Row: Cargo & State Badge + Speed/ETA -->
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:8px;">
        <div style="min-width:0; flex:1;">
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            ${c.isFlash ? `<span style="font-size:10px; font-weight:900; color:#090d16; background:linear-gradient(90deg,#ffd700,#f59e0b); padding:1px 6px; border-radius:999px; font-family:var(--font-mono);">⚡ FLASH 1.6×</span>` : ''}
            ${c.isDeadhead ? `<span style="font-size:10px; font-weight:800; color:#cbd5e1; background:rgba(148,163,184,0.16); padding:1px 6px; border-radius:999px; font-family:var(--font-mono);">DEADHEAD</span>` : ''}
            ${getDrivingStateBadge(c.state as any, true, Boolean(c.isEv))}
          </div>
          <div style="font-size:12.5px; font-weight:900; color:#f8fafc; margin-top:4px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
            ${c.cargo}${c.driverName ? ` <span style="font-size:10.5px; font-weight:700; color:#94a3b8;">· ${c.driverName}</span>` : ''}
          </div>
        </div>
        <div style="text-align:right; flex-shrink:0;">
          <div style="font-size:11.5px; font-weight:900; color:${isPaused ? '#94a3b8' : '#ffd700'}; font-family:var(--font-mono);" ${isPaused ? '' : `data-eta="${c.end}"`}>
            ${isPaused ? '--:--' : dur(remainingMs)}
          </div>
          <div style="font-size:10.5px; font-weight:800; color:${c.speedKmh > 0 ? '#10b981' : '#94a3b8'}; font-family:var(--font-mono);" data-truck-speed="${c.truckId}">
            ${c.speedKmh > 0 ? `${c.speedKmh} km/h` : c.stateLabel}
          </div>
        </div>
      </div>

      <!-- Highway Convoy Track: Origin ----🚚----> Destination -->
      <div style="display:flex; align-items:center; gap:8px;">
        <span style="font-size:10.5px; font-weight:800; color:#cbd5e1; font-family:var(--font-mono); white-space:nowrap; max-width:92px; overflow:hidden; text-overflow:ellipsis;">
          ${c.from}
        </span>
        <div style="position:relative; flex:1; height:18px; display:flex; align-items:center;">
          <div class="bar" style="width:100%; height:6px; background:rgba(255,255,255,0.08); border-radius:999px; overflow:hidden;" data-start="${c.start}" data-end="${c.end}">
            <div style="width:${clampedPct}%; height:100%; background:${fillBg}; border-radius:999px; transition:width 0.5s linear;"></div>
          </div>
          <div style="position:absolute; left:calc(${Math.min(94, Math.max(4, clampedPct))}% - 9px); top:50%; transform:translateY(-50%) scaleX(-1); font-size:13px; line-height:1; filter:drop-shadow(0 2px 4px rgba(0,0,0,0.7)); pointer-events:none;">
            ${truckBadge}
          </div>
        </div>
        <span style="font-size:10.5px; font-weight:800; color:#ffd700; font-family:var(--font-mono); white-space:nowrap; max-width:92px; overflow:hidden; text-overflow:ellipsis;">
          ${c.to}
        </span>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; margin-top:6px; font-size:10px; font-family:var(--font-mono); color:#94a3b8;">
        <span>${Math.round(clampedPct)}% · ${c.km} km corridor</span>
        <span>
          ${c.state === 'resting'
            ? `<b style="color:#c084fc;">☕ Rest (<span data-rest-eta="${c.stageEndsAt || (c.now + c.stopTimeRemainingMs)}">${dur(c.stopTimeRemainingMs)}</span>)</b>`
            : c.state === 'refueling'
              ? (c.isEv
                ? `<b style="color:#38bdf8;">⚡ Charging (<span data-rest-eta="${c.stageEndsAt || (c.now + c.stopTimeRemainingMs)}">${dur(c.stopTimeRemainingMs)}</span>)</b>`
                : `<b style="color:#eab308;">⛽ Refueling (<span data-rest-eta="${c.stageEndsAt || (c.now + c.stopTimeRemainingMs)}">${dur(c.stopTimeRemainingMs)}</span>)</b>`)
              : c.state === 'customs_hold'
                ? `<b style="color:#f59e0b;">🛂 Customs Hold</b>`
                : `<b style="color:#38bdf8;">${c.phase}</b>`}
        </span>
      </div>

      <!-- Actions -->
      <div style="display:flex; gap:6px; margin-top:9px;">
        <button class="btn alt" style="flex:1; padding:6px 10px; min-height:32px; font-size:10.5px; font-weight:800; color:#38bdf8; border-color:rgba(56,189,248,0.35); display:flex; align-items:center; justify-content:center; gap:5px;" data-act="open-telematics" data-id="${c.truckId}" data-truck-telem-btn="${c.truckId}">
          🛰️ Live Telematics
        </button>
        <button class="btn" style="padding:6px 11px; min-height:32px; font-size:10.5px; font-weight:900; background:rgba(239,68,68,0.12); color:#ef4444; border:1px solid rgba(239,68,68,0.28); border-radius:8px;" data-act="recall-truck" data-id="${c.truckId}">
          Recall
        </button>
      </div>
    </div>
  `;
}
