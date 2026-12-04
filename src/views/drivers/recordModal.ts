import { getDriverRecordSummary, ensureDriverRecord } from '../../domain/drivers/drivers.record';
import { DriverIncidentEntry, DriverTripSummary } from '../../domain/drivers/drivers.types';

export function renderDriverRecordModal(driver: any, S: any): string {
  if (!driver) return '';
  ensureDriverRecord(driver);
  const summary = getDriverRecordSummary(driver);
  const stats = driver.stats || { tripsCompleted: 0, kmDriven: 0, earned: 0 };
  const incidents: DriverIncidentEntry[] = Array.isArray(driver.incidentLog) ? driver.incidentLog : [];
  const trips: DriverTripSummary[] = Array.isArray(driver.tripHistory) ? driver.tripHistory : [];

  const assignedTruck = driver.assignedTruckId
    ? (S?.fleet || []).find((t: any) => t.id === driver.assignedTruckId)
    : null;

  const tierColor =
    summary.tier === 'ELITE' ? '#10b981' :
    summary.tier === 'RELIABLE' ? 'var(--blu)' :
    summary.tier === 'WATCH' ? '#f59e0b' : '#ef4444';

  const formatTime = (ts: number) => {
    try {
      return new Date(ts).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch {
      return 'Recent';
    }
  };

  return `
    <div style="position:fixed; inset:0; background:var(--bg); backdrop-filter:blur(4px); z-index:999; display:flex; align-items:center; justify-content:center; padding:14px;">
      <div class="card" style="width:100%; max-width:440px; max-height:86vh; overflow-y:auto; padding:16px; border:1px solid var(--gold); background:var(--bg); border-radius:12px;">
        <!-- Header -->
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:12px; border-bottom:1px solid var(--line); padding-bottom:10px;">
          <div>
            <div style="font-size:10px; font-weight:800; color:var(--gold); text-transform:uppercase; letter-spacing:0.8px;">DRIVER PERSONNEL &amp; SAFETY DOSSIER</div>
            <div style="font-size:16px; font-weight:900; color:var(--tx); margin-top:2px;">${driver.name}</div>
            <div style="font-size:10px; color:var(--mu); margin-top:2px;">
              ${driver.region} · CDL ${driver.skill}★ · ${assignedTruck ? `Assigned: ${assignedTruck.name}` : 'Unassigned'}
            </div>
          </div>
          <button class="btn alt" style="padding:4px 9px; font-size:11px;" data-act="close-driver-record">✕</button>
        </div>

        <!-- Safety & Performance Score Banner -->
        <div style="display:flex; justify-content:space-between; align-items:center; background:var(--s1); border:1px solid ${tierColor}55; border-radius:10px; padding:12px; margin-bottom:12px;">
          <div>
            <div style="font-size:9px; color:var(--mu); font-weight:800; text-transform:uppercase;">SAFETY &amp; PERFORMANCE SCORE</div>
            <div style="display:flex; align-items:baseline; gap:8px; margin-top:2px;">
              <span style="font-size:24px; font-weight:900; color:${tierColor}; font-family:var(--font-mono);">${summary.score}</span>
              <span style="font-size:11px; color:var(--mu);">/ 100</span>
            </div>
          </div>
          <div style="text-align:right;">
            <span style="display:inline-block; font-size:10px; font-weight:900; color:#0a0f1d; background:${tierColor}; padding:3px 9px; border-radius:5px; letter-spacing:0.5px;">${summary.tier}</span>
            <div style="font-size:9px; color:var(--mu); margin-top:4px;">Clean Streak: <b style="color:var(--tx);">${summary.cleanStreak}</b> (Best: ${summary.bestStreak})</div>
          </div>
        </div>

        <!-- Key Telemetry Metrics -->
        <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; margin-bottom:14px;">
          <div style="background:var(--s1); border:1px solid var(--line); border-radius:8px; padding:8px; text-align:center;">
            <div style="font-size:8px; color:var(--mu); text-transform:uppercase;">PUNCTUALITY</div>
            <div style="font-size:13px; font-weight:900; color:${summary.onTimeRatePct >= 85 ? '#10b981' : '#f59e0b'}; margin-top:2px;">${summary.onTimeRatePct}%</div>
            <div style="font-size:8px; color:var(--mu); margin-top:1px;">${summary.earlyTrips} early · ${summary.lateTrips} late</div>
          </div>
          <div style="background:var(--s1); border:1px solid var(--line); border-radius:8px; padding:8px; text-align:center;">
            <div style="font-size:8px; color:var(--mu); text-transform:uppercase;">TRUCK CARE</div>
            <div style="font-size:13px; font-weight:900; color:${summary.avgTruckCarePct >= 80 ? 'var(--blu)' : '#f59e0b'}; margin-top:2px;">${summary.avgTruckCarePct}%</div>
          </div>
          <div style="background:var(--s1); border:1px solid var(--line); border-radius:8px; padding:8px; text-align:center;">
            <div style="font-size:8px; color:var(--mu); text-transform:uppercase;">FUEL AVG</div>
            <div style="font-size:13px; font-weight:900; color:var(--tx); margin-top:2px;">${summary.avgFuelLPer100km > 0 ? `${summary.avgFuelLPer100km}L` : '—'}</div>
          </div>
          <div style="background:var(--s1); border:1px solid var(--line); border-radius:8px; padding:8px; text-align:center;">
            <div style="font-size:8px; color:var(--mu); text-transform:uppercase;">ACCIDENTS</div>
            <div style="font-size:13px; font-weight:900; color:${summary.accidentsCount > 0 ? '#ef4444' : '#10b981'}; margin-top:2px;">${summary.accidentsCount}</div>
          </div>
          <div style="background:var(--s1); border:1px solid var(--line); border-radius:8px; padding:8px; text-align:center;">
            <div style="font-size:8px; color:var(--mu); text-transform:uppercase;">VIOLATIONS</div>
            <div style="font-size:13px; font-weight:900; color:${summary.incidentsCount > 0 ? '#f59e0b' : '#10b981'}; margin-top:2px;">${summary.incidentsCount}</div>
          </div>
          <div style="background:var(--s1); border:1px solid var(--line); border-radius:8px; padding:8px; text-align:center;">
            <div style="font-size:8px; color:var(--mu); text-transform:uppercase;">TOTAL DIST.</div>
            <div style="font-size:13px; font-weight:900; color:var(--tx); margin-top:2px;">${Math.round(stats.kmDriven || 0).toLocaleString()} km</div>
          </div>
        </div>

        <!-- Accidents & Violations Log -->
        <div style="font-size:10px; font-weight:800; color:var(--gold); text-transform:uppercase; letter-spacing:0.6px; margin-bottom:6px;">
          ACCIDENTS, OVERSPEEDING &amp; VIOLATIONS (${incidents.length})
        </div>
        ${incidents.length === 0 ? `
          <div style="background:var(--s1); border:1px solid rgba(16,185,129,0.25); border-radius:8px; padding:10px; font-size:11px; color:#10b981; margin-bottom:14px;">
            ✓ Clean driving record — zero accidents, speeding tickets, or HOS violations.
          </div>
        ` : `
          <div style="display:flex; flex-direction:column; gap:6px; margin-bottom:14px; max-height:170px; overflow-y:auto;">
            ${incidents.map(inc => {
              const sevColor = inc.severity === 'critical' ? '#ef4444' : inc.severity === 'major' ? '#f59e0b' : '#94a3b8';
              return `
                <div style="background:var(--s1); border:1px solid ${sevColor}44; border-left:3px solid ${sevColor}; border-radius:6px; padding:8px 10px;">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                    <span style="font-size:11px; font-weight:800; color:${sevColor};">${inc.title}</span>
                    <span style="font-size:8.5px; font-family:var(--font-mono); color:var(--mu);">${formatTime(inc.ts)}</span>
                  </div>
                  <div style="font-size:10px; color:var(--tx); margin-top:3px;">${inc.detail}</div>
                  <div style="font-size:9px; color:var(--mu); margin-top:3px; display:flex; justify-content:space-between;">
                    <span>${inc.truckName}${inc.route ? ` · ${inc.route}` : ''}</span>
                    ${inc.costUsd ? `<span style="color:#ef4444; font-weight:700;">-$${inc.costUsd.toLocaleString()}</span>` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}

        <!-- Recent Trip Telemetry -->
        <div style="font-size:10px; font-weight:800; color:var(--gold); text-transform:uppercase; letter-spacing:0.6px; margin-bottom:6px;">
          RECENT TRIP TELEMETRY (${trips.length})
        </div>
        ${trips.length === 0 ? `
          <div style="background:var(--s1); border:1px solid var(--line); border-radius:8px; padding:10px; font-size:11px; color:var(--mu);">
            No completed trips logged yet. Dispatch this driver to build their telemetry history.
          </div>
        ` : `
          <div style="display:flex; flex-direction:column; gap:6px; max-height:170px; overflow-y:auto;">
            ${trips.slice(0, 10).map(tr => `
              <div style="background:var(--s1); border:1px solid var(--line); border-radius:6px; padding:8px 10px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                  <span style="font-size:11px; font-weight:800; color:var(--tx);">${tr.route}</span>
                  <span style="font-size:8.5px; font-weight:800; padding:1px 6px; border-radius:4px; background:${tr.hadIncident ? 'rgba(239,68,68,0.15)' : tr.onTime ? 'rgba(16,185,129,0.15)' : 'rgba(245,158,11,0.15)'}; color:${tr.hadIncident ? '#ef4444' : tr.onTime ? '#10b981' : '#f59e0b'};">
                    ${tr.hadIncident ? 'VIOLATION' : tr.early ? 'EARLY' : tr.onTime ? 'ON TIME' : 'LATE'}
                  </span>
                </div>
                <div style="font-size:9.5px; color:var(--mu); margin-top:3px; display:flex; justify-content:space-between;">
                  <span>${tr.truckName} · ${tr.km.toLocaleString()} km</span>
                  <span>Fuel: ${tr.avgFuelLPer100km}L/100km · Rig: ${tr.truckHealthAfter}%</span>
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </div>
    </div>
  `;
}
