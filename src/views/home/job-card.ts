import { ic } from '../../core/icons';
import { fuelCost, blocker } from '../../systems/jobs';
import { TRAILERS } from '../../domain/trucks/trucks.data';
import { homeState } from './state';
import { CARGO_TYPES } from '../../domain/freight/cargo/registry';
import { renderCargoBadge } from '../../domain/freight/cargo/cargo-svgs';
import { COMPANIES } from '../../domain/freight/companies/registry';
import { dur, fmt } from '../../core/ui';
import { LOCATIONS } from '../../data/world';
import { getRouteEnv, tripMs } from '../../systems/calc';
import { getDailyBidDispatchQuota } from '../../domain/freight/bids/quota';
import { SAMPLE_TENDERS } from '../../domain/logistics/network';
import { CustomsEngine } from '../../domain/dispatch/customs';
import { getRouteAvailability, isJobExemptFromRouteLock, RouteAvailability } from '../../domain/hubs/routes';
import { isCityUnlockedHub } from '../../domain/hubs/hub-facility';

export function renderJobDetails(j: any, why: string | null, borderInfo?: ReturnType<typeof CustomsEngine.inspectRoute>, routeAvail?: RouteAvailability | null, simTickSpeed: number = 1) {
  const cargo = CARGO_TYPES.find(c => c.id === j.cargoId);
  const tender = j.tenderId ? SAMPLE_TENDERS.find(t => t.id === j.tenderId) : null;
  const company = tender ? { name: tender.client } : COMPANIES.find(c => c.id === j.companyId);
  const reqs = j.requirements?.requiredSkills || [];
  const env = j.env || getRouteEnv(j.from, j.to);
  const locFrom = LOCATIONS[j.from];
  const locTo = LOCATIONS[j.to];
  const speedScale = Math.min(5, Math.max(0.5, Number(simTickSpeed) || 1));
  const estTripMs = Math.round(tripMs(j.km, 80, env) / speedScale);
  
  const clientName = tender ? tender.client : (company?.name || 'Private Industrial Shipper');
  const cargoName = cargo?.name || j.cargo || 'Freight';

  const weatherLabel = env.weather === 'snow' ? '❄ Alpine Snow / Ice' 
    : env.weather === 'rain' ? '🌧 Tropical Heavy Rain' 
    : env.weather === 'heatwave' ? '🔥 Extreme Heatwave (>35°C)' 
    : env.weather === 'fog' ? '🌫 Low-Visibility Fog' 
    : '☀️ Clear Highway';

  return `
    <div style="margin-top:12px; padding-top:12px; border-top:1px solid var(--line); font-size:11px;">
      <!-- Route Environmental & Physics Telematics -->
      <div style="background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:10px 12px; margin-bottom:10px;">
        <div style="font-size:10.5px; font-weight:800; color:var(--gold); text-transform:uppercase; letter-spacing:0.5px; margin-bottom:6px;">
          ROUTE ENVIRONMENTAL & TERRAIN TELEMETRY
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; font-family:var(--font-mono); font-size:10px;">
          <div><span style="color:var(--mu);">CONDITIONS:</span> <b style="color:var(--tx);">${weatherLabel}</b></div>
          <div><span style="color:var(--mu);">ROAD INCLINE:</span> <b style="color:${env.roadGrade > 4 ? 'var(--gold)' : 'var(--tx)'};">${env.roadGrade}% Grade</b></div>
          <div><span style="color:var(--mu);">TERRAIN:</span> <b style="color:var(--tx);">${(env.terrain || 'Asphalt').replace('_', ' ').toUpperCase()}</b></div>
          <div><span style="color:var(--mu);">DEST ELEVATION:</span> <b style="color:var(--tx);">${locTo?.elevation || 200}m ASL</b></div>
          <div><span style="color:var(--mu);">TEMPERATURE:</span> <b style="color:var(--tx);">${env.temp}°C</b></div>
        </div>
      </div>

      ${j.isRoundTrip ? `
        <!-- 2-Way Turnaround Routing Breakdown -->
        <div style="background:var(--bg); border:1px solid rgba(13,148,136,0.3); border-radius:6px; padding:8px 10px; margin-bottom:10px; font-size:10px; font-family:var(--font-mono);">
          <div style="color:var(--gold); font-weight:800; font-size:10.5px; text-transform:uppercase; margin-bottom:4px;">
            🔄 2-WAY ROUND-TRIP TURNAROUND MANIFEST
          </div>
          <div style="display:flex; justify-content:space-between; color:var(--tx); margin-bottom:2px;">
            <span>Leg 1 (Outbound): <b>${cargoName}</b></span>
            <span style="color:var(--mu);">${locFrom?.name || j.from} → ${locTo?.name || j.to}</span>
          </div>
          <div style="display:flex; justify-content:space-between; color:var(--tx); margin-bottom:4px;">
            <span>Leg 2 (Return): <b>${j.returnCargoName || 'Commercial Freight'}</b></span>
            <span style="color:var(--mu);">${locTo?.name || j.to} → ${locFrom?.name || j.from}</span>
          </div>
          <div style="color:var(--grn); font-weight:800; font-size:10.5px; border-top:1px solid var(--line); padding-top:4px;">
            ✓ Includes +$${(j.turnaroundBonus || 0).toLocaleString()} Turnaround Efficiency Bonus (Returns to ${locFrom?.name || j.from})
          </div>
        </div>
      ` : ''}

      <!-- Financial & Equipment Matrix -->
      <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:6px; margin-bottom:10px; font-family:var(--font-mono); font-size:10px;">
        <div style="background:var(--bg); padding:6px 8px; border-radius:6px; border:1px solid var(--line);">
          <div style="font-size:10.5px; color:var(--mu); text-transform:uppercase;">DISTANCE & TIME</div>
          <div style="font-weight:800; color:var(--tx); margin-top:1px;">${j.km} km ${j.isRoundTrip ? '(Total)' : ''} · ~${dur(estTripMs)}</div>
        </div>
        <div style="background:var(--bg); padding:6px 8px; border-radius:6px; border:1px solid var(--line);">
          <div style="font-size:10.5px; color:var(--mu); text-transform:uppercase;">CARGO WEIGHT</div>
          <div style="font-weight:800; color:var(--gold); margin-top:1px;">${j.weight} Tonnes</div>
        </div>
        <div style="background:var(--bg); padding:6px 8px; border-radius:6px; border:1px solid var(--line);">
          <div style="font-size:10.5px; color:var(--mu); text-transform:uppercase;">FREIGHT RATE</div>
          <div style="font-weight:800; color:var(--grn); margin-top:1px;">$${(j.pay / Math.max(1, j.km)).toFixed(2)}/km</div>
        </div>
      </div>

      ${j.activeSurcharges?.length ? `
        <!-- ACTIVE RATE SURCHARGES & PREMIUMS -->
        <div style="margin-bottom:10px;">
          <div style="font-size:10.5px; font-weight:800; color:var(--mu); text-transform:uppercase; margin-bottom:4px;">Logistics Risk & Difficulty Premiums</div>
          <div style="display:flex; gap:4px; flex-wrap:wrap;">
            ${j.activeSurcharges.map((s: string) => `
              <span style="font-size:10.5px; background:rgba(16,185,129,0.1); border:1px solid rgba(16,185,129,0.3); padding:2px 6px; border-radius:4px; color:var(--grn); font-weight:800; font-family:var(--font-mono);">
                ✓ ${s.toUpperCase()}
              </span>
            `).join('')}
          </div>
        </div>
      ` : ''}

      <div style="display:flex; justify-content:space-between; align-items:center; font-size:10px; color:var(--mu); margin-bottom:8px;">
        <div><span>Client Shipper:</span> <b style="color:var(--tx);">${clientName}</b></div>
        <div><span>Required Cargo Trailer:</span> <b style="color:var(--gold);">${TRAILERS[(cargo?.trailer as keyof typeof TRAILERS) || 'curtain']}</b> <small style="color:var(--grn); font-size:10.5px;">(Auto-Hitched at Loading Dock)</small></div>
      </div>

      ${reqs.length ? `
        <div style="margin-bottom:10px;">
          <div style="font-size:10.5px; font-weight:800; color:var(--mu); text-transform:uppercase; margin-bottom:4px;">Required Driver Endorsements</div>
          <div style="display:flex; gap:4px; flex-wrap:wrap;">
            ${reqs.map((s: string) => `
              <span style="font-size:10.5px; background:var(--s2); padding:2px 6px; border-radius:4px; color:var(--gold); font-weight:800; letter-spacing:0.3px; font-family:var(--font-mono);">
                ${s.toUpperCase()}
              </span>
            `).join('')}
          </div>
        </div>
      ` : ''}

      ${borderInfo?.isCrossBorder ? `
        <div style="padding:7px 10px; background:${borderInfo.cleared ? 'rgba(16,185,129,0.08)' : 'rgba(249,115,22,0.12)'}; border:1px solid ${borderInfo.cleared ? 'rgba(16,185,129,0.35)' : 'rgba(249,115,22,0.45)'}; color:${borderInfo.cleared ? 'var(--grn)' : '#fb923c'}; border-radius:6px; font-size:10px; font-weight:700; margin-top:6px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
          <span>🛂 ${borderInfo.cleared
            ? `Customs Cleared (${borderInfo.fromCountry} → ${borderInfo.toCountry})`
            : `Border Pass Law: Missing ${borderInfo.requiredAuthorityName} (${borderInfo.fromCountry} → ${borderInfo.toCountry}) — +4h Hold & -$650 Fine on dispatch`}</span>
          ${!borderInfo.cleared ? `
            <button class="btn gold" style="padding:3px 8px; font-size:10.5px; font-weight:900; white-space:nowrap;" data-act="open-customs-dept">PAY IN CUSTOMS</button>
          ` : ''}
        </div>
      ` : ''}

      ${why ? `
        <div style="padding:8px 10px; background:rgba(239,68,68,0.1); border:1px solid var(--red); color:var(--red); border-radius:6px; font-size:10px; font-weight:700; margin-top:6px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
          <span>⚠ ${why}</span>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            ${routeAvail?.required && !routeAvail.opened && routeAvail.hubId ? `
              <button class="btn gold" style="padding:3px 8px; font-size:10.5px; font-weight:900;" data-act="open-hub-route-manager" data-hub-id="${routeAvail.hubId}">OPEN ROUTE IN NETWORK</button>
            ` : routeAvail?.paused && routeAvail.canUpgrade && routeAvail.hubId ? `
              <button class="btn gold" style="padding:3px 8px; font-size:10.5px; font-weight:900;" data-act="quick-upgrade-route" data-hub-id="${routeAvail.hubId}" data-dest="${j.to}">UPGRADE ROUTE (${fmt(routeAvail.upgradeCost)})</button>
            ` : ''}
            <button class="btn alt" style="padding:3px 8px; font-size:10.5px; font-weight:900;" data-act="home-take" data-id="${j.id}">RESOLVE IN DISPATCH</button>
          </div>
        </div>
      ` : ''}
    </div>
  `;
}

