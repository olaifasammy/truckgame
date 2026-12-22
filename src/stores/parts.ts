import { action, fmt, toast } from '../core/ui';
import { set, refresh } from '../core/store';
import { recordTransaction } from '../core/ledger';
import { pushNote } from '../systems/notify';
import { getWholesalePartPrice } from '../domain/trucks/maintenance';
import { isRegionUnlocked, getOwnedHubsInRegion, RegionName, REGIONAL_HUBS } from '../domain/logistics/network';
import { getHubFacility, canStorePartsInHub } from '../domain/hubs/hub-facility';
import { PART_CATALOG, renderPartsMarket } from '../views/parts/PartsMarketView';

let selectedPartsRegion: RegionName | null = null;
let selectedPartsHubId: string | null = null;
let partsCategory: string = 'All';
let partsSearchText: string = '';
const partQuantities: Record<string, number> = {};
let lastOrderReceipt: {
  label: string;
  qty: number;
  hubCity: string;
  totalCost: number;
  at: number;
} | null = null;

function resolveTargetHubId(S: any): string {
  const ownedIds: string[] = S.depots || ['hub_lagos'];
  const allRegions: RegionName[] = ['Africa', 'Europe', 'America', 'Asia'];
  const unlocked = allRegions.filter(r => isRegionUnlocked(S, r));
  const activeUnlocked = unlocked.length > 0 ? unlocked : ['Africa' as RegionName];

  let activeRegion = selectedPartsRegion && activeUnlocked.includes(selectedPartsRegion)
    ? selectedPartsRegion
    : null;

  if (!activeRegion) {
    const initialHub = REGIONAL_HUBS.find(h => h.id === (selectedPartsHubId || ownedIds[0]));
    activeRegion = (initialHub && activeUnlocked.includes(initialHub.region))
      ? initialHub.region
      : activeUnlocked[0];
  }

  const regionHubs = getOwnedHubsInRegion(S, activeRegion);
  if (selectedPartsHubId && regionHubs.some(h => h.id === selectedPartsHubId)) {
    return selectedPartsHubId;
  }
  return regionHubs[0]?.id || '';
}

action('parts-select-region', d => {
  const nextRegion = (d as any).value as RegionName;
  selectedPartsRegion = nextRegion;
  const S = (window as any).__getStore?.();
  if (S) {
    const hubs = getOwnedHubsInRegion(S, nextRegion);
    selectedPartsHubId = hubs[0]?.id || null;
  }
  (window as any).__forceRender = true;
  refresh();
});

action('select-parts-hub', d => {
  selectedPartsHubId = (d as any).value || (d as any).hubId || null;
  (window as any).__forceRender = true;
  refresh();
});

action('parts-search', d => {
  partsSearchText = (d as any).value || '';
  (window as any).__forceRender = true;
  refresh();
  if (typeof document !== 'undefined') {
    requestAnimationFrame(() => {
      const el = document.getElementById('parts-search-input') as HTMLInputElement | null;
      if (el) {
        el.focus();
        const len = el.value.length;
        el.setSelectionRange(len, len);
      }
    });
  }
});

action('parts-clear-search', () => {
  partsSearchText = '';
  (window as any).__forceRender = true;
  refresh();
});

action('parts-category', d => {
  partsCategory = (d as any).category || 'All';
  refresh();
});

action('parts-qty-sub', d => {
  const partKey = (d as any).part;
  if (!partKey) return;
  const cur = Math.max(1, partQuantities[partKey] || 1);
  partQuantities[partKey] = Math.max(1, cur - 1);
  refresh();
});

action('parts-qty-add', d => {
  const partKey = (d as any).part;
  if (!partKey) return;
  const cur = Math.max(1, partQuantities[partKey] || 1);
  partQuantities[partKey] = cur + 1;
  refresh();
});

action('parts-qty-set', d => {
  const partKey = (d as any).part;
  if (!partKey) return;
  partQuantities[partKey] = Math.max(1, Number((d as any).qty) || 1);
  refresh();
});

action('parts-open-workshop', () => {
  set(S => {
    S.tab = 'repair';
  });
});

action('store-buy-part', d => {
  const partKey = (d as any).part;
  if (!partKey) return;
  const qty = Math.max(1, Number((d as any).qty) || partQuantities[partKey] || 1);
  const unitPrice = getWholesalePartPrice(partKey, qty);
  const totalCost = unitPrice * qty;
  const item = PART_CATALOG.find(p => p.key === partKey);

  set(S => {
    const hubId = resolveTargetHubId(S);
    if (!hubId) {
      toast('Acquire a terminal hub in the selected region before ordering parts.', 'err');
      return;
    }

    const cap = canStorePartsInHub(S, hubId, qty);
    if (!cap.ok) {
      toast(`Hub Parts Warehouse full (${cap.current}/${cap.capacity}). Upgrade Hub in Garage to expand rack capacity!`, 'err');
      return;
    }

    if ((S.money || 0) < totalCost) {
      toast(`Insufficient funds. Need ${fmt(totalCost)}`, 'err');
      return;
    }

    const hub = REGIONAL_HUBS.find(h => h.id === hubId);
    const hubCity = hub?.city || hubId.replace('hub_', '').toUpperCase();
    const label = item?.label || partKey;

    recordTransaction(S, 'expense_maintenance', -totalCost, `OEM Parts Order: ${qty}x ${label} → ${hubCity} Warehouse`);
    if (!S.dailyStats) S.dailyStats = { revenue: 0, salaries: 0, fuel: 0, maintenance: 0, insurance: 0, loans: 0 };
    S.dailyStats.maintenance += totalCost;

    const fac = getHubFacility(S, hubId);
    if (!fac.partsInventory) fac.partsInventory = {};
    fac.partsInventory[partKey] = (fac.partsInventory[partKey] || 0) + qty;

    lastOrderReceipt = {
      label,
      qty,
      hubCity,
      totalCost,
      at: Date.now()
    };

    pushNote(S, `Stocked ${qty}x ${label} in ${hubCity} Warehouse (-${fmt(totalCost)}).`, {
      title: 'OEM PARTS RECEIVED',
      type: 'ops'
    });
    toast(`Purchased ${qty}x ${label} into ${hubCity} Warehouse (-${fmt(totalCost)})`, 'success');
  });
});

export default {
  id: 'parts',
  icon: 'wrench',
  label: 'Spare Parts Market',
  name: 'NexHaul OEM Parts & Lubricants Supply',
  desc: 'Wholesale spare parts, tires, filters & fluids stocked directly to your owned Hub Warehouses (45–55% off retail repair rates).',
  render: (S: any) => renderPartsMarket(S, {
    selectedRegion: selectedPartsRegion,
    selectedHubId: selectedPartsHubId,
    category: partsCategory,
    searchText: partsSearchText,
    quantities: partQuantities,
    lastOrderReceipt
  })
};
