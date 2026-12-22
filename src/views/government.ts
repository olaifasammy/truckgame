import { fmt, action, toast, $ } from '../core/ui';
import { set, refresh } from '../core/store';
import { FREIGHT_LICENSES, buyLicense } from '../domain/freight/licenses';
import {
  getTruckCode,
  getTruckRegistrationStatus,
  registerTruckAtCity,
  renewVehicleRoadTax,
  bulkRenewFleetRoadTax,
  performVehicleInspection,
  generateLicensePlate,
  GOV_FEES,
  payViolation,
  payAllViolations,
  getCompanySafetyRating,
  buyEzPass,
  buyCustomsBond
} from '../domain/trucks/registration';
import { TRUCK_MODELS } from '../domain/trucks/trucks.data';
import { getOwnedHubs, REGIONAL_HUBS } from '../domain/logistics/network';

type GovDept = 'dmv' | 'customs' | 'compliance' | 'licenses';
type GovFilter = 'registered' | 'unregistered' | 'tax_expired' | 'inspection_expired';

const GOV_PAGE_SIZE = 6;

let activeDept: GovDept = 'dmv';
let selectedGovFilter: GovFilter = 'registered';
let activeRegistrationTruckId: number | null = null;
let useSpecialVanityPlate = false;
let dmvPage = 1;

action('set-gov-dept', d => {
  activeDept = ((d as any).dept as GovDept) || 'dmv';
  refresh();
});

action('open-gov-licenses', () => {
  activeDept = 'licenses';
  set(S => { S.tab = 'government'; });
  refresh();
});

action('buy-gov-license', d => {
  const licId = (d as any).id;
  if (buyLicense(licId)) {
    refresh();
  }
});