export function renderJobCard(S: any, j: any) {
  const cargo = CARGO_TYPES.find(c => c.id === j.cargoId);
  const tender = j.tenderId ? SAMPLE_TENDERS.find(t => t.id === j.tenderId) : null;
  
  const why = blocker(S, j);
  const borderInfo = CustomsEngine.inspectRoute(S, j.from, j.to);
  const routeAvail = (S?.hubRoutes !== undefined && isCityUnlockedHub(S, j.from))
    ? getRouteAvailability(S, j.from, j.to, j.weight || 20, j)
    : null;
  const isExempt = isJobExemptFromRouteLock(j);
  const isOpen = homeState.openJobId === j.id;
  const env = j.env || getRouteEnv(j.from, j.to);
  const locFrom = LOCATIONS[j.from];
  const locTo = LOCATIONS[j.to];
  
  const cargoName = cargo?.name || j.cargo || 'General Commercial Freight';
  const isAuctionWon = (j as any).isAuctionWon;
  const isTender = !!j.tenderId;
  const wonAt = (j as any).wonAt;
  const localTruck = (S.fleet || []).find((t: any) => t.status === 'idle' && t.loc === j.from);
  const FIVE_MINS = 5 * 60 * 1000;
  const expiryTime = wonAt ? wonAt + FIVE_MINS : 0;
  const timeLeft = expiryTime ? Math.max(0, expiryTime - Date.now()) : 0;

  const weatherBadge = env.weather === 'snow' ? '❄ SNOW'
    : env.weather === 'rain' ? '🌧 WET'
    : env.weather === 'heatwave' ? '🔥 38°C'
    : '☀️ CLEAR';
  
  return `
    <div class="card job ${j.vip || isAuctionWon || isTender ? 'vipj' : ''} ${isOpen ? 'open' : ''}" 
         style="margin-bottom:10px; background:var(--s1); border:1px solid ${isOpen ? 'var(--gold)' : isAuctionWon ? 'var(--grn)' : isTender ? 'var(--blu)' : 'var(--line)'}; border-radius:10px; padding:12px 14px; cursor:pointer; transition:all 0.2s;" 
         data-act="home-toggle" data-id="${j.id}">
      
      <div style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
        <!-- Left: Icon & Route Info -->
        <div style="display:flex; align-items:center; gap:12px; min-width:0;">
          <div style="display:flex; flex-direction:column; align-items:center; flex-shrink:0;">
            ${renderCargoBadge(cargo?.id || j.cargoId || 'general_freight', { size: 38, isAuctionWon, isTender, isHazmat: cargo?.isHazmat, trailer: cargo?.trailer })}
            <span style="font-size:10.5px; font-weight:900; color:var(--gold); font-family:var(--font-mono); margin-top:2px;">${j.weight}t</span>
          </div>
          <div style="min-width:0;">
            <div style="display:flex; align-items:center; gap:6px;">
              <span style="font-weight:900; font-size:13px; color:var(--tx); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                ${cargoName}
              </span>
              ${j.isFlash ? `
                <span style="font-size:10px; font-weight:900; font-family:var(--font-mono); color:#0b1120; background:linear-gradient(90deg,#ffd700,#f59e0b); padding:1px 6px; border-radius:999px; white-space:nowrap;">
                  ⚡ FLASH 1.6x · <span data-eta="${j.deadline}">${dur(Math.max(0, (j.deadline || 0) - Date.now()))}</span>
                </span>
              ` : ''}
              ${j.isRoundTrip ? `
                <span title="2-Way Round Trip Turnaround (+15% Bonus)" style="font-size:11px; color:var(--gold); display:inline-flex; align-items:center;">
                  🔄
                </span>
              ` : ''}
              ${isTender ? `
                <span style="font-size:10.5px; background:rgba(56,189,248,0.15); border:1px solid var(--blu); color:var(--blu); padding:0 4px; border-radius:2px; font-weight:800; font-family:var(--font-mono); text-transform:uppercase;">
                  ${tender?.client || 'LINEHAUL TENDER'}
                </span>
              ` : ''}
              ${cargo?.isHazmat ? `
                <span title="ADR Hazardous Cargo Placard" style="display:inline-flex; align-items:center; justify-content:center; width:15px; height:15px; background:linear-gradient(135deg, #ef4444, #b91c1c); border:1px solid #fca5a5; border-radius:3px; box-shadow:0 1px 4px rgba(239,68,68,0.4); vertical-align:middle; flex-shrink:0;">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>
                  </svg>
                </span>
              ` : ''}
            </div>

            <div style="font-size:10px; color:var(--mu); font-family:var(--font-mono); margin-top:2px; display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
              <span style="color:var(--gold); font-weight:700;">${locFrom?.name || j.from}</span>
              <span>${j.isRoundTrip ? '⇄' : '→'}</span>
              <span style="color:var(--tx); font-weight:700;">${locTo?.name || j.to}</span>
              <span>·</span>
              <span>${j.km} km</span>
              ${borderInfo.isCrossBorder ? `
                <span>·</span>
                <span style="color:${borderInfo.cleared ? 'var(--grn)' : '#fb923c'}; font-weight:700;">
                  ${borderInfo.cleared ? 'Customs OK' : 'Border Pass Req (+4h / -$650)'}
                </span>
              ` : ''}
              ${isExempt ? `
                <span>·</span>
                <span style="color:var(--blu); font-weight:700;">Contract Exempt</span>
              ` : routeAvail?.opened ? `
                <span>·</span>
                <span style="color:${routeAvail.paused ? 'var(--red)' : routeAvail.remainingTonnage < 25 ? 'var(--gold)' : 'var(--grn)'}; font-weight:700;">
                  ${routeAvail.paused
                    ? `Route Paused (${routeAvail.tonnageUsed}/${routeAvail.dailyTonnage}t · Day ${routeAvail.resetDay} · ${routeAvail.resetInLabel})`
                    : `Lv.${routeAvail.level} Route (${routeAvail.remainingTonnage}/${routeAvail.dailyTonnage}t left)`}
                </span>
              ` : routeAvail?.required ? `
                <span>·</span>
                <span style="color:var(--red); font-weight:700;">Route Not Opened</span>
              ` : ''}
            </div>

            ${isAuctionWon && timeLeft > 0 ? `
              <div style="font-size:10.5px; color:var(--grn); font-weight:800; font-family:var(--font-mono); margin-top:2px;">
                CONTRACT SECURED · Dispatches in: <span data-eta="${expiryTime}">${dur(timeLeft)}</span>
              </div>
            ` : ''}
          </div>
        </div>

        <!-- Right: Contract Value & Dispatch Button -->
        <div style="text-align:right; flex-shrink:0; display:flex; flex-direction:column; align-items:flex-end;">
          <div style="font-size:15px; font-weight:900; color:var(--grn); font-family:var(--font-mono);">
            ${fmt(j.pay || 0)}
          </div>
          <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono); margin-bottom:4px;">
            $${(j.pay / Math.max(1, j.km)).toFixed(2)}/km
          </div>
          ${(() => {
            if (isAuctionWon) {
              const quota = getDailyBidDispatchQuota(S);
              const label = quota.isFree
                ? `DISPATCH (${quota.freeRemaining}/5 FREE)`
                : `DISPATCH (🪙 4 COINS)`;
              const canAfford = quota.canAfford;

              return `
                <button class="btn gold" 
                        style="padding:5px 12px; font-size:10.5px; font-weight:900; letter-spacing:0.5px; border-radius:4px; text-transform:uppercase; ${!canAfford ? 'opacity:0.6;' : ''}" 
                        data-act="home-take" data-id="${j.id}">
                  ${label}
                </button>
                <div style="font-size:10.5px; font-family:var(--font-mono); margin-top:2px; color:${quota.isFree ? 'var(--grn)' : canAfford ? 'var(--gold)' : 'var(--red)'};">
                  ${quota.isFree ? `${quota.freeRemaining} free daily dispatches left` : canAfford ? `4 Coins · Balance: ${quota.coinsBalance}` : `Needs 4 Coins (Have: ${quota.coinsBalance})`}
                </div>
              `;
            }

            return `
              <button class="btn ${why ? 'alt' : 'gold'}" 
                      style="padding:5px 12px; font-size:10.5px; font-weight:900; letter-spacing:0.5px; border-radius:4px; text-transform:uppercase;" 
                      data-act="home-take" data-id="${j.id}">
                ${why ? 'CHECK FLEET' : 'ACCEPT LOAD'}
              </button>
            `;
          })()}
        </div>
      </div>

      ${isOpen ? renderJobDetails(j, why, borderInfo, routeAvail, S?.settings?.simTickSpeed) : ''}
    </div>
  `;
}
