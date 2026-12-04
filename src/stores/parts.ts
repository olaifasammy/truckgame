import { action, fmt, toast } from '../core/ui';
import { set, refresh } from '../core/store';
import { PART_BASE_PRICES, getWholesalePartPrice } from '../domain/trucks/maintenance';
import { REGIONAL_HUBS } from '../domain/logistics/network';
import { getHubFacility } from '../domain/hubs/hub-facility';

let selectedPartsHubId: string | null = null;

const PART_CATALOG: { key: string; label: string; category: string; desc: string }[] = [
  { key: 'engine', label: 'Crate Diesel Engine Assembly', category: 'Powertrain', desc: 'Remanufactured heavy-duty block & turbocharger kit.' },
  { key: 'transmission', label: '12-Speed Automated Gearbox', category: 'Powertrain', desc: 'Complete synchromesh & clutch actuator assembly.' },
  { key: 'suspension', label: 'Air-Ride Axle & Suspension Kit', category: 'Chassis', desc: 'Heavy-load air bellows, shocks, and kingpin bushings.' },
  { key: 'brakes', label: 'Pneumatic Disc Brake Set', category: 'Safety', desc: 'Vented rotors, calipers, and ABS air chambers.' },
  { key: 'tires', label: 'Commercial Steer & Drive Tires', category: 'Chassis', desc: 'All-weather low-rolling-resistance radial tire set.' },
  { key: 'windshield', label: 'Laminated Cab Windshield', category: 'Body', desc: 'Impact-rated acoustic commercial cab glass.' },
  { key: 'fuelFilter', label: 'Primary Fuel Water Separator', category: 'Filters', desc: 'High-flow micron diesel filtration cartridge.' },
  { key: 'oilFilter', label: 'Synthetic Oil Filter Cartridge', category: 'Filters', desc: 'Extended-drain heavy diesel lubrication filter.' },
  { key: 'airFilter', label: 'Dual-Stage Intake Air Filter', category: 'Filters', desc: 'Dust-guard intake element for arid & gravel routes.' },
  { key: 'oil', label: '15W-40 Heavy Duty Engine Oil', category: 'Fluids', desc: 'Full-synthetic commercial crankcase drum.' },
  { key: 'coolant', label: 'Extended-Life Coolant (OAT)', category: 'Fluids', desc: 'Corrosion-inhibiting thermal radiator fluid.' },
  { key: 'adBlue', label: 'DEF / AdBlue Emissions Fluid', category: 'Fluids', desc: 'ISO-22241 SCR catalytic reduction solution.' }
];

action('select-parts-hub', d => {
  selectedPartsHubId = (d as any).value || (d as any).hubId || null;
  refresh();
});

action('store-buy-part', d => {
  const partKey = (d as any).part;
  const qty = Math.max(1, Number((d as any).qty) || 1);
  const unitPrice = getWholesalePartPrice(partKey, qty);
  const totalCost = unitPrice * qty;
  const item = PART_CATALOG.find(p => p.key === partKey);

  set(S => {
    const ownedIds: string[] = S.depots || ['hub_lagos'];
    const hubId = (selectedPartsHubId && ownedIds.includes(selectedPartsHubId)) ? selectedPartsHubId : ownedIds[0];
    const fac = getHubFacility(S, hubId);
    if (!fac.partsInventory) fac.partsInventory = {};
    const rackCap = fac.partsRackCapacity || (fac.level || 1) * 20;
    const currentTotal = Object.values(fac.partsInventory).reduce(
      (sum: number, v: any) => sum + (typeof v === 'number' ? v : 0),
      0
    );

    if (currentTotal + qty > rackCap) {
      toast(`Hub Parts Warehouse full (${currentTotal}/${rackCap}). Upgrade Hub in Garage to expand rack capacity!`, 'err');
      return;
    }
    if ((S.money || 0) < totalCost) {
      toast(`Insufficient funds. Need ${fmt(totalCost)}`, 'err');
      return;
    }
    S.money -= totalCost;
    fac.partsInventory[partKey] = (fac.partsInventory[partKey] || 0) + qty;
    toast(`Purchased ${qty}x ${item?.label || partKey} into ${hubId.replace('hub_', '').toUpperCase()} Warehouse`, 'success');
  });
});

