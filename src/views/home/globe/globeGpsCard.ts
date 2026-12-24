import { dur } from '../../../core/ui';
import { getTruckCode } from '../../../domain/trucks/registration';
import { TRUCK_MODELS } from '../../../domain/trucks/trucks.data';
import { isElectricTruckModel } from '../../../domain/trucks/ev-charging';
import { TelematicsSnapshot, getTruckTelematics } from '../../../domain/trucks/trucks.telematics';

function esc(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function getGpsStateMeta(
  telem: TelematicsSnapshot,
  job: any,
  isEv: boolean
): { label: string; color: string; shortNote: string } {
  const isDh = job?.stage === 'deadhead' || Boolean(job?.isDeadhead);
  switch (telem.state) {
    case 'cruising':
      return {
        label: isDh ? 'DEADHEAD' : 'CRUISING',
        color: isDh ? '#94a3b8' : '#34d399',
        shortNote: isDh ? 'Empty positioning cruise' : 'Highway linehaul cruise',
      };
    case 'accelerating':
      return {
        label: isDh ? 'DEADHEAD' : 'ACCELERATING',
        color: '#34d399',
        shortNote: 'Picking up highway speed',
      };
    case 'speeding':
      return {
        label: 'OVERTAKING',
        color: '#facc15',
        shortNote: 'Running above cruise target',
      };
    case 'slow_down':
      return {
        label: 'SLOWING',
        color: '#fb923c',
        shortNote: 'Reduced speed zone ahead',
      };
    case 'braking':
      return {
        label: 'BRAKING',
        color: '#f87171',
        shortNote: 'Decelerating for stop',
      };
    case 'loading':
      return {
        label: 'LOADING',
        color: '#38bdf8',
        shortNote: 'Docked at origin terminal',
      };
    case 'unloading':
      return {
        label: 'UNLOADING',
        color: '#38bdf8',
        shortNote: 'Docked at destination bay',
      };
    case 'resting':
      return {
        label: 'RESTING',
        color: '#c084fc',
        shortNote: 'Mandatory HOS rest break',
      };
    case 'refueling':
      return {
        label: isEv ? 'CHARGING' : 'REFUELING',
        color: isEv ? '#38bdf8' : '#facc15',
        shortNote: isEv ? 'MCS fast charging stop' : 'Highway plaza fueling stop',
      };
    case 'customs_hold':
      return {
        label: 'BORDER HOLD',
        color: '#f97316',
        shortNote: 'Detained at customs — Buy Border Pass in Transport Ministry → Customs',
      };
    default:
      return {
        label: isDh ? 'DEADHEAD' : 'IN TRANSIT',
        color: '#94a3b8',
        shortNote: telem.phase || 'Active dispatch',
      };
  }
}

export function renderGlobeGpsCard(S: any, truckId: number, overlapTruckIds: number[] = []): string {
  const activeArr = Array.isArray(S?.active) ? S.active : [];
  const fleetArr = Array.isArray(S?.fleet) ? S.fleet : [];
  const job = activeArr.find((a: any) => Number(a?.truck ?? a?.truckId) === truckId);
  const truck = fleetArr.find((t: any) => Number(t?.id) === truckId);
  if (!job || !truck) return '';

  const driver = (Array.isArray(S?.drivers) ? S.drivers : []).find(
    (d: any) => d.id === (job.driverId ?? truck.driverId)
  );
  const model = TRUCK_MODELS[truck.modelId] || TRUCK_MODELS.scania_s730;
  const isEv = isElectricTruckModel(model);
  const code = getTruckCode(truck);
  const now = Date.now();
  const telem = getTruckTelematics(truck, job, driver, now);
  const stateMeta = getGpsStateMeta(telem, job, isEv);

  const truckDisplayName = truck.name || `${model?.brand || ''} ${model?.name || 'Truck'}`.trim();
  const driverName = driver?.name || 'Assigned Driver';
  const cargoName = job.isDeadhead ? 'Empty Return' : job.cargo || 'Freight Cargo';
  const weightTon = Number(job.weightTonnes ?? job.weight ?? 0);
  const cargoLabel = !job.isDeadhead && weightTon > 0 ? `${cargoName} · ${weightTon}t` : cargoName;

  const fuelPct = Math.max(0, Math.min(100, Math.round(telem.fuelPct)));
  const fuelColor = fuelPct <= 18 ? '#f87171' : fuelPct <= 35 ? '#fbbf24' : '#34d399';
  const etaText = dur(Math.max(0, (job.end || now) - now));
  const pct = Math.max(0, Math.min(100, telem.pctCompleted));

  const validOverlap = overlapTruckIds.filter((id) =>
    activeArr.some((a: any) => Number(a?.truck ?? a?.truckId) === id)
  );
  const hasOverlap = validOverlap.length > 1;
  const curIdx = Math.max(0, validOverlap.indexOf(truckId));
  const prevId = hasOverlap ? validOverlap[(curIdx - 1 + validOverlap.length) % validOverlap.length] : null;
  const nextId = hasOverlap ? validOverlap[(curIdx + 1) % validOverlap.length] : null;

  const overlapBarHtml = hasOverlap
    ? `
      <div style="display:flex; align-items:center; gap:6px; padding:6px 10px; background:rgba(15,23,42,0.92); border-bottom:1px solid rgba(56,189,248,0.22);">
        <span style="font-size:10.5px; font-weight:800; color:#38bdf8; font-family:var(--font-mono); white-space:nowrap; flex-shrink:0;">
          ${curIdx + 1}/${validOverlap.length}
        </span>
        <div style="display:flex; align-items:center; gap:4px; overflow-x:auto; flex:1; min-width:0; scrollbar-width:none;">
          ${validOverlap
            .map((oid) => {
              const oTruck = fleetArr.find((t: any) => Number(t?.id) === oid);
              const oJob = activeArr.find((a: any) => Number(a?.truck ?? a?.truckId) === oid);
              const oModel = oTruck ? TRUCK_MODELS[oTruck.modelId] : null;
              const oIsEv = oModel ? isElectricTruckModel(oModel) : false;
              const oIsDh = Boolean(oJob?.isDeadhead);
              const oDotColor = oIsDh ? '#93c5fd' : oIsEv ? '#10b981' : '#f97316';
              const oCode = oTruck ? getTruckCode(oTruck) : `#${oid}`;
              const isCur = oid === truckId;
              return `
                <button
                  type="button"
                  data-act="selectGlobeTruckFromCluster"
                  data-id="${oid}"
                  style="display:inline-flex; align-items:center; gap:4px; padding:3px 7px; border-radius:6px; font-size:10.5px; font-weight:800; font-family:var(--font-mono); white-space:nowrap; flex-shrink:0; cursor:pointer; border:1px solid ${isCur ? '#38bdf8' : 'rgba(71,85,105,0.45)'}; background:${isCur ? 'rgba(56,189,248,0.22)' : 'rgba(30,41,59,0.75)'}; color:${isCur ? '#f8fafc' : '#cbd5e1'};"
                >
                  <span style="width:6px; height:6px; border-radius:50%; background:${oDotColor}; flex-shrink:0;"></span>
                  ${esc(oCode)}
                </button>`;
            })
            .join('')}
        </div>
        <div style="display:flex; align-items:center; gap:3px; flex-shrink:0;">
          <button type="button" data-act="selectGlobeTruckFromCluster" data-id="${prevId}" aria-label="Previous overlapping truck" style="width:24px; height:24px; border-radius:6px; border:1px solid rgba(71,85,105,0.5); background:rgba(30,41,59,0.9); color:#e2e8f0; font-size:13px; line-height:1; display:grid; place-items:center; cursor:pointer;">&lsaquo;</button>
          <button type="button" data-act="selectGlobeTruckFromCluster" data-id="${nextId}" aria-label="Next overlapping truck" style="width:24px; height:24px; border-radius:6px; border:1px solid rgba(71,85,105,0.5); background:rgba(30,41,59,0.9); color:#e2e8f0; font-size:13px; line-height:1; display:grid; place-items:center; cursor:pointer;">&rsaquo;</button>
        </div>
      </div>`
    : '';

  return `
    <div
      role="dialog"
      aria-label="Live Truck GPS"
      style="position:fixed; left:50%; transform:translateX(-50%); bottom:calc(10px + env(safe-area-inset-bottom)); width:calc(100% - 20px); max-width:420px; z-index:48; background:rgba(8,15,29,0.96); border:1px solid rgba(56,189,248,0.36); border-radius:14px; box-shadow:0 12px 32px rgba(0,0,0,0.68); overflow:hidden;"
    >
      ${overlapBarHtml}
      <!-- Top Row: Live Status + Truck ID / Name + Dismiss -->
      <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:9px 10px 7px 12px; border-bottom:1px solid rgba(30,41,59,0.9);">
        <div style="min-width:0; flex:1;">
          <div style="display:flex; align-items:center; gap:6px;">
            <span data-gps-dot="${truck.id}" style="width:7px; height:7px; border-radius:50%; background:${stateMeta.color}; flex-shrink:0;"></span>
            <span data-gps-state="${truck.id}" style="font-size:10px; font-weight:900; letter-spacing:0.6px; color:${stateMeta.color}; font-family:var(--font-mono);">${stateMeta.label}</span>
            <span style="color:#475569; font-size:10px;">&middot;</span>
            <span style="font-size:10.5px; font-weight:800; color:#facc15; font-family:var(--font-mono); font-variant-numeric:tabular-nums; flex-shrink:0;">${esc(code)}</span>
          </div>
          <div style="font-size:12.5px; font-weight:800; color:#f8fafc; margin-top:1px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
            ${esc(truckDisplayName)}
          </div>
        </div>
        <button
          type="button"
          data-act="closeGlobeTruckGps"
          aria-label="Close GPS popup"
          style="width:34px; height:34px; border-radius:9px; background:rgba(30,41,59,0.85); border:1px solid rgba(71,85,105,0.45); color:#cbd5e1; font-size:16px; line-height:1; display:grid; place-items:center; cursor:pointer; flex-shrink:0;"
        >&times;</button>
      </div>

      <!-- Corridor, Cargo & Driver -->
      <div style="padding:8px 12px 7px; display:flex; flex-direction:column; gap:5px;">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
          <div style="display:flex; align-items:center; gap:6px; min-width:0; font-family:var(--font-mono); font-size:11.5px; font-weight:800; color:#f8fafc;">
            <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(job.from || 'ORIGIN')}</span>
            <span style="color:#38bdf8; flex-shrink:0;">&rarr;</span>
            <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(job.to || 'DEST')}</span>
          </div>
          <span data-gps-pct="${truck.id}" style="font-family:var(--font-mono); font-size:10px; font-weight:800; color:#94a3b8; font-variant-numeric:tabular-nums; flex-shrink:0;">${pct.toFixed(0)}%</span>
        </div>

        <!-- Ultra-thin route progress bar -->
        <div style="height:3px; width:100%; border-radius:999px; background:rgba(51,65,85,0.75); overflow:hidden;">
          <div data-gps-bar="${truck.id}" style="height:100%; width:${pct.toFixed(1)}%; background:linear-gradient(90deg, #38bdf8, #facc15); border-radius:999px;"></div>
        </div>

        <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; font-size:10.5px; color:#94a3b8; margin-top:1px;">
          <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
            <span style="color:#64748b;">Cargo:</span> <b style="color:#e2e8f0; font-weight:700;">${esc(cargoLabel)}</b>
          </span>
          <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis; flex-shrink:0;">
            <span style="color:#64748b;">Driver:</span> <b style="color:#e2e8f0; font-weight:700;">${esc(driverName)}</b>
          </span>
        </div>
      </div>

      <!-- 3-Column Live Telemetry Strip: ETA | SPEED | FUEL -->
      <div style="display:grid; grid-template-columns:1fr 1fr 1fr; border-top:1px solid rgba(30,41,59,0.9); border-bottom:1px solid rgba(30,41,59,0.9); background:rgba(12,21,38,0.85);">
        <div style="padding:7px 10px; border-right:1px solid rgba(30,41,59,0.85);">
          <div style="font-size:10.5px; font-weight:700; color:#64748b; text-transform:uppercase; letter-spacing:0.4px;">ETA</div>
          <div data-eta="${job.end || now}" style="font-size:13px; font-weight:900; color:#f8fafc; font-family:var(--font-mono); font-variant-numeric:tabular-nums; margin-top:1px;">${etaText}</div>
        </div>
        <div style="padding:7px 10px; border-right:1px solid rgba(30,41,59,0.85);">
          <div style="font-size:10.5px; font-weight:700; color:#64748b; text-transform:uppercase; letter-spacing:0.4px;">Speed</div>
          <div data-gps-speed="${truck.id}" style="font-size:13px; font-weight:900; color:#38bdf8; font-family:var(--font-mono); font-variant-numeric:tabular-nums; margin-top:1px;">${telem.speedKmh} km/h</div>
        </div>
        <div style="padding:7px 10px;">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:4px;">
            <span style="font-size:10.5px; font-weight:700; color:#64748b; text-transform:uppercase; letter-spacing:0.4px;">${isEv ? 'Batt' : 'Fuel'}</span>
            <span data-gps-fuel="${truck.id}" style="font-size:11.5px; font-weight:900; color:${fuelColor}; font-family:var(--font-mono); font-variant-numeric:tabular-nums;">${fuelPct}%</span>
          </div>
          <div style="height:4px; width:100%; border-radius:999px; background:rgba(51,65,85,0.75); overflow:hidden; margin-top:5px;">
            <div data-gps-fuelbar="${truck.id}" style="height:100%; width:${fuelPct}%; background:${fuelColor}; border-radius:999px;"></div>
          </div>
        </div>
      </div>

      <!-- Compact Footer: Status Note & Remaining Distance -->
      <div style="padding:6px 12px; display:flex; align-items:center; justify-content:space-between; gap:8px; font-size:10px; color:#94a3b8;">
        <span data-gps-desc="${truck.id}" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(stateMeta.shortNote)}</span>
        <span data-gps-dist="${truck.id}" style="font-family:var(--font-mono); font-variant-numeric:tabular-nums; color:#cbd5e1; font-weight:700; flex-shrink:0;">${Math.round(telem.distanceRemainingKm)} km left</span>
      </div>
    </div>
  `;
}
