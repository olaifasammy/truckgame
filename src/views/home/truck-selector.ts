import { action, toast, fmt } from '../../core/ui';
import { refresh, set } from '../../core/store';
import { CARGO_TYPES } from '../../domain/freight/cargo/registry';
import { renderCargoBadge } from '../../domain/freight/cargo/cargo-svgs';
import { TRUCK_MODELS, TRAILERS, TRAILER_PRICES } from '../../domain/trucks/trucks.data';
import { isElectricTruckModel } from '../../domain/trucks/ev-charging';
import { refuel } from '../../systems/fleet';
import { TrailerType } from '../../domain/trucks/trucks.types';
import { why, takeJob } from '../../systems/jobs';
import { ic } from '../../core/icons';
import { getDailyBidDispatchQuota } from '../../domain/freight/bids/quota';
import { FREIGHT_LICENSES, hasLicense, buyLicense } from '../../domain/freight/licenses';
import { getRouteAvailability, upgradeHubRoute } from '../../domain/hubs/routes';
import { isCityUnlockedHub } from '../../domain/hubs/hub-facility';
import { distKm } from '../../systems/calc';
import { LOCATIONS } from '../../data/world';

export let activeSelectorJobId: number | null = null;

export function openTruckSelector(jobId: number) {
  activeSelectorJobId = jobId;
  const S = (window as any).__getStore?.();
  if (S) renderSelectorOverlay(S);
}

export function closeTruckSelector() {
  activeSelectorJobId = null;
  const existing = document.getElementById('truck-selector-overlay');
  if (existing) existing.remove();
}

action('close-truck-selector', () => {
  closeTruckSelector();
});

action('select-dispatch', d => {
  const jobId = +(d as any).jobId;
  const truckId = +(d as any).truckId;
  takeJob(jobId, truckId);
  closeTruckSelector();
  refresh();
});

action('quick-buy-license', d => {
  const licId = (d as any).license;
  if (!licId) return;
  const success = buyLicense(licId);
  if (success) {
    const S = (window as any).__getStore?.();
    if (S && activeSelectorJobId !== null) renderSelectorOverlay(S);
  }
});

action('selector-upgrade-route', d => {
  const hubId = (d as any).hubId;
  const dest = (d as any).dest;
  if (!hubId || !dest) return;
  set(S => {
    const res = upgradeHubRoute(S, hubId, dest);
    toast(res.message, res.success ? 'success' : 'err');
  });
  const latest = (window as any).__getStore?.();
  if (latest && activeSelectorJobId !== null) renderSelectorOverlay(latest);
});

action('quick-refuel', d => {
  const S = (window as any).__getStore?.();
  if (!S) return;
  refuel(+(d as any).truckId);
  if (activeSelectorJobId !== null) renderSelectorOverlay(S);
});

action('quick-certify-driver', d => {
  const S = (window as any).__getStore?.();
  if (!S) return;
  const t = S.fleet.find((x: any) => x.id === +(d as any).truckId);
  if (!t || !t.driverId) return;
  const drv = S.drivers.find((x: any) => x.id === t.driverId);
  if (!drv) return;
  const certId = (d as any).cert || 'ADR Hazmat';
  const certCost = certId === 'ADR Hazmat' ? 6500 : 3500;
  if (S.money < certCost) {
    return toast(`Insufficient funds for ${certId} course. Need $${certCost}`, 'err');
  }
  S.money -= certCost;
  if (!drv.certifications) drv.certifications = [];
  if (!drv.certifications.includes(certId)) drv.certifications.push(certId);
  toast(`Awarded ${certId} certification to ${drv.name}!`, 'success');
  if (activeSelectorJobId !== null) renderSelectorOverlay(S);
});

