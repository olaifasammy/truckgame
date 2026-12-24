import { fmt, action, toast } from '../core/ui';
import { set, refresh } from '../core/store';
import { buyLicense } from '../domain/freight/licenses';
import {
  GOV_FEES,
  bulkRenewFleetRoadTax,
  buyCustomsBond,
  buyEzPass,
  generateLicensePlate,
  payAllViolations,
  payViolation,
  performVehicleInspection,
  registerTruckAtCity,
  renewVehicleRoadTax,
} from '../domain/trucks/registration';
import { CustomsEngine, OPERATING_AUTHORITIES } from '../domain/dispatch/customs';
import { getOwnedHubs, REGIONAL_HUBS } from '../domain/logistics/network';
import { pushNote } from '../systems/notify';
import {
  GovDept,
  GovFilter,
  computeFleetComplianceSummary,
  govIconSvg,
} from './government/types';
import { renderDmvTab, renderRegistrationModal } from './government/dmvTab';
import { renderCustomsTab } from './government/customsTab';
import { renderComplianceTab } from './government/complianceTab';
import { renderLicensesTab } from './government/licensesTab';

let activeDept: GovDept = 'dmv';
let selectedGovFilter: GovFilter = 'registered';
let activeRegistrationTruckId: number | null = null;
let selectedRegCity = '';
let previewPlateCache = '';
let useSpecialVanityPlate = false;
let vanityDraft = '';
let dmvPage = 1;

function getAvailableHubs(S: any) {
  const owned = getOwnedHubs(S);
  return owned.length > 0 ? owned : REGIONAL_HUBS;
}

action('gov-modal-noop', () => {
  // Absorbs clicks inside dialog card so backdrop close handler only fires outside the card
});

action('set-gov-dept', (d) => {
  const next = (d as { dept?: GovDept }).dept;
  if (next === 'dmv' || next === 'customs' || next === 'compliance' || next === 'licenses') {
    activeDept = next;
    refresh();
  }
});

action('open-gov-licenses', () => {
  activeDept = 'licenses';
  set((S) => {
    S.tab = 'government';
  });
});

action('open-customs-dept', () => {
  activeDept = 'customs';
  set((S) => {
    S.tab = 'government';
  });
});

action('buy-gov-license', (d) => {
  const licId = (d as { id?: string }).id;
  if (licId) buyLicense(licId);
});

action('set-gov-filter', (d) => {
  const next = (d as { filter?: GovFilter }).filter;
  if (next === 'registered' || next === 'unregistered' || next === 'tax_expired' || next === 'inspection_expired') {
    selectedGovFilter = next;
    dmvPage = 1;
    refresh();
  }
});

action('gov-dmv-prev', () => {
  if (dmvPage > 1) {
    dmvPage--;
    refresh();
  }
});

action('gov-dmv-next', () => {
  dmvPage++;
  refresh();
});

action('open-reg-modal', (d) => {
  const id = parseInt((d as { id?: string }).id || '', 10);
  if (!Number.isFinite(id)) return;
  const S = (window as any).__getStore?.();
  const hubs = getAvailableHubs(S);
  const truck = (S?.fleet || []).find((t: any) => t.id === id);
  const match = truck ? hubs.find((h) => h.city.toUpperCase() === (truck.loc || '').toUpperCase()) : null;
  const initialCity = (match || hubs[0])?.city.toUpperCase() || 'LAGOS';

  activeRegistrationTruckId = id;
  selectedRegCity = initialCity;
  previewPlateCache = generateLicensePlate(initialCity);
  useSpecialVanityPlate = false;
  vanityDraft = '';
  refresh();
});

action('close-reg-modal', () => {
  activeRegistrationTruckId = null;
  useSpecialVanityPlate = false;
  vanityDraft = '';
  refresh();
});

action('change-reg-city', (d) => {
  const nextCity = ((d as { value?: string }).value || '').toUpperCase();
  if (!nextCity) return;
  selectedRegCity = nextCity;
  previewPlateCache = generateLicensePlate(nextCity);
  refresh();
});

action('toggle-vanity-option', () => {
  useSpecialVanityPlate = !useSpecialVanityPlate;
  refresh();
});

action('reg-vanity-input', (d) => {
  const raw = (d as { value?: string }).value || '';
  vanityDraft = raw;
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 10);
  const previewEl = document.getElementById('reg-plate-preview');
  if (previewEl) {
    previewEl.textContent = cleaned || previewPlateCache;
  }
});

