import { ic } from '../core/icons';
import { recordTransaction } from '../core/ledger';
import { action, fmt, dur, toast } from '../core/ui';
import { set, refresh, hardResetAndReload } from '../core/store';
import { fillPool } from '../systems/drivers';
import { getCompanyProgression, renderProgressLogoRing, getBondRewardForTier } from '../domain/company/progression';
import { CARGO_TYPES } from '../domain/freight/cargo/registry';
import { renderCargoBadge } from '../domain/freight/cargo/cargo-svgs';
import { TRUCK_MODELS } from '../domain/trucks/trucks.data';
import { isElectricTruckModel } from '../domain/trucks/ev-charging';
import { renderTelematicsOverlay } from './telematics-modal';
import { getTruckTelematics, getDrivingStateBadge } from '../domain/trucks/trucks.telematics';
import { REGIONAL_HUBS, REGION_AUTHORITIES, RegionName, isRegionUnlocked, getOwnedHubs } from '../domain/logistics/network';
import { ensureHubFacilities } from '../domain/hubs/hub-facility';
import { LOCATIONS } from '../data/world';
import { GameState } from '../types/state';

let transitPage = 1;
const TRANSIT_PER_PAGE = 6;
let hubTab: 'regions' | 'hubs' | 'routes' = 'regions';

let resetConfirm = false;

action('toggle-job-events', d => {
  set((S: GameState) => {
    const jobId = +(d as any).jobId;
    const job = (S.active || []).find((j: any) => j.id === jobId);
    if (job) {
      job.showEvents = !job.showEvents;
    }
  });
});

action('transit-page', d => {
  transitPage = +(d as any).page;
  refresh();
});

action('set-hub-tab', d => {
  hubTab = (d as any).tab;
  refresh();
});

action('open-ai-dispatch', () => {
  set(S => {
    S.tab = 'dispatch';
  });
  refresh();
});

action('unlock-region', d => {
  const region = (d as any).region as RegionName;
  const auth = REGION_AUTHORITIES[region];
  if (!auth) return;
  set(S => {
    if (!S.unlockedRegions) S.unlockedRegions = ['Africa'];
    if (S.unlockedRegions.includes(region)) return toast(`${auth.name} already active!`, 'info');
    if (S.money < auth.cost) return toast(`Insufficient capital ($${auth.cost.toLocaleString()}) for ${auth.name}`, 'err');
    
    recordTransaction(S, 'expense_unlock', -auth.cost, `Operating Authority: ${auth.name} Region`);
    S.unlockedRegions.push(region);

    const primaryHub = REGIONAL_HUBS.find(h => h.region === region);
    if (primaryHub) {
      if (!S.depots) S.depots = [];
      if (!S.depots.includes(primaryHub.id)) S.depots.push(primaryHub.id);
    }
    ensureHubFacilities(S);

    toast(`Operating Authority Granted! ${auth.name} (${auth.code}) active. Regional freight & terminal unlocked!`, 'success');
  });
});

action('reset-game', () => {
  if (!resetConfirm) {
    resetConfirm = true;
    toast('⚠️ Tap again within 4s to confirm permanent reset', 'err');
    setTimeout(() => { 
      resetConfirm = false; 
      refresh(); 
    }, 4000);
    refresh();
    return;
  }
  
  toast('Wiping all carrier data & database...', 'info');
  setTimeout(() => {
    hardResetAndReload();
  }, 500);
});

action('buy-regional-hub', d => {
  const hubId = (d as any).id;
  const hub = REGIONAL_HUBS.find(h => h.id === hubId);
  if (!hub) return;
  set(S => {
    if (!S.unlockedRegions) S.unlockedRegions = ['Africa'];
    if (!S.unlockedRegions.includes(hub.region)) {
      return toast(`Region Locked: Must obtain ${REGION_AUTHORITIES[hub.region].name} before purchasing hubs in ${hub.region}`, 'err');
    }
    if (S.money < hub.cost) return toast(`Insufficient capital ($${hub.cost.toLocaleString()}) to acquire ${hub.name}`, 'err');
    S.money -= hub.cost;
    if (!S.depots) S.depots = [];
    if (!S.depots.includes(hubId)) S.depots.push(hubId);
    toast(`${hub.name} acquired! Regional berths and cross-docking active in ${hub.city}.`, 'success');
  });
});

