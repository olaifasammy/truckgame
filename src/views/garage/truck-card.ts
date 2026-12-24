import { ic } from '../../core/icons';
import { dur } from '../../core/ui';
import { TRUCK_MODELS } from '../../domain/trucks/trucks.data';
import { getEvBatteryCapacityKwh, isElectricTruckModel } from '../../domain/trucks/ev-charging';
import { isHydrogenTruckModel } from '../../domain/trucks/hydrogen';
import { renderConvoyStrip } from './convoyStrip';
import { LOCATIONS } from '../../data/world';
import { stats } from '../../systems/calc';
import { transportInfo } from '../../systems/fleet';
import { getTruckSilhouetteSvg } from '../../domain/trucks/trucks.visuals';
import { getManufacturerLogoSvg } from '../../domain/trucks/trucks.logos';
import { getTruckTelematics, getDrivingStateBadge } from '../../domain/trucks/trucks.telematics';
import { Truck } from '../../domain/trucks/trucks.types';
import { GameState } from '../../types/state';
import { resolveMaritimePort, getMaritimeShippingQuote } from '../../domain/fleet/shipping';
import { getOwnedHubs } from '../../domain/logistics/network';
import { isRoadReachable } from '../../domain/logistics/landmass';
import { getTruckCode } from '../../domain/trucks/registration';

export interface TruckCardViewState {
  openId: number | null;
  panel: string | null;
}

const bar = (label: string, value: number, barColor: string, formattedText: string, isAlert?: boolean) => {
  return `
    <div style="margin-bottom:8px;">
      <div style="display:flex; justify-content:space-between; margin-bottom:3px; font-size:10.5px; font-family:var(--font-mono);">
        <span style="color:var(--mu); font-weight:700;">${label}</span>
        <span style="color:${isAlert ? 'var(--red)' : 'var(--tx)'}; font-family:var(--font-mono); font-weight:800;">${formattedText}</span>
      </div>
      <div style="height:4px; background:var(--s2); border-radius:2px; overflow:hidden;">
        <div style="width:${Math.min(100, Math.max(0, value))}%; height:100%; background:${barColor}; border-radius:2px; transition:width 0.3s ease;"></div>
      </div>
    </div>
  `;
};

const cell = (label: string, value: string, subvalue?: string) => `
  <div style="background:var(--bg); padding:6px 8px; border-radius:6px; border:1px solid var(--line); min-width:0; display:flex; flex-direction:column; justify-content:center;">
    <div style="font-size:10.5px; text-transform:uppercase; color:var(--mu); letter-spacing:0.4px; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${label}</div>
    <div style="font-size:10px; font-weight:800; color:var(--tx); font-family:var(--font-mono); margin-top:1px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${value}</div>
    ${subvalue ? `<div style="font-size:10.5px; color:var(--mu); margin-top:1px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${subvalue}</div>` : ''}
  </div>