action('submit-vehicle-registration', () => {
  if (!activeRegistrationTruckId) return;
  const truckId = activeRegistrationTruckId;
  let ok = false;
  set((S) => {
    const citySelect = document.getElementById('reg-city-select') as HTMLSelectElement | null;
    const vanityInput = document.getElementById('reg-vanity-input') as HTMLInputElement | null;
    const hubs = getAvailableHubs(S);
    const city = citySelect?.value || selectedRegCity || hubs[0]?.city || 'LAGOS';
    const customPlate = useSpecialVanityPlate ? (vanityInput?.value ?? vanityDraft).trim() : '';

    ok = registerTruckAtCity(S, truckId, city, customPlate);
    if (ok) {
      activeRegistrationTruckId = null;
      useSpecialVanityPlate = false;
      vanityDraft = '';
    }
  });
});

action('renew-truck-tax', (d) => {
  const truckId = parseInt((d as { id?: string }).id || '', 10);
  if (!Number.isFinite(truckId)) return;
  set((S) => {
    renewVehicleRoadTax(S, truckId);
  });
});

action('bulk-renew-fleet-tax', () => {
  set((S) => {
    bulkRenewFleetRoadTax(S);
  });
});

action('inspect-truck-safety', (d) => {
  const truckId = parseInt((d as { id?: string }).id || '', 10);
  if (!Number.isFinite(truckId)) return;
  set((S) => {
    performVehicleInspection(S, truckId);
  });
});

action('buy-ez-pass', () => {
  set((S) => {
    buyEzPass(S);
  });
});

action('buy-customs-bond', () => {
  set((S) => {
    buyCustomsBond(S);
  });
});

action('buy-operating-authority', (d) => {
  const authId = (d as { id?: string }).id;
  if (!authId) return;
  const auth = OPERATING_AUTHORITIES[authId];
  if (!auth) return;
  set((S) => {
    const err = CustomsEngine.purchaseAuthority(S, authId);
    if (err) {
      toast(err, 'err');
      return;
    }
    pushNote(S, `${auth.name} (${auth.region}) granted for international corridors (-${fmt(auth.cost)}).`, {
      title: 'OPERATING AUTHORITY ISSUED',
      type: 'compliance',
      priority: 1,
    });
    toast(`Acquired ${auth.name}`, 'success');
  });
});

action('pay-dot-violation', (d) => {
  const id = parseInt((d as { id?: string }).id || '', 10);
  if (!Number.isFinite(id)) return;
  set((S) => {
    payViolation(S, id);
  });
});

action('pay-all-dot-violations', () => {
  set((S) => {
    payAllViolations(S);
  });
});

