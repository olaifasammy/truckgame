import { ic } from '../core/icons';
import { action, fmt, dur } from '../core/ui';
import { refresh, get as getState } from '../core/store';
import { TRUCK_MODELS } from '../domain/trucks/trucks.data';
import { getEvBatteryCapacityKwh, isElectricTruckModel } from '../domain/trucks/ev-charging';
import { getTruckTelematics, getDrivingStateBadge } from '../domain/trucks/trucks.telematics';

action('set-truck-cruise-speed', d => {
  const truckId = +(d as any).truckId;
  const speed = +(d as any).speed;
  const S = getState();
  const truck = (S.fleet || []).find((t: any) => t.id === truckId);
  if (truck) {
    truck.targetSpeed = speed;
    const activeJob = (S.active || []).find((a: any) => a.truck === truckId);
    if (activeJob) {
      activeJob.targetSpeed = speed;
    }
    refresh();
  }
});

export let activeTelematicsTruckId: number | null = null;
let telematicsInterval: any = null;

export function openTelematicsModal(truckId: number) {
  activeTelematicsTruckId = truckId;
  if (telematicsInterval) clearInterval(telematicsInterval);
  telematicsInterval = setInterval(() => {
    if (activeTelematicsTruckId !== null) {
      refresh();
    } else {
      clearInterval(telematicsInterval);
      telematicsInterval = null;
    }
  }, 750);
  refresh();
}

export function closeTelematicsModal() {
  activeTelematicsTruckId = null;
  if (telematicsInterval) {
    clearInterval(telematicsInterval);
    telematicsInterval = null;
  }
  refresh();
}

action('open-telematics', d => openTelematicsModal(+(d as any).id));
action('close-telematics', () => closeTelematicsModal());

