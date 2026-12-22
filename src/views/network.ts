import { ic } from '../core/icons';
import { action, fmt, toast } from '../core/ui';
import { set, refresh } from '../core/store';
import { REGIONAL_HUBS, REGION_AUTHORITIES, RegionName, isRegionUnlocked, SAMPLE_TENDERS } from '../domain/logistics/network';
import { getDynamicCorporateTenders, signCorporateTender } from '../domain/contracts/tenders';
import { TRUCK_MODELS } from '../domain/trucks/trucks.data';
import { LOCATIONS } from '../data/world';
import { ensureHubFacilities } from '../domain/hubs/hub-facility';
import { getHubCharacteristics } from '../domain/hubs/characteristics';
import { renderJobCard } from './home/job-card';
import { replenishHub } from '../systems/jobs';

let hubTab: 'regions' | 'hubs' | 'routes' | 'tenders' = 'regions';
let hubFilterRegion: string = 'ALL';
let hubSearchQuery: string = '';

action('set-hub-tab', d => {
  hubTab = (d as any).tab;
  refresh();
});

action('set-hub-filter', d => {
  hubFilterRegion = (d as any).region || 'ALL';
  refresh();
});

action('set-hub-search', d => {
  hubSearchQuery = (d as any).value || '';
  refresh();
});

let selectedHubForJobs: string | null = null;

action('view-hub-jobs', d => {
  selectedHubForJobs = (d as any).id;
  refresh();
});

action('close-hub-jobs', () => {
  selectedHubForJobs = null;
  refresh();
});

action('refresh-hub-jobs', d => {
  const hubId = (d as any).id;
  set(S => {
    const cost = 250;
    if (S.money < cost) return toast(`Insufficient funds to refresh hub board. Need $${cost}`, 'err');
    S.money -= cost;
    if (!S.hubJobs) S.hubJobs = {};
    S.hubJobs[hubId] = [];
    replenishHub(S, hubId, 6);
    toast('Hub freight board refreshed ($250 fee paid)!', 'success');
  });
});

action('unlock-region', d => {
  const region = (d as any).region as RegionName;
  const auth = REGION_AUTHORITIES[region];
  if (!auth) return;
  set(S => {
    if (!S.unlockedRegions) S.unlockedRegions = ['Africa'];
    if (S.unlockedRegions.includes(region)) return toast(`${auth.name} already active!`, 'info');
    if (S.money < auth.cost) return toast(`Insufficient capital ($${auth.cost.toLocaleString()}) for ${auth.name}`, 'err');
    
    S.money -= auth.cost;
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
    ensureHubFacilities(S);
    toast(`${hub.name} acquired! Regional berths (+${hub.berths}) and logistics base active in ${hub.city}.`, 'success');
  });
});

action('sign-tender', d => {
  const tenderId = (d as any).id;
  set(S => {
    const success = signCorporateTender(S, tenderId);
    if (!success) {
      toast('Cannot execute tender: verify minimum fleet size, driver certifications, or carrier rating.', 'err');
    } else {
      const tnd = S.corporateTenders?.find((t: any) => t.id === tenderId);
      toast(`Enterprise Agreement Executed: ${tnd?.client || 'Client'}! Linehaul consignments active on freight board.`, 'success');
    }
  });
});

action('cancel-tender', d => {
  const tenderId = (d as any).id;
  set(S => {
    if (!S.corporateTenders) return;
    S.corporateTenders = S.corporateTenders.filter((t: any) => t.id !== tenderId);
    toast('Tender contract terminated.', 'info');
  });
});