export default {
  id: 'government',
  label: 'Ministry of Transport',
  icon: 'award',
  hidden: false,
  render(S: any) {
    const fleet = Array.isArray(S?.fleet) ? S.fleet : [];
    const availableHubs = getAvailableHubs(S);
    const now = Date.now();
    const summary = computeFleetComplianceSummary(fleet, now);
    const violations = Array.isArray(S?.violations) ? S.violations : [];
    const unpaidViolations = violations.filter((v: any) => !v.paid).length;
    const dmvActionCount = summary.unregisteredCount + summary.taxExpiredCount + summary.inspectionExpiredCount;
    const bulkTaxTotal = summary.taxRenewEligibleCount * GOV_FEES.ROAD_TAX;
    const canBulkRenew = summary.taxRenewEligibleCount > 0 && Number(S?.money || 0) >= bulkTaxTotal;

    const deptButton = (dept: GovDept, label: string, badgeCount?: number) => {
      const active = activeDept === dept;
      return `
        <button
          type="button"
          data-act="set-gov-dept"
          data-dept="${dept}"
          class="min-h-[42px] px-2 rounded-lg text-[12px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${active ? 'bg-amber-400 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-slate-200'}"
        >
          <span>${label}</span>
          ${
            badgeCount && badgeCount > 0
              ? `<span class="font-mono tabular-nums text-[10.5px] ${active ? 'text-slate-950/75' : 'text-rose-400'}">${badgeCount}</span>`
              : ''
          }
        </button>
      `;
    };

    let tabHtml = '';
    if (activeDept === 'dmv') {
      const dmvResult = renderDmvTab({
        S,
        fleet,
        summary,
        selectedFilter: selectedGovFilter,
        page: dmvPage,
        ownedCityCount: availableHubs.length,
        now,
      });
      dmvPage = dmvResult.clampedPage;
      tabHtml = dmvResult.html;
    } else if (activeDept === 'customs') {
      tabHtml = renderCustomsTab(S, now);
    } else if (activeDept === 'compliance') {
      tabHtml = renderComplianceTab(S, summary);
    } else {
      tabHtml = renderLicensesTab(S);
    }

    const activeRegTruck = activeRegistrationTruckId
      ? fleet.find((t: any) => t.id === activeRegistrationTruckId)
      : null;

    return `
      <div class="py-2.5 pb-24 space-y-3 max-w-[780px] mx-auto">
        <!-- Executive Header & Compliance Summary -->
        <header class="rounded-2xl bg-gradient-to-br from-[#141d31] to-[#0e1627] border border-slate-800 p-4 space-y-3.5">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-11 h-11 rounded-xl bg-amber-400/12 border border-amber-400/30 text-amber-300 grid place-items-center shrink-0">
                ${govIconSvg('landmark', 'w-5 h-5')}
              </div>
              <div class="min-w-0">
                <h2 class="m-0 text-[16px] font-extrabold text-slate-100 truncate">Ministry of Transport</h2>
                <div class="text-[11.5px] text-slate-400 mt-0.5 truncate">
                  Vehicle plates, DOT inspections, customs &amp; carrier authority
                </div>
              </div>
            </div>

            <button
              type="button"
              data-act="bulk-renew-fleet-tax"
              ${canBulkRenew ? '' : 'disabled'}
              class="w-full sm:w-auto min-h-[40px] px-3.5 rounded-xl text-[12px] font-extrabold cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 ${summary.taxRenewEligibleCount > 0 ? 'bg-amber-400 hover:bg-amber-300 text-slate-950' : 'bg-slate-800 text-slate-300'}"
            >
              ${
                summary.taxRenewEligibleCount > 0
                  ? `Renew ${summary.taxRenewEligibleCount} Tax · ${fmt(bulkTaxTotal)}`
                  : 'All Taxes Current'
              }
            </button>
          </div>

          <div class="grid grid-cols-4 divide-x divide-slate-800 pt-3 border-t border-slate-800/90">
            <div class="pr-2.5">
              <div class="text-[10.5px] text-slate-400">Compliance</div>
              <div class="mt-0.5 font-mono tabular-nums text-[15px] font-bold ${summary.rateTextClass}">${summary.complianceRate}%</div>
            </div>
            <div class="px-2.5">
              <div class="text-[10.5px] text-slate-400">Registered</div>
              <div class="mt-0.5 font-mono tabular-nums text-[15px] font-bold text-slate-100">${summary.registeredCount}/${summary.totalFleet}</div>
            </div>
            <div class="px-2.5">
              <div class="text-[10.5px] text-slate-400">Tax Due</div>
              <div class="mt-0.5 font-mono tabular-nums text-[15px] font-bold ${summary.taxExpiredCount > 0 ? 'text-amber-300' : 'text-slate-100'}">${summary.taxExpiredCount}</div>
            </div>
            <div class="pl-2.5">
              <div class="text-[10.5px] text-slate-400">DOT Due</div>
              <div class="mt-0.5 font-mono tabular-nums text-[15px] font-bold ${summary.inspectionExpiredCount > 0 ? 'text-orange-400' : 'text-slate-100'}">${summary.inspectionExpiredCount}</div>
            </div>
          </div>
        </header>

        <!-- Segmented Department Navigation -->
        <nav aria-label="Government departments" class="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#0e1627] border border-slate-800">
          ${deptButton('dmv', 'DMV', dmvActionCount)}
          ${deptButton('customs', 'Customs')}
          ${deptButton('compliance', 'Audit', unpaidViolations)}
          ${deptButton('licenses', 'Licenses')}
        </nav>

        ${tabHtml}

        ${
          activeRegTruck
            ? renderRegistrationModal({
                S,
                truck: activeRegTruck,
                availableHubs,
                selectedCity: selectedRegCity || availableHubs[0]?.city.toUpperCase() || 'LAGOS',
                previewPlate: previewPlateCache || generateLicensePlate(selectedRegCity || availableHubs[0]?.city || 'LAGOS'),
                useVanity: useSpecialVanityPlate,
                vanityDraft,
              })
            : ''
        }
      </div>
    `;
  },
};
