import { fmt } from '../../core/ui';
import { ic } from '../../core/icons';
import { PART_BASE_PRICES, getWholesalePartPrice } from '../../domain/trucks/maintenance';
import { isRegionUnlocked, getOwnedHubsInRegion, RegionName, REGIONAL_HUBS } from '../../domain/logistics/network';
import { getHubFacility, canStorePartsInHub } from '../../domain/hubs/hub-facility';
import { getPartIllustrationSvg } from './PartsVisuals';

export interface PartCatalogItem {
  key: string;
  sku: string;
  label: string;
  category: 'Powertrain' | 'Chassis' | 'Safety' | 'Body' | 'Filters' | 'Fluids';
  spec: string;
  desc: string;
}

export const PART_CATALOG: PartCatalogItem[] = [
  { key: 'engine', sku: 'NH-PWR-401', label: 'Crate Diesel Engine Assembly', category: 'Powertrain', spec: '13–16L Class 8', desc: 'Remanufactured heavy-duty block, twin-scroll turbocharger & injector rail kit.' },
  { key: 'transmission', sku: 'NH-PWR-412', label: '12-Speed Automated Gearbox', category: 'Powertrain', spec: 'AMT Overdrive', desc: 'Complete synchromesh assembly with pneumatic clutch actuator module.' },
  { key: 'suspension', sku: 'NH-CHS-208', label: 'Air-Ride Axle & Suspension Kit', category: 'Chassis', spec: 'Heavy Tandem', desc: 'High-load air bellows, hydraulic dampers, and hardened kingpin bushings.' },
  { key: 'brakes', sku: 'NH-SAF-104', label: 'Pneumatic Disc Brake Set', category: 'Safety', spec: 'ABS / EBS Rated', desc: 'Vented 430mm rotors, dual-piston calipers, and spring air chambers.' },
  { key: 'tires', sku: 'NH-CHS-225', label: 'Commercial Steer & Drive Tires', category: 'Chassis', spec: '315/80R22.5', desc: 'All-weather low-rolling-resistance radial fleet tire set.' },
  { key: 'windshield', sku: 'NH-BDY-309', label: 'Laminated Cab Windshield', category: 'Body', spec: 'Acoustic Glass', desc: 'Impact-rated multi-layer laminated safety glass with perimeter seal.' },
  { key: 'fuelFilter', sku: 'NH-FLT-051', label: 'Primary Fuel Water Separator', category: 'Filters', spec: '5-Micron Spin-On', desc: 'High-flow diesel water-separation cartridge for severe duty routes.' },
  { key: 'oilFilter', sku: 'NH-FLT-052', label: 'Synthetic Oil Filter Cartridge', category: 'Filters', spec: 'Extended Drain', desc: 'High-capacity synthetic media filter for long-haul intervals.' },
  { key: 'airFilter', sku: 'NH-FLT-058', label: 'Dual-Stage Intake Air Filter', category: 'Filters', spec: 'Dust-Guard', desc: 'High-efficiency radial seal intake element for arid & gravel corridors.' },
  { key: 'oil', sku: 'NH-FLD-015', label: '15W-40 Heavy Duty Engine Oil', category: 'Fluids', spec: 'API CK-4 Drum', desc: 'Full-synthetic commercial crankcase lubricant for high-torque diesels.' },
  { key: 'coolant', sku: 'NH-FLD-022', label: 'Extended-Life Coolant (OAT)', category: 'Fluids', spec: '50/50 Premix', desc: 'Organic acid technology radiator fluid with cavitation protection.' },
  { key: 'adBlue', sku: 'NH-FLD-032', label: 'DEF / AdBlue Emissions Fluid', category: 'Fluids', spec: 'ISO-22241 SCR', desc: 'Ultra-pure urea solution for Euro 6 & EPA aftertreatment systems.' }
];

const CATEGORIES = ['All', 'Powertrain', 'Chassis', 'Safety', 'Body', 'Filters', 'Fluids'] as const;