export default {
  id: 'network',
  icon: 'route',
  label: 'Network & Hubs',
  hidden: true,
  render: (S: any) => {
    if (selectedHubForJobs) {
      const hub = REGIONAL_HUBS.find(h => h.id === selectedHubForJobs);
      if (hub) {
        return renderHubJobsView(S, hub);
      }
    }

    const unlockedCount = (S.unlockedRegions || ['Africa']).length;
    const ownedHubsCount = (S.depots || []).length;

    return `
      <!-- Header Banner -->
      <div style="padding:24px 16px; background:linear-gradient(180deg, var(--s1) 0%, var(--bg) 100%); border-bottom:1px solid var(--line); text-align:center;">
        <div style="font-size:10px; font-weight:900; color:var(--gold); letter-spacing:1.5px; text-transform:uppercase; margin-bottom:4px;">
          GLOBAL INFRASTRUCTURE & AUTHORITY
        </div>
        <div style="font-size:20px; font-weight:900; color:var(--tx); text-transform:uppercase; letter-spacing:0.5px;">
          Global Network & Regional Hubs
        </div>
        <div style="font-size:11px; color:var(--mu); margin-top:4px; font-family:var(--font-mono);">
          ${unlockedCount} Operating Regions · ${ownedHubsCount} Terminal Depots Acquired
        </div>

        <!-- Quick Return to HQ Button -->
        <div style="margin-top:14px;">
          <button class="btn alt" style="padding:6px 14px; font-size:10px; font-weight:800;" data-act="tab" data-id="company">
            ← Return to Carrier HQ
          </button>
        </div>
      </div>

        <!-- Management Navigation Tabs -->
        <div style="padding:16px;">
          <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:6px; margin-bottom:14px;">
            <button class="btn ${hubTab === 'regions' ? 'gold' : 'alt'}" style="padding:8px 2px; font-size:9px; font-weight:800; text-transform:uppercase;" data-act="set-hub-tab" data-tab="regions">
              Regions (${unlockedCount}/4)
            </button>
            <button class="btn ${hubTab === 'hubs' ? 'gold' : 'alt'}" style="padding:8px 2px; font-size:9px; font-weight:800; text-transform:uppercase;" data-act="set-hub-tab" data-tab="hubs">
              Hubs (${ownedHubsCount})
            </button>
            <button class="btn ${hubTab === 'routes' ? 'gold' : 'alt'}" style="padding:8px 2px; font-size:9px; font-weight:800; text-transform:uppercase;" data-act="set-hub-tab" data-tab="routes">
              Corridors
            </button>
            <button class="btn ${hubTab === 'tenders' ? 'gold' : 'alt'}" style="padding:8px 2px; font-size:9px; font-weight:800; text-transform:uppercase;" data-act="set-hub-tab" data-tab="tenders">
              Tenders & Charters
            </button>
          </div>

        <!-- TAB 1: OPERATING REGIONS -->
        ${hubTab === 'regions' ? `
          <div style="display:flex; flex-direction:column; gap:10px; margin-bottom:20px;">
            ${(Object.keys(REGION_AUTHORITIES) as RegionName[]).map(rName => {
              const auth = REGION_AUTHORITIES[rName];
              const isUnlocked = isRegionUnlocked(S, rName);
              const citiesInRegion = Object.entries(LOCATIONS).filter(([_, loc]) => loc.region === rName).map(([_, loc]) => loc.name).join(', ');
              const hubsInRegion = REGIONAL_HUBS.filter(h => h.region === rName);
              const ownedCount = hubsInRegion.filter(h => (S.depots || []).includes(h.id)).length;

              return `
                <div style="background:var(--bg); border:1px solid ${isUnlocked ? 'rgba(16,185,129,0.3)' : 'var(--line)'}; border-radius:10px; padding:14px;">
                  <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px;">
                    <div style="display:flex; align-items:center; gap:10px;">
                      <span style="font-size:24px;">${auth.flag}</span>
                      <div>
                        <div style="font-size:13px; font-weight:900; color:var(--tx);">${auth.name}</div>
                        <div style="font-size:9px; color:var(--gold); font-family:var(--font-mono); margin-top:1px;">PERMIT: ${auth.code} · ${rName.toUpperCase()}</div>
                      </div>
                    </div>
                    <div>
                      ${isUnlocked ? `
                        <span style="font-size:9px; font-weight:900; color:var(--grn); background:rgba(16,185,129,0.12); border:1px solid var(--grn); padding:4px 8px; border-radius:4px; font-family:var(--font-mono);">
                          ✓ ACTIVE
                        </span>
                      ` : `
                        <button class="btn gold" style="padding:6px 12px; font-size:9px; font-weight:900; white-space:nowrap;" data-act="unlock-region" data-region="${rName}" ${S.money < auth.cost ? 'disabled style="opacity:0.5;"' : ''}>
                          OBTAIN ($${(auth.cost/1000).toFixed(0)}k)
                        </button>
                      `}
                    </div>
                  </div>
                  <div style="font-size:10px; color:var(--mu); line-height:1.4; margin-bottom:8px;">
                    ${auth.description}
                  </div>
                  <div style="font-size:9px; font-family:var(--font-mono); color:var(--mu); display:flex; justify-content:space-between; align-items:center; border-top:1px solid var(--line); padding-top:8px;">
                    <span>Cities: ${citiesInRegion}</span>
                    <span style="color:${ownedCount > 0 ? 'var(--grn)' : 'var(--mu)'};">${ownedCount}/${hubsInRegion.length} Hubs Owned</span>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}

        <!-- TAB 2: REGIONAL HUBS & TERMINALS -->
        ${hubTab === 'hubs' ? `
          <div style="display:flex; flex-direction:column; gap:12px; margin-bottom:20px;">
            <!-- Filter & Search Bar -->
            ${(() => {
              const unlockedRegions = (S.unlockedRegions && S.unlockedRegions.length > 0 ? S.unlockedRegions : ['Africa']) as RegionName[];
              if (hubFilterRegion !== 'ALL' && !unlockedRegions.includes(hubFilterRegion as RegionName)) {
                hubFilterRegion = 'ALL';
              }
              return `
                <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap; background:var(--s1); padding:10px; border-radius:8px; border:1px solid var(--line);">
                  <div style="display:flex; gap:4px; flex-wrap:wrap; flex:1;">
                    ${['ALL', ...unlockedRegions].map(r => `
                      <button class="btn ${hubFilterRegion === r ? 'gold' : 'alt'}" style="padding:4px 10px; font-size:9px; font-weight:800;" data-act="set-hub-filter" data-region="${r}">
                        ${r} ${r === 'Africa' ? `(${REGIONAL_HUBS.filter(h => h.region === 'Africa').length})` : ''}
                      </button>
                    `).join('')}
                  </div>
                  <input type="text" placeholder="Search hub name or city..." value="${hubSearchQuery}" data-act="set-hub-search" style="background:var(--bg); border:1px solid var(--line); color:var(--tx); padding:6px 10px; border-radius:6px; font-size:11px; width:220px;" />
                </div>
              `;
            })()}

            <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(320px, 1fr)); gap:16px;">
            ${REGIONAL_HUBS.filter(hub => {
              if (!isRegionUnlocked(S, hub.region)) return false;
              if (hubFilterRegion !== 'ALL' && hub.region !== hubFilterRegion) return false;
              if (hubSearchQuery.trim()) {
                const q = hubSearchQuery.toLowerCase();
                return hub.name.toLowerCase().includes(q) || hub.city.toLowerCase().includes(q) || hub.desc.toLowerCase().includes(q);
              }
              return true;
            }).map(hub => {
              const isOwned = (S.depots || []).includes(hub.id);
              const regionUnlocked = isRegionUnlocked(S, hub.region);
              const char = getHubCharacteristics(hub.id);

              return `
                <div style="background:var(--bg); border:1px solid ${isOwned ? 'rgba(16,185,129,0.3)' : regionUnlocked ? 'var(--line)' : 'rgba(239,68,68,0.2)'}; border-radius:10px; padding:14px; display:flex; flex-direction:column; gap:10px;">
                  <!-- Top Row: Icon, Name, Tier Badge, Action -->
                  <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px;">
                    <div style="display:flex; align-items:center; gap:12px; min-width:0; flex:1;">
                      <span style="font-size:28px; flex-shrink:0;">${hub.icon}</span>
                      <div style="min-width:0;">
                        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                          <span style="font-size:14px; font-weight:900; color:var(--tx); white-space:nowrap;">${hub.name}</span>
                          <span style="font-size:8px; font-weight:900; color:${char.tier === 1 ? 'var(--gold)' : char.tier === 2 ? 'var(--blu)' : 'var(--mu)'}; font-family:var(--font-mono); background:var(--s1); border:1px solid ${char.tier === 1 ? 'rgba(13, 148, 136,0.4)' : 'rgba(56,189,248,0.3)'}; padding:2px 6px; border-radius:3px;">
                            ${char.tierLabel}
                          </span>
                        </div>
                        <div style="font-size:10px; color:var(--mu); margin-top:3px; line-height:1.3;">${hub.desc}</div>
                      </div>
                    </div>
                    <div style="flex-shrink:0;">
                      ${isOwned ? `
                        <span style="font-size:9px; font-weight:900; color:var(--grn); background:rgba(16,185,129,0.12); border:1px solid var(--grn); padding:6px 10px; border-radius:4px; font-family:var(--font-mono); white-space:nowrap;">
                          ✓ OPERATIONAL
                        </span>
                      ` : !regionUnlocked ? `
                        <span style="font-size:9px; font-weight:800; color:#ef4444; background:rgba(239,68,68,0.1); border:1px solid rgba(239,68,68,0.3); padding:6px 10px; border-radius:4px; font-family:var(--font-mono); white-space:nowrap;">
                          🔒 ${hub.region} LOCKED
                        </span>
                      ` : `
                        <button class="btn gold" style="padding:8px 14px; font-size:10px; font-weight:900; white-space:nowrap;" data-act="buy-regional-hub" data-id="${hub.id}" ${S.money < hub.cost ? 'disabled style="opacity:0.5;"' : ''}>
                          ACQUIRE ($${(hub.cost/1000).toFixed(0)}k)
                        </button>
                      `}
                    </div>
                  </div>

                  <!-- Middle Row: Capabilities & Capacities Grid -->
                  <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(130px, 1fr)); gap:6px; background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:8px; font-size:9px; font-family:var(--font-mono);">
                    <div>
                      <span style="color:var(--mu);">Daily Job Limit: </span>
                      <b style="color:var(--blu);">⚡ ${char.dailyJobLimit} Jobs/Day</b>
                    </div>
                    <div>
                      <span style="color:var(--mu);">Payload Tonnage: </span>
                      <b style="color:#10b981;">⚖️ ${char.dailyTonnageCapacity} T/Day</b>
                    </div>
                    <div>
                      <span style="color:var(--mu);">Fuel Storage: </span>
                      <b style="color:var(--gold);">⛽ ${char.baseFuelTankLiters.toLocaleString()} L</b>
                    </div>
                    <div>
                      <span style="color:var(--mu);">Tractor Berths: </span>
                      <b style="color:var(--tx);">🅿️ ${char.baseBerths} Berths</b>
                    </div>
                  </div>

                  <!-- Bottom Row: Specialties & Cargo Bonuses -->
                  <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; font-size:8px; font-family:var(--font-mono); margin-bottom:4px;">
                    <span style="color:var(--mu); font-weight:800; text-transform:uppercase;">Specialties:</span>
                    ${char.specialties.map(spec => `
                      <span style="background:var(--s2); border:1px solid rgba(255,255,255,0.1); color:var(--tx); padding:2px 6px; border-radius:4px; display:inline-flex; align-items:center; gap:3px;">
                        <span>${spec.icon}</span>
                        <b>${spec.name}</b>
                        <span style="color:#10b981;">(+${spec.rateBonusPct}%)</span>
                      </span>
                    `).join('')}
                  </div>

                  <!-- Management Actions -->
                  ${isOwned ? `
                    <div style="display:flex; gap:8px; border-top:1px solid var(--line); padding-top:10px; margin-top:4px;">
                      <button class="btn gold" style="flex:1; padding:10px; font-size:10px; font-weight:900; letter-spacing:0.5px;" data-act="view-hub-jobs" data-id="${hub.id}">
                        📂 MANAGE HUB JOBS
                      </button>
                    </div>
                  ` : ''}
                </div>
              `;
            }).join('')}
            </div>
          </div>
        ` : ''}

        <!-- TAB 3: FREIGHT CORRIDORS -->
        ${hubTab === 'routes' ? `
          <div style="display:flex; flex-direction:column; gap:10px; margin-bottom:20px;">
            ${[
              { region: 'Africa', from: 'LAGOS', to: 'IBADAN', km: 135, type: '4-Lane Industrial Expressway', grade: '2.5% Grade', note: 'Primary coastal manufacturing transit' },
              { region: 'Africa', from: 'LAGOS', to: 'ABUJA', km: 760, type: 'Central Federal Trunk Highway', grade: '2.0% Grade', note: 'Express linehaul connecting Atlantic port to Capital' },
              { region: 'Africa', from: 'ABUJA', to: 'KANO', km: 365, type: 'Sahel Savanna Highway', grade: '1.0% Grade', note: 'Northern commercial logistics corridor' },
              { region: 'Africa', from: 'KANO', to: 'MAIDUGURI', km: 585, type: 'Trans-Sahel Desert Corridor', grade: '0.8% Grade', note: 'Lake Chad Basin trading linehaul' },
              { region: 'Europe', from: 'ROTTERDAM', to: 'MUNICH', km: 790, type: 'Autobahn A3 Linehaul Corridor', grade: '3.0% Grade', note: 'Continuous high-speed multimodal freight' },
              { region: 'Europe', from: 'MUNICH', to: 'INNSBRUCK', km: 165, type: 'Brenner Alpine Mountain Pass', grade: '7.8% Extreme Grade', note: 'Severe switchbacks, retarder & winter tires mandatory' },
              { region: 'Europe', from: 'ROTTERDAM', to: 'LYON', km: 780, type: 'Benelux-Rhône Transit Highway', grade: '2.8% Grade', note: 'North-South Atlantic/Mediterranean link' },
              { region: 'America', from: 'CHICAGO', to: 'DENVER', km: 1620, type: 'Interstate 80 Cross-Country', grade: '1.5% Grade', note: 'Great Plains intermodal rail-road corridor' },
              { region: 'America', from: 'CHICAGO', to: 'DALLAS', km: 1490, type: 'Interstate 55 / 35 Freightway', grade: '0.9% Grade', note: 'Midwest manufacturing to Gulf trade' },
              { region: 'America', from: 'DALLAS', to: 'LOS_ANGELES', km: 2310, type: 'Interstate 10 Southwestern Line', grade: '5.5% Grade', note: 'Desert corridor through Cajon Pass' },
              { region: 'Asia', from: 'TOKYO', to: 'NAGOYA', km: 350, type: 'Tomei Expressway Corridor', grade: '1.5% Grade', note: 'High-density Pacific automotive manufacturing' },
              { region: 'Asia', from: 'TOKYO', to: 'NAGANO', km: 245, type: 'Japanese Alps Alpine Pass', grade: '7.2% Grade', note: 'High-altitude mountain curves' },
              { region: 'Asia', from: 'SHANGHAI', to: 'ALMATY', km: 4150, type: 'Trans-Eurasian Silk Road Line', grade: '6.0% Grade', note: 'UN-TIR transcontinental container linehaul' }
            ].map(corridor => {
              const isUnlocked = isRegionUnlocked(S, corridor.region as RegionName);
              const activeCount = (S.active || []).filter((a: any) => 
                (a.from === corridor.from && a.to === corridor.to) || (a.from === corridor.to && a.to === corridor.from)
              ).length;

              return `
                <div style="background:var(--bg); border:1px solid ${isUnlocked ? 'var(--line)' : 'var(--line)'}; opacity:${isUnlocked ? 1 : 0.6}; border-radius:8px; padding:12px;">
                  <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                    <div style="font-size:11px; font-weight:800; color:var(--tx); font-family:var(--font-mono);">
                      <span style="color:var(--gold);">${LOCATIONS[corridor.from]?.name || corridor.from}</span>
                      <span> ↔ </span>
                      <span style="color:var(--gold);">${LOCATIONS[corridor.to]?.name || corridor.to}</span>
                    </div>
                    <div style="display:flex; align-items:center; gap:6px;">
                      <span style="font-size:9px; color:var(--mu); font-family:var(--font-mono);">${corridor.km} km</span>
                      <span style="font-size:9px; font-weight:800; color:${isUnlocked ? 'var(--grn)' : '#ef4444'}; font-family:var(--font-mono);">
                        ${isUnlocked ? '● ACTIVE' : '🔒 LOCKED'}
                      </span>
                    </div>
                  </div>
                  <div style="font-size:10px; color:var(--mu); display:flex; justify-content:space-between; align-items:center;">
                    <span>${corridor.type} (${corridor.grade})</span>
                    ${activeCount > 0 ? `<span style="color:var(--blu); font-weight:800; font-size:9px; font-family:var(--font-mono);">${activeCount} FLEET EN-ROUTE</span>` : ''}
                  </div>
                  <div style="font-size:9px; color:var(--mu); margin-top:3px;">
                    ${corridor.note}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}

        <!-- TAB 4: ENTERPRISE TENDERS & CHARTER SUBCONTRACTING -->
        ${hubTab === 'tenders' ? `
          <div style="display:flex; flex-direction:column; gap:18px; margin-bottom:20px;">
            
            <!-- Section A: Corporate SLA Tenders -->
            <div>
              <div class="sec" style="margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
                <span style="font-size:11px; font-weight:800; color:var(--tx); text-transform:uppercase;">Enterprise 30-Day Linehaul Contracts (RFPs)</span>
                <span style="font-size:9px; color:var(--gold); font-family:var(--font-mono);">DEDICATED CORRIDOR TENDERS</span>
              </div>

              <div style="background:var(--s1); border:1px solid var(--line); border-radius:10px; padding:12px; margin-bottom:12px; font-size:10px; color:var(--mu); line-height:1.4;">
                Commit capacity to high-volume commercial shippers on dedicated multi-load freight corridors. Fulfill consignments on time within contract SLA to unlock major volume completion bonuses.
              </div>

              <div style="display:flex; flex-direction:column; gap:12px;">
                ${getDynamicCorporateTenders(S).map(tender => {
                  const activeTender = (S.corporateTenders || []).find((ct: any) => ct.id === tender.id);
                  const isSigned = !!activeTender;
                  const reqCerts = tender.requiredCerts || [];
                  const missingCerts = reqCerts.filter(c => {
                    if (c === 'ADR Hazmat') return !S.licenses?.includes('adr_hazmat');
                    if (c === 'Cold Chain') return !S.licenses?.includes('cold_chain');
                    return false;
                  });
                  const hasFleet = (S.fleet?.length || 0) >= tender.minFleetSize;
                  const hasReputation = (S.reputation ?? 100) >= tender.minReputation;
                  const isCompliant = missingCerts.length === 0 && hasFleet && hasReputation;

                  const completed = activeTender ? (activeTender.completedLoads || 0) : 0;
                  const total = activeTender ? (activeTender.totalLoads || tender.totalLoads) : tender.totalLoads;
                  const remaining = activeTender ? (activeTender.loadsRemaining ?? Math.max(0, total - completed)) : total;
                  const progressPct = Math.round((completed / Math.max(1, total)) * 100);

                  return `
                    <div style="background:var(--bg); border:1px solid ${isSigned ? 'var(--gold)' : isCompliant ? 'var(--line)' : 'rgba(239,68,68,0.25)'}; border-radius:10px; padding:14px; box-shadow:0 4px 14px rgba(0,0,0,0.3);">
                      
                      <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:6px; flex-wrap:wrap; gap:8px;">
                        <div style="display:flex; align-items:center; gap:10px;">
                          <span style="font-size:26px;">${tender.icon}</span>
                          <div>
                            <div style="font-size:13px; font-weight:900; color:var(--tx);">${tender.client}</div>
                            <div style="font-size:9.5px; color:var(--gold); font-family:var(--font-mono); margin-top:1px;">
                              ${tender.industry} · Lane: <b>${tender.lane}</b>
                            </div>
                          </div>
                        </div>

                        <div>
                          ${isSigned ? `
                            <div style="display:flex; align-items:center; gap:6px;">
                              <span style="font-size:9px; font-weight:900; color:var(--grn); background:rgba(16,185,129,0.12); border:1px solid var(--grn); padding:4px 8px; border-radius:4px; font-family:var(--font-mono);">
                                ✓ ACTIVE LINEHAUL
                              </span>
                              <button class="btn alt" style="padding:4px 8px; font-size:9px; font-weight:700; color:#ef4444;" data-act="cancel-tender" data-id="${tender.id}">
                                Cancel
                              </button>
                            </div>
                          ` : `
                            <button class="btn gold" style="padding:6px 14px; font-size:9.5px; font-weight:900;" data-act="sign-tender" data-id="${tender.id}" ${!isCompliant ? 'disabled style="opacity:0.4; cursor:not-allowed;"' : ''}>
                              SIGN AGREEMENT
                            </button>
                          `}
                        </div>
                      </div>

                      <div style="font-size:10px; color:var(--mu); line-height:1.4; margin-bottom:10px;">
                        ${tender.desc}
                      </div>

                      ${isSigned ? `
                        <div style="background:var(--bg); padding:10px 12px; border-radius:6px; border:1px solid var(--line); margin-bottom:10px;">
                          <div style="display:flex; justify-content:space-between; font-size:9.5px; margin-bottom:4px; font-weight:700; font-family:var(--font-mono);">
                            <span style="color:var(--mu); text-transform:uppercase;">DELIVERY PROGRESS (${progressPct}%)</span>
                            <span style="color:var(--gold);">${completed} / ${total} LOADS DELIVERED (${remaining} REMAINING)</span>
                          </div>
                          <div style="height:6px; background:var(--s2); border-radius:3px; overflow:hidden;">
                            <div style="width:${progressPct}%; height:100%; background:var(--gold); border-radius:3px; transition:width 0.3s;"></div>
                          </div>
                        </div>
                      ` : ''}

                      <!-- Metrics Row -->
                      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(110px, 1fr)); gap:6px; background:var(--bg); padding:8px 10px; border-radius:6px; margin-bottom:8px; font-family:var(--font-mono);">
                        <div>
                          <div style="font-size:8px; color:var(--mu); text-transform:uppercase;">PAY PER LOAD</div>
                          <div style="font-size:12px; font-weight:900; color:var(--grn);">${fmt(tender.ratePerDelivery)}</div>
                        </div>
                        <div>
                          <div style="font-size:8px; color:var(--mu); text-transform:uppercase;">SLA THRESHOLD</div>
                          <div style="font-size:12px; font-weight:900; color:var(--tx);">${tender.slaTarget}% ON-TIME</div>
                        </div>
                        <div>
                          <div style="font-size:8px; color:var(--mu); text-transform:uppercase;">SCHEDULED VOLUME</div>
                          <div style="font-size:12px; font-weight:900; color:var(--tx);">${tender.totalLoads} Loads</div>
                        </div>
                        <div>
                          <div style="font-size:8px; color:var(--mu); text-transform:uppercase;">COMPLETION BONUS</div>
                          <div style="font-size:12px; font-weight:900; color:var(--gold);">+${fmt(tender.bonusPayout)}</div>
                        </div>
                      </div>

                      <!-- Shipper Prerequisites -->
                      <div style="display:flex; flex-wrap:wrap; gap:8px; font-size:9px; font-family:var(--font-mono); color:var(--mu);">
                        <span style="color:${hasFleet ? 'var(--grn)' : '#ef4444'};">
                          ${hasFleet ? '✓' : '✕'} Min Fleet: ${tender.minFleetSize} ${tender.minFleetSize === 1 ? 'Tractor' : 'Tractors'} (${S.fleet?.length || 0} owned)
                        </span>
                        <span>·</span>
                        <span style="color:${hasReputation ? 'var(--grn)' : '#ef4444'};">
                          ${hasReputation ? '✓' : '✕'} Min Safety: ${tender.minReputation} (${S.reputation ?? 100} current)
                        </span>
                        ${reqCerts.length > 0 ? (
                          '<span>·</span>' +
                          `<span style="color:${missingCerts.length === 0 ? 'var(--grn)' : '#ef4444'};">` +
                          `${missingCerts.length === 0 ? '✓' : '✕'} Permits: ${reqCerts.join(', ')}` +
                          '</span>'
                        ) : ''}
                      </div>

                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          </div>
        ` : ''}
      </div>
      <div style="height:30px;"></div>
    `;
  }
};

function renderHubJobsView(S: any, hub: any) {
  const jobs = S.hubJobs?.[hub.id] || [];
  const char = getHubCharacteristics(hub.id);

  return `
    <div style="padding:16px;">
      <div style="background:var(--bg); border:1px solid var(--gold); border-radius:12px; padding:20px; margin-bottom:16px;">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:12px;">
          <div style="display:flex; align-items:center; gap:14px;">
            <span style="font-size:32px;">${hub.icon}</span>
            <div>
              <div style="font-size:18px; font-weight:900; color:var(--tx);">${hub.name} Dispatch Office</div>
              <div style="font-size:11px; color:var(--gold); font-family:var(--font-mono); margin-top:2px;">
                ${hub.city}, ${hub.region.toUpperCase()} · TERMINAL HUB
              </div>
            </div>
          </div>
          <button class="btn alt" style="padding:8px 16px; font-size:11px; font-weight:800;" data-act="close-hub-jobs">
            ✕ CLOSE
          </button>
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(140px, 1fr)); gap:10px; margin-top:16px;">
          <div style="background:var(--bg); border:1px solid var(--line); padding:10px; border-radius:8px; text-align:center;">
            <div style="font-size:9px; color:var(--mu); text-transform:uppercase; margin-bottom:4px;">Available Loads</div>
            <div style="font-size:16px; font-weight:900; color:var(--tx);">${jobs.length} / 10</div>
          </div>
          <div style="background:var(--bg); border:1px solid var(--line); padding:10px; border-radius:8px; text-align:center;">
            <div style="font-size:9px; color:var(--mu); text-transform:uppercase; margin-bottom:4px;">Hub Capacity</div>
            <div style="font-size:16px; font-weight:900; color:var(--blu);">${char.dailyJobLimit} J/D</div>
          </div>
          <div style="background:var(--bg); border:1px solid var(--line); padding:10px; border-radius:8px; text-align:center;">
            <div style="font-size:9px; color:var(--mu); text-transform:uppercase; margin-bottom:4px;">Tonnage Capacity</div>
            <div style="font-size:16px; font-weight:900; color:#10b981;">${char.dailyTonnageCapacity} T</div>
          </div>
        </div>
      </div>

      <div class="sec" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
        <span style="font-size:11px; font-weight:800; color:var(--gold); letter-spacing:1px; text-transform:uppercase;">
          HUB-SPECIFIC FREIGHT MANIFESTS (${jobs.length})
        </span>
        <button class="btn alt" style="padding:4px 10px; font-size:9px; font-weight:800; border-color:var(--gold); color:var(--gold);" data-act="refresh-hub-jobs" data-id="${hub.id}">
          🔄 Refresh $250
        </button>
      </div>

      ${jobs.length > 0 ? jobs.map((j: any) => renderJobCard(S, j)).join('') : `
        <div style="background:var(--s1); border:1px solid var(--line); border-radius:10px; padding:32px; text-align:center; color:var(--mu); font-size:11px; font-family:var(--font-mono);">
          NO HUB-ORIGINATED LOADS CURRENTLY AVAILABLE AT THIS TERMINAL.
          <br/><br/>
          <button class="btn gold" style="padding:8px 16px; font-size:10px; font-weight:900;" data-act="refresh-hub-jobs" data-id="${hub.id}">
            GENERATE LOADS ($250)
          </button>
        </div>
      `}

      <div style="margin-top:20px; text-align:center;">
        <button class="btn alt" style="width:100%; padding:12px; font-size:11px; font-weight:800; color:var(--mu);" data-act="close-hub-jobs">
          RETURN TO NETWORK OVERVIEW
        </button>
      </div>
    </div>
  `;
}
