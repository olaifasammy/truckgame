import { fmt } from '../../core/ui';
import { TruckModel, TrailerType } from '../../domain/trucks/trucks.types';
import { TRAILERS, TRAILER_PRICES } from '../../domain/trucks/trucks.data';
import { getTruckSilhouetteSvg } from '../../domain/trucks/trucks.visuals';
import { getManufacturerLogoSvg } from '../../domain/trucks/trucks.logos';
import { isRegionUnlocked, getOwnedHubsInRegion, RegionName } from '../../domain/logistics/network';
import { slots } from '../../systems/offices';

const FLEET_PAINT_SWATCHES = [
  { name: 'Arctic White', hex: '#e2e8f0' },
  { name: 'Obsidian Black', hex: '#1e293b' },
  { name: 'Crimson Red', hex: '#b91c1c' },
  { name: 'Royal Blue', hex: '#1d4ed8' },
  { name: 'Emerald Green', hex: '#047857' },
  { name: 'Sunset Gold', hex: '#d97706' },
  { name: 'Burnt Orange', hex: '#c2410c' },
  { name: 'Gunmetal Slate', hex: '#475569' }
];

export function renderConfiguratorModal(
  S: any, 
  selectedModelKey: string | null,
  inspectedModel: TruckModel | null, 
  config: {
    quantity: number,
    trailer: TrailerType | 'none',
    color: string | null,
    region: RegionName | null,
    destination: string,
    buyConfirm: boolean
  },
  totalPrice: number, 
  canAfford: boolean, 
  hasSpace: boolean
) {
  if (!inspectedModel || !selectedModelKey) return '';

  const trailerPrice = config.trailer !== 'none' ? (TRAILER_PRICES[config.trailer as TrailerType] || 15000) : 0;

  return `
    <div style="position:fixed; inset:0; background:rgba(2,6,23,0.72); backdrop-filter:blur(4px); z-index:1500; display:flex; align-items:center; justify-content:center; padding:16px;">
      <div style="background:var(--s1); border:2px solid var(--gold); border-radius:12px; width:100%; max-width:440px; max-height:92vh; overflow-y:auto; padding:18px; position:relative; box-shadow:0 24px 60px rgba(0,0,0,0.2);">
        <!-- Close Modal -->
        <button style="position:absolute; top:12px; right:14px; background:var(--s2); border:none; color:var(--mu); font-size:14px; cursor:pointer; width:28px; height:28px; border-radius:6px; display:grid; place-items:center;" data-act="close-truck-modal">✕</button>
        
        <!-- Order Header with Brand Logo -->
        <div style="border-bottom:1px solid var(--line); padding-bottom:10px; margin-bottom:14px; display:flex; align-items:center; gap:12px;">
          <div style="width:60px; height:40px; background:var(--bg); border:1px solid var(--line); border-radius:6px; display:grid; place-items:center; flex-shrink:0; padding:2px;">
            ${getManufacturerLogoSvg(inspectedModel.brand, 54, 34)}
          </div>
          <div>
            <div style="font-size:10.5px; font-weight:800; color:var(--gold); letter-spacing:1px; text-transform:uppercase;">FACTORY PURCHASE SPECIFICATION</div>
            <h3 style="margin:2px 0 1px; font-size:16px; font-weight:900; color:var(--tx);">${inspectedModel.brand} ${inspectedModel.name}</h3>
            <div style="font-size:10px; color:var(--mu); font-family:var(--font-mono);">${inspectedModel.region} Spec · ${inspectedModel.axle} Chassis · GCWR ${inspectedModel.maxGVW}t</div>
          </div>
        </div>

        <!-- Vehicle Blueprint Graphic (Connected Rig or Bobtail) -->
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:8px 14px; margin-bottom:14px; min-height:68px; display:flex; align-items:center; justify-content:center;">
          ${getTruckSilhouetteSvg(inspectedModel, 'var(--gold)', inspectedModel.axle, config.trailer, config.color || undefined)}
        </div>

        <!-- Cab Paint & Fleet Livery Selector -->
        <div style="margin-bottom:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <span style="font-size:10px; font-weight:800; color:var(--tx); text-transform:uppercase; letter-spacing:0.5px;">Cab Paint &amp; Fleet Livery</span>
            <span style="font-size:10.5px; font-family:var(--font-mono); color:var(--mu);">
              ${config.color ? (FLEET_PAINT_SWATCHES.find(s => s.hex.toLowerCase() === config.color?.toLowerCase())?.name || config.color.toUpperCase()) : 'OEM Factory Standard'}
            </span>
          </div>
          <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap; background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:8px 10px;">
            <button
              type="button"
              data-act="config-color"
              data-color=""
              title="OEM Factory Standard"
              style="height:24px; padding:0 8px; border-radius:6px; font-size:10.5px; font-weight:800; cursor:pointer; background:var(--s1); color:var(--tx); border:${!config.color ? '2px solid var(--gold)' : '1px solid var(--line)'};"
            >OEM</button>
            ${FLEET_PAINT_SWATCHES.map(swatch => {
              const selected = config.color?.toLowerCase() === swatch.hex.toLowerCase();
              return `
                <button
                  type="button"
                  data-act="config-color"
                  data-color="${swatch.hex}"
                  title="${swatch.name}"
                  aria-label="Paint color ${swatch.name}"
                  style="width:24px; height:24px; border-radius:6px; background:${swatch.hex}; cursor:pointer; padding:0; border:${selected ? '2px solid var(--gold)' : '1px solid rgba(148,163,184,0.45)'}; box-shadow:${selected ? '0 0 0 2px rgba(245,158,11,0.3)' : 'none'};"
                ></button>
              `;
            }).join('')}
            <label title="Custom Paint Color" style="margin-left:auto; display:inline-flex; align-items:center; gap:5px; cursor:pointer; font-size:10.5px; font-weight:700; color:var(--mu);">
              <span>CUSTOM</span>
              <input
                type="color"
                data-act="config-color-custom"
                value="${config.color || '#2b4a6f'}"
                aria-label="Custom cab paint color"
                style="width:26px; height:24px; border:1px solid var(--line); border-radius:6px; background:transparent; padding:0; cursor:pointer;"
              />
            </label>
          </div>
        </div>

        <!-- 1. Trailer Attachment Specification -->
        <div style="margin-bottom:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <span style="font-size:10px; font-weight:800; color:var(--tx); text-transform:uppercase; letter-spacing:0.5px;">1. Fifth-Wheel Trailer Coupling</span>
          </div>
          <select data-act="config-trailer" style="width:100%; background:var(--s1); border:1px solid var(--line); color:var(--tx); font-size:11px; font-weight:700; padding:10px; border-radius:8px; outline:none; appearance:none;">
            <option value="none" ${config.trailer === 'none' ? 'selected' : ''}>Bobtail (No Trailer)</option>
            ${inspectedModel.haul.map((h: string) => `
              <option value="${h}" ${config.trailer === h ? 'selected' : ''}>
                ${TRAILERS[h as keyof typeof TRAILERS] || h} (+${fmt(TRAILER_PRICES[h as TrailerType] || 15000)})
              </option>
            `).join('')}
          </select>
        </div>

        <!-- 2. Delivery Destination Depot -->
        <div style="margin-bottom:14px;">
          <div style="font-size:10px; font-weight:800; color:var(--tx); text-transform:uppercase; letter-spacing:0.5px; margin-bottom:8px;">2. Regional Logistics & Depot Delivery</div>
          
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
            <!-- Region Selection -->
            <div>
              <div style="font-size:10.5px; color:var(--mu); text-transform:uppercase; margin-bottom:4px; font-weight:700;">OPERATING REGION</div>
              <select data-act="config-region" style="width:100%; background:var(--s1); border:1px solid var(--line); color:var(--tx); font-size:10px; font-weight:700; padding:8px; border-radius:6px; outline:none; appearance:none;">
                ${(() => {
                  const allRegions: RegionName[] = ['Africa', 'Europe', 'America', 'Asia'];
                  const unlocked = allRegions.filter(r => isRegionUnlocked(S, r));
                  const activeUnlocked = unlocked.length > 0 ? unlocked : ['Africa' as RegionName];
                  return activeUnlocked.map(r => `
                    <option value="${r}" ${config.region === r ? 'selected' : ''}>${r.toUpperCase()}</option>
                  `).join('');
                })()}
              </select>
            </div>

            <!-- Hub Selection (Filtered by Region) -->
            <div>
              <div style="font-size:10.5px; color:var(--mu); text-transform:uppercase; margin-bottom:4px; font-weight:700;">HUB TERMINAL</div>
              <select data-act="config-dest" style="width:100%; background:var(--s1); border:1px solid var(--line); color:var(--tx); font-size:10px; font-weight:700; padding:8px; border-radius:6px; outline:none; appearance:none;">
                ${(() => {
                  const activeRegion = config.region || 'Africa';
                  const regionHubs = getOwnedHubsInRegion(S, activeRegion);
                  if (regionHubs.length === 0) return `<option value="">NO HUB ACQUIRED IN ${activeRegion.toUpperCase()}</option>`;
                  return regionHubs.map(hub => `
                    <option value="${hub.city}" ${config.destination === hub.city ? 'selected' : ''}>
                      ${hub.city} DEPOT
                    </option>
                  `).join('');
                })()}
              </select>
            </div>
          </div>
          
          ${(() => {
            const activeRegion = config.region || 'Africa';
            const regionHubs = getOwnedHubsInRegion(S, activeRegion);
            if (regionHubs.length === 0) {
              return `
                <div style="margin-top:8px; padding:10px; background:rgba(220,38,38,0.08); border:1px solid rgba(220,38,38,0.28); border-radius:6px; font-size:10.5px; color:var(--red); text-align:center;">
                  <div style="font-weight:800; text-transform:uppercase; margin-bottom:4px;">⚠️ NO TERMINAL HUB ACQUIRED IN ${activeRegion.toUpperCase()}</div>
                  You hold operating authority in ${activeRegion}, but have not acquired a terminal hub depot in this region yet.
                  <div style="margin-top:6px;">
                    <button class="btn gold" style="padding:4px 10px; font-size:10.5px; font-weight:800;" data-act="tab" data-id="network">
                      ACQUIRE ${activeRegion.toUpperCase()} TERMINAL HUB →
                    </button>
                  </div>
                </div>
              `;
            }
            return '';
          })()}
        </div>

        <!-- 3. Fleet Order Batch Quantity Stepper -->
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:10px 14px; margin-bottom:14px; display:flex; justify-content:space-between; align-items:center;">
          <div>
            <div style="font-size:11px; font-weight:800; color:var(--tx); text-transform:uppercase;">Procurement Quantity</div>
            <div style="font-size:10.5px; color:var(--mu); font-family:var(--font-mono); margin-top:1px;">
              Berths Available: ${slots(S) - S.fleet.length} units
            </div>
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <button class="btn alt" style="width:30px; height:30px; padding:0; font-weight:900;" data-act="config-qty-sub">-</button>
            <span style="font-size:16px; font-weight:900; color:var(--gold); font-family:var(--font-mono); min-width:28px; text-align:center;">${config.quantity}</span>
            <button class="btn alt" style="width:30px; height:30px; padding:0; font-weight:900;" data-act="config-qty-add">+</button>
          </div>
        </div>

        <!-- Commercial Invoice Summary -->
        <div style="background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:12px; margin-bottom:16px; font-size:11px; line-height:1.6;">
          <div style="font-size:10.5px; font-weight:800; color:var(--mu); text-transform:uppercase; letter-spacing:0.5px; margin-bottom:6px; border-bottom:1px solid var(--line); padding-bottom:4px;">
            COMMERCIAL INVOICE ITEMIZED BREAKDOWN
          </div>
          <div style="display:flex; justify-content:space-between; color:var(--mu);">
            <span>Base Tractor Unit MSRP (${config.quantity}x):</span>
            <span style="font-family:var(--font-mono); color:var(--tx);">${fmt(inspectedModel.price * config.quantity)}</span>
          </div>
          ${trailerPrice > 0 ? `
            <div style="display:flex; justify-content:space-between; color:var(--mu);">
              <span>Coupled Trailer Package (${config.quantity}x):</span>
              <span style="font-family:var(--font-mono); color:var(--tx);">${fmt(trailerPrice * config.quantity)}</span>
            </div>
          ` : ''}
          <div style="display:flex; justify-content:space-between; font-weight:800; color:var(--tx); border-top:1px solid var(--line); margin-top:6px; padding-top:6px; font-size:12px;">
            <span>Total Capital Investment:</span>
            <span style="font-family:var(--font-mono); color:var(--grn); font-size:14px;">${fmt(totalPrice)}</span>
          </div>
        </div>

        <!-- Order Confirmation CTA -->
        <button class="btn ${config.buyConfirm ? 'danger' : 'gold'}" style="width:100%; padding:12px; font-size:12px; font-weight:900; letter-spacing:0.5px; text-transform:uppercase; ${config.buyConfirm ? 'background:#dc2626; color:#ffffff; border:1px solid #ef4444;' : ''}" data-act="execute-batch-buy" ${!canAfford || !hasSpace || !config.destination ? 'disabled' : ''}>
          ${!hasSpace ? 'TERMINAL BERTH CAPACITY EXCEEDED' : !canAfford ? 'INSUFFICIENT OPERATING CAPITAL' : !config.destination ? 'SELECT VALID DELIVERY DEPOT' : config.buyConfirm ? `⚠️ CONFIRM PAYMENT OF ${fmt(totalPrice)} (TAP AGAIN)` : `EXECUTE COMMERCIAL PURCHASE (${fmt(totalPrice)})`}
        </button>
      </div>
    </div>
  `;
}
