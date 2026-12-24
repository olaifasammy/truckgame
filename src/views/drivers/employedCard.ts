import { set } from '../../core/store';
import { action } from '../../core/ui';
import { ic } from '../../core/icons';
import { TRAIT_REGISTRY } from '../../domain/drivers/drivers.names';
import { renderDriverPortraitSvg } from './portraitSvg';
import { formatSkillSummary } from '../../domain/drivers/skillProfile';
import { DRIVER_CERTIFICATIONS } from '../../domain/drivers/certifications';
import { skillUpgradeCost, transferFee } from './helpers';
import { resolveTruckRegion } from '../../data/world';
import { getTrailerIcon, TRAILERS } from '../../domain/trucks/trucks.data';
import { focusGarageTruck } from '../garage';

action('goto-garage-truck', d => {
  const id = +(d as any).id;
  set(S => {
    const truck = (S.fleet || []).find((t: any) => t.id === id);
    const region = truck ? resolveTruckRegion(truck) : undefined;
    focusGarageTruck(id, region);
    S.tab = 'garage';
  });
});

function getInitials(name: string): string {
  const parts = String(name || 'DR').trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return (parts[0] || 'DR').slice(0, 2).toUpperCase();
}

function getCertIconName(certId: string): string {
  if (certId.includes('Hazmat')) return 'alert';
  if (certId.includes('Cold')) return 'snowflake';
  if (certId.includes('Heavy')) return 'wrench';
  if (certId.includes('Double')) return 'truck';
  return 'shield';
}