action('set-gov-filter', d => {
  selectedGovFilter = ((d as any).filter as GovFilter) || 'registered';
  dmvPage = 1;
  refresh();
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

action('toggle-vanity-option', d => {
  useSpecialVanityPlate = !useSpecialVanityPlate;
  refresh();
});

action('open-reg-modal', d => {
  activeRegistrationTruckId = parseInt((d as any).id, 10);
  useSpecialVanityPlate = false;
  refresh();
});

action('close-reg-modal', () => {
  activeRegistrationTruckId = null;
  useSpecialVanityPlate = false;
  refresh();
});

action('submit-vehicle-registration', d => {
  const S = (window as any).__getStore?.();
  if (!S || !activeRegistrationTruckId) return;

  const citySelect = document.getElementById('reg-city-select') as HTMLSelectElement | null;
  const vanityInput = document.getElementById('reg-vanity-input') as HTMLInputElement | null;

  const owned = getOwnedHubs(S);
  const fallbackCity = owned[0]?.city || REGIONAL_HUBS[0]?.city || 'DEPOT';
  const city = citySelect ? citySelect.value : fallbackCity;
  const customPlate = (useSpecialVanityPlate && vanityInput) ? vanityInput.value.trim() : '';

  if (registerTruckAtCity(S, activeRegistrationTruckId, city, customPlate)) {
    activeRegistrationTruckId = null;
    useSpecialVanityPlate = false;
    refresh();
  }
});

action('renew-truck-tax', d => {
  const S = (window as any).__getStore?.();
  if (!S) return;
  const truckId = parseInt((d as any).id, 10);
  if (renewVehicleRoadTax(S, truckId)) {
    refresh();
  }
});

action('bulk-renew-fleet-tax', () => {
  const S = (window as any).__getStore?.();
  if (!S) return;
  bulkRenewFleetRoadTax(S);
  refresh();
});

action('inspect-truck-safety', d => {
  const S = (window as any).__getStore?.();
  if (!S) return;
  const truckId = parseInt((d as any).id, 10);
  performVehicleInspection(S, truckId);
  refresh();
});

action('buy-ez-pass', () => {
  const S = (window as any).__getStore?.();
  if (!S) return;
  if (buyEzPass(S)) refresh();
});

action('buy-customs-bond', () => {
  const S = (window as any).__getStore?.();
  if (!S) return;
  if (buyCustomsBond(S)) refresh();
});

action('pay-dot-violation', d => {
  const S = (window as any).__getStore?.();
  if (!S) return;
  const id = parseInt((d as any).id, 10);
  if (payViolation(S, id)) refresh();
});

action('pay-all-dot-violations', () => {
  const S = (window as any).__getStore?.();
  if (!S) return;
  if (payAllViolations(S)) refresh();
});

export default {
  id: 'government',
  label: 'Ministry of Transport',
  icon: 'award',
  hidden: false,
  render(S: any) {
    const fleet = S.fleet || [];
    const ownedHubs = getOwnedHubs(S);
    const availableHubs = ownedHubs.length > 0 ? ownedHubs : REGIONAL_HUBS;
    const ownedCities = availableHubs.map(h => h.city.toUpperCase());

    // Analytics & Metrics
    let registeredCount = 0;
    let taxExpiredCount = 0;
    let inspectionExpiredCount = 0;
    let unregisteredCount = 0;

    const now = Date.now();

    for (const truck of fleet) {
      const regStatus = getTruckRegistrationStatus(truck);
      if (regStatus.status === 'unregistered') unregisteredCount++;
      else {
        registeredCount++;
        if (truck.taxExpiresAt && now > truck.taxExpiresAt) taxExpiredCount++;
        if (truck.inspectionExpiresAt && now > truck.inspectionExpiresAt) inspectionExpiredCount++;
      }
    }

    const totalFleet = fleet.length;
    const compliantCount = registeredCount - taxExpiredCount - inspectionExpiredCount;
    const complianceRate = totalFleet > 0 ? Math.round((compliantCount / totalFleet) * 100) : 100;
    const rateColor = complianceRate >= 80 ? 'var(--grn)' : complianceRate >= 50 ? 'var(--gold)' : '#ef4444';

    // Filter Fleet for DMV & Safety Departments
    const filteredFleet = fleet.filter((truck: any) => {
      const statusInfo = getTruckRegistrationStatus(truck);
      if (selectedGovFilter === 'registered') return statusInfo.status !== 'unregistered';
      if (selectedGovFilter === 'unregistered') return statusInfo.status === 'unregistered';
      if (selectedGovFilter === 'tax_expired') return statusInfo.status === 'tax_expired';
      if (selectedGovFilter === 'inspection_expired') return statusInfo.status === 'inspection_expired';
      return true;
    });

    const activeRegTruck = activeRegistrationTruckId ? fleet.find((t: any) => t.id === activeRegistrationTruckId) : null;
    const truckHubMatch = activeRegTruck ? availableHubs.find(h => h.city.toUpperCase() === (activeRegTruck.loc || '').toUpperCase()) : null;
    const selectedHub = truckHubMatch || availableHubs[0];
    const defaultCity = selectedHub ? selectedHub.city.toUpperCase() : availableHubs[0].city.toUpperCase();
    const previewPlate = generateLicensePlate(defaultCity);

    return `
      <div style="display:flex; flex-direction:column; gap:16px;">

        <!-- MINISTRY EXECUTIVE HEADER & COMPLIANCE METRICS -->
        <div style="background:linear-gradient(135deg, var(--s1), var(--s2)); border:1px solid var(--line); border-radius:12px; padding:16px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
            <div style="display:flex; align-items:center; gap:12px;">
              <div style="background:rgba(245,158,11,0.15); border:1px solid rgba(245,158,11,0.3); border-radius:10px; padding:10px 14px; font-size:24px;">
                🏛️
              </div>
              <div>
                <h2 style="font-size:18px; font-weight:900; color:var(--tx); margin:0; letter-spacing:0.5px;">MINISTRY OF TRANSPORT & REGULATORY AFFAIRS</h2>
                <p style="font-size:10px; color:var(--mu); margin:2px 0 0 0;">Federal & State Commercial Transit Licensing, TÜV Inspections, Customs Clearances & Safety Audits</p>
              </div>
            </div>

            <button class="btn gold" style="padding:8px 16px; font-size:10px; font-weight:900;" data-act="bulk-renew-fleet-tax">
              ⚡ BULK RENEW ALL ROAD TAXES ($${(GOV_FEES.ROAD_TAX / 1000).toFixed(1)}k/veh)
            </button>
          </div>

          <!-- Stats Grid -->
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(130px, 1fr)); gap:10px; margin-top:16px; border-top:1px solid var(--line); padding-top:12px;">
            <div style="background:var(--bg); padding:10px; border-radius:8px; border:1px solid var(--line);">
              <div style="font-size:8px; color:var(--mu); font-weight:800; text-transform:uppercase;">COMPLIANCE RATING</div>
              <div style="font-size:18px; font-weight:900; color:${rateColor}; font-family:var(--font-mono); margin-top:2px;">${complianceRate}%</div>
              <div style="font-size:7px; color:var(--mu); margin-top:2px;">${compliantCount} of ${totalFleet} Fully Compliant</div>
            </div>

            <div style="background:var(--bg); padding:10px; border-radius:8px; border:1px solid var(--line);">
              <div style="font-size:8px; color:var(--mu); font-weight:800; text-transform:uppercase;">REGISTERED FLEET</div>
              <div style="font-size:18px; font-weight:900; color:var(--grn); font-family:var(--font-mono); margin-top:2px;">${registeredCount}</div>
              <div style="font-size:7px; color:var(--mu); margin-top:2px;">Licensed Vehicles</div>
            </div>

            <div style="background:var(--bg); padding:10px; border-radius:8px; border:1px solid var(--line);">
              <div style="font-size:8px; color:var(--mu); font-weight:800; text-transform:uppercase;">UNREGISTERED</div>
              <div style="font-size:18px; font-weight:900; color:#ef4444; font-family:var(--font-mono); margin-top:2px;">${unregisteredCount}</div>
              <div style="font-size:7px; color:var(--mu); margin-top:2px;">Needs City DOT Registration</div>
            </div>

            <div style="background:var(--bg); padding:10px; border-radius:8px; border:1px solid var(--line);">
              <div style="font-size:8px; color:var(--mu); font-weight:800; text-transform:uppercase;">ROAD TAX DUE</div>
              <div style="font-size:18px; font-weight:900; color:var(--gold); font-family:var(--font-mono); margin-top:2px;">${taxExpiredCount}</div>
              <div style="font-size:7px; color:var(--mu); margin-top:2px;">HVUT Permit Pending</div>
            </div>

            <div style="background:var(--bg); padding:10px; border-radius:8px; border:1px solid var(--line);">
              <div style="font-size:8px; color:var(--mu); font-weight:800; text-transform:uppercase;">INSPECTION DUE</div>
              <div style="font-size:18px; font-weight:900; color:#f97316; font-family:var(--font-mono); margin-top:2px;">${inspectionExpiredCount}</div>
              <div style="font-size:7px; color:var(--mu); margin-top:2px;">TÜV / DOT Test Pending</div>
            </div>
          </div>
        </div>

        <!-- DEPARTMENT SUB-NAVIGATION TABS -->
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:6px; background:var(--bg); padding:4px; border-radius:10px; border:1px solid var(--line);">
          <button class="btn ${activeDept === 'dmv' ? 'gold' : 'alt'}" style="padding:8px 4px; font-size:9px; font-weight:900;" data-act="set-gov-dept" data-dept="dmv">
            🚘 DMV & VEHICLE LICENSING
          </button>
          <button class="btn ${activeDept === 'customs' ? 'gold' : 'alt'}" style="padding:8px 4px; font-size:9px; font-weight:900;" data-act="set-gov-dept" data-dept="customs">
            📜 TOLLS & CUSTOMS AGENCY
          </button>
          <button class="btn ${activeDept === 'compliance' ? 'gold' : 'alt'}" style="padding:8px 4px; font-size:9px; font-weight:900;" data-act="set-gov-dept" data-dept="compliance">
            ⚖️ AUDIT & COMPLIANCE BOARD
          </button>
          <button class="btn ${activeDept === 'licenses' ? 'gold' : 'alt'}" style="padding:8px 4px; font-size:9px; font-weight:900;" data-act="set-gov-dept" data-dept="licenses">
            📜 FREIGHT LICENSES
          </button>
        </div>

        <!-- DEPARTMENT CONTENT PANELS -->
        ${activeDept === 'dmv' ? `
          <!-- 1. DMV & VEHICLE LICENSING BUREAU -->
          <div style="display:flex; flex-direction:column; gap:12px;">
            
            <!-- Filter Bar (REGISTERED, UNREGISTERED, TAX EXPIRED, INSPECTION DUE) -->
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
              <div style="display:flex; gap:6px; flex-wrap:wrap;">
                <button class="btn ${selectedGovFilter === 'registered' ? 'gold' : 'alt'}" style="padding:6px 12px; font-size:9px; font-weight:800;" data-act="set-gov-filter" data-filter="registered">
                  ✅ REGISTERED (${registeredCount})
                </button>
                <button class="btn ${selectedGovFilter === 'unregistered' ? 'gold' : 'alt'}" style="padding:6px 12px; font-size:9px; font-weight:800;" data-act="set-gov-filter" data-filter="unregistered">
                  ⚠️ UNREGISTERED (${unregisteredCount})
                </button>
                <button class="btn ${selectedGovFilter === 'tax_expired' ? 'gold' : 'alt'}" style="padding:6px 12px; font-size:9px; font-weight:800;" data-act="set-gov-filter" data-filter="tax_expired">
                  💳 TAX EXPIRED (${taxExpiredCount})
                </button>
                <button class="btn ${selectedGovFilter === 'inspection_expired' ? 'gold' : 'alt'}" style="padding:6px 12px; font-size:9px; font-weight:800;" data-act="set-gov-filter" data-filter="inspection_expired">
                  🔍 INSPECTION DUE (${inspectionExpiredCount})
                </button>
              </div>

              <span style="font-size:9px; color:var(--mu); font-weight:800; font-family:var(--font-mono);">ACTIVE HUBS: ${ownedCities.length} JURISDICTIONS</span>
            </div>

            <!-- Fleet Registration Cards Grid -->
            ${(() => {
              const dmvTotalPages = Math.max(1, Math.ceil(filteredFleet.length / GOV_PAGE_SIZE));
              if (dmvPage > dmvTotalPages) dmvPage = dmvTotalPages;
              const dmvStart = (dmvPage - 1) * GOV_PAGE_SIZE;
              const pagedDmvFleet = filteredFleet.slice(dmvStart, dmvStart + GOV_PAGE_SIZE);
              return `
            <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(320px, 1fr)); gap:12px;">
              ${pagedDmvFleet.length === 0 ? `
                <div style="grid-column:1/-1; background:var(--bg); border:1px solid var(--line); border-radius:10px; padding:32px; text-align:center; color:var(--mu);">
                  <div style="font-size:24px; margin-bottom:8px;">✅</div>
                  <div style="font-size:12px; font-weight:800; color:var(--tx);">No Vehicles Match Active Filter</div>
                  <div style="font-size:10px; margin-top:4px;">All company transport vehicles are compliant for this filter.</div>
                </div>
              ` : pagedDmvFleet.map((truck: any) => {
                const model = TRUCK_MODELS[truck.modelId] || TRUCK_MODELS['scania_s730'];
                const code = getTruckCode(truck);
                const regInfo = getTruckRegistrationStatus(truck);
                const driver = S.drivers?.find((d: any) => d.id === truck.driverId);

                const comps = Object.values(truck.components || {}) as any[];
                const totalH = comps.reduce((acc, c) => acc + (c?.health ?? 100), 0);
                const avgHealth = comps.length > 0 ? totalH / comps.length : 100;
                const healthColor = avgHealth >= 75 ? 'var(--grn)' : avgHealth >= 50 ? 'var(--gold)' : '#ef4444';

                return `
                  <div style="background:var(--bg); border:1px solid var(--line); border-radius:10px; padding:12px; display:flex; flex-direction:column; gap:10px;">
                    
                    <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                      <div>
                        <div style="display:flex; align-items:center; gap:6px;">
                          <span style="font-size:13px; font-weight:900; color:var(--gold); font-family:var(--font-mono);">${code}</span>
                          <span style="font-size:9px; background:var(--s2); padding:1px 6px; border-radius:3px; color:var(--tx); font-weight:800;">${model.brand} ${model.name}</span>
                        </div>
                        <div style="font-size:8px; color:var(--mu); font-family:var(--font-mono); margin-top:2px;">
                          Odometer: ${Math.round(truck.odometer || 0).toLocaleString()} km · Depoted: <b style="color:var(--tx);">${truck.loc || truck.registeredCity || REGIONAL_HUBS[0]?.city || 'HUB'}</b>
                        </div>
                      </div>

                      <div style="background:${regInfo.badgeBg}; color:${regInfo.color}; border:1px solid ${regInfo.color}44; font-size:7px; font-weight:900; padding:2px 6px; border-radius:4px; font-family:var(--font-mono); text-align:right;">
                        ${regInfo.label}
                      </div>
                    </div>

                    <!-- License Plate Banner -->
                    <div style="background:var(--bg); border:1px dashed ${truck.regNo ? 'rgba(245,158,11,0.4)' : 'rgba(239,68,68,0.4)'}; border-radius:6px; padding:6px 10px; display:flex; justify-content:space-between; align-items:center;">
                      <div>
                        <div style="font-size:7px; color:var(--mu); font-weight:800; text-transform:uppercase;">OFFICIAL LICENSE PLATE</div>
                        <div style="font-size:14px; font-weight:900; color:${truck.regNo ? 'var(--tx)' : '#ef4444'}; font-family:var(--font-mono); letter-spacing:1px; margin-top:1px;">
                          ${truck.regNo ? `🚘 ${truck.regNo}` : '⚠️ UNREGISTERED VEHICLE'}
                        </div>
                      </div>
                      <div style="text-align:right;">
                        <div style="font-size:7px; color:var(--mu); font-weight:800;">CITY JURISDICTION</div>
                        <div style="font-size:10px; font-weight:800; color:var(--gold); font-family:var(--font-mono);">
                          ${truck.registeredCity || 'UNASSIGNED'}
                        </div>
                      </div>
                    </div>

                    <!-- Details Summary -->
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; font-size:8px; color:var(--mu); font-family:var(--font-mono); background:var(--bg); padding:6px 8px; border-radius:4px;">
                      <div>Driver: <b style="color:var(--tx);">${driver ? driver.name : 'Unassigned'}</b></div>
                      <div>Road Tax: <b style="color:${truck.taxExpiresAt && now < truck.taxExpiresAt ? 'var(--grn)' : '#ef4444'};">${truck.taxExpiresAt ? new Date(truck.taxExpiresAt).toLocaleDateString() : 'EXPIRED'}</b></div>
                      <div>Safety Health: <b style="color:${healthColor};">${avgHealth.toFixed(0)}%</b></div>
                      <div>DOT Test: <b style="color:${truck.inspectionExpiresAt && now < truck.inspectionExpiresAt ? 'var(--grn)' : '#ef4444'};">${truck.inspectionExpiresAt ? new Date(truck.inspectionExpiresAt).toLocaleDateString() : 'EXPIRED'}</b></div>
                    </div>

                    <!-- Action Buttons -->
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-top:2px;">
                      ${!truck.regNo ? `
                        <button class="btn gold" style="grid-column:1/-1; padding:6px; font-size:8px; font-weight:900;" data-act="open-reg-modal" data-id="${truck.id}">
                          📝 REGISTER VEHICLE & ISSUE OFFICIAL PLATE ($${(GOV_FEES.REGISTRATION / 1000).toFixed(1)}k)
                        </button>
                      ` : `
                        <button class="btn ${truck.taxExpiresAt && now > truck.taxExpiresAt ? 'gold' : 'alt'}" style="grid-column:1/-1; padding:6px; font-size:8px; font-weight:800;" data-act="renew-truck-tax" data-id="${truck.id}">
                          💳 RENEW TAX ($${(GOV_FEES.ROAD_TAX / 1000).toFixed(1)}k)
                        </button>
                      `}
                    </div>

                  </div>
                `;
              }).join('')}
            </div>
            ${dmvTotalPages > 1 ? `
              <div style="display:flex; justify-content:space-between; align-items:center; background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:8px 12px;">
                <button type="button" class="btn alt" style="padding:5px 12px; font-size:9px; font-weight:800;" data-act="gov-dmv-prev" ${dmvPage <= 1 ? 'disabled' : ''}>← Prev</button>
                <span style="font-size:10px; color:var(--mu); font-family:var(--font-mono);">Page <b style="color:var(--tx);">${dmvPage}</b> of <b style="color:var(--tx);">${dmvTotalPages}</b> (${filteredFleet.length} units)</span>
                <button type="button" class="btn alt" style="padding:5px 12px; font-size:9px; font-weight:800;" data-act="gov-dmv-next" ${dmvPage >= dmvTotalPages ? 'disabled' : ''}>Next →</button>
              </div>
            ` : ''}
            `;
            })()}

          </div>
        ` : activeDept === 'customs' ? (() => {
          const hasEzPass = Boolean(S.ezPass && (!S.ezPassExpiresAt || now <= S.ezPassExpiresAt));
          const hasBond = Boolean(S.customsBond);
          return `
          <!-- 3. TOLLS & CUSTOMS AGENCY -->
          <div style="background:var(--bg); border:1px solid var(--line); border-radius:10px; padding:16px;">
            <h3 style="font-size:14px; font-weight:900; color:var(--tx); margin:0 0 4px 0;">📜 HIGHWAY TOLLS & CROSS-BORDER CUSTOMS AGENCY</h3>
            <p style="font-size:10px; color:var(--mu); margin:0 0 12px 0;">Automated Interstate Toll Passes & Regional Border Tariff Clearances</p>

            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:12px;">
              <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:12px; display:flex; flex-direction:column; justify-content:space-between; gap:10px;">
                <div>
                  <div style="font-size:12px; font-weight:900; color:var(--gold);">🛣️ GLOBAL EZ-PASS TOLL SUBSCRIPTION</div>
                  <div style="font-size:9px; color:var(--mu); margin-top:4px;">Grants 30% discount on all automated highway toll gates across regional trade corridors (1 Year).</div>
                </div>
                ${hasEzPass ? `
                  <div style="font-size:10px; font-weight:900; color:var(--grn);">ACTIVE ${S.ezPassExpiresAt ? `(EXPIRES ${new Date(S.ezPassExpiresAt).toLocaleDateString()})` : ''}</div>
                ` : `
                  <button class="btn gold" style="padding:8px; font-size:9px; font-weight:900;" data-act="buy-ez-pass">
                    PURCHASE ANNUAL EZ-PASS ($${GOV_FEES.EZ_PASS_ANNUAL.toLocaleString()})
                  </button>
                `}
              </div>

              <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:12px; display:flex; flex-direction:column; justify-content:space-between; gap:10px;">
                <div>
                  <div style="font-size:12px; font-weight:900; color:var(--gold);">🛂 CROSS-BORDER FREIGHT TARIFF BOND</div>
                  <div style="font-size:9px; color:var(--mu); margin-top:4px;">Pre-approved customs clearance bond for international freight transits between regions.</div>
                </div>
                ${hasBond ? `
                  <div style="font-size:10px; font-weight:900; color:var(--grn);">ACTIVE BOND</div>
                ` : `
                  <button class="btn gold" style="padding:8px; font-size:9px; font-weight:900;" data-act="buy-customs-bond">
                    POST CUSTOMS CLEARANCE BOND ($${GOV_FEES.CUSTOMS_BOND.toLocaleString()})
                  </button>
                `}
              </div>
            </div>
          </div>
          `;
        })() : activeDept === 'compliance' ? (() => {
          const safety = getCompanySafetyRating(S);
          const violations = (S.violations || []) as any[];
          return `
          <!-- 4. AUDIT & COMPLIANCE BOARD -->
          <div style="background:var(--bg); border:1px solid var(--line); border-radius:10px; padding:16px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
              <div>
                <h3 style="font-size:14px; font-weight:900; color:var(--tx); margin:0 0 4px 0;">⚖️ COMMERCIAL TRANSPORT COMPLIANCE & AUDIT BOARD</h3>
                <p style="font-size:10px; color:var(--mu); margin:0;">Official DOT Safety Ratings, Logbook Audits & Regulatory Infringement Records</p>
              </div>
              ${safety.unpaidCount > 0 ? `
                <button class="btn gold" style="padding:7px 14px; font-size:9px; font-weight:900;" data-act="pay-all-dot-violations">
                  💳 SETTLE ALL FINES ($${safety.unpaidTotal.toLocaleString()})
                </button>
              ` : ''}
            </div>

            <div style="display:flex; flex-direction:column; gap:8px;">
              <div style="background:var(--bg); padding:10px; border-radius:6px; border:1px solid var(--line); display:flex; justify-content:space-between; align-items:center;">
                <div>
                  <span style="font-size:10px; font-weight:900; color:var(--tx);">OPERATOR SAFETY RATING</span>
                  <div style="font-size:8px; color:var(--mu);">Federal Motor Carrier Safety Audit Score (3+ unpaid citations triggers dispatch hold)</div>
                </div>
                <span style="font-size:13px; font-weight:900; color:${safety.color}; font-family:var(--font-mono);">${safety.label}</span>
              </div>

              <div style="background:var(--bg); padding:10px; border-radius:6px; border:1px solid var(--line); display:flex; justify-content:space-between; align-items:center;">
                <div>
                  <span style="font-size:10px; font-weight:900; color:var(--tx);">OUTSTANDING DOT VIOLATIONS</span>
                  <div style="font-size:8px; color:var(--mu);">Unregistered operation, expired permits, speeding & HOS citations</div>
                </div>
                <span style="font-size:13px; font-weight:900; color:${safety.unpaidCount > 0 ? '#ef4444' : 'var(--grn)'}; font-family:var(--font-mono);">
                  ${safety.unpaidCount} UNPAID ($${safety.unpaidTotal.toLocaleString()}) · ${safety.totalViolations} TOTAL
                </span>
              </div>

              ${violations.slice(0, 10).map((v: any) => `
                <div style="background:var(--bg); padding:10px; border-radius:6px; border:1px solid ${v.paid ? 'var(--line)' : 'rgba(239,68,68,0.35)'}; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                  <div>
                    <div style="font-size:10px; font-weight:800; color:var(--tx);">${v.reason}</div>
                    <div style="font-size:8px; color:var(--mu); font-family:var(--font-mono);">
                      ${v.truckCode ? `Unit ${v.truckCode} · ` : ''}${v.driverName ? `${v.driverName} · ` : ''}${new Date(v.at).toLocaleString()}
                    </div>
                  </div>
                  ${v.paid ? `
                    <span style="font-size:9px; font-weight:900; color:var(--grn); font-family:var(--font-mono);">SETTLED ($${v.fine.toLocaleString()})</span>
                  ` : `
                    <button class="btn gold" style="padding:5px 10px; font-size:8px; font-weight:900;" data-act="pay-dot-violation" data-id="${v.id}">
                      PAY $${v.fine.toLocaleString()}
                    </button>
                  `}
                </div>
              `).join('')}
            </div>
          </div>
          `;
        })() : ''}

        <!-- VEHICLE REGISTRATION MODAL OVERLAY -->
        ${activeRegTruck ? `
          <div style="position:fixed; top:0; left:0; right:0; bottom:0; background:var(--bg); z-index:9999; display:flex; justify-content:center; align-items:center; padding:16px;">
            <div style="background:var(--bg); border:1px solid var(--gold); border-radius:12px; width:100%; max-width:440px; padding:20px; display:flex; flex-direction:column; gap:14px;">
              
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <div style="display:flex; align-items:center; gap:8px;">
                  <span style="font-size:20px;">🏛️</span>
                  <div>
                    <div style="font-size:14px; font-weight:900; color:var(--tx);">DOT VEHICLE REGISTRATION</div>
                    <div style="font-size:9px; color:var(--mu); font-family:var(--font-mono);">UNIT CODE: ${getTruckCode(activeRegTruck)}</div>
                  </div>
                </div>
                <button class="btn alt" style="padding:4px 8px; font-size:10px;" data-act="close-reg-modal">✕</button>
              </div>

              <!-- Registration Form Inputs -->
              <div style="display:flex; flex-direction:column; gap:12px; font-size:10px;">
                
                <div>
                  <label style="display:block; font-size:9px; color:var(--mu); font-weight:800; margin-bottom:4px; text-transform:uppercase;">1. SELECT REGISTRATION JURISDICTION / HUB</label>
                  <select id="reg-city-select" style="width:100%; background:var(--bg); border:1px solid var(--line); color:var(--tx); padding:8px; border-radius:6px; font-size:11px; font-weight:800;">
                    ${availableHubs.map(hub => {
                      const hubCity = hub.city.toUpperCase();
                      const isSelected = hubCity === selectedHub?.city.toUpperCase();
                      return `<option value="${hubCity}" ${isSelected ? 'selected' : ''}>${hubCity} DEPOT BUREAU (${hub.region})</option>`;
                    }).join('')}
                  </select>
                </div>

                <!-- Auto-Generated Plate Preview -->
                <div style="background:var(--bg); border:1px solid rgba(245,158,11,0.3); border-radius:8px; padding:10px; text-align:center;">
                  <div style="font-size:8px; color:var(--mu); font-weight:800; text-transform:uppercase;">OFFICIAL ASSIGNED REGISTRATION NUMBER</div>
                  <div style="font-size:18px; font-weight:900; color:var(--gold); font-family:var(--font-mono); letter-spacing:1px; margin-top:2px;">
                    🚘 ${previewPlate}
                  </div>
                  <div style="font-size:7px; color:var(--mu); margin-top:2px;">Generated automatically by City Hub Bureau upon payment</div>
                </div>

                <!-- Vanity Plate Toggle Checkbox -->
                <div style="background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:8px 10px; display:flex; align-items:center; justify-content:space-between; cursor:pointer;" data-act="toggle-vanity-option">
                  <div>
                    <div style="font-size:9px; font-weight:900; color:var(--tx);">Request Special / Vanity Custom Number</div>
                    <div style="font-size:7px; color:var(--mu);">Custom vanity plate fee: +$${(GOV_FEES.REGISTRATION_VANITY - GOV_FEES.REGISTRATION).toLocaleString()} (Total $${GOV_FEES.REGISTRATION_VANITY.toLocaleString()})</div>
                  </div>
                  <input type="checkbox" ${useSpecialVanityPlate ? 'checked' : ''} style="cursor:pointer;" />
                </div>

                ${useSpecialVanityPlate ? `
                  <div>
                    <label style="display:block; font-size:8px; color:var(--gold); font-weight:800; margin-bottom:4px; text-transform:uppercase;">ENTER SPECIAL / VANITY NUMBER</label>
                    <input id="reg-vanity-input" type="text" placeholder="e.g. NEX-001, HAUL-77" style="width:100%; background:var(--bg); border:1px solid var(--gold); color:var(--tx); padding:8px; border-radius:6px; font-size:11px; font-family:var(--font-mono); text-transform:uppercase;" />
                  </div>
                ` : ''}

                <!-- Fee Breakdown -->
                <div style="background:var(--bg); border:1px solid var(--line); border-radius:6px; padding:10px; font-size:9px; color:var(--mu); font-family:var(--font-mono); display:flex; flex-direction:column; gap:4px;">
                  <div style="display:flex; justify-content:space-between;">
                    <span>Registration & License Plate Fee:</span>
                    <b style="color:var(--tx);">$${(useSpecialVanityPlate ? GOV_FEES.REGISTRATION_VANITY : GOV_FEES.REGISTRATION).toLocaleString()}</b>
                  </div>
                  <div style="display:flex; justify-content:space-between;">
                    <span>Includes 1-Year HVUT Road Permit:</span>
                    <b style="color:var(--grn);">1 Year Included</b>
                  </div>
                  <div style="display:flex; justify-content:space-between;">
                    <span>Includes 1-Year TÜV / DOT Pass:</span>
                    <b style="color:var(--grn);">1 Year Included</b>
                  </div>
                </div>

              </div>

              <!-- Modal Buttons -->
              <div style="display:flex; gap:8px; margin-top:4px;">
                <button class="btn alt" style="flex:1; padding:8px; font-size:10px; font-weight:800;" data-act="close-reg-modal">
                  CANCEL
                </button>
                <button class="btn gold" style="flex:2; padding:8px; font-size:10px; font-weight:900;" data-act="submit-vehicle-registration">
                  🏛️ ISSUE REGISTRATION PAPERS ($${((useSpecialVanityPlate ? GOV_FEES.REGISTRATION_VANITY : GOV_FEES.REGISTRATION) / 1000).toFixed(1)}k)
                </button>
              </div>

            </div>
          </div>
        ` : ''}

        ${activeDept === 'licenses' ? `
          <!-- 4. COMMERCIAL FREIGHT LICENSES & OPERATING AUTHORITIES -->
          <div style="display:flex; flex-direction:column; gap:10px;">
            <div style="background:var(--bg); border:1px solid var(--line); border-radius:10px; padding:12px;">
              <div style="font-size:11px; font-weight:900; color:var(--gold); text-transform:uppercase; letter-spacing:0.5px;">
                COMMERCIAL FREIGHT OPERATING AUTHORITIES
              </div>
              <div style="font-size:10px; color:var(--mu); margin-top:2px;">
                Acquire specialized carrier authorities to unlock cold-chain, heavy-haul, double-trailer, and ADR hazmat freight contracts.
              </div>
            </div>

            <div style="display:flex; flex-direction:column; gap:8px;">
              ${Object.values(FREIGHT_LICENSES).map(lic => {
                const owned = (S.licenses || ['standard']).includes(lic.id);
                const canAfford = (S.money || 0) >= lic.price;
                return `
                  <div style="background:var(--s1); border:1px solid ${owned ? 'rgba(34,197,94,0.35)' : 'var(--line)'}; border-radius:10px; padding:12px 14px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                    <div style="display:flex; align-items:flex-start; gap:10px; flex:1; min-width:220px;">
                      <div style="font-size:22px; line-height:1;">${lic.icon}</div>
                      <div>
                        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                          <span style="font-size:12px; font-weight:900; color:var(--tx);">${lic.name}</span>
                          <span style="font-size:8.5px; font-family:var(--font-mono); color:var(--gold); background:rgba(13, 148, 136,0.12); border:1px solid rgba(13, 148, 136,0.3); padding:1px 6px; border-radius:4px;">${lic.code}</span>
                        </div>
                        <div style="font-size:10px; color:var(--mu); margin-top:3px; line-height:1.4;">${lic.description}</div>
                        <div style="font-size:9px; color:var(--mu); font-family:var(--font-mono); margin-top:4px;">Unlocks: <b style="color:var(--tx);">${lic.requiredFor}</b></div>
                      </div>
                    </div>
                    <div style="flex-shrink:0;">
                      ${owned ? `
                        <span style="background:rgba(34,197,94,0.14); border:1px solid #22c55e; color:#22c55e; padding:5px 10px; border-radius:6px; font-size:9px; font-weight:900; font-family:var(--font-mono);">
                          ✓ ACTIVE
                        </span>
                      ` : `
                        <button class="btn gold" style="padding:7px 14px; font-size:9.5px; font-weight:900;" data-act="buy-gov-license" data-id="${lic.id}" ${canAfford ? '' : 'disabled'}>
                          ACQUIRE (${fmt(lic.price)})
                        </button>
                      `}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        ` : ''}

      </div>
    `;
  }
};