`;

function panelHtml(S: GameState, t: Truck, busy: boolean, panel: string | null) {
  if (panel === 'driver') {
    const assignedDriver = t.driverId ? (S.drivers || []).find((d: any) => d.id === t.driverId) : null;
    return `
      <div style="margin-top:14px; padding-top:14px; border-top:1px solid var(--line); background:var(--bg); padding:12px; border-radius:8px; border:1px solid var(--line);">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <span style="font-size:10px; font-weight:800; color:var(--gold); text-transform:uppercase; letter-spacing:0.5px;">COMMERCIAL DRIVER ROSTER & DISPATCH</span>
          <span style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono);">CDL CLASS-A LICENSED</span>
        </div>
        ${assignedDriver ? `
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:10px; margin-bottom:10px; background:rgba(13, 148, 136,0.08); border:1px solid rgba(13, 148, 136,0.35); border-radius:8px;">
            <div>
              <div style="font-size:10.5px; font-weight:800; color:var(--gold); text-transform:uppercase;">CURRENTLY IN COMMAND</div>
              <div style="font-size:13px; font-weight:900; color:var(--tx); margin-top:2px;">${assignedDriver.name}</div>
              <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono);">Skill Level ${assignedDriver.skill}/5 · Fatigue ${Math.round(assignedDriver.fatigue || 0)}%</div>
            </div>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <button class="btn gold" style="padding:6px 10px; font-size:10.5px; font-weight:900;" data-act="goto-driver-profile" data-id="${assignedDriver.id}">
                VIEW DRIVER CARD
              </button>
              <button class="btn alt" style="padding:6px 10px; font-size:10.5px; font-weight:800; color:var(--red); border-color:rgba(239,68,68,0.3);" data-act="assign" data-id="${t.id}" data-driver="" ${busy ? 'disabled' : ''}>
                RELIEVE
              </button>
            </div>
          </div>
        ` : ''}
        ${t.driverId ? `
          <div style="padding:10px; text-align:center; color:var(--mu); font-size:10px; font-family:var(--font-mono); background:var(--bg); border:1px dashed var(--line); border-radius:6px;">
            RELIEVE ACTIVE DRIVER OF DUTY TO ASSIGN ANOTHER DRIVER.
          </div>
          <div style="margin-top:8px;">
            <button class="btn alt" style="width:100%; padding:6px; font-size:10px; font-weight:800; color:var(--red); border-color:rgba(239,68,68,0.3);" data-act="assign" data-id="${t.id}" data-driver="" ${busy ? 'disabled' : ''}>
              RELIEVE ASSIGNED DRIVER (RETURN TO POOL)
            </button>
          </div>
        ` : (() => {
          const list = S.drivers.filter((d: any) => {
            const assignedToOther = S.fleet.find((x: any) => x.driverId === d.id && x.id !== t.id);
            return !assignedToOther;
          });

          if (list.length === 0) return `
            <div style="padding:14px; text-align:center; color:var(--mu); font-size:10px; font-family:var(--font-mono);">
              NO AVAILABLE CDL DRIVERS. ALL PERSONNEL CURRENTLY ASSIGNED TO OTHER RIGS.
            </div>
          `;

          return list.map((d: any) => `
            <div style="display:flex; align-items:center; justify-content:space-between; padding:8px 10px; margin-bottom:6px; background:var(--bg); border:1px solid var(--line); border-radius:6px;">
              <div style="cursor:pointer;" data-act="goto-driver-profile" data-id="${d.id}">
                <div style="font-size:12px; font-weight:800; color:var(--tx);">${d.name}</div>
                <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono); margin-top:1px;">
                  Skill Level ${d.skill}/5 · Off-Duty Standby
                </div>
              </div>
              <div style="display:flex; gap:6px; align-items:center;">
                <button class="btn alt" style="padding:4px 8px; font-size:10.5px; font-weight:800;" data-act="goto-driver-profile" data-id="${d.id}">
                  VIEW
                </button>
                <button class="btn alt" style="padding:4px 10px; font-size:10.5px; font-weight:800;" data-act="assign" data-id="${t.id}" data-driver="${d.id}" ${busy ? 'disabled' : ''}>
                  ASSIGN
                </button>
              </div>
            </div>
          `).join('');
        })()}
      </div>
    `;
  }

  if (panel === 'move') {
    const truckRegion = LOCATIONS[t.loc]?.region;
    const ownedHubs = getOwnedHubs(S);
    const ownedHubsInRegion = ownedHubs
      .map(h => h.city)
      .filter((cityKey: string) => cityKey !== t.loc && LOCATIONS[cityKey]?.region === truckRegion && isRoadReachable(t.loc, cityKey));

    const originPort = resolveMaritimePort(t.loc);
    const overseasHubs = ownedHubs.filter(h =>
      h.city !== t.loc && (h.region !== truckRegion || !isRoadReachable(t.loc, h.city))
    );

    return `
      <div style="margin-top:14px; padding-top:14px; border-top:1px solid var(--line); background:var(--bg); padding:12px; border-radius:8px; border:1px solid var(--line);">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <span style="font-size:10px; font-weight:800; color:var(--gold); text-transform:uppercase; letter-spacing:0.5px;">TERMINAL DEADHEAD / RELOCATION</span>
          <span style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono);">BILL OF LADING TRANSIT</span>
        </div>

        <div style="margin-bottom:12px; background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:12px;">
          <div style="font-size:10.5px; font-weight:800; color:var(--mu); text-transform:uppercase; margin-bottom:8px; display:flex; align-items:center; gap:6px;">
            <span>📍 SELECT DESTINATION TERMINAL</span>
            <span style="font-size:10.5px; color:var(--gold); background:rgba(13, 148, 136,0.1); padding:2px 6px; border-radius:4px;">OWNED HUBS ONLY</span>
          </div>
          
          ${ownedHubsInRegion.length > 0 ? `
            <div style="display:flex; flex-direction:column; gap:8px;">
              <select id="transfer-city-${t.id}" style="width:100%; background:var(--s1); border:1px solid var(--line); color:var(--tx); font-size:11px; font-weight:700; padding:10px; border-radius:8px; outline:none; appearance:none;">
                ${ownedHubsInRegion.map(c => {
                  const loc = LOCATIONS[c];
                  const info = transportInfo(S, t, c);
                  const isEv = isElectricTruckModel(TRUCK_MODELS[t.modelId]);
                  const fuelTag = info.needsEnRouteRefuel
                    ? (isEv ? ' · En-route charge' : ' · En-route refuel')
                    : '';
                  return `<option value="${c}">${loc?.name || c} — ${info.km}km (ETA: ${dur(info.ms)})${fuelTag}</option>`;
                }).join('')}
              </select>
              <button class="btn gold" style="width:100%; padding:10px; font-size:11px; font-weight:900; letter-spacing:0.5px;" data-act="move" data-id="${t.id}" data-select-id="transfer-city-${t.id}">
                CONFIRM RELOCATION & DISPATCH
              </button>
            </div>
          ` : `
            <div style="padding:16px; text-align:center; background:rgba(239,68,68,0.05); border:1px dashed rgba(239,68,68,0.3); border-radius:8px;">
              <div style="font-size:11px; font-weight:800; color:var(--red);">NO OTHER HUBS IN ${truckRegion?.toUpperCase()}</div>
              <div style="font-size:10.5px; color:var(--mu); margin-top:4px; line-height:1.4;">
                To relocate this tractor via highway, you must first purchase another hub terminal in the same region.
              </div>
            </div>
          `}
        </div>

        <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono); margin-top:6px; text-align:center; padding:0 12px; line-height:1.4;">
          ✓ Intra-regional relocation only · Low-fuel/battery rigs depart immediately and refuel or charge automatically en-route · Fleet maintenance active at destination hub
        </div>

        <div style="margin-top:12px; padding-top:10px; border-top:1px solid var(--line);">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <div style="display:flex; align-items:center; gap:6px;">
              <span style="font-size:14px;">🚢</span>
              <span style="font-size:10px; font-weight:800; color:var(--blu); text-transform:uppercase; letter-spacing:0.5px;">
                CROSS-SEA / INTERCONTINENTAL RO-RO SHIPPING
              </span>
            </div>
            ${originPort ? `<span style="font-size:10.5px; color:var(--gold); font-family:var(--font-mono);">FROM: ${originPort.portName}</span>` : ''}
          </div>

          ${overseasHubs.length > 0 ? `
            <div style="display:flex; flex-direction:column; gap:6px;">
              ${overseasHubs.map(h => {
                const q = getMaritimeShippingQuote(t.loc, h.city);
                if (!q) return '';
                const canAfford = S.money >= q.totalCost;
                const etaLabel = q.transitDurationMs <= 90000 ? '~1.5m' : '~3m';
                return `
                  <div style="background:var(--bg); border:1px solid rgba(56,189,248,0.3); border-radius:6px; padding:8px 10px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <div>
                      <div style="font-size:11px; font-weight:800; color:var(--tx);">
                        ${h.name} <span style="font-size:10.5px; color:var(--blu); font-family:var(--font-mono);">[${h.region.toUpperCase()}]</span>
                      </div>
                      <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono); margin-top:2px;">
                        ${q.vesselName} · ${q.seaMiles} Sea Miles · ETA ${etaLabel}
                      </div>
                    </div>
                    <div style="text-align:right; flex-shrink:0;">
                      <div style="font-size:11px; font-weight:800; color:var(--gold); font-family:var(--font-mono);">$${q.totalCost.toLocaleString()}</div>
                      <button class="btn alt" style="padding:4px 8px; font-size:10.5px; font-weight:800; color:var(--blu); border-color:rgba(56,189,248,0.5); margin-top:2px; ${!canAfford ? 'opacity:0.5;' : ''}" data-act="book-roro-shipping" data-id="${t.id}" data-city="${h.city}" ${!canAfford ? 'disabled' : ''}>
                        🚢 SHIP TO HUB
                      </button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          ` : `
            <div style="padding:8px; background:rgba(56,189,248,0.06); border:1px dashed rgba(56,189,248,0.2); border-radius:6px; font-size:10.5px; color:var(--mu); font-family:var(--font-mono); line-height:1.4;">
              No owned hubs in other regions or across the sea yet. Purchase a hub in another region in the Network view to ship trucks overseas.
            </div>
          `}
        </div>
      </div>
    `;
  }

  return '';
}

