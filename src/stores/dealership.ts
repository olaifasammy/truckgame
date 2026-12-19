import { refresh } from '../core/store';
import { TRUCK_MODELS, TRAILER_PRICES } from '../domain/trucks/trucks.data';
import { TrailerType, RegionName } from '../domain/trucks/trucks.types';
import { buyTruckBatch, buyTrailerToYard } from '../systems/fleet';
import { isRegionUnlocked, getOwnedHubsInRegion } from '../domain/logistics/network';
import { action, fmt, toast } from '../core/ui';
import { renderDealership } from '../views/dealership/DealershipView';

// State for manufacturer showroom, trailer depot and truck configurator
export let dealershipSection: 'tractors' | 'trailers' = 'tractors';
export let activeShowroomBrand: string | null = null;
export let activeChassisFilter: string = 'all';
export let selectedModelKey: string | null = null;
export let configQuantity = 1;
export let configTrailer: TrailerType | 'none' = 'none';
export let configColor: string | null = null;
export let configRegion: RegionName | null = null;
export let configDestination = 'LAGOS';
export let selectedTrailerHubId: string | null = null;
export let buyConfirm = false;
export let searchText = '';
let buyConfirmTimeout: any = null;

action('dealership-search', d => {
  searchText = (d as any).value || '';
  refresh();
});

action('dealership-section', d => {
  dealershipSection = (d as any).section;
  refresh();
});

action('open-trailer-depot', () => {
  dealershipSection = 'trailers';
  refresh();
});

action('select-trailer-hub', d => {
  selectedTrailerHubId = (d as any).value || (d as any).hubId || null;
  refresh();
});

action('buy-depot-trailer', d => {
  const S = (window as any).__getStore?.();
  const hubId = selectedTrailerHubId || S?.depots?.[0] || 'hub_lagos';
  buyTrailerToYard((d as any).trailer as TrailerType, hubId);
  refresh();
});

action('open-showroom', d => {
  activeShowroomBrand = (d as any).brand;
  activeChassisFilter = 'all';
  refresh();
});

action('close-showroom', () => {
  activeShowroomBrand = null;
  selectedModelKey = null;
  refresh();
});

action('filter-chassis', d => {
  activeChassisFilter = (d as any).chassis;
  refresh();
});

action('inspect-truck', d => {
  selectedModelKey = (d as any).model;
  configQuantity = 1;
  configTrailer = 'none'; // Default to Bobtail to prevent accidental purchases
  configColor = null;
  buyConfirm = false;
  if (buyConfirmTimeout) clearTimeout(buyConfirmTimeout);
  
  const S = (window as any).__getStore?.();
  if (S && selectedModelKey) {
    const inspectedModel = TRUCK_MODELS[selectedModelKey];
    const modelRegion = (inspectedModel?.region || 'Africa') as RegionName;
    const allRegions: RegionName[] = ['Africa', 'Europe', 'America', 'Asia'];
    const unlockedRegions = allRegions.filter(r => isRegionUnlocked(S, r));
    const activeUnlockedRegions = unlockedRegions.length > 0 ? unlockedRegions : ['Africa' as RegionName];
    
    // Automatically match the inspected truck's region if unlocked
    if (isRegionUnlocked(S, modelRegion)) {
      configRegion = modelRegion;
    } else {
      configRegion = activeUnlockedRegions[0];
    }
    
    const hubsInRegion = getOwnedHubsInRegion(S, configRegion);
    if (hubsInRegion.length > 0) {
      configDestination = hubsInRegion[0].city;
    } else {
      configDestination = '';
    }
  } else {
    configRegion = 'Africa';
    configDestination = 'LAGOS';
  }
  refresh();
});

action('config-region', d => {
  const newRegion = (d as any).value as RegionName;
  configRegion = newRegion;
  buyConfirm = false;
  if (buyConfirmTimeout) clearTimeout(buyConfirmTimeout);
  
  const S = (window as any).__getStore?.();
  if (S) {
    const hubsInRegion = getOwnedHubsInRegion(S, newRegion);
    if (hubsInRegion.length > 0) {
      configDestination = hubsInRegion[0].city;
    } else {
      configDestination = ''; // No hubs owned in this region
    }
  }
  (window as any).__forceRender = true;
  refresh();
});

action('close-truck-modal', () => {
  selectedModelKey = null;
  buyConfirm = false;
  if (buyConfirmTimeout) clearTimeout(buyConfirmTimeout);
  refresh();
});

action('config-qty-sub', () => {
  if (configQuantity > 1) configQuantity--;
  buyConfirm = false;
  if (buyConfirmTimeout) clearTimeout(buyConfirmTimeout);
  refresh();
});

action('config-qty-add', () => {
  configQuantity++;
  buyConfirm = false;
  if (buyConfirmTimeout) clearTimeout(buyConfirmTimeout);
  refresh();
});

action('config-trailer', d => {
  configTrailer = (d as any).value === 'none' ? 'none' : ((d as any).value as TrailerType);
  buyConfirm = false;
  if (buyConfirmTimeout) clearTimeout(buyConfirmTimeout);
  (window as any).__forceRender = true;
  refresh();
});

action('config-color', d => {
  const c = (d as any).color;
  configColor = c ? String(c) : null;
  (window as any).__forceRender = true;
  refresh();
});

action('config-color-custom', d => {
  const c = (d as any).value;
  if (c) {
    configColor = String(c);
    (window as any).__forceRender = true;
    refresh();
  }
});

action('config-dest', d => {
  configDestination = (d as any).value;
  buyConfirm = false;
  if (buyConfirmTimeout) clearTimeout(buyConfirmTimeout);
  (window as any).__forceRender = true;
  refresh();
});

action('execute-batch-buy', () => {
  if (!selectedModelKey) return;
  const tType = configTrailer === 'none' ? null : (configTrailer as TrailerType);
  
  const S = (window as any).__getStore?.();
  if (S && !configDestination) {
    configDestination = 'Rotterdam';
  }

  const inspectedModel = TRUCK_MODELS[selectedModelKey];
  if (!inspectedModel) return;
  const trailerPrice = tType ? (TRAILER_PRICES[tType] || 15000) : 0;
  const totalCost = (inspectedModel.price + trailerPrice) * configQuantity;

  if (!buyConfirm) {
    buyConfirm = true;
    toast(`⚠️ Tap again to confirm ${configQuantity}x vehicle purchase for ${fmt(totalCost)}`, 'info');
    if (buyConfirmTimeout) clearTimeout(buyConfirmTimeout);
    buyConfirmTimeout = setTimeout(() => {
      buyConfirm = false;
      refresh();
    }, 4000);
    refresh();
    return;
  }

  if (buyConfirmTimeout) clearTimeout(buyConfirmTimeout);
  buyConfirm = false;

  buyTruckBatch(selectedModelKey, tType, configQuantity, configDestination, configColor || undefined);
  selectedModelKey = null;
  refresh();
});

export default {
  id: 'dealership',
  icon: 'truck',
  label: 'Dealership',
  desc: 'Commercial OEM Heavy Vehicle Dealerships',
  render: (S: any) => renderDealership(S, {
    dealershipSection,
    activeShowroomBrand,
    activeChassisFilter,
    selectedModelKey,
    configQuantity,
    configTrailer,
    configColor,
    configRegion,
    configDestination,
    selectedTrailerHubId,
    buyConfirm
  })
};
