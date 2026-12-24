import { action, toast, fmt, dur } from '../../core/ui';
import { refresh } from '../../core/store';
import { CARGO_TYPES } from '../../domain/freight/cargo/registry';
import { renderCargoBadge } from '../../domain/freight/cargo/cargo-svgs';
import { why, takeJob } from '../../systems/jobs';
import { ic } from '../../core/icons';
import { LOCATIONS, resolveTruckRegion } from '../../data/world';
import { distKm, getRouteEnv, tripMs } from '../../systems/calc';
import { getDailyBidDispatchQuota } from '../../domain/freight/bids/quota';
import { FreightEngine } from '../../domain/freight/engine/generator';
import { REGIONAL_HUBS } from '../../domain/logistics/network';
import { getCompanyProgression } from '../../domain/company/progression';

export let activeJobSelectorTruckId: number | null = null;

export function openJobSelector(truckId: number) {
  activeJobSelectorTruckId = truckId;
  const S = (window as any).__getStore?.();
  if (S) renderJobSelectorOverlay(S);
}

export function closeJobSelector() {
  activeJobSelectorTruckId = null;
  const existing = document.getElementById('job-selector-overlay');
  if (existing) existing.remove();
}

action('select-job-dispatch', d => {
  const jobId = +(d as any).jobId;
  const truckId = +(d as any).truckId;
  takeJob(jobId, truckId);
  closeJobSelector();
  refresh();
});