action('batch-refuel', () => {
  const S = (window as any).__getStore?.();
  if (!S) return;
  const lowFuelTractors = (S.fleet || []).filter((t: any) => t.status === 'idle' && (t.fluids?.fuel || 0) < 150);
  if (lowFuelTractors.length === 0) return toast('All idle fleet vehicles already have sufficient fuel/charge!', 'info');

  for (const t of lowFuelTractors) {
    refuel(t.id);
  }
  if (activeSelectorJobId !== null) renderSelectorOverlay(S);
});

action('batch-hitch-trailer', d => {
  const S = (window as any).__getStore?.();
  if (!S) return;
  const targetType = (d as any).trailer as TrailerType;
  if (!targetType) return;
  
  const unhitched = (S.fleet || []).filter((t: any) => t.status === 'idle' && t.trailer !== targetType);
  if (unhitched.length === 0) return toast('No idle bobtail tractors available to hitch', 'info');
  
  // Count available trailers of this type in storage
  const availableCount = (S.trailers || []).filter((t: string) => t === targetType).length;
  
  if (availableCount === 0) {
    return toast(`No ${TRAILERS[targetType] || targetType} available in HQ Storage Yard. Buy one in HQ/Storage.`, 'err');
  }

  let hitchedCount = 0;
  unhitched.forEach((t: any) => {
    if (hitchedCount < availableCount) {
      // Unhitch current trailer if any
      if (t.trailer) {
        if (!S.trailers) S.trailers = [];
        S.trailers.push(t.trailer);
      }
      
      // Remove from storage
      const idx = S.trailers.indexOf(targetType);
      if (idx >= 0) S.trailers.splice(idx, 1);
      
      t.trailer = targetType;
      hitchedCount++;
    }
  });

  toast(`Successfully hitched ${hitchedCount} ${TRAILERS[targetType] || targetType} trailers from storage!`, 'success');
  if (activeSelectorJobId !== null) renderSelectorOverlay(S);
});

action('quick-buy-trailer', d => {
  const S = (window as any).__getStore?.();
  if (!S) return;
  const type = (d as any).trailer as TrailerType;
  const price = (TRAILER_PRICES as any)[type] || 15000;
  
  if (S.money < price) return toast(`Insufficient funds for trailer. Need $${price.toLocaleString()}`, 'err');
  
  S.money -= price;
  if (!S.trailers) S.trailers = [];
  S.trailers.push(type);
  
  toast(`Purchased 1x ${TRAILERS[type] || type} for HQ Storage!`, 'success');
  if (activeSelectorJobId !== null) renderSelectorOverlay(S);
});

action('batch-certify-drivers', d => {
  const S = (window as any).__getStore?.();
  if (!S) return;
  const certId = (d as any).cert || 'ADR Hazmat';
  const uncertified = (S.fleet || []).filter((t: any) => {
    if (!t.driverId) return false;
    const drv = S.drivers.find((x: any) => x.id === t.driverId);
    return drv && (!drv.certifications || !drv.certifications.includes(certId)) && drv.skill < 3;
  });
  if (uncertified.length === 0) return toast(`All assigned drivers hold ${certId} qualification!`, 'info');
  
  const costPerCert = certId === 'ADR Hazmat' ? 6500 : 3500;
  const totalCost = uncertified.length * costPerCert;
  if (S.money < totalCost) return toast(`Insufficient funds to certify drivers ($${totalCost})`, 'err');
  
  S.money -= totalCost;
  uncertified.forEach((t: any) => {
    const drv = S.drivers.find((x: any) => x.id === t.driverId);
    if (drv) {
      if (!drv.certifications) drv.certifications = [];
      if (!drv.certifications.includes(certId)) drv.certifications.push(certId);
    }
  });
  toast(`Certified ${uncertified.length} drivers in ${certId}!`, 'success');
  if (activeSelectorJobId !== null) renderSelectorOverlay(S);
});