export function renderEmployedCard(d: any, S: any, isExpanded: boolean): string {
  const trait = TRAIT_REGISTRY[d.trait as keyof typeof TRAIT_REGISTRY];
  const assignedTruck = S.fleet?.find((t: any) => t.driverId === d.id || t.id === d.assignedTruckId);
  const truckName = assignedTruck ? (assignedTruck.name || `Unit #${assignedTruck.id}`) : 'Unassigned';

  const regionStr = d.region || 'Africa';
  const stats = {
    tripsCompleted: d.stats?.tripsCompleted || 0,
    kmDriven: d.stats?.kmDriven || 0,
    earned: d.stats?.earned || 0
  };
  const morale = Math.round(d.morale !== undefined ? d.morale : 90);
  const fatigue = Math.round(d.fatigue !== undefined ? d.fatigue : 10);
  const hosHours = Number(d.hosHours || 0);
  const salary = d.salary || 200;
  const certs: string[] = d.certifications || [];
  const upgradeFee = skillUpgradeCost(d.skill);

  const isResting = Boolean(d.hosRestUntil && d.hosRestUntil > Date.now());
  const truckStatus = assignedTruck?.status || 'unassigned';
  const statusMeta =
    truckStatus === 'busy'
      ? { label: 'Enroute', icon: ic('route'), textCls: 'text-emerald-400', ringCls: 'border-emerald-400/50 bg-emerald-500/12 text-emerald-300' }
      : truckStatus === 'delivering'
      ? { label: 'In Transit', icon: ic('route'), textCls: 'text-sky-400', ringCls: 'border-sky-400/50 bg-sky-500/12 text-sky-300' }
      : isResting
      ? { label: 'Resting', icon: ic('clock'), textCls: 'text-amber-300', ringCls: 'border-amber-400/50 bg-amber-500/12 text-amber-200' }
      : truckStatus === 'repair' || truckStatus === 'maintenance'
      ? { label: 'In Repair', icon: ic('wrench'), textCls: 'text-red-400', ringCls: 'border-red-400/50 bg-red-500/12 text-red-300' }
      : assignedTruck
      ? { label: 'Standby', icon: ic('pin'), textCls: 'text-slate-300', ringCls: 'border-amber-400/35 bg-amber-400/10 text-amber-200' }
      : { label: 'Off Duty', icon: ic('clock'), textCls: 'text-slate-400', ringCls: 'border-slate-700 bg-slate-800/70 text-slate-300' };

  const trailerKey = assignedTruck?.trailer;
  const trailerName = trailerKey
    ? (TRAILERS[trailerKey as keyof typeof TRAILERS] || trailerKey).replace(/\s*Trailer$/i, '')
    : '';
  const trailerIconHtml = trailerKey ? getTrailerIcon(trailerKey) : '';
  const initials = getInitials(d.name);

  return `
    <article class="rounded-2xl bg-[#11192b] border ${isExpanded ? 'border-amber-400/45' : 'border-slate-800'} overflow-hidden transition-colors">
      <!-- Interactive Header Summary Row -->
      <div
        role="button"
        tabindex="0"
        data-act="toggle-driver-expand"
        data-id="${d.id}"
        class="p-3.5 flex items-center justify-between gap-3 cursor-pointer active:bg-slate-800/40 transition-colors"
      >
        <div class="flex items-center gap-3 min-w-0 flex-1">
          <!-- Driver Portrait Avatar + Status Indicator -->
          <div class="relative w-12 h-12 rounded-xl border ${statusMeta.ringCls} shrink-0 overflow-visible">
            <div class="w-full h-full rounded-xl overflow-hidden">
              ${renderDriverPortraitSvg(d.name, '#ffd700')}
            </div>
            <span title="${statusMeta.label}" class="absolute -bottom-1 -right-1 w-[18px] h-[18px] rounded-full bg-[#0d1424] border border-slate-700 grid place-items-center ${statusMeta.textCls} text-[10px]">
              ${statusMeta.icon}
            </span>
          </div>

          <!-- Core Identity & Rig Line -->
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2 flex-wrap">
              <h3 class="m-0 text-[14px] font-extrabold text-slate-100 truncate">${d.name}</h3>
              <span class="text-[11px] font-bold ${statusMeta.textCls}">${statusMeta.label}</span>
            </div>

            <div class="mt-0.5 text-[11.5px] text-slate-400 font-medium truncate tabular-nums">
              ${regionStr} · $${salary}/d · CDL ${d.skill}★${certs.length > 0 ? ` · ${certs.length} Endors.` : ''}
            </div>

            <div class="mt-1 flex items-center gap-2 flex-wrap">
              ${assignedTruck ? `
                <button
                  type="button"
                  data-act="goto-garage-truck"
                  data-id="${assignedTruck.id}"
                  class="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-300 hover:text-amber-200 bg-transparent border-0 p-0 cursor-pointer"
                >
                  <span class="text-[12px]">${ic('truck')}</span>
                  <span class="truncate max-w-[140px]">${truckName}</span>
                  <span class="text-slate-500 text-[10px]" aria-hidden="true">→</span>
                </button>
                <span class="text-[11px] text-slate-400 inline-flex items-center gap-1">
                  ${trailerKey ? `<span class="text-sky-400 text-[11px] inline-flex">${trailerIconHtml}</span><span>${trailerName}</span>` : '<span>Bobtail</span>'}
                </span>
              ` : `
                <span class="text-[11px] text-slate-500">No vehicle assigned</span>
              `}
            </div>
          </div>
        </div>

        <!-- Right Wellness Bars + Chevron -->
        <div class="flex items-center gap-3 shrink-0">
          <div class="w-[62px] space-y-1.5 text-right">
            <div>
              <div class="flex justify-between text-[10px] font-semibold tabular-nums">
                <span class="text-slate-400">Mor</span>
                <span class="text-emerald-400">${morale}%</span>
              </div>
              <div class="h-1 w-full rounded-full bg-slate-800 overflow-hidden mt-0.5">
                <div class="h-full bg-emerald-400 rounded-full" style="width:${Math.min(100, Math.max(0, morale))}%"></div>
              </div>
            </div>
            <div>
              <div class="flex justify-between text-[10px] font-semibold tabular-nums">
                <span class="text-slate-400">Fat</span>
                <span class="${fatigue > 75 ? 'text-red-400' : 'text-slate-300'}">${fatigue}%</span>
              </div>
              <div class="h-1 w-full rounded-full bg-slate-800 overflow-hidden mt-0.5">
                <div class="h-full ${fatigue > 75 ? 'bg-red-400' : 'bg-amber-400'} rounded-full" style="width:${Math.min(100, Math.max(0, fatigue))}%"></div>
              </div>
            </div>
          </div>

          <span class="text-slate-400 text-[15px] transition-transform ${isExpanded ? 'rotate-90 text-amber-300' : ''}">
            ${ic('chev')}
          </span>
        </div>
      </div>

      ${isExpanded ? `
        <div class="border-t border-slate-800 bg-[#0d1424] px-3.5 py-3.5 space-y-4">
          <!-- 4-Column Telemetry Strip -->
          <div class="grid grid-cols-4 gap-2 pb-3.5 border-b border-slate-800/80">
            <div>
              <div class="text-[10px] text-slate-400">Trips</div>
              <div class="font-mono tabular-nums text-[13px] font-bold text-slate-100 mt-0.5">${stats.tripsCompleted}</div>
            </div>
            <div>
              <div class="text-[10px] text-slate-400">Distance</div>
              <div class="font-mono tabular-nums text-[13px] font-bold text-slate-100 mt-0.5">${stats.kmDriven.toLocaleString()} km</div>
            </div>
            <div>
              <div class="text-[10px] text-slate-400">Earned</div>
              <div class="font-mono tabular-nums text-[13px] font-bold text-emerald-400 mt-0.5">$${stats.earned.toLocaleString()}</div>
            </div>
            <div>
              <div class="text-[10px] text-slate-400">HOS Log</div>
              <div class="font-mono tabular-nums text-[13px] font-bold ${hosHours > 10 ? 'text-red-400' : 'text-emerald-400'} mt-0.5">${hosHours.toFixed(1)}/11h</div>
            </div>
          </div>

          <!-- Special Trait & Assigned Vehicle -->
          <div class="space-y-2 pb-3.5 border-b border-slate-800/80">
            <div class="flex items-start justify-between gap-3">
              <div>
                <div class="text-[11px] font-bold text-amber-300">Trait: ${trait?.name || 'Standard Operator'}</div>
                <div class="text-[12px] text-slate-300 mt-0.5">${trait?.desc || 'Reliable operational characteristics across standard routes.'}</div>
              </div>
            </div>
            ${assignedTruck ? `
              <div class="flex items-center justify-between pt-1.5 text-[12px]">
                <span class="text-slate-400">Assigned Vehicle</span>
                <button
                  type="button"
                  data-act="goto-garage-truck"
                  data-id="${assignedTruck.id}"
                  class="min-h-[36px] inline-flex items-center gap-1.5 font-bold text-amber-300 hover:text-amber-200 bg-transparent border-0 p-0 cursor-pointer"
                >
                  <span>${truckName}</span>
                  <span>→</span>
                </button>
              </div>
            ` : ''}
          </div>

          <!-- CDL Skill Advancement -->
          <div class="space-y-2.5 pb-3.5 border-b border-slate-800/80">
            <div class="flex items-center justify-between gap-3">
              <div>
                <div class="text-[12.5px] font-bold text-slate-100">Commercial Skill Advancement</div>
                <div class="text-[11px] text-slate-400 mt-0.5">
                  Level ${d.skill}/5 · ${'★'.repeat(d.skill)}${'☆'.repeat(5 - d.skill)}
                </div>
                <div class="text-[10.5px] font-mono tabular-nums text-emerald-400/90 mt-1">
                  ${formatSkillSummary(d.skill)}
                </div>
              </div>
              ${d.skill >= 5 ? `
                <span class="text-[11px] font-bold text-amber-300 shrink-0">Master CDL (5/5)</span>
              ` : `
                <button
                  type="button"
                  data-act="train-driver-skill"
                  data-id="${d.id}"
                  ${S.money >= upgradeFee ? '' : 'disabled'}
                  class="min-h-[40px] px-3 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 text-[11.5px] font-extrabold cursor-pointer disabled:cursor-not-allowed shrink-0 tabular-nums"
                >
                  Upgrade ${d.skill + 1}★ ($${(upgradeFee || 0).toLocaleString()})
                </button>
              `}
            </div>

            <!-- Endorsements List -->
            <div class="pt-1 space-y-1.5">
              <div class="flex items-center justify-between text-[11px]">
                <span class="font-bold text-slate-300">CDL Endorsements</span>
                <span class="font-mono tabular-nums text-slate-400">${certs.length} / ${DRIVER_CERTIFICATIONS.length}</span>
              </div>
              <div class="divide-y divide-slate-800/70 rounded-xl border border-slate-800 bg-[#11192b] overflow-hidden">
                ${DRIVER_CERTIFICATIONS.map(cert => {
                  const hasCert = certs.includes(cert.id);
                  const canAfford = S.money >= cert.cost;
                  return `
                    <div class="min-h-[44px] px-3 py-2 flex items-center justify-between gap-2.5">
                      <div class="flex items-center gap-2.5 min-w-0">
                        <span class="text-[14px] ${hasCert ? 'text-emerald-400' : 'text-slate-400'} shrink-0">${ic(getCertIconName(cert.id))}</span>
                        <span class="text-[12px] font-semibold ${hasCert ? 'text-slate-100' : 'text-slate-400'} truncate">${cert.name}</span>
                      </div>
                      ${hasCert ? `
                        <span class="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400 shrink-0">
                          <span class="text-[12px]">${ic('check')}</span>
                          <span>Active</span>
                        </span>
                      ` : `
                        <button
                          type="button"
                          data-act="certify-driver"
                          data-id="${d.id}"
                          data-cert="${cert.id}"
                          ${canAfford ? '' : 'disabled'}
                          class="min-h-[36px] px-3 rounded-lg bg-slate-800 hover:bg-amber-400 hover:text-slate-950 border border-slate-700 text-amber-300 text-[11px] font-bold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed shrink-0 transition-colors tabular-nums"
                        >
                          Enroll $${(cert.cost || 0).toLocaleString()}
                        </button>
                      `}
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          </div>

          <!-- HOS Wellness & Academy Mentorship -->
          <div class="space-y-2.5 pb-3.5 border-b border-slate-800/80">
            <div class="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-act="send-driver-rest"
                data-id="${d.id}"
                ${d.hosRestUntil && d.hosRestUntil > Date.now() ? 'disabled' : ''}
                class="min-h-[42px] px-3 rounded-xl bg-[#11192b] hover:bg-slate-800 border border-slate-700 text-slate-100 text-[11.5px] font-bold flex items-center justify-center gap-1.5 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
              >
                <span class="text-sky-400 text-[13px]">${ic('clock')}</span>
                <span>10h Mandatory Rest</span>
              </button>
              <button
                type="button"
                data-act="award-driver-bonus"
                data-id="${d.id}"
                ${S.money >= 500 ? '' : 'disabled'}
                class="min-h-[42px] px-3 rounded-xl bg-[#11192b] hover:bg-slate-800 border border-slate-700 text-amber-300 text-[11.5px] font-bold flex items-center justify-center gap-1.5 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed tabular-nums"
              >
                <span class="text-amber-300 text-[13px]">${ic('award')}</span>
                <span>Bonus ($500)</span>
              </button>
            </div>

            ${d.skill <= 2 ? `
              <div class="rounded-xl bg-[#11192b] border border-slate-800 px-3 py-2.5 flex items-center justify-between gap-2.5">
                ${d.mentorId ? `
                  <div class="flex items-center gap-2 text-[11.5px] font-semibold text-emerald-400">
                    <span>${ic('check')}</span>
                    <span>Mentored by ${S.drivers.find((m: any) => m.id === d.mentorId)?.name || 'Instructor'}</span>
                  </div>
                  <span class="text-[10.5px] font-mono text-slate-400 shrink-0">+100% XP</span>
                ` : `
                  <div class="text-[11.5px] text-slate-400 min-w-0">Rookie eligible for 5★ instructor pairing.</div>
                  ${(() => {
                    const master = S.drivers.find((m: any) => m.id !== d.id && m.skill >= 5);
                    if (master) {
                      return `
                        <button
                          type="button"
                          data-act="pair-mentor"
                          data-rookie-id="${d.id}"
                          data-mentor-id="${master.id}"
                          class="min-h-[36px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-extrabold cursor-pointer shrink-0"
                        >
                          Pair ${master.name.split(' ')[0]}
                        </button>
                      `;
                    }
                    return `<span class="text-[10.5px] text-slate-500 shrink-0">Need 5★ driver</span>`;
                  })()}
                `}
              </div>
            ` : ''}
          </div>

          <!-- Footer Actions -->
          <div class="grid grid-cols-3 gap-2">
            <button
              type="button"
              data-act="open-driver-record"
              data-id="${d.id}"
              class="min-h-[42px] px-2.5 rounded-xl bg-[#11192b] hover:bg-slate-800 border border-slate-700 text-slate-100 text-[12px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span class="text-sky-400 text-[13px]">${ic('activity')}</span>
              <span>Record</span>
            </button>
            <button
              type="button"
              data-act="open-transfer-modal"
              data-id="${d.id}"
              class="min-h-[42px] px-2.5 rounded-xl bg-[#11192b] hover:bg-slate-800 border border-slate-700 text-slate-100 text-[12px] font-bold flex items-center justify-center gap-1.5 cursor-pointer tabular-nums"
            >
              <span class="text-amber-300 text-[13px]">${ic('online')}</span>
              <span>Transfer</span>
            </button>
            <button
              type="button"
              data-act="fire-driver"
              data-id="${d.id}"
              class="min-h-[42px] px-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 text-[12px] font-bold flex items-center justify-center cursor-pointer"
            >
              Release
            </button>
          </div>
          <div class="text-[10.5px] text-slate-500 text-center tabular-nums">
            Regional Transfer Fee: $${(transferFee || 0).toLocaleString()}
          </div>
        </div>
      ` : ''}
    </article>
  `;
}