action('buy-warehouse-upg', d => {
  const upgId = (d as any).id;
  const cost = +(d as any).cost;
  set(S => {
    if (S.money < cost) return toast(`Insufficient funds ($${cost.toLocaleString()}) for warehouse installation`, 'err');
    S.money -= cost;
    if (!S.warehouseUpgrades) S.warehouseUpgrades = {};
    S.warehouseUpgrades[upgId] = true;
    toast(`Warehouse facility installed & activated!`, 'success');
  });
});

export default {
  id: 'company',
  icon: 'company',
  label: 'HQ Depot',
  render: (S: any) => {
    fillPool(S);
    const prog = getCompanyProgression(S);
    const avgSkill = S.drivers.length > 0
      ? (S.drivers.reduce((acc: number, d: any) => acc + (d.skill || 1), 0) / S.drivers.length).toFixed(1)
      : '1.0';

    // Aggregate storage yard trailers
    const yardTrailers: Record<string, number> = {};
    (S.trailers || []).forEach((t: string) => {
      yardTrailers[t] = (yardTrailers[t] || 0) + 1;
    });
    const totalYardTrailers = (S.trailers || []).length;
    const pendingTrailersCount = (S.pendingTrailers || []).length;

    return `
      <div class="profile-wrap" style="position:relative; background:linear-gradient(180deg, var(--s1) 0%, var(--bg) 100%); border-bottom:1px solid var(--line); padding:28px 16px 20px; text-align:center;">
        <button
          type="button"
          data-act="tab"
          data-id="devtools"
          title="Developer Tools"
          aria-label="Open Developer Tools"
          style="position:absolute; top:12px; right:12px; width:28px; height:28px; display:flex; align-items:center; justify-content:center; background:var(--s2); border:1px solid var(--line); border-radius:6px; color:var(--mu); cursor:pointer; padding:0;"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polyline points="4 17 10 11 4 5"></polyline>
            <line x1="12" y1="19" x2="20" y2="19"></line>
          </svg>
        </button>
        <!-- Circular Progress Ring Encircled Logo -->
        <div style="margin:0 auto 14px; display:inline-block;">
          ${renderProgressLogoRing(S, 84, 5)}
        </div>

        <div class="avatar-tx" style="font-size:18px; font-weight:900; color:var(--tx); letter-spacing:0.3px; text-transform:uppercase;">
          ${S.company}
        </div>
        <div style="display:inline-flex; align-items:center; gap:6px; background:${prog.color}18; border:1px solid ${prog.color}50; border-radius:4px; padding:3px 10px; margin-top:8px;">
          <span style="font-size:11px; font-weight:900; color:${prog.color}; font-family:var(--font-mono); letter-spacing:0.5px;">
            CARRIER RANK: ${prog.title.toUpperCase()} (TIER ${prog.tier})
          </span>
        </div>

        <!-- Progress Bar Line Towards Next Rank -->
        <div style="max-width:320px; margin:16px auto 0; background:var(--s1); border:1px solid var(--line); border-radius:10px; padding:10px 14px; text-align:left; box-shadow:0 1px 3px rgba(10,45,70,0.05);">
          <div style="display:flex; justify-content:space-between; align-items:center; font-size:10px; font-family:var(--font-mono); margin-bottom:6px;">
            <span style="color:var(--mu);">PROGRESSION TO <b style="color:var(--tx);">${prog.nextTitle.toUpperCase()}</b></span>
            <span style="color:${prog.color}; font-weight:800;">${prog.percent}%</span>
          </div>
          <div style="width:100%; height:6px; background:var(--s2); border-radius:3px; overflow:hidden;">
            <div style="width:${prog.percent}%; height:100%; background:linear-gradient(90deg, ${prog.strokeGrad[0]}, ${prog.strokeGrad[1]}); transition:width 0.5s ease; border-radius:3px;"></div>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; font-size:9px; color:var(--mu); font-family:var(--font-mono); margin-top:5px;">
            <span>${prog.xpInTier} XP</span>
            <span>Target: ${prog.targetXp} XP</span>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; font-size:9px; font-family:var(--font-mono); color:var(--mu); margin-top:8px; padding-top:6px; border-top:1px dashed var(--line);">
            <span>PROMOTION REWARD:</span>
            <span style="color:var(--gold); font-weight:900;">+${getBondRewardForTier(prog.tier + 1)} FLEET BONDS 🪙</span>
          </div>
        </div>
      </div>

      <!-- Executive Operations & Financial KPIs -->
      <div class="grid2" style="padding:14px; gap:10px;">
        <div class="stat-box" style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:12px;">
          <span class="stat-val" style="font-size:18px; font-weight:900; color:var(--tx); font-family:var(--font-mono);">${S.loads}</span>
          <span class="stat-lab" style="font-size:9px; color:var(--mu); text-transform:uppercase; font-weight:700;">Completed Loads</span>
        </div>
        <div class="stat-box" style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:12px;">
          <span class="stat-val" style="font-size:18px; font-weight:900; color:var(--tx); font-family:var(--font-mono);">${S.drivers.length}</span>
          <span class="stat-lab" style="font-size:9px; color:var(--mu); text-transform:uppercase; font-weight:700;">Active Personnel</span>
        </div>
        <div class="stat-box" style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:12px;">
          <span class="stat-val" style="font-size:18px; font-weight:900; color:var(--grn); font-family:var(--font-mono);">$${(S.stats?.earned || 0).toLocaleString()}</span>
          <span class="stat-lab" style="font-size:9px; color:var(--mu); text-transform:uppercase; font-weight:700;">Gross Freight Revenue</span>
        </div>
        <div class="stat-box" style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:12px;">
          <span class="stat-val" style="font-size:18px; font-weight:900; color:var(--gold); font-family:var(--font-mono);" data-stat-km>${(S.stats?.km || 0).toLocaleString()} km</span>
          <span class="stat-lab" style="font-size:9px; color:var(--mu); text-transform:uppercase; font-weight:700;">Highway Logged</span>
        </div>
      </div>

      <!-- MINISTRY OF TRANSPORT & REGULATORY AFFAIRS QUICK HUB BANNER -->
      <div class="card" style="margin: 0 14px 14px; padding: 12px 14px; background: linear-gradient(135deg, var(--s1) 0%, var(--s2) 100%); border: 1px solid rgba(255,215,0,0.3); border-radius: 12px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
        <div style="display:flex; align-items:center; gap:10px;">
          <div style="font-size:22px;">🏛️</div>
          <div>
            <div style="font-size:12px; font-weight:900; color:var(--tx);">Ministry of Transport & Regulatory Affairs</div>
            <div style="font-size:9px; color:var(--mu);">DMV Vehicle Licensing, DOT Inspections & Highway Permits</div>
          </div>
        </div>
        <button class="btn gold" style="padding:6px 12px; font-size:9px; font-weight:900;" data-act="tab" data-id="government">
          🏛️ ENTER MINISTRY BUREAU
        </button>
      </div>

      <!-- NEURAL AI DISPATCHER ENTERPRISE CONSOLE -->
      ${(() => {
        const aiState = S.aiState || {};
        const isSubActive = !!(aiState.subscriptionActive && Date.now() < (aiState.expiresTimestamp || 0));
        return `
          <div class="card" style="margin: 0 14px 14px; padding: 14px; background: linear-gradient(135deg, var(--s1) 0%, var(--s2) 100%); border: 1px solid var(--gold); border-radius: 12px; display: flex; flex-direction: column; gap: 10px;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <div style="display:flex; align-items:center; gap:8px;">
                <div style="width:34px; height:34px; border-radius:8px; background:rgba(59,130,246,0.15); border:1px solid rgba(59,130,246,0.3); color:var(--blu); display:grid; place-items:center;">
                  ${ic('cpu')}
                </div>
                <div>
                  <div style="font-size:13px; font-weight:800; color:var(--tx);">Neural AI Dispatcher</div>
                  <div style="font-size:10px; color:var(--mu);">Autonomous Freight Operations Hub</div>
                </div>
              </div>
              <span class="ai-badge ${isSubActive ? 'active' : 'inactive'}">
                ${isSubActive ? 'ACTIVE' : 'LICENSE REQUIRED'}
              </span>
            </div>

            <div style="font-size:11px; color:var(--mu); line-height:1.4;">
              ${isSubActive
                ? `Autonomous engine active (${aiState.filters?.profile || 'highest_payout'} strategy). Automated dispatch running.`
                : 'Enterprise license required to enable autonomous freight dispatch & fleet maintenance.'}
            </div>

            <button data-act="open-ai-dispatch" class="btn gold" style="width:100%;">
              ${ic('bolt')} Launch AI Operations Console
            </button>
          </div>
        `;
      })()}

      <!-- Active Transit Consignments & GPS Telematics (Paginated) -->
      <div style="padding:0 14px 14px;">
        <div class="sec" style="margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
          <div style="display:flex; align-items:center; gap:8px;">
            <span style="font-size:11px; font-weight:800; color:var(--gold); letter-spacing:1px; text-transform:uppercase;">
              ACTIVE TRANSIT CONSIGNMENTS (${(S.active || []).length})
            </span>
            <span style="font-size:8px; background:rgba(56,189,248,0.15); border:1px solid var(--blu); color:var(--blu); padding:1px 6px; border-radius:3px; font-weight:800; font-family:var(--font-mono);">
              REAL-TIME GPS TELEMETRICS
            </span>
          </div>
          ${(S.active && S.active.length > TRANSIT_PER_PAGE) ? `
            <span style="font-size:9px; font-family:var(--font-mono); color:var(--mu);">
              PAGE ${Math.min(Math.ceil(S.active.length / TRANSIT_PER_PAGE), Math.max(1, transitPage))} OF ${Math.ceil(S.active.length / TRANSIT_PER_PAGE)}
            </span>
          ` : ''}
        </div>

        ${(() => {
          const activeList = S.active || [];
          if (activeList.length === 0) {
            return `
              <div style="background:var(--bg); border:1px dashed var(--line); border-radius:8px; padding:14px; text-align:center;">
                <div style="font-size:16px; margin-bottom:4px;">🛰️</div>
                <div style="font-size:11px; font-weight:800; color:var(--tx);">No Tractors Currently In Transit</div>
                <div style="font-size:9px; color:var(--mu); font-family:var(--font-mono); margin-top:2px;">
                  Active freight dispatches report live speed, RPM, GPS route coordinates, and dashcam telemetry here.
                </div>
              </div>
            `;
          }

          const totalPages = Math.ceil(activeList.length / TRANSIT_PER_PAGE);
          const currentPage = Math.min(totalPages, Math.max(1, transitPage));
          const startIdx = (currentPage - 1) * TRANSIT_PER_PAGE;
          const pageItems = activeList.slice(startIdx, startIdx + TRANSIT_PER_PAGE);
          const now = Date.now();

          return `
            <div style="display:flex; flex-direction:column; gap:8px;">
              ${pageItems.map((a: any) => {
                const truckObj = (S.fleet || []).find((t: any) => t.id === a.truck);
                const drv = (S.drivers || []).find((d: any) => d.id === truckObj?.driverId);
                const cargoName = a.cargo || CARGO_TYPES.find(c => c.id === a.cargoId)?.name || 'Commercial Freight';
                const remainingMs = Math.max(0, a.end - now);
                const totalDuration = Math.max(1, a.end - a.start);
                const elapsed = Math.max(0, now - a.start);
                const pct = Math.min(100, Math.max(0, (elapsed / totalDuration) * 100));
                const telem = getTruckTelematics(truckObj, a, drv, now);
                const isPaused = telem.state === 'resting' || telem.state === 'refueling';
                const isDeadhead = a.kind === 'move' || a.stage === 'deadhead' || (a.cargo || '').toLowerCase().includes('deadhead') || (a.cargo || '').toLowerCase().includes('return');

                return `
                  <div style="background:var(--s1); border:1px solid ${telem.stateBadgeColor}80; border-radius:8px; padding:10px; display:flex; flex-direction:column; gap:6px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                      <div style="display:flex; align-items:center; gap:8px; min-width:0; flex:1;">
                        ${isDeadhead ? `
                          <div style="width:30px; height:30px; background:rgba(148,163,184,0.15); border:1px solid rgba(148,163,184,0.4); border-radius:6px; display:flex; align-items:center; justify-content:center; font-size:14px; flex-shrink:0;" title="Deadhead Empty Return">
                            🔄
                          </div>
                        ` : renderCargoBadge(a.cargoId || 'general_freight', { size: 30 })}
                        <div style="min-width:0; flex:1;">
                          <div style="display:flex; align-items:center; gap:6px;">
                            <span style="font-size:12px; font-weight:900; color:var(--tx); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${cargoName}</span>
                            ${getDrivingStateBadge(telem.state, true)}
                          </div>
                          <div style="font-size:10px; font-family:var(--font-mono); color:var(--gold); font-weight:800; margin-top:1px;">
                            ${a.from} → ${a.to} <span style="color:var(--mu); font-weight:400;">(${a.km}km)</span>
                          </div>
                        </div>
                      </div>
                      <button class="btn alt" style="padding:4px 8px; font-size:9px; font-weight:800; color:var(--blu); border-color:rgba(56,189,248,0.3); display:flex; align-items:center; gap:4px; flex-shrink:0;" data-act="open-telematics" data-id="${a.truck}">
                        🛰️ <span data-truck-speed="${a.truck}">${telem.speedKmh > 0 ? `${telem.speedKmh} km/h` : '0 km/h'}</span>
                      </button>
                    </div>

                    <div style="display:flex; justify-content:space-between; align-items:center; font-size:9px; color:var(--mu); font-family:var(--font-mono); margin-top:-2px;">
                      <span>#${a.truck} · ${drv ? drv.name : 'Driver'} · 
                        ${telem.state === 'resting' 
                          ? `<b style="color:#c084fc;">☕ Rest Break (Resumes in <span data-rest-eta="${a.stageEndsAt || (now + telem.stopTimeRemainingMs)}">${dur(telem.stopTimeRemainingMs)}</span>)</b>`
                          : telem.state === 'refueling'
                          ? (isElectricTruckModel(TRUCK_MODELS[truckObj?.modelId])
                            ? `<b style="color:var(--blu);">⚡ Charging (<span data-rest-eta="${a.stageEndsAt || (now + telem.stopTimeRemainingMs)}">${dur(telem.stopTimeRemainingMs)}</span>)</b>`
                            : `<b style="color:#eab308;">⛽ Refueling (<span data-rest-eta="${a.stageEndsAt || (now + telem.stopTimeRemainingMs)}">${dur(telem.stopTimeRemainingMs)}</span>)</b>`)
                          : `<b style="color:var(--blu);">${telem.phase}</b>`}
                      </span>
                      <span style="color:${isPaused ? 'var(--mu)' : 'var(--gold)'}; font-weight:800;" ${isPaused ? '' : `data-eta="${a.end}"`}>${isPaused ? '--:--' : dur(remainingMs)}</span>
                    </div>

                    <div style="height:4px; background:var(--s2); border-radius:2px; overflow:hidden;">
                      <div style="width:${pct}%; height:100%; background:${isPaused ? '#64748b' : 'linear-gradient(90deg, #0284c7, var(--blu))'}; transition:${isPaused ? 'none' : 'width 0.5s ease'};"></div>
                    </div>

                    <!-- Live Event Stream Drawer -->
                    <div style="border-top:1px dashed var(--line); padding-top:4px; margin-top:2px;">
                      <div style="display:flex; justify-content:space-between; align-items:center; font-size:8.5px; font-weight:800; color:var(--gold); cursor:pointer;" data-act="toggle-job-events" data-job-id="${a.id}">
                        <span>⚡ Live Event Log (${(a.events || []).length})</span>
                        <span>${a.showEvents ? '▲ Hide' : '▼ Details'}</span>
                      </div>
                      ${a.showEvents ? `
                        <div style="background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:6px; margin-top:4px; max-height:130px; overflow-y:auto; display:flex; flex-direction:column; gap:4px;">
                          ${(!a.events || a.events.length === 0) ? `
                            <div style="text-align:center; color:var(--mu); font-size:8px; padding:4px;">No live events logged yet.</div>
                          ` : a.events.map((ev: any) => {
                            const timeStr = new Date(ev.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                            const color = ev.type === 'danger' ? '#ef4444' : ev.type === 'warn' ? '#f59e0b' : ev.type === 'success' ? '#10b981' : 'var(--blu)';
                            return `
                              <div style="font-size:8px; font-family:var(--font-mono); color:var(--tx); display:flex; align-items:flex-start; gap:6px; border-bottom:1px solid var(--line); padding-bottom:3px;">
                                <span style="color:var(--mu); flex-shrink:0;">[${timeStr}]</span>
                                <span style="flex-shrink:0;">${ev.icon || '📌'}</span>
                                <span style="color:${color}; flex:1; line-height:1.2;">${ev.text}</span>
                              </div>
                            `;
                          }).join('')}
                        </div>
                      ` : ''}
                    </div>
                  </div>
                `;
              }).join('')}

              <!-- Clean Pagination Controls -->
              ${totalPages > 1 ? `
                <div style="display:flex; justify-content:space-between; align-items:center; margin-top:4px; padding-top:4px;">
                  <button class="btn alt" style="padding:4px 10px; font-size:9px; font-weight:800;" data-act="transit-page" data-page="${currentPage - 1}" ${currentPage <= 1 ? 'disabled style="opacity:0.4; cursor:not-allowed;"' : ''}>
                    ← PREV
                  </button>
                  <span style="font-size:9px; color:var(--mu); font-family:var(--font-mono);">
                    Showing ${startIdx + 1}-${Math.min(activeList.length, startIdx + TRANSIT_PER_PAGE)} of ${activeList.length}
                  </span>
                  <button class="btn alt" style="padding:4px 10px; font-size:9px; font-weight:800;" data-act="transit-page" data-page="${currentPage + 1}" ${currentPage >= totalPages ? 'disabled style="opacity:0.4; cursor:not-allowed;"' : ''}>
                    NEXT →
                  </button>
                </div>
              ` : ''}
            </div>
          `;
        })()}
      </div>

      <!-- Executive Operations & Logistics Gateway Hub -->
      <div style="padding:0 14px 14px;">
        <div class="sec" style="margin-bottom:8px;">
          <span style="font-size:11px; font-weight:800; color:var(--gold); letter-spacing:1px; text-transform:uppercase;">OPERATIONS & LOGISTICS DEPARTMENTS</span>
          <span class="mu-tx" style="font-size:9px; font-family:var(--font-mono);">CARRIER INFRASTRUCTURE</span>
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:8px;">
          <!-- 1. Dedicated Link: Drivers Management & Recruitment View -->
          <div class="card" style="padding:10px 12px; margin:0; background:var(--s1); border:1px solid var(--line); border-radius:10px; cursor:pointer; display:flex; justify-content:space-between; align-items:center; gap:8px; transition:all 0.2s;" data-act="tab" data-id="drivers">
            <div style="display:flex; align-items:center; gap:9px; min-width:0;">
              <div style="width:28px; height:28px; background:rgba(13,148,136,0.1); border:1px solid var(--gold); border-radius:6px; display:grid; place-items:center; color:var(--gold); font-size:13px; flex-shrink:0;">
                ${ic('user')}
              </div>
              <div style="min-width:0;">
                <div style="font-size:11px; font-weight:800; color:var(--tx); letter-spacing:0.2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                  Commercial Drivers & CDL Academy
                </div>
                <div style="font-size:9px; color:var(--mu); margin-top:1px; font-family:var(--font-mono); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                  <b style="color:var(--tx);">${S.drivers.length}</b> Employed · Avg <b style="color:var(--gold);">${avgSkill}★</b> · <b style="color:var(--grn);">${S.pool.length}</b> Recruits
                </div>
              </div>
            </div>
            <div style="display:flex; align-items:center; gap:4px; color:var(--gold); font-size:9px; font-weight:800; flex-shrink:0;">
              <span>CREW</span>
              ${ic('chev')}
            </div>
          </div>

          <!-- 2. Global Network & Regional Hubs Gateway Card -->
          <div class="card" style="padding:10px 12px; margin:0; background:linear-gradient(135deg, var(--s1), var(--s2)); border:1px solid var(--gold); border-radius:10px; display:flex; justify-content:space-between; align-items:center; gap:8px; cursor:pointer;" data-act="tab" data-id="network">
            <div style="display:flex; align-items:center; gap:9px; min-width:0;">
              <div style="width:28px; height:28px; background:var(--gold); color:#0b1120; border-radius:6px; display:grid; place-items:center; font-size:14px; flex-shrink:0;">
                ${ic('globe')}
              </div>
              <div style="min-width:0;">
                <div style="font-size:11px; font-weight:900; color:var(--gold); text-transform:uppercase; letter-spacing:0.3px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                  Global Network & Regional Hubs
                </div>
                <div style="font-size:9px; color:var(--mu); margin-top:1px; font-family:var(--font-mono); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                  ${(S.unlockedRegions || ['Africa']).length} Regions · ${(S.depots || []).length} Hubs Acquired
                </div>
              </div>
            </div>
            <div style="color:var(--gold); font-size:11px; flex-shrink:0;">${ic('chev')}</div>
          </div>

          <!-- 3. Fleet Garage, Trailers & Fuel Bunkers -->
          <div class="card" style="padding:10px 12px; margin:0; background:var(--s1); border:1px solid var(--line); border-radius:10px; display:flex; justify-content:space-between; align-items:center; gap:8px; cursor:pointer;" data-act="tab" data-id="garage">
            <div style="display:flex; align-items:center; gap:9px; min-width:0;">
              <div style="width:28px; height:28px; background:rgba(249,115,22,0.14); border:1px solid #f97316; border-radius:6px; display:grid; place-items:center; color:#f97316; font-size:13px; flex-shrink:0;">
                ${ic('garage')}
              </div>
              <div style="min-width:0;">
                <div style="font-size:11px; font-weight:800; color:var(--tx); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                  Fleet Garage &amp; Fuel Bunkers
                </div>
                <div style="font-size:9px; color:var(--mu); margin-top:1px; font-family:var(--font-mono); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                  <b style="color:var(--tx);">${(S.fleet || []).length}</b> Trucks · <b style="color:#f97316;">${Math.round(S.fuelBunker?.currentLiters || 0).toLocaleString()}L</b> Fuel
                </div>
              </div>
            </div>
            <div style="color:var(--gold); font-size:11px; flex-shrink:0;">${ic('chev')}</div>
          </div>
        </div>
      </div>

      <!-- Priority Operations & Dispatch Telemetry Console -->
      <div style="padding:0 14px 14px;">
        <div class="sec" style="margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
          <span style="font-size:11px; font-weight:800; color:var(--gold); letter-spacing:1px; text-transform:uppercase;">OPERATIONS & DISPATCH LOG</span>
          <span class="mu-tx" style="font-size:9px; font-family:var(--font-mono);">${(S.logs || []).length} ENTRIES REGISTERED</span>
        </div>

        <div style="background:var(--s1); border:1px solid var(--line); border-radius:10px; overflow:hidden; box-shadow:var(--shadow-md); font-family:var(--font-mono);">
          <!-- Console Title Bar -->
          <div style="background:var(--s2); border-bottom:1px solid var(--line); padding:8px 12px; display:flex; justify-content:space-between; align-items:center;">
            <div style="display:flex; align-items:center; gap:6px;">
              <span style="display:inline-block; width:7px; height:7px; border-radius:50%; background:#ef4444; opacity:0.85;"></span>
              <span style="display:inline-block; width:7px; height:7px; border-radius:50%; background:#f59e0b; opacity:0.85;"></span>
              <span style="display:inline-block; width:7px; height:7px; border-radius:50%; background:#10b981; opacity:0.85;"></span>
              <span style="font-size:9px; font-weight:800; color:var(--tx); margin-left:6px; letter-spacing:0.5px;">CENTRAL OPS LOG · LIVE TELEMETRY</span>
            </div>
            <div style="display:flex; align-items:center; gap:5px; font-size:9px;">
              <span style="display:inline-block; width:5px; height:5px; border-radius:50%; background:var(--grn); box-shadow:0 0 5px var(--grn);"></span>
              <span style="color:var(--grn); font-weight:800;">SYNCED</span>
            </div>
          </div>

          <!-- Console Feed Window (Using S.logs for full history) -->
          <div style="padding:10px 12px; max-height:240px; overflow-y:auto; display:flex; flex-direction:column; gap:5px; font-size:10px; line-height:1.5;">
            ${(S.logs && S.logs.length > 0) ? S.logs.map((n: any, idx: number) => {
              const text = n.msg || n.title || '';
              const type = n.type || 'ops';
              const logNum = String(S.logs.length - idx).padStart(3, '0');
              
              let color = 'var(--grn)';
              if (type === 'finance') color = 'var(--gold)';
              if (type === 'compliance' || type === 'alert') color = '#ef4444';
              if (type === 'tender') color = 'var(--blu)';

              return `
                <div style="display:flex; align-items:flex-start; gap:8px; padding:2px 4px;">
                  <span style="color:var(--mu); font-size:8px; width:30px; flex-shrink:0;">[${logNum}]</span>
                  <span style="color:${color}; opacity:0.8; flex-shrink:0;">&gt;</span>
                  <span style="color:var(--tx); flex:1; word-break:break-word; opacity:0.9;">
                    <span style="color:var(--mu); font-size:8px;">${fmt.time(n.at)}</span> ${text}
                  </span>
                </div>
              `;
            }).join('') : `
              <div style="color:var(--mu); padding:12px; text-align:center; font-size:10px;">
                &gt; NO LOG DATA RECORDED. LISTENING FOR CARRIER SIGNALS...
              </div>
            `}
            <div style="display:flex; align-items:center; gap:6px; padding:2px 6px; color:var(--mu); font-size:9px; margin-top:2px;">
              <span style="color:var(--grn);">&gt;</span>
              <span style="color:var(--mu);">carrier-dispatch-bus connected</span>
              <span style="display:inline-block; width:5px; height:10px; background:var(--grn); opacity:0.8;"></span>
            </div>
          </div>
        </div>
      </div>

      <!-- System Footer & Reset Option -->
      <div style="padding:10px 14px; margin-top:20px; border-top:1px dashed var(--line); display:flex; justify-content:space-between; align-items:center;">
        <span style="font-size:9px; color:var(--mu); font-family:var(--font-mono);">NEXHAUL CORE v2.4.0</span>
        <button class="btn alt" 
          style="padding:4px 8px; font-size:8px; font-weight:700; color:${resetConfirm ? '#ef4444' : 'var(--mu)'}; border-color:${resetConfirm ? 'rgba(239,68,68,0.4)' : 'var(--line)'}; background:transparent; border-radius:4px; text-transform:uppercase;" 
          data-act="reset-game">
          ${resetConfirm ? '⚠️ Confirm Reset' : 'Reset Carrier Data'}
        </button>
      </div>

      ${renderTelematicsOverlay(S)}
      <div style="height:20px;"></div>
    `;
  }
};

