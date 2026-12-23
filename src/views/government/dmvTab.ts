import { fmt } from '../../core/ui';
import { getTruckCode, GOV_FEES } from '../../domain/trucks/registration';
import { TRUCK_MODELS } from '../../domain/trucks/trucks.data';
import { REGIONAL_HUBS } from '../../domain/logistics/network';
import {
  DOT_PASS_HEALTH_THRESHOLD,
  FleetComplianceSummary,
  GOV_PAGE_SIZE,
  GovFilter,
  escHtml,
  formatShortDate,
  getTruckComplianceDetail,
  govIconSvg,
} from './types';

interface DmvTabProps {
  S: any;
  fleet: any[];
  summary: FleetComplianceSummary;
  selectedFilter: GovFilter;
  page: number;
  ownedCityCount: number;
  now: number;
}

export function renderDmvTab(props: DmvTabProps): { html: string; clampedPage: number } {
  const { S, fleet, summary, selectedFilter, ownedCityCount, now } = props;
  const drivers = Array.isArray(S?.drivers) ? S.drivers : [];

  const filteredFleet = fleet.filter((truck: any) => {
    const info = getTruckComplianceDetail(truck, now);
    if (selectedFilter === 'registered') return info.isRegistered;
    if (selectedFilter === 'unregistered') return !info.isRegistered;
    if (selectedFilter === 'tax_expired') return info.taxExpired;
    if (selectedFilter === 'inspection_expired') return info.inspectionExpired;
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filteredFleet.length / GOV_PAGE_SIZE));
  const clampedPage = Math.max(1, Math.min(props.page, totalPages));
  const start = (clampedPage - 1) * GOV_PAGE_SIZE;
  const pagedFleet = filteredFleet.slice(start, start + GOV_PAGE_SIZE);

  const filterBtn = (filter: GovFilter, label: string, count: number, alertCount = false) => {
    const active = selectedFilter === filter;
    const tone = active
      ? 'bg-amber-400 text-slate-950 border-amber-300'
      : 'bg-[#11192b] text-slate-300 border-slate-800 hover:border-slate-700';
    const countTone = active
      ? 'text-slate-950/75'
      : alertCount && count > 0
        ? 'text-rose-400'
        : 'text-slate-500';
    return `
      <button
        type="button"
        data-act="set-gov-filter"
        data-filter="${filter}"
        class="min-h-[38px] px-3 rounded-lg border text-[12px] font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${tone}"
      >
        <span>${label}</span>
        <span class="font-mono tabular-nums text-[11px] ${countTone}">${count}</span>
      </button>
    `;
  };

  const emptyCta =
    selectedFilter === 'registered' && summary.unregisteredCount > 0
      ? `<button type="button" data-act="set-gov-filter" data-filter="unregistered" class="mt-3 min-h-[40px] px-4 rounded-xl bg-amber-400 text-slate-950 text-[12px] font-extrabold cursor-pointer">View ${summary.unregisteredCount} Unregistered ${summary.unregisteredCount === 1 ? 'Unit' : 'Units'}</button>`
      : '';

  const html = `
    <div class="space-y-3">
      <!-- Filter strip -->
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="flex items-center gap-1.5 overflow-x-auto pb-0.5 max-w-full">
          ${filterBtn('registered', 'Registered', summary.registeredCount)}
          ${filterBtn('unregistered', 'Unregistered', summary.unregisteredCount, true)}
          ${filterBtn('tax_expired', 'Tax Due', summary.taxExpiredCount, true)}
          ${filterBtn('inspection_expired', 'DOT Due', summary.inspectionExpiredCount, true)}
        </div>
        <div class="text-[11px] font-mono tabular-nums text-slate-400">
          ${ownedCityCount} ${ownedCityCount === 1 ? 'Jurisdiction' : 'Jurisdictions'}
        </div>
      </div>

      <!-- Fleet cards -->
      ${
        pagedFleet.length === 0
          ? `
            <div class="rounded-2xl bg-[#11192b] border border-slate-800 px-5 py-10 text-center">
              <div class="w-11 h-11 mx-auto rounded-xl bg-emerald-500/10 text-emerald-400 grid place-items-center mb-3">
                ${govIconSvg('check', 'w-5 h-5')}
              </div>
              <div class="text-[14px] font-bold text-slate-100">No vehicles in this queue</div>
              <div class="text-[12px] text-slate-400 mt-1 max-w-[300px] mx-auto">
                ${
                  selectedFilter === 'registered' && summary.unregisteredCount > 0
                    ? 'Register your fleet vehicles to issue official plates and commercial road permits.'
                    : 'Every matching vehicle is currently compliant for this category.'
                }
              </div>
              ${emptyCta}
            </div>
          `
          : `
            <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              ${pagedFleet
                .map((truck: any) => {
                  const model = TRUCK_MODELS[truck.modelId] || TRUCK_MODELS.scania_s730;
                  const code = getTruckCode(truck);
                  const detail = getTruckComplianceDetail(truck, now);
                  const driver = drivers.find((d: any) => d.id === truck.driverId);
                  const canAffordReg = (S?.money || 0) >= GOV_FEES.REGISTRATION;
                  const canAffordTax = (S?.money || 0) >= GOV_FEES.ROAD_TAX;
                  const canAffordInsp = (S?.money || 0) >= GOV_FEES.INSPECTION;
                  const taxUrgent = detail.taxExpired || detail.taxExpiringSoon;
                  const inspUrgent = detail.inspectionExpired || detail.inspectionExpiringSoon;

                  return `
                    <article class="rounded-2xl bg-[#11192b] border border-slate-800 p-3.5 flex flex-col gap-3">
                      <!-- Identity & Status -->
                      <div class="flex items-start justify-between gap-2.5">
                        <div class="min-w-0">
                          <div class="flex items-baseline gap-2 min-w-0">
                            <span class="font-mono tabular-nums text-[13px] font-extrabold text-amber-300 shrink-0">${escHtml(code)}</span>
                            <span class="text-[13px] font-bold text-slate-100 truncate">${escHtml(model?.brand || '')} ${escHtml(model?.name || truck.name || 'Truck')}</span>
                          </div>
                          <div class="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5 truncate">
                            ${Math.round(truck.odometer || 0).toLocaleString()} km · ${escHtml(truck.loc || truck.registeredCity || REGIONAL_HUBS[0]?.city || 'HUB')}
                          </div>
                        </div>
                        <div class="inline-flex items-center gap-1.5 shrink-0 text-[11px] font-bold ${detail.statusTextClass}">
                          <span class="w-1.5 h-1.5 rounded-full ${detail.statusDotClass}"></span>
                          <span>${detail.statusLabel}</span>
                        </div>
                      </div>

                      <!-- Official Plate Row -->
                      <div class="rounded-xl bg-[#0b1220] border border-slate-800/90 px-3 py-2 flex items-center justify-between gap-3">
                        <div class="min-w-0">
                          <div class="text-[10px] text-slate-500 font-medium">Registration Plate</div>
                          <div class="font-mono tabular-nums text-[15px] font-extrabold tracking-wider mt-0.5 truncate ${detail.isRegistered ? 'text-slate-100' : 'text-rose-400'}">
                            ${detail.isRegistered ? escHtml(truck.regNo) : 'NO PLATE'}
                          </div>
                        </div>
                        <div class="text-right shrink-0">
                          <div class="text-[10px] text-slate-500 font-medium">Jurisdiction</div>
                          <div class="font-mono text-[12px] font-bold text-amber-300 mt-0.5">
                            ${detail.isRegistered ? escHtml(truck.registeredCity) : 'Unassigned'}
                          </div>
                        </div>
                      </div>

                      <!-- Spec Grid -->
                      <div class="grid grid-cols-2 gap-x-4 gap-y-2 pt-2 border-t border-slate-800/80 text-[11.5px]">
                        <div class="flex justify-between gap-2 min-w-0">
                          <span class="text-slate-400 shrink-0">Driver</span>
                          <span class="text-slate-200 font-semibold truncate">${escHtml(driver ? driver.name : 'Unassigned')}</span>
                        </div>
                        <div class="flex justify-between gap-2">
                          <span class="text-slate-400 shrink-0">Health</span>
                          <span class="font-mono tabular-nums font-bold ${detail.healthTextClass}">${detail.avgHealth.toFixed(0)}%</span>
                        </div>
                        <div class="flex justify-between gap-2">
                          <span class="text-slate-400 shrink-0">Road Tax</span>
                          <span class="font-mono tabular-nums font-semibold ${detail.isRegistered && !detail.taxExpired ? 'text-emerald-400' : 'text-rose-400'}">
                            ${detail.isRegistered ? formatShortDate(truck.taxExpiresAt) : '—'}
                          </span>
                        </div>
                        <div class="flex justify-between gap-2">
                          <span class="text-slate-400 shrink-0">DOT Test</span>
                          <span class="font-mono tabular-nums font-semibold ${detail.isRegistered && !detail.inspectionExpired ? 'text-emerald-400' : 'text-rose-400'}">
                            ${detail.isRegistered ? formatShortDate(truck.inspectionExpiresAt) : '—'}
                          </span>
                        </div>
                      </div>

                      <!-- Actions -->
                      ${
                        !detail.isRegistered
                          ? `
                            <button
                              type="button"
                              data-act="open-reg-modal"
                              data-id="${truck.id}"
                              class="w-full min-h-[42px] px-3 rounded-xl font-extrabold text-[12px] flex items-center justify-center gap-2 cursor-pointer transition-colors ${canAffordReg ? 'bg-amber-400 hover:bg-amber-300 text-slate-950' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}"
                            >
                              ${govIconSvg('plate', 'w-4 h-4')}
                              <span>Register &amp; Issue Plate · ${fmt(GOV_FEES.REGISTRATION)}</span>
                            </button>
                          `
                          : `
                            <div class="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                data-act="renew-truck-tax"
                                data-id="${truck.id}"
                                ${canAffordTax ? '' : 'disabled'}
                                class="min-h-[42px] px-2.5 rounded-xl text-[11.5px] font-bold flex flex-col items-center justify-center leading-tight cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${taxUrgent ? 'bg-amber-400 hover:bg-amber-300 text-slate-950' : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/70'}"
                              >
                                <span>${detail.taxExpired ? 'Renew Tax' : 'Extend Tax'}</span>
                                <span class="font-mono tabular-nums text-[10.5px] opacity-80">${fmt(GOV_FEES.ROAD_TAX)}</span>
                              </button>
                              <button
                                type="button"
                                data-act="inspect-truck-safety"
                                data-id="${truck.id}"
                                ${canAffordInsp ? '' : 'disabled'}
                                class="min-h-[42px] px-2.5 rounded-xl text-[11.5px] font-bold flex flex-col items-center justify-center leading-tight cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${inspUrgent ? 'bg-amber-400 hover:bg-amber-300 text-slate-950' : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/70'}"
                              >
                                <span>DOT Inspect</span>
                                <span class="font-mono tabular-nums text-[10.5px] opacity-80">${fmt(GOV_FEES.INSPECTION)}</span>
                              </button>
                            </div>
                            ${
                              detail.avgHealth < DOT_PASS_HEALTH_THRESHOLD
                                ? `<div class="text-[10.5px] text-rose-400 -mt-1">Below ${DOT_PASS_HEALTH_THRESHOLD}% health required to pass DOT inspection. Service in Garage first.</div>`
                                : ''
                            }
                          `
                      }
                    </article>
                  `;
                })
                .join('')}
            </div>
          `
      }

      ${
        totalPages > 1
          ? `
            <div class="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                data-act="gov-dmv-prev"
                ${clampedPage <= 1 ? 'disabled' : ''}
                class="min-h-[40px] px-4 rounded-xl bg-[#11192b] border border-slate-800 text-[12px] font-bold text-slate-200 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Prev
              </button>
              <span class="font-mono tabular-nums text-[11.5px] text-slate-400">
                Page <b class="text-slate-100">${clampedPage}</b> / ${totalPages} · ${filteredFleet.length} units
              </span>
              <button
                type="button"
                data-act="gov-dmv-next"
                ${clampedPage >= totalPages ? 'disabled' : ''}
                class="min-h-[40px] px-4 rounded-xl bg-[#11192b] border border-slate-800 text-[12px] font-bold text-slate-200 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          `
          : ''
      }
    </div>
  `;

  return { html, clampedPage };
}

interface RegModalProps {
  S: any;
  truck: any;
  availableHubs: Array<{ id: string; city: string; region: string }>;
  selectedCity: string;
  previewPlate: string;
  useVanity: boolean;
  vanityDraft: string;
}

export function renderRegistrationModal(props: RegModalProps): string {
  const { S, truck, availableHubs, selectedCity, previewPlate, useVanity, vanityDraft } = props;
  const code = getTruckCode(truck);
  const model = TRUCK_MODELS[truck.modelId] || TRUCK_MODELS.scania_s730;
  const fee = useVanity ? GOV_FEES.REGISTRATION_VANITY : GOV_FEES.REGISTRATION;
  const balance = Number(S?.money || 0);
  const canAfford = balance >= fee;
  const cleanedVanity = vanityDraft.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 10);
  const displayPlate = useVanity && cleanedVanity ? cleanedVanity : previewPlate;

  return `
    <div
      data-act="close-reg-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Vehicle Registration"
      class="fixed inset-0 z-[9999] bg-slate-950/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        data-act="gov-modal-noop"
        class="w-full sm:max-w-[440px] rounded-t-2xl sm:rounded-2xl bg-[#11192b] border border-slate-700/80 shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col"
      >
        <!-- Header -->
        <div class="px-4 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-10 h-10 rounded-xl bg-amber-400/12 border border-amber-400/30 text-amber-300 grid place-items-center shrink-0">
              ${govIconSvg('plate', 'w-5 h-5')}
            </div>
            <div class="min-w-0">
              <div class="text-[14px] font-extrabold text-slate-100 truncate">Register Vehicle</div>
              <div class="font-mono tabular-nums text-[11px] text-slate-400 truncate">${escHtml(code)} · ${escHtml(model?.brand || '')} ${escHtml(model?.name || '')}</div>
            </div>
          </div>
          <button
            type="button"
            data-act="close-reg-modal"
            aria-label="Close registration dialog"
            class="w-10 h-10 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 grid place-items-center shrink-0 cursor-pointer"
          >
            ${govIconSvg('x', 'w-4 h-4')}
          </button>
        </div>

        <!-- Body -->
        <div class="p-4 space-y-3.5 overflow-y-auto">
          <div>
            <label for="reg-city-select" class="block text-[11.5px] font-semibold text-slate-300 mb-1.5">
              Registration Hub Jurisdiction
            </label>
            <select
              id="reg-city-select"
              data-act="change-reg-city"
              class="w-full min-h-[44px] px-3 rounded-xl bg-[#0b1220] border border-slate-700 text-slate-100 text-[13px] font-semibold focus:outline-none focus:border-amber-400"
            >
              ${availableHubs
                .map((hub) => {
                  const hubCity = hub.city.toUpperCase();
                  const sel = hubCity === selectedCity.toUpperCase();
                  return `<option value="${escHtml(hubCity)}" ${sel ? 'selected' : ''}>${escHtml(hubCity)} (${escHtml(hub.region)})</option>`;
                })
                .join('')}
            </select>
          </div>

          <!-- Plate Preview -->
          <div class="rounded-xl bg-[#0b1220] border border-slate-800 px-4 py-3 text-center">
            <div class="text-[10.5px] text-slate-400">Issued Plate Preview</div>
            <div id="reg-plate-preview" class="font-mono tabular-nums text-[22px] font-extrabold tracking-[0.14em] text-amber-300 mt-1">
              ${escHtml(displayPlate)}
            </div>
            <div class="text-[10.5px] text-slate-500 mt-1">
              ${useVanity ? 'Custom plate sanitized to A–Z, 0–9, hyphen (max 10 chars)' : `Standard ${escHtml(selectedCity.toUpperCase())} commercial plate`}
            </div>
          </div>

          <!-- Vanity toggle -->
          <button
            type="button"
            data-act="toggle-vanity-option"
            role="switch"
            aria-checked="${useVanity ? 'true' : 'false'}"
            class="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-[#0b1220] border ${useVanity ? 'border-amber-400/60' : 'border-slate-800'} flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
          >
            <div class="min-w-0">
              <div class="text-[12.5px] font-bold text-slate-100">Custom Vanity Plate</div>
              <div class="text-[11px] text-slate-400 font-mono tabular-nums">
                +${fmt(GOV_FEES.REGISTRATION_VANITY - GOV_FEES.REGISTRATION)} surcharge · Total ${fmt(GOV_FEES.REGISTRATION_VANITY)}
              </div>
            </div>
            <span class="w-11 h-6 rounded-full p-0.5 flex items-center shrink-0 transition-colors ${useVanity ? 'bg-amber-400 justify-end' : 'bg-slate-700 justify-start'}">
              <span class="w-5 h-5 rounded-full bg-white shadow-sm"></span>
            </span>
          </button>

          ${
            useVanity
              ? `
                <div>
                  <label for="reg-vanity-input" class="block text-[11.5px] font-semibold text-amber-300 mb-1.5">
                    Custom Plate Text
                  </label>
                  <input
                    id="reg-vanity-input"
                    type="text"
                    maxlength="10"
                    value="${escHtml(vanityDraft)}"
                    data-act="reg-vanity-input"
                    placeholder="e.g. NEX-001"
                    class="w-full min-h-[44px] px-3 rounded-xl bg-[#0b1220] border border-amber-400/60 text-slate-100 font-mono text-[14px] font-bold uppercase tracking-wider focus:outline-none focus:border-amber-300"
                  />
                </div>
              `
              : ''
          }

          <!-- Fee breakdown -->
          <div class="rounded-xl bg-[#0b1220] border border-slate-800 divide-y divide-slate-800/80 text-[12px]">
            <div class="px-3.5 py-2 flex items-center justify-between">
              <span class="text-slate-400">Registration &amp; Plate</span>
              <span class="font-mono tabular-nums font-bold text-slate-100">${fmt(fee)}</span>
            </div>
            <div class="px-3.5 py-2 flex items-center justify-between">
              <span class="text-slate-400">1-Year HVUT Road Tax</span>
              <span class="font-semibold text-emerald-400">Included</span>
            </div>
            <div class="px-3.5 py-2 flex items-center justify-between">
              <span class="text-slate-400">1-Year DOT Certificate</span>
              <span class="font-semibold text-emerald-400">Included</span>
            </div>
            <div class="px-3.5 py-2 flex items-center justify-between">
              <span class="text-slate-400">Company Cash</span>
              <span class="font-mono tabular-nums font-bold ${canAfford ? 'text-slate-200' : 'text-rose-400'}">${fmt(balance)}</span>
            </div>
          </div>

          ${
            !canAfford
              ? `<div class="text-[11.5px] text-rose-400 font-medium">Insufficient funds. Need ${fmt(fee - balance)} more to complete registration.</div>`
              : ''
          }
        </div>

        <!-- Footer -->
        <div class="px-4 py-3 border-t border-slate-800 bg-[#0e1627] flex items-center gap-2.5 pb-[calc(12px+env(safe-area-inset-bottom))]">
          <button
            type="button"
            data-act="close-reg-modal"
            class="min-h-[44px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-[12.5px] font-bold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            data-act="submit-vehicle-registration"
            ${canAfford ? '' : 'disabled'}
            class="flex-1 min-h-[44px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[12.5px] font-extrabold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            Issue Plate · ${fmt(fee)}
          </button>
        </div>
      </div>
    </div>
  `;
}