function body(S: GameState, t: Truck, m: any, a: any, now: number) {
  if (t.status === 'delivering') {
    const isRoRo = t.shippingMode === 'maritime_roro';
    const totalTime = isRoRo ? 180000 : 15 * 60 * 1000;
    const remaining = Math.max(0, (t.availableAt || now) - now);
    const progress = 100 - (remaining / totalTime * 100);

    return `
      <div style="margin-top:14px; background:var(--s1); border:1px solid ${isRoRo ? 'var(--blu)' : 'var(--gold)'}; border-radius:10px; padding:20px; text-align:center;">
        <div style="font-size:32px; margin-bottom:12px;">🚢</div>
        <div style="font-size:11px; font-weight:800; color:${isRoRo ? 'var(--blu)' : 'var(--gold)'}; letter-spacing:1px; text-transform:uppercase;">
          ${isRoRo ? 'Intercontinental Maritime Ro-Ro Transit' : 'Vehicle in Logistics Transit'}
        </div>
        <div style="font-size:13px; font-weight:900; color:var(--tx); margin:4px 0 12px;">
          ${isRoRo ? `${t.shippingOrigin || 'Origin Port'} ➔ ${LOCATIONS[t.loc]?.name || t.loc} Deepwater Pier` : 'FACTORY-TO-DEPOT DELIVERY'}
        </div>
        ${isRoRo ? `
          <div style="font-size:10px; color:var(--gold); font-family:var(--font-mono); margin-bottom:8px;">
            Aboard Vessel: <b>${t.shippingVessel || 'Ro-Ro Ocean Carrier'}</b>
          </div>
        ` : ''}
        
        <div style="font-size:10px; color:var(--mu); font-family:var(--font-mono); margin-bottom:6px; display:flex; justify-content:space-between;">
          <span>EST. PORT DOCKING: ${new Date(t.availableAt || now).toLocaleTimeString()} (${dur(remaining)})</span>
          <span>${Math.round(progress)}%</span>
        </div>
        <div class="bar" style="height:8px; background:var(--s2); border-radius:4px; overflow:hidden;">
          <div style="width:${progress}%; height:100%; background:${isRoRo ? 'linear-gradient(90deg, #0284c7, var(--blu))' : 'var(--gold)'}; border-radius:4px; transition:width 1s linear;"></div>
        </div>
        
        <div style="font-size:10.5px; color:var(--mu); margin-top:12px; line-height:1.4;">
          ${isRoRo 
            ? 'Ocean car-carrier vessel is navigating international deepwater sea lanes. Upon arrival, unit will complete customs discharge and dock at destination terminal.' 
            : 'Professional merchandise transport is currently repositioning this unit from the manufacturer regional distribution hub to your local terminal.'}
        </div>

        <div style="margin-top:14px;">
          <button data-act="expedite-delivery" data-id="${t.id}" style="width:100%; padding:10px; background:var(--gold); color:#0b1120; border:none; border-radius:8px; font-weight:900; font-size:11px; font-family:var(--font-mono); cursor:pointer; text-transform:uppercase;">
            ⚡ EXPEDITE DELIVERY VIA AIR FREIGHT CHARTER ($${Math.max(1500, Math.ceil(remaining / 60000) * 200).toLocaleString()})
          </button>
        </div>
      </div>
    `;
  }

  const st = stats(S, t);
  const isEv = isElectricTruckModel(m);
  const isH2 = isHydrogenTruckModel(m);
  const drv = (S?.drivers || []).find((x: any) => x.id === t?.driverId);
  const pct = a ? Math.min(100, Math.max(0, (now - a.start) / Math.max(1, a.end - a.start) * 100)) : 0;
  const telem = getTruckTelematics(t, a, drv, now);
  
  const healthValues = Object.values(t.components).map((c: any) => c.health);
  const avgCond = Math.round(healthValues.reduce((sum: number, b: any) => sum + b, 0) / healthValues.length);
  const estimatedHours = Math.round(t.odometer / 58);
  const estimatedRangeKm = Math.round((t.fluids.fuel / (st.fuelConsumption || 32)) * 100);

  const getCompHealth = (id: string) => {
    const c = t.components[id as keyof typeof t.components];
    if (typeof c === 'number') return c;
    return c?.health ?? 100;
  };

  return `
    <div style="margin-top:12px; padding-top:12px; border-top:1px solid var(--line);">
      ${a ? renderConvoyStrip({
        truckId: t.id,
        from: a.from,
        to: a.to,
        km: a.km || 0,
        cargo: a.cargo || 'Commercial Freight',
        isFlash: Boolean(a.isFlash || a.kind === 'Flash'),
        isDeadhead: Boolean(a.kind === 'move' || a.stage === 'deadhead'),
        isEv,
        isH2,
        pct,
        start: a.start,
        end: a.end,
        now,
        speedKmh: telem.speedKmh,
        state: telem.state,
        stateLabel: telem.stateLabel,
        stateBadgeColor: telem.stateBadgeColor,
        phase: telem.phase,
        stopTimeRemainingMs: telem.stopTimeRemainingMs,
        stageEndsAt: a.stageEndsAt,
        driverName: drv?.name,
      }) : `
        <button class="btn alt" style="width:100%; margin-bottom:12px; padding:7px 10px; font-size:10.5px; font-weight:800; color:var(--blu); border-color:rgba(56,189,248,0.3); display:flex; align-items:center; justify-content:center; gap:6px;" data-act="open-telematics" data-id="${t.id}">
          <span>🛰️</span> Telematics &amp; Dashcam Diagnostics · ${telem.stateLabel}
        </button>
      `}

      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(85px, 1fr)); gap:4px; margin-bottom:12px;">
        ${cell('POWERTRAIN', m.engine.name, isEv ? 'BEV · Direct Drive' : `${m.engine.displacement}L · ${m.engine.cylinders === 8 ? 'V8' : 'I6'}`)}
        ${cell('POWER', `${m.engine.hp} HP`, isEv ? 'Peak Electric' : '@ 1,900 RPM')}
        ${cell('TORQUE', `${m.engine.torque} Nm`, `Peak Output`)}
        ${cell('GEARBOX', isEv ? 'Direct Drive' : (t.upgrades?.gearbox === '16spd_crawler' ? '16-Spd Crawler' : '12-Spd Auto'), isEv ? 'Single-Speed' : (t.upgrades?.gearbox === '16spd_crawler' ? 'Vocational' : 'Direct'))}
        ${cell('AXLE', t.upgrades?.axleRatio === 'heavy_diff_lock' ? '3.42:1 Lock' : '2.64:1 High', m.axle)}
        ${cell('RANGE', `~${estimatedRangeKm} km`, `Calculated`)}
        ${cell('ODO', `<span data-truck-odo="${t.id}">${Math.round(t.odometer).toLocaleString()} km</span>`, 'Total Dist')}
        ${cell('HOURS', `${estimatedHours} hrs`, `Cumulative`)}
        ${cell('CONSUMP', `${st.fuelConsumption.toFixed(1)} ${isEv ? 'kWh/100' : 'L/100'}`, `Avg Rate`)}
      </div>

      <div style="background:var(--bg); border:1px solid var(--line); padding:10px 12px; border-radius:8px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <span style="color:var(--gold); font-size:10.5px; font-weight:800; text-transform:uppercase; letter-spacing:0.5px;">SYSTEMS DIAGNOSTICS & COMPONENT HEALTH</span>
          <span style="font-size:10.5px; font-family:var(--font-mono); color:${avgCond < 85 ? 'var(--gold)' : 'var(--mu)'};">AVG HEALTH: ${avgCond}%</span>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
          <div>
            ${bar('ENGINE / BLOCK', getCompHealth('engine'), getCompHealth('engine') < 70 ? 'var(--red)' : 'var(--grn)', `${getCompHealth('engine')}%`)}
            ${bar('TRANSMISSION', getCompHealth('transmission'), getCompHealth('transmission') < 75 ? 'var(--red)' : 'var(--grn)', `${getCompHealth('transmission')}%`)}
            ${bar('BRAKE SYSTEM', getCompHealth('brakes'), getCompHealth('brakes') < 60 ? 'var(--red)' : 'var(--grn)', `${getCompHealth('brakes')}%`, getCompHealth('brakes') < 60)}
          </div>
          <div>
            ${bar('TIRE TREAD', getCompHealth('tires'), getCompHealth('tires') < 40 ? 'var(--red)' : 'var(--grn)', `${getCompHealth('tires')}%`, getCompHealth('tires') < 40)}
            ${bar('SUSPENSION', getCompHealth('suspension'), getCompHealth('suspension') < 80 ? 'var(--red)' : 'var(--grn)', `${getCompHealth('suspension')}%`)}
            ${isEv ? bar('HV BATTERY / BMS', getCompHealth('engine'), getCompHealth('engine') < 70 ? 'var(--red)' : 'var(--grn)', `${getCompHealth('engine')}%`) : bar('EXHAUST / DPF', getCompHealth('exhaust'), getCompHealth('exhaust') < 70 ? 'var(--red)' : 'var(--grn)', `${getCompHealth('exhaust')}%`)}
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderTruckCard(S: GameState, t: Truck, viewState: TruckCardViewState): string {
  const m = TRUCK_MODELS[t.modelId] || TRUCK_MODELS['scania_s730'];
  const a = S.active.find((x: any) => x.truck === t.id);
  const assignedDriver = t.driverId ? (S.drivers || []).find((d: any) => d.id === t.driverId) : null;
  const now = Date.now();
  const open = viewState.openId === t.id;
  const busy = !!a || t.status === 'delivering';

  const getCompHealth = (id: string) => {
    const c = t.components[id as keyof typeof t.components];
    if (typeof c === 'number') return c;
    return (c as any)?.health ?? 100;
  };

  const isEv = isElectricTruckModel(m);
  const isH2 = isHydrogenTruckModel(m);
  const energyCap = isEv ? getEvBatteryCapacityKwh(m) : m.tankSize;
  const energyPct = energyCap > 0 ? Math.min(100, Math.max(0, Math.round((t.fluids.fuel / energyCap) * 100))) : 100;
  const checkParts = isEv
    ? ['engine', 'transmission', 'brakes', 'tires', 'suspension']
    : ['engine', 'transmission', 'brakes', 'tires', 'suspension', 'exhaust'];
  const avgHealth = Math.round(checkParts.reduce((s, k) => s + getCompHealth(k), 0) / checkParts.length);
  const needsService = checkParts.some(k => getCompHealth(k) < 75) || energyPct < 25;

  const powerTypeBadge = isEv
    ? `<span style="font-size:10px; font-weight:900; color:#38bdf8; background:rgba(56,189,248,0.12); border:1px solid rgba(56,189,248,0.3); padding:1px 6px; border-radius:999px; font-family:var(--font-mono);">⚡ EV</span>`
    : isH2
      ? `<span style="font-size:10px; font-weight:900; color:#22d3ee; background:rgba(34,211,238,0.12); border:1px solid rgba(34,211,238,0.3); padding:1px 6px; border-radius:999px; font-family:var(--font-mono);">💧 H₂</span>`
      : `<span style="font-size:10px; font-weight:900; color:#f59e0b; background:rgba(245,158,11,0.1); border:1px solid rgba(245,158,11,0.25); padding:1px 6px; border-radius:999px; font-family:var(--font-mono);">⛽ DIESEL</span>`;

  const statusPill = t.status === 'delivering'
    ? `<span style="font-size:10px; font-weight:900; color:#38bdf8; background:rgba(56,189,248,0.12); border:1px solid rgba(56,189,248,0.3); padding:2px 8px; border-radius:999px; font-family:var(--font-mono);">TRANSIT</span>`
    : a
      ? `<span style="font-size:10px; font-weight:900; color:#ffd700; background:rgba(255,215,0,0.12); border:1px solid rgba(255,215,0,0.3); padding:2px 8px; border-radius:999px; font-family:var(--font-mono);">ON ROAD</span>`
      : `<span style="font-size:10px; font-weight:900; color:#10b981; background:rgba(16,185,129,0.12); border:1px solid rgba(16,185,129,0.3); padding:2px 8px; border-radius:999px; font-family:var(--font-mono);">READY</span>`;

  const summaryProgress = a ? Math.min(100, Math.max(0, ((now - a.start) / Math.max(1, a.end - a.start)) * 100)) : 0;

  return `
    <div class="card" style="margin-bottom:10px; padding:12px 13px; border:1px solid ${open ? 'var(--gold)' : needsService ? 'rgba(245,158,11,0.42)' : 'var(--line)'}; background:linear-gradient(165deg, rgba(19,26,42,0.98), rgba(11,17,32,0.98));">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; cursor:pointer;" data-act="truck-toggle" data-id="${t.id}">
        <div style="display:flex; align-items:center; gap:11px; min-width:0; flex:1;">
          <div style="width:44px; height:44px; background:#090f1d; border:1px solid rgba(255,215,0,0.22); border-radius:10px; display:grid; place-items:center; flex-shrink:0;">
             ${getManufacturerLogoSvg(m.brand, 34, 22)}
          </div>
          <div style="min-width:0; flex:1;">
            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
              <span style="font-size:14px; font-weight:900; color:#f8fafc; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" data-act="rename-truck" data-id="${t.id}">${t.name || m.name}</span>
              <span style="font-size:10.5px; font-weight:900; color:var(--gold); font-family:var(--font-mono); background:rgba(245,158,11,0.12); padding:1px 6px; border-radius:4px; border:1px solid rgba(245,158,11,0.25);">${getTruckCode(t)}</span>
              ${powerTypeBadge}
            </div>
            <div style="font-size:10.5px; color:#94a3b8; font-family:var(--font-mono); margin-top:3px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
              ${t.regNo ? `<b style="color:#e2e8f0;">${t.regNo}</b>` : '<span style="color:#ef4444;">⚠️ UNREGISTERED</span>'} · ${t.loc} · ${m.axle} ${m.engine.hp}HP
            </div>
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:8px; flex-shrink:0;">
          ${statusPill}
          <div style="color:var(--mu); transform:rotate(${open ? '90deg' : '0deg'}); transition:transform 0.2s;">${ic('chev')}</div>
        </div>
      </div>

      <!-- Compact At-a-Glance Visual Bar (Fuel + Health + Driver / Live Convoy) -->
      <div style="margin-top:10px; padding-top:9px; border-top:1px solid rgba(148,163,184,0.12); display:grid; grid-template-columns:1fr 1fr auto; align-items:center; gap:10px;">
        <div>
          <div style="display:flex; justify-content:space-between; font-size:10px; font-family:var(--font-mono); color:#94a3b8; margin-bottom:3px;">
            <span>${isEv ? 'CHARGE' : isH2 ? 'H₂ TANK' : 'FUEL'}</span>
            <b style="color:${energyPct < 25 ? '#ef4444' : '#e2e8f0'};">${energyPct}%</b>
          </div>
          <div style="height:5px; background:rgba(255,255,255,0.08); border-radius:999px; overflow:hidden;">
            <div style="width:${energyPct}%; height:100%; background:${energyPct < 25 ? '#ef4444' : isEv ? '#38bdf8' : isH2 ? '#22d3ee' : '#ffd700'}; border-radius:999px;"></div>
          </div>
        </div>
        <div>
          <div style="display:flex; justify-content:space-between; font-size:10px; font-family:var(--font-mono); color:#94a3b8; margin-bottom:3px;">
            <span>HEALTH</span>
            <b style="color:${avgHealth < 70 ? '#f59e0b' : '#10b981'};">${avgHealth}%</b>
          </div>
          <div style="height:5px; background:rgba(255,255,255,0.08); border-radius:999px; overflow:hidden;">
            <div style="width:${avgHealth}%; height:100%; background:${avgHealth < 60 ? '#ef4444' : avgHealth < 80 ? '#f59e0b' : '#10b981'}; border-radius:999px;"></div>
          </div>
        </div>
        ${!open && !busy && t.driverId ? `
          <button class="btn gold" style="padding:6px 10px; min-height:30px; font-size:10.5px; font-weight:900; border-radius:8px; white-space:nowrap;" data-act="dispatch" data-id="${t.id}">
            Dispatch →
          </button>
        ` : `
          <span style="font-size:10.5px; font-family:var(--font-mono); color:${assignedDriver ? '#e2e8f0' : '#f59e0b'}; font-weight:700; white-space:nowrap;">
            ${a ? `⏳ <span data-eta="${a.end}">${dur(Math.max(0, a.end - now))}</span>` : assignedDriver ? `👤 ${assignedDriver.name.split(' ')[0]}` : 'No Driver'}
          </span>
        `}
      </div>
      ${!open && a ? `
        <div style="margin-top:7px; display:flex; align-items:center; gap:8px; font-size:10px; font-family:var(--font-mono); color:#94a3b8;">
          <span style="color:#cbd5e1; white-space:nowrap;">${a.from}</span>
          <div style="flex:1; height:4px; background:rgba(255,255,255,0.08); border-radius:999px; overflow:hidden;">
            <div style="width:${summaryProgress}%; height:100%; background:linear-gradient(90deg,#0284c7,#38bdf8);"></div>
          </div>
          <span style="color:#ffd700; white-space:nowrap;">${a.to}</span>
        </div>
      ` : ''}

      ${open ? `
        <div style="margin-top:14px; background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:10px; position:relative; min-height:80px; display:flex; align-items:center; justify-content:center;">
          ${getTruckSilhouetteSvg(m, 'var(--gold)', m.axle, t.trailer, t.color, t.status === 'busy')}
        </div>

        <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:6px; margin-top:12px;">
          <button class="btn ${viewState.panel === 'driver' ? 'gold' : 'alt'}" style="padding:8px 4px; font-size:10.5px; font-weight:800; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" data-act="panel" data-kind="driver" title="${assignedDriver ? assignedDriver.name : 'Assign Driver'}">
            ${ic('user')} ${assignedDriver ? assignedDriver.name : 'DRIVER'}
          </button>
          <button class="btn alt" style="padding:8px 4px; font-size:10.5px; font-weight:800;" data-act="open-hitch-modal" data-id="${t.id}" ${busy ? 'disabled' : ''}>
            🔗 HITCH
          </button>
          <button class="btn ${viewState.panel === 'move' ? 'gold' : 'alt'}" style="padding:8px 4px; font-size:10.5px; font-weight:800;" data-act="panel" data-kind="move" ${busy ? 'disabled' : ''}>
            📍 MOVE
          </button>
          <button class="btn gold" style="padding:8px 4px; font-size:10.5px; font-weight:900;" data-act="dispatch" data-id="${t.id}" ${busy || !t.driverId ? 'disabled' : ''}>
            🚀 DISPATCH
          </button>
        </div>

        ${panelHtml(S, t, busy, viewState.panel)}
        ${body(S, t, m, a, now)}

        <div style="margin-top:14px; border-top:1px solid rgba(239,68,68,0.1); padding-top:10px; display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:6px;">
          <div style="display:flex; gap:6px;">
            <button class="btn alt" style="padding:6px 10px; font-size:10.5px; font-weight:800; color:var(--gold); border-color:rgba(245,158,11,0.35);" data-act="repair" data-id="${t.id}" ${busy ? 'disabled' : ''}>
              🔧 REPAIR
            </button>
            <button class="btn alt" style="padding:6px 10px; font-size:10.5px; font-weight:800; color:var(--blu); border-color:rgba(56,189,248,0.35);" data-act="upgrade-truck" data-id="${t.id}" ${busy ? 'disabled' : ''}>
              ⚡ UPGRADE
            </button>
          </div>
          <button class="btn" style="padding:6px 12px; font-size:10.5px; font-weight:900; color:#ef4444; background:rgba(239,68,68,0.1); border:1px solid rgba(239,68,68,0.2);" data-act="sell-truck" data-id="${t.id}" ${busy ? 'disabled' : ''}>
            LIQUIDATE VEHICLE ASSET (SELL)
          </button>
        </div>
      ` : ''}
    </div>
  `;
}