export interface PartsMarketViewState {
  selectedRegion: RegionName | null;
  selectedHubId: string | null;
  category: string;
  searchText: string;
  quantities: Record<string, number>;
  lastOrderReceipt: {
    label: string;
    qty: number;
    hubCity: string;
    totalCost: number;
    at: number;
  } | null;
}

export function renderPartsMarket(S: any, state: PartsMarketViewState): string {
  const allRegions: RegionName[] = ['Africa', 'Europe', 'America', 'Asia'];
  const unlockedRegions = allRegions.filter(r => isRegionUnlocked(S, r));
  const activeUnlocked = unlockedRegions.length > 0 ? unlockedRegions : ['Africa' as RegionName];

  const ownedIds: string[] = S.depots || ['hub_lagos'];
  let activeRegion = state.selectedRegion && activeUnlocked.includes(state.selectedRegion)
    ? state.selectedRegion
    : null;

  if (!activeRegion) {
    const initialHub = REGIONAL_HUBS.find(h => h.id === (state.selectedHubId || ownedIds[0]));
    activeRegion = (initialHub && activeUnlocked.includes(initialHub.region))
      ? initialHub.region
      : activeUnlocked[0];
  }

  const regionHubs = getOwnedHubsInRegion(S, activeRegion);
  const selectedHub = (state.selectedHubId && regionHubs.some(h => h.id === state.selectedHubId))
    ? regionHubs.find(h => h.id === state.selectedHubId)!
    : (regionHubs[0] || null);

  const targetHubId = selectedHub ? selectedHub.id : '';
  const fac = targetHubId ? getHubFacility(S, targetHubId) : null;
  const inv: Record<string, number> = fac?.partsInventory || {};
  const capInfo = targetHubId
    ? canStorePartsInHub(S, targetHubId, 0)
    : { ok: false, current: 0, capacity: 0 };
  const freeRackSpace = Math.max(0, capInfo.capacity - capInfo.current);
  const rackPct = capInfo.capacity > 0 ? Math.min(100, Math.round((capInfo.current / capInfo.capacity) * 100)) : 0;

  const q = state.searchText.trim().toLowerCase();
  const filteredParts = PART_CATALOG.filter(p => {
    if (state.category !== 'All' && p.category !== state.category) return false;
    if (!q) return true;
    return p.label.toLowerCase().includes(q)
      || p.sku.toLowerCase().includes(q)
      || p.category.toLowerCase().includes(q)
      || p.spec.toLowerCase().includes(q)
      || p.desc.toLowerCase().includes(q);
  });

  return `
    <div style="display:flex; flex-direction:column; gap:12px; padding-bottom:24px;">
      <!-- Storefront Header -->
      <div style="background:var(--s1); border:1px solid var(--line); border-radius:12px; padding:14px 16px;">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap;">
          <div>
            <div style="font-size:10px; font-weight:800; color:var(--gold); letter-spacing:0.9px; text-transform:uppercase;">
              NexHaul OEM Parts &amp; Lubricants
            </div>
            <h2 style="margin:2px 0 2px; font-size:18px; font-weight:900; color:var(--tx); letter-spacing:-0.2px;">
              Commercial Spare Parts Marketplace
            </h2>
            <div style="font-size:11px; color:var(--mu);">
              Wholesale assemblies &amp; fluids stocked to hub warehouses · 45–55% off retail repair pricing
            </div>
          </div>

          <div style="display:flex; align-items:center; gap:10px;">
            <div style="text-align:right;">
              <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono); text-transform:uppercase;">Operating Capital</div>
              <div style="font-size:15px; font-weight:900; color:var(--grn); font-family:var(--font-mono); font-variant-numeric:tabular-nums;">
                ${fmt(S.money || 0)}
              </div>
            </div>
            <button type="button" class="btn alt" style="padding:7px 11px; font-size:10px; font-weight:800; white-space:nowrap;" data-act="parts-open-workshop">
              Workshop &rarr;
            </button>
          </div>
        </div>
      </div>

      <!-- Destination Region & Warehouse Rack Fulfillment Bar -->
      <div style="background:var(--s1); border:1px solid var(--line); border-radius:12px; padding:12px 14px;">
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:10px;">
          <div>
            <label for="parts-region-sel" style="display:block; font-size:10.5px; font-weight:800; color:var(--mu); text-transform:uppercase; margin-bottom:4px; font-family:var(--font-mono);">
              Operating Region
            </label>
            <select id="parts-region-sel" data-act="parts-select-region" style="width:100%; background:var(--bg); color:var(--tx); border:1px solid var(--line); border-radius:7px; padding:8px 10px; font-size:11px; font-weight:700;">
              ${activeUnlocked.map(r => `<option value="${r}" ${r === activeRegion ? 'selected' : ''}>${r.toUpperCase()}</option>`).join('')}
            </select>
          </div>

          <div>
            <label for="parts-hub-sel" style="display:block; font-size:10.5px; font-weight:800; color:var(--mu); text-transform:uppercase; margin-bottom:4px; font-family:var(--font-mono);">
              Destination Hub Warehouse
            </label>
            <select id="parts-hub-sel" data-act="select-parts-hub" style="width:100%; background:var(--bg); color:var(--gold); border:1px solid ${selectedHub ? 'var(--gold)' : 'var(--line)'}; border-radius:7px; padding:8px 10px; font-size:11px; font-weight:800; font-family:var(--font-mono);">
              ${regionHubs.length === 0
                ? `<option value="">NO HUB IN ${activeRegion.toUpperCase()}</option>`
                : regionHubs.map(h => `<option value="${h.id}" ${h.id === targetHubId ? 'selected' : ''}>${h.city} Warehouse</option>`).join('')
              }
            </select>
          </div>
        </div>

        ${selectedHub ? `
          <div style="display:flex; justify-content:space-between; align-items:center; font-size:10px; font-family:var(--font-mono); margin-bottom:6px;">
            <span style="color:var(--mu);">
              ${selectedHub.city} Rack Allocation · Labor-only repairs enabled
            </span>
            <span style="font-weight:800; color:${freeRackSpace === 0 ? 'var(--red)' : 'var(--grn)'}; font-variant-numeric:tabular-nums;">
              ${capInfo.current} / ${capInfo.capacity} units (${freeRackSpace} free)
            </span>
          </div>
          <div style="height:5px; background:var(--bg); border-radius:999px; overflow:hidden; border:1px solid var(--line);">
            <div style="height:100%; width:${rackPct}%; background:${rackPct >= 90 ? 'var(--red)' : 'var(--grn)'};"></div>
          </div>
        ` : `
          <div style="padding:10px; background:rgba(239,68,68,0.08); border:1px solid rgba(239,68,68,0.28); border-radius:8px; display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
            <span style="font-size:10px; color:var(--red); font-weight:700;">
              No terminal hub acquired in ${activeRegion}. Acquire a hub to stock spare parts there.
            </span>
            <button type="button" class="btn gold" style="padding:5px 10px; font-size:10.5px; font-weight:800;" data-act="tab" data-id="network">
              Acquire Hub &rarr;
            </button>
          </div>
        `}
      </div>

      ${state.lastOrderReceipt && (Date.now() - state.lastOrderReceipt.at) < 45000 ? `
        <div style="background:rgba(16,185,129,0.10); border:1px solid rgba(16,185,129,0.35); border-radius:10px; padding:10px 14px; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
          <div style="font-size:11px; color:var(--tx);">
            <strong style="color:var(--grn);">Order Confirmed</strong>
            <span style="color:var(--mu);"> · </span>
            <span>${state.lastOrderReceipt.qty}x ${state.lastOrderReceipt.label} stocked in ${state.lastOrderReceipt.hubCity}</span>
          </div>
          <span style="font-size:11px; font-weight:800; color:var(--grn); font-family:var(--font-mono); font-variant-numeric:tabular-nums;">
            -${fmt(state.lastOrderReceipt.totalCost)}
          </span>
        </div>
      ` : ''}

      <!-- Search + Category Toolbar -->
      <div style="display:flex; flex-direction:column; gap:8px;">
        <div style="position:relative;">
          <input
            id="parts-search-input"
            type="text"
            placeholder="Search OEM part name, SKU, or spec (e.g. brakes, 15W-40, NH-PWR)..."
            value="${state.searchText.replace(/"/g, '&quot;')}"
            data-act="parts-search"
            style="width:100%; background:var(--s1); border:1px solid var(--line); border-radius:8px; padding:10px 32px 10px 36px; color:var(--tx); font-size:11px; font-weight:600; outline:none;"
          />
          <div style="position:absolute; left:12px; top:50%; transform:translateY(-50%); color:var(--mu); font-size:14px;">${ic('search')}</div>
          ${state.searchText ? `<button type="button" data-act="parts-clear-search" aria-label="Clear search" style="position:absolute; right:8px; top:50%; transform:translateY(-50%); background:none; border:none; color:var(--mu); cursor:pointer; font-size:12px;">✕</button>` : ''}
        </div>

        <div style="display:flex; gap:6px; overflow-x:auto; padding-bottom:2px;">
          ${CATEGORIES.map(cat => `
            <button
              type="button"
              class="btn ${state.category === cat ? 'gold' : 'alt'}"
              style="padding:6px 12px; font-size:10px; font-weight:800; white-space:nowrap; flex-shrink:0;"
              data-act="parts-category"
              data-category="${cat}"
            >${cat}</button>
          `).join('')}
        </div>
      </div>

      <!-- Product Catalog Grid -->
      ${filteredParts.length === 0 ? `
        <div style="background:var(--s1); border:1px solid var(--line); border-radius:12px; padding:32px 16px; text-align:center; color:var(--mu); font-size:11px; font-family:var(--font-mono);">
          No OEM spare parts match "${state.searchText}" in ${state.category}.
        </div>
      ` : `
        <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(290px, 1fr)); gap:12px;">
          ${filteredParts.map(item => {
            const stock = inv[item.key] || 0;
            const qty = Math.max(1, state.quantities[item.key] || 1);
            const retail = PART_BASE_PRICES[item.key] || 500;
            const unitPrice = getWholesalePartPrice(item.key, qty);
            const totalCost = unitPrice * qty;
            const savingsPct = Math.round((1 - unitPrice / retail) * 100);
            const hasHub = Boolean(targetHubId);
            const hasRack = hasHub && (capInfo.current + qty <= capInfo.capacity);
            const hasCash = (S.money || 0) >= totalCost;
            const canBuy = hasHub && hasRack && hasCash;

            let ctaLabel = `Order ${qty}x · ${fmt(totalCost)}`;
            if (!hasHub) ctaLabel = 'Select Hub Warehouse';
            else if (!hasRack) ctaLabel = `Rack Full (${freeRackSpace} free)`;
            else if (!hasCash) ctaLabel = `Need ${fmt(totalCost)}`;

            return `
              <article style="background:var(--s1); border:1px solid var(--line); border-radius:12px; overflow:hidden; display:flex; flex-direction:column; justify-content:space-between;">
                <!-- Studio Product Visual Stage -->
                <div style="background:linear-gradient(180deg, #0f172a 0%, #162238 100%); border-bottom:1px solid var(--line); padding:12px 14px 10px; position:relative;">
                  <div style="display:flex; justify-content:space-between; align-items:center; font-size:10.5px; font-family:var(--font-mono); margin-bottom:4px;">
                    <span style="color:var(--mu); font-weight:700;">${item.sku}</span>
                    <span style="color:${stock > 0 ? 'var(--gold)' : 'var(--mu)'}; font-weight:800; font-variant-numeric:tabular-nums;">
                      ${stock} in rack
                    </span>
                  </div>
                  <div style="height:98px; display:flex; align-items:center; justify-content:center;">
                    ${getPartIllustrationSvg(item.key)}
                  </div>
                </div>

                <!-- Product Specification & Order Module -->
                <div style="padding:14px; display:flex; flex-direction:column; gap:10px; flex:1; justify-content:space-between;">
                  <div>
                    <div style="font-size:10px; color:var(--gold); font-weight:700; font-family:var(--font-mono);">
                      ${item.category} · ${item.spec}
                    </div>
                    <h3 style="margin:3px 0 4px; font-size:14px; font-weight:800; color:var(--tx); line-height:1.25;">
                      ${item.label}
                    </h3>
                    <p style="margin:0; font-size:11px; color:var(--mu); line-height:1.4;">
                      ${item.desc}
                    </p>
                  </div>

                  <div style="display:flex; flex-direction:column; gap:8px; border-top:1px solid var(--line); padding-top:10px;">
                    <!-- Pricing Line -->
                    <div style="display:flex; justify-content:space-between; align-items:baseline; gap:8px;">
                      <div style="display:flex; align-items:baseline; gap:6px; font-family:var(--font-mono); font-variant-numeric:tabular-nums;">
                        <span style="font-size:16px; font-weight:900; color:var(--grn);">${fmt(unitPrice)}</span>
                        <span style="font-size:10px; color:var(--mu); text-decoration:line-through;">${fmt(retail)}</span>
                      </div>
                      <span style="font-size:10px; font-weight:800; color:${qty >= 4 ? 'var(--gold)' : 'var(--grn)'}; font-family:var(--font-mono);">
                        -${savingsPct}% ${qty >= 4 ? 'Bulk Tier' : '(4+ = -55%)'}
                      </span>
                    </div>

                    <!-- Quantity Selector Row -->
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:5px 8px;">
                      <div style="display:flex; align-items:center; gap:6px;">
                        <button type="button" class="btn alt" style="width:28px; height:28px; padding:0; font-weight:900;" data-act="parts-qty-sub" data-part="${item.key}" aria-label="Decrease quantity">-</button>
                        <span style="min-width:26px; text-align:center; font-size:13px; font-weight:900; color:var(--tx); font-family:var(--font-mono); font-variant-numeric:tabular-nums;">
                          ${qty}
                        </span>
                        <button type="button" class="btn alt" style="width:28px; height:28px; padding:0; font-weight:900;" data-act="parts-qty-add" data-part="${item.key}" aria-label="Increase quantity">+</button>
                      </div>
                      <div style="display:flex; gap:4px;">
                        <button type="button" class="btn ${qty === 1 ? 'gold' : 'alt'}" style="padding:4px 8px; font-size:10.5px; font-weight:800;" data-act="parts-qty-set" data-part="${item.key}" data-qty="1">1x</button>
                        <button type="button" class="btn ${qty === 4 ? 'gold' : 'alt'}" style="padding:4px 8px; font-size:10.5px; font-weight:800;" data-act="parts-qty-set" data-part="${item.key}" data-qty="4">4x Bulk</button>
                      </div>
                    </div>

                    <!-- Order Button -->
                    <button
                      type="button"
                      class="btn ${canBuy ? 'gold' : 'alt'}"
                      style="width:100%; padding:9px 12px; font-size:11px; font-weight:900; font-family:var(--font-mono); font-variant-numeric:tabular-nums;"
                      data-act="store-buy-part"
                      data-part="${item.key}"
                      data-qty="${qty}"
                      ${canBuy ? '' : 'disabled'}
                    >
                      ${ctaLabel}
                    </button>
                  </div>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      `}
    </div>
  `;
}