export function renderSelectorOverlay(S: any) {
  if (activeSelectorJobId === null) return;
  let job = (S.jobs || []).find((j: any) => j.id === activeSelectorJobId);
  if (!job && S.hubJobs) {
    for (const hJobs of Object.values(S.hubJobs) as any[][]) {
      job = hJobs.find((j: any) => j.id === activeSelectorJobId);
      if (job) break;
    }
  }
  if (!job) {
    closeTruckSelector();
    return;
  }

  const cargo = CARGO_TYPES.find(c => c.id === job.cargoId);
  const trailerType = cargo?.trailer || job.trailer || 'curtain';
  const isAuctionWon = (job as any).isAuctionWon;
  const quota = isAuctionWon ? getDailyBidDispatchQuota(S) : null;

  // Determine required commercial authority
  let requiredLicenseId: string | null = null;
  if (cargo?.isHazmat) requiredLicenseId = 'adr_hazmat';
  else if (cargo?.tempControlled) requiredLicenseId = 'cold_chain';
  else if (trailerType === 'lowboy') requiredLicenseId = 'heavy_haul';
  else if (trailerType === 'double_trailer') requiredLicenseId = 'lcv_double';
  else if (trailerType === 'tipper') requiredLicenseId = 'bulk_tipper';
  else if (cargo?.isFragile && (cargo.baseValue || 0) > 30) requiredLicenseId = 'high_value';

  const missingLicense = requiredLicenseId && !hasLicense(S, requiredLicenseId) ? FREIGHT_LICENSES[requiredLicenseId] : null;
  const routeAvail = (S?.hubRoutes !== undefined && isCityUnlockedHub(S, job.from))
    ? getRouteAvailability(S, job.from, job.to, job.weight || 20, job)
    : null;

  const fleet = S.fleet || [];
  const originName = LOCATIONS[job.from]?.name || job.from;

  // Show idle compatible tractors prioritized by proximity (0 km at hub first)
  const compatibleFleet = fleet
    .filter((t: any) => t.status === 'idle' && !why(S, t, job))
    .sort((a: any, b: any) => {
      const aAtLoc = a.loc === job.from ? 1 : 0;
      const bAtLoc = b.loc === job.from ? 1 : 0;
      if (aAtLoc !== bAtLoc) return bAtLoc - aAtLoc;
      return distKm(a.loc, job.from) - distKm(b.loc, job.from);
    });

  // Collect tractors stationed at this hub (job.from) that did NOT qualify, with exact reason
  const ineligibleAtHub = fleet
    .filter((t: any) => {
      if (t.loc !== job.from) return false;
      if (t.status === 'idle' && !why(S, t, job)) return false;
      return true;
    })
    .map((t: any) => {
      let reason = '';
      if (t.status !== 'idle') {
        reason = t.status === 'busy'
          ? 'Currently en-route on another haul'
          : t.status === 'delivering'
            ? 'In transit from dealership / maritime vessel'
            : t.status === 'repairing' || t.status === 'maintenance'
              ? 'Currently in maintenance bay'
              : `Unavailable (status: ${t.status})`;
      } else {
        reason = why(S, t, job) || 'Does not meet dispatch requirements';
      }
      return { truck: t, reason };
    });
  
  let existing = document.getElementById('truck-selector-overlay');
  if (!existing) {
    existing = document.createElement('div');
    existing.id = 'truck-selector-overlay';
    document.body.appendChild(existing);
  }

  existing.style.cssText = `
    position: fixed; inset: 0; background:rgba(2,6,23,0.72); backdrop-filter: blur(8px);
    z-index: 1200; display: flex; flex-direction: column; align-items: center; justify-content: center;
    padding: 12px; box-sizing: border-box; overflow-y: auto;
  `;

  existing.innerHTML = `
    <div class="modal-card" style="background:var(--bg); border:2px solid var(--gold); border-radius:14px; width:100%; max-width:540px; max-height:90vh; display:flex; flex-direction:column; box-shadow:0 25px 60px rgba(0,0,0,0.9); overflow:hidden; position:relative; color:var(--tx); box-sizing:border-box; margin:auto;">
      
      <!-- Header -->
      <div style="padding:14px 18px; border-bottom:1px solid var(--line); background:var(--bg); position:relative; flex-shrink:0;">
        <button data-act="close-truck-selector" style="position:absolute; top:12px; right:12px; background:var(--s2); border:none; color:var(--mu); font-size:16px; cursor:pointer; width:30px; height:30px; border-radius:6px; display:grid; place-items:center; z-index:10; transition:background 0.2s;">✕</button>
        
        <div style="display:flex; align-items:center; gap:12px;">
          <div style="display:flex; flex-direction:column; align-items:center; flex-shrink:0;">
            ${renderCargoBadge(cargo?.id || job.cargoId || 'general_freight', { size: 44, isAuctionWon: isAuctionWon })}
            <span style="font-size:10px; font-weight:900; color:var(--gold); font-family:var(--font-mono); margin-top:2px;">${job.weight}t</span>
          </div>
          <div style="min-width:0; flex:1; padding-right:24px;">
            <div style="font-size:10.5px; color:var(--gold); font-weight:800; text-transform:uppercase; font-family:var(--font-mono); letter-spacing:0.8px; margin-bottom:2px;">
              DISPATCH TRACTOR SELECTION
            </div>
            <h3 style="margin:0 0 4px; font-size:16px; color:var(--tx); font-weight:900; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
              ${cargo?.name || 'Commercial Freight Contract'}
            </h3>
            <div style="font-size:11px; color:var(--mu); font-family:var(--font-mono); display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
              <span style="color:var(--gold); font-weight:800;">${job.from} ${job.isRoundTrip ? '⇄' : '→'} ${job.to}</span>
              <span>·</span>
              <span>${job.km} km</span>
              <span>·</span>
              <span style="color:var(--grn); font-weight:800;">${fmt(job.pay || 0)}</span>
              ${job.isRoundTrip ? '<span title="2-Way Round Trip Turnaround (+15% Bonus)" style="color:#06b6d4; font-weight:800; font-size:11px;">🔄</span>' : ''}
            </div>
            <div style="font-size:10px; color:var(--mu); margin-top:4px; font-family:var(--font-mono); display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
              <span>COUPLING: <b style="color:var(--tx);">${TRAILERS[trailerType as keyof typeof TRAILERS]?.toUpperCase() || 'STANDARD'}</b></span>
              ${cargo?.isHazmat ? ' · <span style="color:#ef4444; font-weight:800;">SHIPPER TANKER SUPPLIED</span>' : ''}
            </div>
            ${job.isRoundTrip ? `
              <div style="margin-top:6px; padding:5px 8px; background:rgba(6,182,212,0.08); border-left:2px solid #06b6d4; font-size:10.5px; color:#a5f3fc; font-family:var(--font-mono); line-height:1.4;">
                🔄 <b>TURNAROUND ROUTE:</b> Outbound <b>${job.from} → ${job.to}</b> (${cargo?.name || 'Primary Cargo'}) & Inbound Return <b>${job.to} → ${job.from}</b> (${job.returnCargoName || 'Backhaul Freight'}). Tractor returns to <b>${job.from}</b> with +15% turnaround bonus!
              </div>
            ` : ''}
          </div>
        </div>
      </div>

      ${quota ? `
        <!-- Daily Bid Dispatch Quota Banner -->
        <div style="padding:8px 16px; background:${quota.isFree ? 'rgba(16,185,129,0.1)' : 'rgba(13, 148, 136,0.15)'}; border-bottom:1px solid ${quota.isFree ? 'rgba(16,185,129,0.3)' : 'var(--gold)'}; display:flex; justify-content:space-between; align-items:center; font-size:10px; font-family:var(--font-mono); flex-shrink:0;">
          <span style="color:${quota.isFree ? 'var(--grn)' : 'var(--gold)'}; font-weight:800;">
            ${quota.isFree ? `✓ Daily Free Dispatches: ${quota.freeRemaining} of 5 remaining` : `🪙 Daily Limit Exceeded: Costs 4 Gold Coins`}
          </span>
          <span style="color:var(--mu);">
            Balance: <b style="color:var(--gold);">${quota.coinsBalance} Coins</b>
          </span>
        </div>
      ` : ''}

      <!-- Body: Scrollable -->
      <div style="flex:1; overflow-y:auto; padding:12px; display:flex; flex-direction:column; gap:10px;">

        <!-- Missing Authority Alert Banner (if applicable) -->
        ${missingLicense ? `
          <div style="background:rgba(239,68,68,0.12); border:1px solid rgba(239,68,68,0.4); border-radius:8px; padding:12px; font-family:var(--font-mono);">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <div style="display:flex; align-items:center; gap:6px;">
                <span style="font-size:16px;">${missingLicense.icon}</span>
                <span style="color:#ef4444; font-weight:800; font-size:11px;">REQUIRED COMMERCIAL AUTHORITY MISSING</span>
              </div>
              <span style="color:var(--gold); font-weight:800; font-size:11px;">$${missingLicense.price.toLocaleString()}</span>
            </div>
            <div style="color:var(--tx); font-size:11px; font-weight:700; margin-bottom:3px;">
              ${missingLicense.name} (${missingLicense.code})
            </div>
            <div style="color:var(--mu); font-size:10.5px; margin-bottom:8px; line-height:1.4;">
              ${missingLicense.description}
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <span style="color:var(--mu); font-size:10.5px;">
                ${S.money >= missingLicense.price ? '✓ Sufficient Company Treasury' : `Needs $${(missingLicense.price - S.money).toLocaleString()} more`}
              </span>
              <button class="btn gold" style="padding:6px 14px; font-size:10.5px; font-weight:900;" data-act="quick-buy-license" data-license="${missingLicense.id}" ${S.money < missingLicense.price ? 'disabled style="opacity:0.5;"' : ''}>
                BUY AUTHORITY ($${missingLicense.price.toLocaleString()})
              </button>
            </div>
          </div>
        ` : ''}

        <!-- Route Concession / Daily Quota Alert Banner (if blocked) -->
        ${routeAvail && !routeAvail.allowed ? `
          <div style="background:rgba(244,63,94,0.12); border:1px solid rgba(244,63,94,0.45); border-radius:8px; padding:12px; font-family:var(--font-mono);">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:5px;">
              <span style="color:#fb7185; font-weight:800; font-size:11px;">
                ${routeAvail.opened ? 'ROUTE DAILY DEMAND PAUSED' : 'ROUTE CONCESSION NOT OPENED'}
              </span>
              ${routeAvail.opened ? `
                <span style="color:var(--gold); font-weight:800; font-size:10px;">
                  Resets Day ${routeAvail.resetDay} · ${routeAvail.resetInLabel}
                </span>
              ` : ''}
            </div>
            <div style="color:var(--tx); font-size:10.5px; margin-bottom:8px; line-height:1.4;">
              ${routeAvail.reason || 'Open or upgrade this trade route to resume standard dispatches.'}
            </div>
            <div style="display:flex; justify-content:flex-end; gap:8px; flex-wrap:wrap;">
              ${!routeAvail.opened && routeAvail.hubId ? `
                <button class="btn gold" style="padding:6px 14px; font-size:10.5px; font-weight:900;" data-act="open-hub-route-manager" data-hub-id="${routeAvail.hubId}">
                  OPEN ROUTE IN NETWORK
                </button>
              ` : ''}
              ${routeAvail.paused && routeAvail.canUpgrade && routeAvail.hubId ? `
                <button class="btn gold" style="padding:6px 14px; font-size:10.5px; font-weight:900;" data-act="selector-upgrade-route" data-hub-id="${routeAvail.hubId}" data-dest="${job.to}" ${(S.money || 0) < routeAvail.upgradeCost ? 'disabled style="opacity:0.45;"' : ''}>
                  UPGRADE ROUTE ($${routeAvail.upgradeCost.toLocaleString()})
                </button>
              ` : ''}
            </div>
          </div>
        ` : ''}

        <!-- Compatible Tractors Ready For Dispatch -->
        ${compatibleFleet.length > 0 ? `
          <div style="font-size:10px; font-weight:800; color:var(--grn); font-family:var(--font-mono); text-transform:uppercase; letter-spacing:0.5px;">
            READY FOR DISPATCH (${compatibleFleet.length} TRACTORS)
          </div>
          <div style="display:flex; flex-direction:column; gap:8px;">
            ${compatibleFleet.map((t: any) => {
              const model = TRUCK_MODELS[t.modelId] || { name: 'Truck', brand: 'Heavy' };
              const drv = (S.drivers || []).find((x: any) => x.id === t.driverId);
              const canAffordDispatch = !quota || quota.canAfford;
              const dispatchBtnLabel = quota 
                ? quota.isFree ? 'DISPATCH (FREE)' : quota.canAfford ? 'DISPATCH (🪙 4)' : 'NEEDS 4 COINS'
                : 'DISPATCH';
              const trailerDesc = t.trailer ? (TRAILERS[t.trailer as keyof typeof TRAILERS] || t.trailer) : 'Bobtail (Tractor Only)';
              const trailerEmoji = t.trailer === 'reefer' ? '❄️' : t.trailer === 'lowboy' ? '🏗️' : t.trailer === 'flatbed' ? '📦' : t.trailer === 'tipper' ? '⛰️' : t.trailer === 'double_trailer' ? '🚛' : '🚚';
              
              return `
                <div class="card" style="padding:10px 12px; border-radius:8px; border:1px solid #10b981; background:var(--bg); display:flex; justify-content:space-between; align-items:center; gap:10px;">
                  <div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">
                    <div style="font-size:20px; color:var(--grn); width:36px; height:36px; background:var(--s1); border:1px solid rgba(16,185,129,0.3); border-radius:6px; display:grid; place-items:center; flex-shrink:0;">
                      ${ic('truck')}
                    </div>
                    <div style="min-width:0; flex:1;">
                      <div style="font-weight:900; color:var(--tx); font-size:12px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                        ${t.name} · <span style="font-size:10px; color:var(--mu); font-weight:600;">${model.brand} ${model.name}</span>
                      </div>
                      <div style="font-size:10.5px; color:var(--gold); font-family:var(--font-mono); margin-top:2px; display:flex; align-items:center; gap:4px;">
                        <span>${trailerEmoji}</span>
                        <span>HITCHED: <b>${trailerDesc.toUpperCase()}</b></span>
                      </div>
                      <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono); margin-top:1px;">
                        <span>Station: <b style="color:var(--gold);">${LOCATIONS[t.loc]?.name || t.loc}</b></span>
                        ${t.loc === job.from 
                          ? ' · <span style="color:var(--grn); font-weight:800; background:rgba(16,185,129,0.18); border:1px solid rgba(16,185,129,0.4); padding:1px 5px; border-radius:3px;">🔄 AT ORIGIN</span>' 
                          : ` · Deadhead: <b style="color:var(--gold);">${distKm(t.loc, job.from)} km</b>`}
                      </div>
                      <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono); margin-top:1px;">
                        Driver: <b style="color:var(--tx);">${drv ? drv.name : 'Unassigned'}</b> · ${isElectricTruckModel(TRUCK_MODELS[t.modelId]) ? `⚡ Battery: <b style="color:var(--blu);">${Math.round(t.fluids?.fuel || 0)} kWh</b>` : `Fuel: <b style="color:var(--grn);">${Math.round(t.fluids?.fuel || 0)}L</b>`}
                      </div>
                    </div>
                  </div>

                  <button class="btn gold" style="padding:8px 14px; font-size:10px; font-weight:900; letter-spacing:0.5px; text-transform:uppercase; flex-shrink:0; ${!canAffordDispatch ? 'opacity:0.6;' : ''}" data-act="select-dispatch" data-job-id="${job.id}" data-truck-id="${t.id}">
                    ${dispatchBtnLabel}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        ` : `
          <!-- No Compatible Trucks Notice -->
          ${(() => {
            const trucksAtHub = fleet.filter((t: any) => t.loc === job.from);
            const noTrucksAtHub = trucksAtHub.length === 0;

            return `
              <div style="padding:14px; text-align:center; background:var(--bg); border:1px dashed var(--line); border-radius:8px;">
                <div style="font-size:22px; margin-bottom:4px;">${noTrucksAtHub ? '🏢' : '🚛'}</div>
                <div style="font-weight:800; font-size:12px; color:${noTrucksAtHub ? '#ef4444' : 'var(--gold)'};">
                  ${noTrucksAtHub ? `No Tractors Stationed at ${originName} Hub` : `No Compatible Tractors Ready at ${originName} Hub`}
                </div>
                <div style="font-size:10px; color:var(--mu); margin-top:4px; font-family:var(--font-mono); line-height:1.4;">
                  ${noTrucksAtHub 
                    ? `You have no tractors currently stationed at ${originName}. Purchase or transfer a tractor to this hub in the Garage.` 
                    : `See below for the exact disqualification reasons for your ${trucksAtHub.length} tractor(s) stationed at ${originName}.`}
                </div>
              </div>
            `;
          })()}
        `}

        ${ineligibleAtHub.length > 0 ? `
          <div style="margin-top:4px;">
            <div style="font-size:10px; font-weight:800; color:#f59e0b; font-family:var(--font-mono); text-transform:uppercase; letter-spacing:0.5px; margin-bottom:6px;">
              INELIGIBLE / UNAVAILABLE AT ${originName.toUpperCase()} HUB (${ineligibleAtHub.length})
            </div>
            <div style="display:flex; flex-direction:column; gap:6px;">
              ${ineligibleAtHub.map(({ truck: t, reason }: any) => {
                const model = TRUCK_MODELS[t.modelId] || { name: 'Truck', brand: 'Heavy' };
                const trailerDesc = t.trailer ? (TRAILERS[t.trailer as keyof typeof TRAILERS] || t.trailer) : 'Bobtail (No Trailer)';
                return `
                  <div style="padding:9px 11px; border-radius:8px; border:1px solid rgba(239,68,68,0.28); background:var(--bg); display:flex; flex-direction:column; gap:4px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                      <div style="font-weight:800; color:var(--tx); font-size:11px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                        ${t.name} <span style="font-size:10.5px; color:var(--mu); font-weight:600;">(${model.brand} ${model.name})</span>
                      </div>
                      <span style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono); flex-shrink:0;">
                        ${trailerDesc}
                      </span>
                    </div>
                    <div style="font-size:10.5px; color:#fca5a5; background:rgba(239,68,68,0.1); border-left:2px solid #ef4444; padding:4px 7px; border-radius:3px; font-family:var(--font-mono); line-height:1.35;">
                      ✕ ${reason}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        ` : ''}

      </div>

      <!-- Footer (Inside modal-card) -->
      <div style="padding:10px 16px; border-top:1px solid var(--line); text-align:center; font-size:10.5px; color:var(--mu); background:var(--bg); font-family:var(--font-mono); flex-shrink:0;">
        ${compatibleFleet.length} ready for dispatch · ${ineligibleAtHub.length} ineligible/unavailable at ${originName} Hub.
      </div>

    </div>
  `;

  // Close when clicking outside modal card
  existing.onclick = (e) => {
    if (e.target === existing) closeTruckSelector();
  };
}