export function renderTelematicsOverlay(S: any): string {
  if (activeTelematicsTruckId === null || !S) return '';

  const t = (S.fleet || []).find((x: any) => x.id === activeTelematicsTruckId);
  const a = (S.active || []).find((act: any) => act.truck === activeTelematicsTruckId);
  if (!t) return '';
  const truck = t;

  const m = TRUCK_MODELS[t.modelId] || TRUCK_MODELS['scania_s730'];
  const drv = (S.drivers || []).find((d: any) => d.id === t.driverId);
  const now = Date.now();

  // Retrieve comprehensive dynamic telematics snapshot
  const telem = getTruckTelematics(t, a, drv, now);

  const isEv = isElectricTruckModel(m);
  const tankCap = isEv ? getEvBatteryCapacityKwh(m) : (m.tankSize || 800);
  const tankLiters = Math.max(0, Math.min(tankCap, t.fluids?.fuel ?? tankCap));
  const fuelPct = telem.fuelPct ?? Math.round((tankLiters / tankCap) * 1000) / 10;
  const fuelColor = fuelPct <= 15 ? '#ef4444' : fuelPct <= 35 ? '#f59e0b' : 'var(--grn)';
  const estRangeKm = (telem.fuelBurnUnit === 'L/100km' || telem.fuelBurnUnit === 'kWh/100km') && telem.fuelBurnRate > 0
    ? Math.round((tankLiters / telem.fuelBurnRate) * 100)
    : Math.round((tankLiters / (isEv ? 125 : (m.stats?.fuelConsumption || 32))) * 100);

  const weather = a?.env?.weather || 'clear';
  const ambientTemp = a?.env?.temp || 22;

  // Compute road dash animation speed based on dynamic vehicle speed
  const animDur = telem.isMoving
    ? Math.max(0.2, ((125 - telem.speedKmh) / 100)).toFixed(2)
    : '0';

  return `
    <div style="position:fixed; inset:0; background:rgba(3,7,18,0.92); z-index:2000; display:flex; align-items:center; justify-content:center; padding:12px; backdrop-filter:blur(6px);">
      <div style="background:var(--bg); border:1px solid var(--gold); border-radius:14px; width:100%; max-width:620px; max-height:92vh; overflow-y:auto; padding:18px; box-shadow:0 24px 60px rgba(0,0,0,0.85); position:relative;">
        
        <!-- Header -->
        <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:12px; border-bottom:1px solid var(--line); padding-bottom:10px;">
          <div>
            <div style="display:flex; align-items:center; gap:8px;">
              <div style="font-size:10.5px; font-weight:900; color:var(--gold); letter-spacing:1px; text-transform:uppercase;">
                LIVE FLEET · GPS FEED
              </div>
              
            </div>
            <div style="font-size:16px; font-weight:900; color:var(--tx); margin-top:3px;">
              ${t.name} <span style="font-size:11px; color:var(--mu); font-family:var(--font-mono);">[${m.brand} ${m.name}]</span>
            </div>
            <div style="font-size:10px; color:var(--mu); margin-top:2px;">
              Operator: <b style="color:var(--tx);">${drv ? drv.name : 'Unassigned'}</b> · Skill ${drv ? '★'.repeat(drv.skill) : 'N/A'} · HOS: <b style="color:var(--gold);">${drv ? (drv.hosHours || 0).toFixed(1) : '0'}/11.0 hrs</b>
            </div>
          </div>
          <button style="background:none; border:none; color:var(--mu); font-size:20px; cursor:pointer; padding:4px;" data-act="close-telematics">✕</button>
        </div>

        <!-- Simulated Road Dashcam Cockpit HUD -->
        <div style="position:relative; width:100%; height:200px; background:linear-gradient(180deg, #091224 0%, #17243c 55%, var(--line) 56%, #0f172a 100%); border-radius:10px; overflow:hidden; border:1px solid var(--line); margin-bottom:10px; box-shadow:inset 0 0 40px rgba(0,0,0,0.8);">
          
          <!-- Top HUD Header Status Strip -->
          <div style="position:absolute; top:0; left:0; right:0; padding:6px 10px; background:linear-gradient(180deg, rgba(5,10,25,0.92) 0%, rgba(5,10,25,0.6) 80%, transparent 100%); z-index:10; display:flex; justify-content:space-between; align-items:center; font-family:var(--font-mono); font-size:10.5px;">
            <div style="display:flex; align-items:center; gap:8px; color:rgba(255,255,255,0.85); min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
              <span style="color:var(--gold); font-weight:800;"> ${weather.toUpperCase()}</span>
              <span>·</span>
              <span>${ambientTemp}°C</span>
              <span>·</span>
              <span style="color:var(--blu); font-weight:800;">📍 ${t.status === 'delivering' ? 'FACTORY' : t.loc} → ${a ? a.to : (t.status === 'delivering' ? t.loc : 'DEPOT')}</span>
            </div> <br/>
            <div style="display:flex; align-items:right; gap:6px;">
              <span style="color:${telem.stateBadgeColor}; font-weight:900; font-size:10.5px;">${telem.stateIcon} ${telem.state.toUpperCase()}</span>
              <div style="color:var(--grn); font-weight:800; font-size:10.5px; flex-shrink:0; background:rgba(16,185,129,0.15); border:1px solid rgba(16,185,129,0.4); padding:2px 4px; border-radius:4px;">
              ● 4G LTE
              </div>
            </div>
          </div>

          <!-- Dynamic Driving State Overlay Badges on Dashcam -->
          ${telem.state === 'braking' || telem.retarderActive ? `
            <div style="position:absolute; top:32px; left:10px; z-index:10; font-size:10.5px; color:#ef4444; font-weight:900; background:rgba(239,68,68,0.2); border:1px solid #ef4444; padding:3px 8px; border-radius:4px; font-family:var(--font-mono); backdrop-filter:blur(4px); box-shadow:0 0 10px rgba(239,68,68,0.3);">
              🛑 JAKE ENGINE BRAKE / RETARDER ACTIVE (-${telem.brakePct}% TORQUE)
            </div>
          ` : telem.state === 'speeding' ? `
            <div style="position:absolute; top:32px; left:10px; z-index:10; font-size:10.5px; color:#facc15; font-weight:900; background:rgba(234,179,8,0.2); border:1px solid #facc15; padding:3px 8px; border-radius:4px; font-family:var(--font-mono); backdrop-filter:blur(4px);">
              ⚡ PASSING LANE OVERTAKE (${telem.speedKmh} KM/H)
            </div>
          ` : telem.state === 'slow_down' ? `
            <div style="position:absolute; top:32px; left:10px; z-index:10; font-size:10.5px; color:#fb923c; font-weight:900; background:rgba(249,115,22,0.2); border:1px solid #fb923c; padding:3px 8px; border-radius:4px; font-family:var(--font-mono); backdrop-filter:blur(4px);">
              ⚠️ TRAFFIC SLOWDOWN / CURVATURE ADVISORY
            </div>
          ` : telem.state === 'resting' ? `
            <div style="position:absolute; top:32px; left:10px; z-index:10; font-size:10.5px; color:#c084fc; font-weight:900; background:rgba(168,85,247,0.2); border:1px solid #c084fc; padding:3px 8px; border-radius:4px; font-family:var(--font-mono); backdrop-filter:blur(4px);">
              ☕ MOTORWAY TRAVEL PLAZA · SLEEPER BERTH LOGGED
            </div>
          ` : telem.state === 'refueling' ? `
            <div style="position:absolute; top:32px; left:10px; z-index:10; font-size:10.5px; color:${isEv ? 'var(--blu)' : '#fde047'}; font-weight:900; background:${isEv ? 'rgba(56,189,248,0.2)' : 'rgba(234,179,8,0.2)'}; border:1px solid ${isEv ? 'var(--blu)' : '#fde047'}; padding:3px 8px; border-radius:4px; font-family:var(--font-mono); backdrop-filter:blur(4px);">
              ${isEv ? '⚡ MCS CHARGING PLAZA · MEGAWATT COUPLER CONNECTED' : '⛽ DIESEL BUNKERING CANOPY · REFUELING NOZZLE CONNECTED'}
            </div>
          ` : telem.state === 'loading' ? `
            <div style="position:absolute; top:32px; left:10px; z-index:10; font-size:10.5px; color:var(--blu); font-weight:900; background:rgba(56,189,248,0.2); border:1px solid var(--blu); padding:3px 8px; border-radius:4px; font-family:var(--font-mono); backdrop-filter:blur(4px);">
              📦 SHIPPERS DISTRIBUTION DOCK · LOADING BAY MANIFEST
            </div>
          ` : telem.state === 'unloading' ? `
            <div style="position:absolute; top:32px; left:10px; z-index:10; font-size:10.5px; color:var(--blu); font-weight:900; background:rgba(56,189,248,0.2); border:1px solid var(--blu); padding:3px 8px; border-radius:4px; font-family:var(--font-mono); backdrop-filter:blur(4px);">
              🏁 CONSIGNEE RECEIVING DOCK · PALLET UNLOADING
            </div>
          ` : ''}

          <!-- Weather Advisory Banner Strip (Below Header) -->
          ${weather === 'rain' ? `
            <div style="position:absolute; top:32px; right:10px; z-index:10; font-size:10.5px; color:var(--blu); font-weight:800; background:var(--bg); border:1px solid rgba(56,189,248,0.4); padding:3px 8px; border-radius:4px; font-family:var(--font-mono); backdrop-filter:blur(4px);">
              🌧️ WIPERS ACTIVE
            </div>
          ` : ''}
          ${weather === 'snow' ? `
            <div style="position:absolute; top:32px; right:10px; z-index:10; font-size:10.5px; color:var(--tx); font-weight:800; background:var(--bg); border:1px solid rgba(226,232,240,0.4); padding:3px 8px; border-radius:4px; font-family:var(--font-mono); backdrop-filter:blur(4px);">
              ❄️ TRACTION ADVISORY: WINTER ROADS
            </div>
          ` : ''}
          ${weather === 'heatwave' ? `
            <div style="position:absolute; top:32px; right:10px; z-index:10; font-size:10.5px; color:#f97316; font-weight:800; background:var(--bg); border:1px solid rgba(249,115,22,0.4); padding:3px 8px; border-radius:4px; font-family:var(--font-mono); backdrop-filter:blur(4px);">
              ☀️ DESERT HEATWAVE: MONITOR COOLANT
            </div>
          ` : ''}

          <!-- Animated Perspective Road Canvas (CSS illusion) -->
          <svg style="position:absolute; inset:0; width:100%; height:100%; pointer-events:none;" preserveAspectRatio="none" viewBox="0 0 400 200">
            <!-- Horizon mountains -->
            <polygon points="0,110 70,90 140,110 230,85 320,110 400,95 400,111 0,111" fill="#0f192d" opacity="0.6"/>
            <!-- Road Asphalt -->
            <polygon points="175,111 225,111 380,200 20,200" fill="#1b2434"/>
            <!-- Shoulder lines -->
            <line x1="175" y1="111" x2="20" y2="200" stroke="#fbbf24" stroke-width="2" opacity="0.8"/>
            <line x1="225" y1="111" x2="380" y2="200" stroke="#fbbf24" stroke-width="2" opacity="0.8"/>
            <!-- Animated Center dashed lane marker (speed-adaptive) -->
            <line x1="200" y1="111" x2="200" y2="200" stroke="#ffffff" stroke-dasharray="14 10" stroke-width="2.5" opacity="0.85">
              ${telem.isMoving ? `<animate attributeName="stroke-dashoffset" values="0;24" dur="${animDur}s" repeatCount="indefinite" />` : ''}
            </line>
          </svg>

          <!-- Braking Red Aura Glow Overlay -->
          ${telem.state === 'braking' || telem.retarderActive ? `
            <div style="position:absolute; inset:0; pointer-events:none; background:radial-gradient(circle at 50% 90%, rgba(239,68,68,0.3) 0%, transparent 65%);"></div>
          ` : ''}

          <!-- Rain overlay effect if raining -->
          ${weather === 'rain' ? `
            <div style="position:absolute; inset:0; pointer-events:none; background:repeating-linear-gradient(115deg, var(--line) 0, var(--line) 2px, transparent 2px, transparent 8px); opacity:0.8;"></div>
          ` : ''}

          <!-- Windshield HUD Overlay Gauge Cluster (Bottom) -->
          <div style="position:absolute; bottom:8px; left:8px; right:8px; z-index:10; display:flex; gap:8px;">
            <div style="flex:1.2; background:rgba(5,10,25,0.88); border:1px solid ${telem.stateBadgeColor}80; border-radius:6px; padding:5px 8px; backdrop-filter:blur(4px);">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <span style="font-size:10.5px; color:${telem.stateBadgeColor}; font-weight:800; text-transform:uppercase;">${telem.state.replace('_', ' ')} SPEED</span>
                <span style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono);">TGT: ${telem.targetSpeedKmh}</span>
              </div>
              <div style="font-size:19px; font-weight:900; color:#fff; font-family:var(--font-mono); line-height:1.1; margin-top:1px;">
                ${telem.speedKmh} <span style="font-size:10.5px; color:var(--mu); font-weight:normal;">km/h</span>
              </div>
              <!-- Throttle / Brake mini bars -->
              <div style="display:flex; gap:4px; margin-top:3px; height:3px; background:var(--s2); border-radius:2px; overflow:hidden;">
                <div style="width:${telem.throttlePct}%; height:100%; background:var(--grn); border-radius:2px;"></div>
                <div style="width:${telem.brakePct}%; height:100%; background:#ef4444; border-radius:2px;"></div>
              </div>
            </div>
            
            <div style="flex:1; background:rgba(5,10,25,0.88); border:1px solid var(--line); border-radius:6px; padding:5px 8px; backdrop-filter:blur(4px);">
              <div style="font-size:10.5px; color:var(--mu); font-weight:800; text-transform:uppercase;">ENGINE RPM</div>
              <div style="font-size:16px; font-weight:900; color:var(--blu); font-family:var(--font-mono); line-height:1.1; margin-top:1px;">
                ${telem.engineRpm} <span style="font-size:10.5px; color:var(--mu); font-weight:normal;">RPM</span>
              </div>
              <div style="font-size:10.5px; color:${telem.engineRpm > 1700 ? '#f59e0b' : telem.engineRpm > 1150 ? 'var(--grn)' : 'var(--mu)'}; font-family:var(--font-mono); margin-top:2px;">
                ${telem.engineRpm > 1700 ? '● PEAK POWER' : telem.engineRpm > 1150 ? '● ECO GREEN BAND' : telem.engineRpm === 0 ? '● ENGINE CUT' : '● IDLE 650'}
              </div>
            </div>

            <div style="flex:1; background:rgba(5,10,25,0.88); border:1px solid var(--line); border-radius:6px; padding:5px 8px; backdrop-filter:blur(4px);">
              <div style="font-size:10.5px; color:var(--mu); font-weight:800; text-transform:uppercase;">DRIVELINE GEAR</div>
              <div style="font-size:15px; font-weight:900; color:var(--tx); font-family:var(--font-mono); line-height:1.1; margin-top:1px;">
                ${telem.currentGear}
              </div>
              <div style="font-size:10.5px; color:${telem.retarderActive ? '#ef4444' : telem.throttlePct > 80 ? 'var(--gold)' : 'var(--mu)'}; font-family:var(--font-mono); margin-top:2px;">
                ${telem.retarderActive ? 'JAKE RETARDER ON' : telem.throttlePct > 80 ? 'HIGH TORQUE' : telem.brakePct > 0 ? 'SERVICE BRAKE' : 'OVERDRIVE ECO'}
              </div>
            </div>
          </div>
        </div>

        <!-- Compact Cruise Control -->
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:6px 12px; margin-bottom:12px; display:flex; align-items:center; justify-content:space-between;">
          <div style="font-size:10.5px; color:var(--mu); font-weight:800; text-transform:uppercase; letter-spacing:0.4px;">
            CRUISE TARGET: <span style="color:var(--gold); font-family:var(--font-mono);">${truck.targetSpeed || telem.speedKmh || 85} KM/H</span>
          </div>
          <div style="display:flex; gap:4px;">
            ${[60, 80, 100, 120].map(s => `
              <button class="btn btn-xs ${ (truck.targetSpeed || 85) === s ? 'btn-primary' : 'btn-outline' }" 
                      style="font-weight:900; font-family:var(--font-mono); padding:3px 8px; font-size:10.5px;"
                      data-act="set-truck-cruise-speed" data-truck-id="${truck.id}" data-speed="${s}">
                ${s}
              </button>
            `).join('')}
          </div>
        </div>

        <!-- Real-Time Driving State Narrative Strip -->
        <div style="background:var(--bg); border:1px solid var(--line); border-left:3px solid ${telem.stateBadgeColor}; border-radius:8px; padding:9px 12px; margin-bottom:12px; display:flex; align-items:center; justify-content:space-between; gap:10px;">
          <div style="display:flex; align-items:center; gap:8px; min-width:0;">
            <span style="font-size:18px; flex-shrink:0;">${telem.stateIcon}</span>
            <div style="min-width:0;">
              <div style="font-size:11px; font-weight:900; color:${telem.stateBadgeColor}; text-transform:uppercase; letter-spacing:0.3px;">
                ${telem.stateLabel}
              </div>
              <div style="font-size:10px; color:var(--tx); opacity:0.85; margin-top:1px; line-height:1.3;">
                ${telem.stateDescription}
              </div>
            </div>
          </div>
          <div style="text-align:right; flex-shrink:0; font-family:var(--font-mono); font-size:10.5px; color:var(--mu);">
            <div>Grade: <b style="color:var(--tx);">${telem.gradientPct >= 0 ? '+' : ''}${telem.gradientPct}%</b></div>
            <div style="color:${telem.roadSurface.includes('Ice') ? '#e2e8f0' : telem.roadSurface.includes('Wet') ? 'var(--blu)' : 'var(--gold)'};">${telem.roadSurface}</div>
          </div>
        </div>

        <!-- Live Fuel / Battery Gauge -->
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:10px 12px; margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <div style="display:flex; align-items:center; gap:6px;">
              <span style="font-size:12px;">${isEv ? '⚡' : '⛽'}</span>
              <span style="font-size:10.5px; color:var(--mu); font-weight:800; text-transform:uppercase; letter-spacing:0.4px;">${isEv ? 'LIVE HV BATTERY PACK' : 'LIVE FUEL TANK GAUGE'}</span>
              ${telem.state === 'refueling' ? `<span style="font-size:10.5px; font-weight:900; color:${isEv ? 'var(--blu)' : '#fbbf24'}; background:${isEv ? 'rgba(56,189,248,0.15)' : 'rgba(234,179,8,0.15)'}; border:1px solid ${isEv ? 'rgba(56,189,248,0.35)' : 'rgba(234,179,8,0.35)'}; padding:1px 6px; border-radius:4px;">${isEv ? 'CHARGING' : 'REFUELING'}</span>` : ''}
            </div>
            <div style="font-family:var(--font-mono); font-size:11px; font-weight:900; color:${fuelColor};">
              ${fuelPct.toFixed(1)}% <span style="font-size:10.5px; color:var(--mu); font-weight:700;">(${Math.round(tankLiters).toLocaleString()} / ${tankCap.toLocaleString()} ${isEv ? 'kWh' : 'L'} · ~${estRangeKm.toLocaleString()} km)</span>
            </div>
          </div>
          <div style="position:relative; height:10px; background:var(--bg); border:1px solid var(--line); border-radius:5px; overflow:hidden;">
            <div style="width:${Math.max(0, Math.min(100, fuelPct))}%; height:100%; background:${fuelColor}; border-radius:4px; transition:width 0.3s ease;"></div>
            <div style="position:absolute; left:25%; top:0; bottom:0; width:1px; background:var(--s2);"></div>
            <div style="position:absolute; left:50%; top:0; bottom:0; width:1px; background:var(--line);"></div>
            <div style="position:absolute; left:75%; top:0; bottom:0; width:1px; background:var(--s2);"></div>
          </div>
          <div style="display:flex; justify-content:space-between; font-size:10.5px; color:var(--mu); font-family:var(--font-mono); margin-top:3px;">
            <span>E</span>
            <span>1/4</span>
            <span>1/2</span>
            <span>3/4</span>
            <span>F</span>
          </div>
        </div>

        <!-- Telemetry Sensors Data Grid -->
        <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; margin-bottom:12px;">
          <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:8px 10px;">
            <div style="font-size:10.5px; color:var(--mu); font-weight:800; text-transform:uppercase;">${isEv ? 'ENERGY DRAW RATE' : 'INSTANTANEOUS FUEL BURN'}</div>
            <div style="font-size:14px; font-weight:900; color:var(--gold); font-family:var(--font-mono); margin-top:2px;">
              ${telem.fuelBurnRate} <span style="font-size:10.5px; color:var(--mu);">${telem.fuelBurnUnit}</span>
            </div>
          </div>
          <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:8px 10px;">
            <div style="font-size:10.5px; color:var(--mu); font-weight:800; text-transform:uppercase;">${isEv ? 'EMISSIONS / DEF' : 'ADBLUE / DEF LEVEL'}</div>
            <div style="font-size:14px; font-weight:900; color:var(--blu); font-family:var(--font-mono); margin-top:2px;">
              ${isEv ? 'ZERO <span style="font-size:10.5px; color:var(--mu);">BEV</span>' : `${t.fluids.adBlue ?? 100}% <span style="font-size:10.5px; color:var(--mu);">DEF</span>`}
            </div>
          </div>
          <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:8px 10px;">
            <div style="font-size:10.5px; color:var(--mu); font-weight:800; text-transform:uppercase;">${isEv ? 'BATTERY THERMAL LOOP' : 'COOLANT TEMPERATURE'}</div>
            <div style="font-size:14px; font-weight:900; color:${telem.coolantTempC > 92 ? '#f97316' : 'var(--grn)'}; font-family:var(--font-mono); margin-top:2px;">
              ${isEv ? Math.max(24, Math.round(28 + telem.throttlePct * 0.14)) : telem.coolantTempC}°C <span style="font-size:10.5px; color:var(--mu);">Thermal</span>
            </div>
          </div>
          <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:8px 10px;">
            <div style="font-size:10.5px; color:var(--mu); font-weight:800; text-transform:uppercase;">${isEv ? 'E-MOTOR TORQUE LOAD' : 'TURBO MANIFOLD BOOST'}</div>
            <div style="font-size:14px; font-weight:900; color:var(--tx); font-family:var(--font-mono); margin-top:2px;">
              ${isEv ? `${telem.throttlePct} <span style="font-size:10.5px; color:var(--mu);">%</span>` : `${telem.turboBoostBar} <span style="font-size:10.5px; color:var(--mu);">bar</span>`}
            </div>
          </div>
          <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:8px 10px;">
            <div style="font-size:10.5px; color:var(--mu); font-weight:800; text-transform:uppercase;">FOUNDATION BRAKE TEMP</div>
            <div style="font-size:14px; font-weight:900; color:${telem.brakeTempC > 180 ? '#ef4444' : telem.brakeTempC > 120 ? '#f59e0b' : 'var(--tx)'}; font-family:var(--font-mono); margin-top:2px;">
              ${telem.brakeTempC}°C <span style="font-size:10.5px; color:var(--mu);">${telem.retarderActive ? (isEv ? 'REGEN' : 'RETARDER') : 'NORMAL'}</span>
            </div>
          </div>
          <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:8px 10px;">
            <div style="font-size:10.5px; color:var(--mu); font-weight:800; text-transform:uppercase;">${isEv ? 'HV PACK VOLTAGE' : 'OIL MANIFOLD PRESSURE'}</div>
            <div style="font-size:14px; font-weight:900; color:var(--tx); font-family:var(--font-mono); margin-top:2px;">
              ${isEv ? `${Math.round(680 + fuelPct * 1.4)} <span style="font-size:10.5px; color:var(--mu);">V</span>` : `${telem.oilPressureBar} <span style="font-size:10.5px; color:var(--mu);">bar</span>`}
            </div>
          </div>
        </div>

        <!-- Active Transit Consignment Details -->
        ${a ? `
          <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:10px 12px; margin-bottom:12px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <span style="font-size:10px; font-weight:800; color:var(--gold); text-transform:uppercase;">CONSIGNMENT: ${a.cargo}</span>
              <span style="font-size:10px; font-weight:800; color:var(--gold); font-family:var(--font-mono);">ETA: ${dur(telem.remainingMs)}</span>
            </div>
            <div style="font-size:11px; color:var(--tx); font-weight:700;">
              Route: ${a.from} → ${a.to} (${a.km} km) · Gross Payload: ${a.weight || 18} tonnes · Phase: <b style="color:var(--blu);">${telem.phase}</b>
            </div>
            <div style="margin-top:6px; height:6px; background:var(--s2); border-radius:3px; overflow:hidden;">
              <div style="width:${telem.pctCompleted}%; height:100%; background:var(--gold); border-radius:3px;"></div>
            </div>
            <div style="display:flex; justify-content:space-between; font-size:10.5px; color:var(--mu); font-family:var(--font-mono); margin-top:4px;">
              <span>DEPARTED: ${a.from}</span>
              <span>PROGRESS: ${telem.pctCompleted}% (${telem.distanceRemainingKm} km to go)</span>
              <span>DESTINATION: ${a.to}</span>
            </div>
          </div>
        ` : t.status === 'delivering' ? `
          <div style="background:var(--bg); border:1px solid var(--gold); border-radius:8px; padding:10px 12px; margin-bottom:12px;">
             <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <span style="font-size:10px; font-weight:800; color:var(--gold); text-transform:uppercase;">LOGISTICS DELIVERY MANIFEST</span>
              <span style="font-size:10px; font-weight:800; color:var(--gold); font-family:var(--font-mono);">ETA: ${dur(telem.remainingMs)}</span>
            </div>
            <div style="font-size:11px; color:var(--tx); font-weight:700;">
              Repositioning: FACTORY → ${t.loc} · Mode: <b style="color:var(--blu);">${telem.phase}</b>
            </div>
            <div style="margin-top:6px; height:6px; background:var(--s2); border-radius:3px; overflow:hidden;">
              <div style="width:${100 - (telem.remainingMs / (15 * 60 * 1000) * 100)}%; height:100%; background:var(--gold); border-radius:3px;"></div>
            </div>
            <div style="display:flex; justify-content:space-between; font-size:10.5px; color:var(--mu); font-family:var(--font-mono); margin-top:4px;">
              <span>SHIPPING POINT: FACTORY</span>
              <span>IN TRANSIT</span>
              <span>DESTINATION: ${t.loc} TERMINAL</span>
            </div>
          </div>
        ` : `
          <div style="background:var(--bg); border:1px dashed var(--line); border-radius:8px; padding:14px; text-align:center; color:var(--mu); font-size:11px; margin-bottom:12px;">
            Tractor is currently idle in <b>${t.loc}</b>. Air brakes set; pneumatic systems staged. Dispatch on a freight consignment to stream live telemetry.
          </div>
        `}

        <button class="btn alt" style="width:100%; padding:10px; font-weight:800; font-size:11px;" data-act="close-telematics">
          CLOSE TELEMATICS CONSOLE
        </button>
      </div>
    </div>
  `;
}
