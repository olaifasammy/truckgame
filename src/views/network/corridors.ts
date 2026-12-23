import { RegionName, isRegionUnlocked } from '../../domain/logistics/network';
import { LOCATIONS } from '../../data/world';

interface CorridorDef {
  region: RegionName;
  from: string;
  to: string;
  km: number;
  type: string;
  grade: string;
  note: string;
}

const FREIGHT_CORRIDORS: CorridorDef[] = [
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
];

export function renderCorridorsTab(S: any, corridorRegion: string): string {
  const regions: ('ALL' | RegionName)[] = ['ALL', 'Africa', 'Europe', 'America', 'Asia'];
  const list = FREIGHT_CORRIDORS.filter(c => corridorRegion === 'ALL' || c.region === corridorRegion);
  const activeJobs: any[] = Array.isArray(S.active) ? S.active : [];

  return `
    <div class="space-y-3">
      <div class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3">
        <div class="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h3 class="m-0 text-[14px] font-extrabold text-slate-100">Strategic Freight Corridors</h3>
            <p class="m-0 text-[11.5px] text-slate-400 mt-0.5">Highway grades, road classifications &amp; live en-route traffic</p>
          </div>
          <div class="font-mono tabular-nums text-[12px] text-slate-300">
            ${list.filter(c => isRegionUnlocked(S, c.region)).length} / ${list.length} Open
          </div>
        </div>

        <div class="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          ${regions.map(r => `
            <button
              type="button"
              data-act="set-corridor-region"
              data-region="${r}"
              class="min-h-[38px] px-3 rounded-lg text-[11.5px] font-bold whitespace-nowrap cursor-pointer transition-all shrink-0 ${corridorRegion === r ? 'bg-amber-400 text-slate-950' : 'bg-[#0b1220] border border-slate-800 text-slate-300 hover:border-slate-700'}"
            >
              ${r === 'ALL' ? 'All Regions' : r}
            </button>
          `).join('')}
        </div>
      </div>

      <div class="rounded-2xl bg-[#11192b] border border-slate-800 divide-y divide-slate-800/80 px-4">
        ${list.map(corridor => {
          const isUnlocked = isRegionUnlocked(S, corridor.region);
          const activeCount = activeJobs.filter(a =>
            (a.from === corridor.from && a.to === corridor.to) ||
            (a.from === corridor.to && a.to === corridor.from)
          ).length;
          const fromName = LOCATIONS[corridor.from]?.name || corridor.from;
          const toName = LOCATIONS[corridor.to]?.name || corridor.to;

          return `
            <div class="py-3.5 flex items-start justify-between gap-3 flex-wrap ${isUnlocked ? '' : 'opacity-65'}">
              <div class="min-w-0 flex-1 space-y-1">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-[13.5px] font-extrabold text-slate-100">
                    ${fromName} <span class="text-amber-300">↔</span> ${toName}
                  </span>
                  <span class="text-[11px] font-mono tabular-nums text-slate-400">
                    ${corridor.region} · ${corridor.km.toLocaleString()} km
                  </span>
                </div>
                <div class="text-[12px] text-slate-300">
                  ${corridor.type} · <span class="font-mono tabular-nums text-slate-400">${corridor.grade}</span>
                </div>
                <div class="text-[11.5px] text-slate-400">${corridor.note}</div>
              </div>

              <div class="text-right shrink-0 space-y-1">
                <div class="text-[11.5px] font-bold ${isUnlocked ? 'text-emerald-400' : 'text-rose-400'}">
                  ${isUnlocked ? 'Active' : 'Region Locked'}
                </div>
                ${activeCount > 0 ? `
                  <div class="font-mono tabular-nums text-[11.5px] font-bold text-sky-400">
                    ${activeCount} En Route
                  </div>
                ` : ''}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}