export function renderJobSelectorOverlay(S: any) {
  if (activeJobSelectorTruckId === null) return;
  const truck = S.fleet.find((t: any) => t.id === activeJobSelectorTruckId);
  if (!truck) {
    closeJobSelector();
    return;
  }

  // Determine if truck is stationed at an owned regional hub
  const originHub = REGIONAL_HUBS.find(
    h => h.city === truck.loc && (S.depots || []).includes(h.id)
  );

  const prog = getCompanyProgression(S);
  const canTakeVip = prog.tier >= 3;

  // Use the exact jobs generated for this truck's current hub (plus any eligible local S.jobs / won auctions departing from truck.loc)
  const hubPool: any[] = originHub ? (S.hubJobs?.[originHub.id] || []) : [];
  const localGlobalJobs: any[] = (S.jobs || []).filter((j: any) => {
    if (j.from !== truck.loc && !j.isAuctionWon) return false;
    if (j.vip && !j.isAuctionWon && !canTakeVip) return false;
    return true;
  });

  // Only generate a fallback backhaul if the truck has zero outbound loads at its current location
  const hasLocalJob =
    hubPool.some((j: any) => j.from === truck.loc) ||
    (S.jobs || []).some((j: any) => j.from === truck.loc);

  if (!hasLocalJob && truck.loc && !originHub) {
    const truckRegion = resolveTruckRegion(truck.loc);
    const regionCities = Object.entries(LOCATIONS)
      .filter(([k, loc]) => loc.region === truckRegion && k !== truck.loc)
      .map(([k]) => k);
    const returnDest = regionCities.length > 0 ? (regionCities[Math.floor(Math.random() * regionCities.length)]) : undefined;
    const newJob = FreightEngine.generate(S, {
      forceRegion: truckRegion,
      forceFrom: truck.loc,
      forceTo: returnDest,
      isBackhaul: true
    });
    if (newJob) {
      if (!S.jobs) S.jobs = [];
      S.jobs.unshift(newJob);
      localGlobalJobs.unshift(newJob);
    }
  }

  const combinedJobs = originHub
    ? [...hubPool, ...localGlobalJobs]
    : [...localGlobalJobs, ...(S.jobs || [])];
  const seenIds = new Set<number>();
  const uniqueJobs = combinedJobs.filter((j: any) => {
    if (!j || seenIds.has(j.id)) return false;
    seenIds.add(j.id);
    return true;
  });

  // Filter jobs: Show only what this truck can do
  const jobs = uniqueJobs.filter((j: any) => !why(S, truck, j));
  // Sort: Direct Departures first (dh === 0), then lowest deadhead
  jobs.sort((a: any, b: any) => {
    const aDirect = a.from === truck.loc ? 1 : 0;
    const bDirect = b.from === truck.loc ? 1 : 0;
    if (aDirect !== bDirect) return bDirect - aDirect;
    return distKm(truck.loc, a.from) - distKm(truck.loc, b.from);
  });

  let existing = document.getElementById('job-selector-overlay');
  if (!existing) {
    existing = document.createElement('div');
    existing.id = 'job-selector-overlay';
    document.body.appendChild(existing);
  }

  existing.style.cssText = `
    position: fixed; inset: 0; background:rgba(2,6,23,0.72); backdrop-filter: blur(4px);
    z-index: 1200; display: flex; align-items: center; justify-content: center; padding: 16px;
  `;

  existing.innerHTML = `
    <div style="background:var(--s1); border:1px solid var(--line); border-radius:12px; width:100%; max-width:480px; max-height:85vh; display:flex; flex-direction:column; box-shadow:0 25px 60px rgba(0,0,0,0.8); overflow:hidden; position:relative; color:var(--tx);">
      
      <!-- Header -->
      <div style="padding:16px 20px; border-bottom:1px solid var(--line); background:var(--bg); position:relative;">
        <button id="close-job-selector" style="position:absolute; top:14px; right:14px; background:var(--s2); border:none; color:var(--mu); font-size:14px; cursor:pointer; width:28px; height:28px; border-radius:6px; display:grid; place-items:center;">✕</button>
        <div style="font-size:10.5px; color:var(--gold); font-weight:800; text-transform:uppercase; letter-spacing:0.5px; font-family:var(--font-mono);">
          DISPATCH ASSIGNMENT MANIFEST
        </div>
        <h3 style="margin:2px 0 0; font-size:17px; font-weight:900; color:var(--tx);">
          Select Freight Cargo
        </h3>
        <div style="font-size:11px; color:var(--mu); font-family:var(--font-mono); margin-top:3px;">
          Tractor: <b style="color:var(--tx);">${truck.name}</b> · Stationed at <b style="color:var(--gold);">${truck.loc} DEPOT</b>
        </div>
      </div>

      <!-- Freight List -->
      <div style="flex:1; min-height:0; overflow-y:auto; padding:12px; display:flex; flex-direction:column; gap:10px;">
        ${jobs.length === 0 ? `
          <div style="padding:40px 20px; text-align:center; color:var(--mu); font-size:11px; font-family:var(--font-mono);">
            No compatible freight loads currently available for this tractor's trailer equipment and maintenance status. Check Freight Board for auctions or wait for incoming manifests.
          </div>
        ` : jobs.map((j: any) => {
            const cargo = CARGO_TYPES.find(c => c.id === j.cargoId);
            const isSpecial = j.isAuctionWon;
            const dh = distKm(truck.loc, j.from);
            const env = j.env || getRouteEnv(j.from, j.to);
            const speedScale = Math.min(5, Math.max(0.5, Number(S?.settings?.simTickSpeed) || 1));
            const estTimeMs = Math.round(tripMs(j.km + dh, 80, env) / speedScale);
            const weatherIcon = env.weather === 'snow' ? '❄' : env.weather === 'rain' ? '🌧' : env.weather === 'heatwave' ? '🔥' : '☀️';
            const locFrom = LOCATIONS[j.from];
            const locTo = LOCATIONS[j.to];
            
            return `
              <div class="card" style="flex-shrink:0; margin-bottom:0; padding:12px; border-radius:8px; border:1px solid ${isSpecial ? 'var(--grn)' : 'var(--line)'}; background:var(--bg); display:flex; justify-content:space-between; align-items:center; gap:10px; position:relative;">
                ${isSpecial ? `<div style="position:absolute; top:0; right:0; background:var(--grn); color:#ffffff; font-size:10.5px; font-weight:900; padding:2px 8px; border-bottom-left-radius:6px; font-family:var(--font-mono);">WON CONTRACT</div>` : ''}
                <div style="display:flex; align-items:center; gap:10px; min-width:0;">
                  ${renderCargoBadge(cargo?.id || j.cargoId || 'general_freight', { size: 34, isAuctionWon: isSpecial })}
                  <div style="min-width:0;">
                    <div style="display:flex; align-items:center; gap:6px;">
                      <span style="font-weight:900; color:var(--tx); font-size:12px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${cargo?.name || 'Commercial Cargo'}</span>
                      <span style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono);">${weatherIcon} ${env.roadGrade}% grade</span>
                    </div>
                    <div style="font-size:10px; color:var(--mu); font-family:var(--font-mono); margin-top:2px;">
                      <span style="color:var(--gold);">${locFrom?.name || j.from}</span> → <span style="color:var(--tx);">${locTo?.name || j.to}</span> · ${j.km} km
                    </div>
                    <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono); margin-top:1px;">
                      ${dh === 0 ? `<span style="color:var(--grn); font-weight:800; background:rgba(16,185,129,0.18); border:1px solid rgba(16,185,129,0.4); padding:1px 5px; border-radius:3px;">🔄 AT ORIGIN</span> · ` : `Deadhead: <b style="color:var(--gold);">${dh} km</b> · `}ETA: ~${dur(estTimeMs)} · Payload: ${j.weight}t
                    </div>
                  </div>
                </div>
                <div style="text-align:right; flex-shrink:0; margin-left:8px;">
                  <div style="font-size:13px; font-weight:900; color:var(--grn); font-family:var(--font-mono);">${fmt(j.pay)}</div>
                  <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono); margin-bottom:4px;">$${(j.pay / Math.max(1, j.km)).toFixed(2)}/km</div>
                  ${(() => {
                    if (isSpecial) {
                      const quota = getDailyBidDispatchQuota(S);
                      const btnLabel = quota.isFree ? 'DISPATCH (FREE)' : quota.canAfford ? 'DISPATCH (🪙 4)' : 'NEEDS 4 COINS';
                      return `
                        <button class="btn gold" data-act="select-job-dispatch" data-job-id="${j.id}" data-truck-id="${truck.id}" style="padding:5px 12px; font-size:10.5px; font-weight:900; letter-spacing:0.5px; text-transform:uppercase; ${!quota.canAfford ? 'opacity:0.6;' : ''}">
                          ${btnLabel}
                        </button>
                      `;
                    }
                    return `
                      <button class="btn gold" data-act="select-job-dispatch" data-job-id="${j.id}" data-truck-id="${truck.id}" style="padding:5px 12px; font-size:10.5px; font-weight:900; letter-spacing:0.5px; text-transform:uppercase;">DISPATCH</button>
                    `;
                  })()}
                </div>
              </div>
            `;
          }).join('')}
      </div>

      <div style="padding:10px 16px; border-top:1px solid var(--line); text-align:center; font-size:10.5px; color:var(--mu); background:var(--bg); font-family:var(--font-mono);">
        Showing verified loads compatible with coupled trailer configuration and mechanical tolerance.
      </div>
    </div>
  `;

  document.getElementById('close-job-selector')?.addEventListener('click', closeJobSelector);
  existing.onclick = (e) => {
    if (e.target === existing) closeJobSelector();
  };
}

