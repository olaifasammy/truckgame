import { ic } from '../../core/icons';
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

  const tierStyle =
    summary.tier === 'ELITE'
      ? { text: 'text-emerald-400', border: 'border-emerald-500/35', badgeBg: 'bg-emerald-500/15 text-emerald-300' }
      : summary.tier === 'RELIABLE'
      ? { text: 'text-sky-400', border: 'border-sky-500/35', badgeBg: 'bg-sky-500/15 text-sky-300' }
      : summary.tier === 'WATCH'
      ? { text: 'text-amber-300', border: 'border-amber-400/35', badgeBg: 'bg-amber-400/15 text-amber-300' }
      : { text: 'text-red-400', border: 'border-red-500/35', badgeBg: 'bg-red-500/15 text-red-300' };

  const formatTime = (ts: number) => {
    try {
      return new Date(ts).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch {
      return 'Recent';
    }
  };

  return `
    <div class="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-[1200] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div class="w-full max-w-[460px] max-h-[88vh] flex flex-col bg-[#0f172a] border border-slate-700/80 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden">
        <!-- Drag Handle (Mobile) -->
        <div class="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
          <div class="w-10 h-1 rounded-full bg-slate-700"></div>
        </div>

        <!-- Header -->
        <div class="px-4 py-3.5 border-b border-slate-800 flex items-start justify-between gap-3 shrink-0">
          <div class="min-w-0">
            <div class="text-[10.5px] font-bold text-amber-300 tracking-wide">Personnel &amp; Safety Dossier</div>
            <h3 class="m-0 text-[16px] font-extrabold text-slate-100 mt-0.5 truncate">${driver.name}</h3>
            <div class="text-[11.5px] text-slate-400 mt-0.5 truncate">
              ${driver.region} · CDL ${driver.skill}★ · ${assignedTruck ? assignedTruck.name : 'Unassigned'}
            </div>
          </div>
          <button
            type="button"
            data-act="close-driver-record"
            aria-label="Close safety record"
            class="w-10 h-10 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 grid place-items-center text-[15px] cursor-pointer shrink-0"
          >✕</button>
        </div>

        <!-- Scrollable Content -->
        <div class="flex-1 overflow-y-auto p-4 space-y-4">
          <!-- Safety Score Summary -->
          <div class="rounded-xl bg-[#11192b] border ${tierStyle.border} p-3.5 flex items-center justify-between gap-3">
            <div>
              <div class="text-[10.5px] font-semibold text-slate-400">Safety &amp; Performance Score</div>
              <div class="flex items-baseline gap-1.5 mt-0.5">
                <span class="font-mono tabular-nums text-[26px] font-extrabold ${tierStyle.text}">${summary.score}</span>
                <span class="text-[12px] text-slate-400">/ 100</span>
              </div>
            </div>
            <div class="text-right">
              <span class="inline-block px-2.5 py-1 rounded-lg text-[11px] font-extrabold ${tierStyle.badgeBg}">
                ${summary.tier}
              </span>
              <div class="text-[11px] text-slate-400 mt-1.5 tabular-nums">
                Streak: <strong class="text-slate-100">${summary.cleanStreak}</strong> (Best: ${summary.bestStreak})
              </div>
            </div>
          </div>

          <!-- Key Metrics Grid -->
          <div class="grid grid-cols-3 gap-2">
            <div class="rounded-xl bg-[#11192b] border border-slate-800 p-2.5 text-center">
              <div class="text-[10px] text-slate-400">Punctuality</div>
              <div class="font-mono tabular-nums text-[14px] font-bold ${summary.onTimeRatePct >= 85 ? 'text-emerald-400' : 'text-amber-300'} mt-0.5">${summary.onTimeRatePct}%</div>
              <div class="text-[9.5px] text-slate-500 mt-0.5 tabular-nums">${summary.earlyTrips}E · ${summary.lateTrips}L</div>
            </div>
            <div class="rounded-xl bg-[#11192b] border border-slate-800 p-2.5 text-center">
              <div class="text-[10px] text-slate-400">Truck Care</div>
              <div class="font-mono tabular-nums text-[14px] font-bold ${summary.avgTruckCarePct >= 80 ? 'text-sky-400' : 'text-amber-300'} mt-0.5">${summary.avgTruckCarePct}%</div>
            </div>
            <div class="rounded-xl bg-[#11192b] border border-slate-800 p-2.5 text-center">
              <div class="text-[10px] text-slate-400">Fuel Avg</div>
              <div class="font-mono tabular-nums text-[14px] font-bold text-slate-100 mt-0.5">${summary.avgFuelLPer100km > 0 ? `${summary.avgFuelLPer100km}L` : '—'}</div>
            </div>
            <div class="rounded-xl bg-[#11192b] border border-slate-800 p-2.5 text-center">
              <div class="text-[10px] text-slate-400">Accidents</div>
              <div class="font-mono tabular-nums text-[14px] font-bold ${summary.accidentsCount > 0 ? 'text-red-400' : 'text-emerald-400'} mt-0.5">${summary.accidentsCount}</div>
            </div>
            <div class="rounded-xl bg-[#11192b] border border-slate-800 p-2.5 text-center">
              <div class="text-[10px] text-slate-400">Violations</div>
              <div class="font-mono tabular-nums text-[14px] font-bold ${summary.incidentsCount > 0 ? 'text-amber-300' : 'text-emerald-400'} mt-0.5">${summary.incidentsCount}</div>
            </div>
            <div class="rounded-xl bg-[#11192b] border border-slate-800 p-2.5 text-center">
              <div class="text-[10px] text-slate-400">Total Dist.</div>
              <div class="font-mono tabular-nums text-[14px] font-bold text-slate-100 mt-0.5">${Math.round(stats.kmDriven || 0).toLocaleString()} km</div>
            </div>
          </div>

          <!-- Incidents Log -->
          <div class="space-y-2">
            <div class="text-[11.5px] font-bold text-slate-200">
              Incidents &amp; Violations (${incidents.length})
            </div>
            ${incidents.length === 0 ? `
              <div class="rounded-xl bg-emerald-500/8 border border-emerald-500/25 p-3 flex items-center gap-2 text-[12px] text-emerald-300">
                <span class="shrink-0">${ic('check')}</span>
                <span>Clean record — zero accidents, speeding tickets, or HOS violations.</span>
              </div>
            ` : `
              <div class="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-[#11192b] overflow-hidden max-h-[180px] overflow-y-auto">
                ${incidents.map(item => {
                  const sevCls = item.severity === 'critical' ? 'text-red-400' : item.severity === 'major' ? 'text-amber-300' : 'text-slate-300';
                  return `
                    <div class="p-3 space-y-1">
                      <div class="flex items-center justify-between gap-2">
                        <span class="text-[12px] font-bold ${sevCls}">${item.title}</span>
                        <span class="font-mono tabular-nums text-[10.5px] text-slate-500">${formatTime(item.ts)}</span>
                      </div>
                      <div class="text-[11.5px] text-slate-300">${item.detail}</div>
                      <div class="flex items-center justify-between text-[10.5px] text-slate-400">
                        <span>${item.truckName}${item.route ? ` · ${item.route}` : ''}</span>
                        ${item.costUsd ? `<span class="font-mono tabular-nums font-bold text-red-400">-$${item.costUsd.toLocaleString()}</span>` : ''}
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            `}
          </div>

          <!-- Recent Trip Telemetry -->
          <div class="space-y-2">
            <div class="text-[11.5px] font-bold text-slate-200">
              Recent Trip Telemetry (${trips.length})
            </div>
            ${trips.length === 0 ? `
              <div class="rounded-xl bg-[#11192b] border border-slate-800 p-3 text-[12px] text-slate-400">
                No completed trips logged yet. Dispatch this driver to build telemetry history.
              </div>
            ` : `
              <div class="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-[#11192b] overflow-hidden max-h-[190px] overflow-y-auto">
                ${trips.slice(0, 10).map(tr => {
                  const statusCls = tr.hadIncident ? 'text-red-400' : tr.onTime ? 'text-emerald-400' : 'text-amber-300';
                  const statusLabel = tr.hadIncident ? 'Violation' : tr.early ? 'Early' : tr.onTime ? 'On Time' : 'Late';
                  return `
                    <div class="p-3 space-y-1">
                      <div class="flex items-center justify-between gap-2">
                        <span class="text-[12px] font-bold text-slate-100 truncate">${tr.route}</span>
                        <span class="text-[11px] font-bold ${statusCls} shrink-0">${statusLabel}</span>
                      </div>
                      <div class="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                        <span>${tr.truckName} · ${tr.km.toLocaleString()} km</span>
                        <span>${tr.avgFuelLPer100km}L/100km · Rig ${tr.truckHealthAfter}%</span>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            `}
          </div>
        </div>
      </div>
    </div>
  `;
}