export default {
  id: 'parts',
  name: 'NexHaul OEM Parts & Lubricants Supply',
  desc: 'Wholesale spare parts, tires, filters & fluids stocked directly to your owned Hub Warehouses (45–55% off retail repair rates).',
  icon: 'wrench',
  render: (S: any) => {
    const ownedIds: string[] = S.depots || ['hub_lagos'];
    const targetHubId = (selectedPartsHubId && ownedIds.includes(selectedPartsHubId)) ? selectedPartsHubId : ownedIds[0];
    const fac = getHubFacility(S, targetHubId);
    const inv = fac.partsInventory || {};
    const totalStock = Object.values(inv).reduce((a: number, b: any) => a + (Number(b) || 0), 0);
    const rackCap = fac.partsRackCapacity || (fac.level || 1) * 20;

    return `
      <div style="display:flex; flex-direction:column; gap:12px;">
        <div style="background:var(--s1); border:1px solid var(--line); border-radius:10px; padding:12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <div>
            <div style="font-size:10px; font-weight:900; color:var(--gold); letter-spacing:0.8px; text-transform:uppercase;">WHOLESALE HUB WAREHOUSE SUPPLY</div>
            <div style="font-size:11px; color:var(--mu); margin-top:2px;">Stocking parts at a hub cuts repair bills there to labor-only (max $150/part).</div>
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <select data-act="select-parts-hub" style="background:var(--bg); color:var(--gold); border:1px solid var(--gold); border-radius:6px; padding:4px 8px; font-size:10px; font-weight:800; font-family:var(--font-mono);">
              ${ownedIds.map(id => {
                const h = REGIONAL_HUBS.find(x => x.id === id);
                return `<option value="${id}" ${id === targetHubId ? 'selected' : ''}>${h ? h.city : id}</option>`;
              }).join('')}
            </select>
            <div style="font-family:var(--font-mono); font-size:11px; font-weight:900; color:${totalStock >= rackCap ? 'var(--red)' : 'var(--grn)'}; background:rgba(5,150,105,0.08); border:1px solid rgba(5,150,105,0.28); padding:4px 8px; border-radius:6px;">
              ${totalStock} / ${rackCap} UNITS
            </div>
          </div>
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(240px, 1fr)); gap:10px;">
          ${PART_CATALOG.map(item => {
            const stock = inv[item.key] || 0;
            const retail = PART_BASE_PRICES[item.key] || 500;
            const singlePrice = getWholesalePartPrice(item.key, 1);
            const bulkUnitPrice = getWholesalePartPrice(item.key, 4);
            const bulkTotal = bulkUnitPrice * 4;
            return `
              <div style="background:var(--s1); border:1px solid var(--line); border-radius:10px; padding:12px; display:flex; flex-direction:column; justify-content:space-between; gap:8px;">
                <div>
                  <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:6px;">
                    <span style="font-size:11.5px; font-weight:900; color:var(--tx);">${item.label}</span>
                    <span style="font-size:9px; font-family:var(--font-mono); font-weight:800; color:${stock > 0 ? 'var(--gold)' : 'var(--mu)'}; white-space:nowrap;">${stock} stocked</span>
                  </div>
                  <div style="font-size:9px; color:var(--gold); font-family:var(--font-mono); margin-top:2px;">${item.category.toUpperCase()} · Retail ${fmt(retail)}</div>
                  <div style="font-size:10px; color:var(--mu); margin-top:4px; line-height:1.35;">${item.desc}</div>
                </div>
                <div>
                  <div style="display:flex; justify-content:space-between; font-size:10px; font-family:var(--font-mono); margin-bottom:6px;">
                    <span style="color:var(--grn); font-weight:800;">1x: ${fmt(singlePrice)}</span>
                    <span style="color:var(--gold); font-weight:800;">4x Bulk: ${fmt(bulkTotal)}</span>
                  </div>
                  <div style="display:flex; gap:6px;">
                    <button type="button" class="btn alt" style="flex:1; padding:6px; font-size:9px; font-weight:800;" data-act="store-buy-part" data-part="${item.key}" data-qty="1" ${(S.money || 0) >= singlePrice ? '' : 'disabled'}>+1 UNIT</button>
                    <button type="button" class="btn gold" style="flex:1; padding:6px; font-size:9px; font-weight:900;" data-act="store-buy-part" data-part="${item.key}" data-qty="4" ${(S.money || 0) >= bulkTotal ? '' : 'disabled'}>+4 BULK</button>
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }
};
