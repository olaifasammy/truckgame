import { refresh } from '../core/store';
import { TrailerType } from '../domain/trucks/trucks.types';
import { TRAILER_PRICES } from '../domain/trucks/trucks.data';
import { RegionName } from '../data/world';
import { isRegionUnlocked, getOwnedHubsInRegion, REGIONAL_HUBS } from '../domain/logistics/network';
import { canStoreTrailerInHub } from '../domain/hubs/hub-facility';
import { buyTrailerToYard } from '../systems/fleet';
import { action, fmt, toast } from '../core/ui';
import { renderTrailerDepot } from '../views/dealership/TrailerDepotView';

export let previewHubId: string | null = null;
export let trailerSearchText = '';
export let trailerCategoryFilter = 'all';

export let selectedTrailerType: TrailerType | null = null;
export let trailerConfigRegion: RegionName | null = null;
export let trailerConfigHubId: string = '';
export let trailerConfigQty = 1;
export let trailerBuyConfirm = false;
let trailerConfirmTimer: any = null;

function clearTrailerConfirm() {
  trailerBuyConfirm = false;
  if (trailerConfirmTimer) {
    clearTimeout(trailerConfirmTimer);
    trailerConfirmTimer = null;
  }
}

action('trailer-market-search', d => {
  trailerSearchText = (d as any).value || '';
  (window as any).__forceRender = true;
  refresh();
  if (typeof document !== 'undefined') {
    requestAnimationFrame(() => {
      const el = document.getElementById('trailer-search-input') as HTMLInputElement | null;
      if (el) {
        el.focus();
        const len = el.value.length;
        el.setSelectionRange(len, len);
      }
    });
  }
});

action('trailer-market-clear-search', () => {
  trailerSearchText = '';
  (window as any).__forceRender = true;
  refresh();
});

action('trailer-market-category', d => {
  trailerCategoryFilter = (d as any).category || 'all';
  refresh();
});

action('select-trailer-hub', d => {
  previewHubId = (d as any).value || (d as any).hubId || null;
  refresh();
});

action('inspect-trailer', d => {
  const tType = (d as any).trailer as TrailerType;
  if (!tType) return;
  selectedTrailerType = tType;
  trailerConfigQty = 1;
  clearTrailerConfirm();

  const S = (window as any).__getStore?.();
  if (S) {
    const ownedIds: string[] = S.depots || ['hub_lagos'];
    const allRegions: RegionName[] = ['Africa', 'Europe', 'America', 'Asia'];
    const unlockedRegions = allRegions.filter(r => isRegionUnlocked(S, r));
    const activeUnlocked = unlockedRegions.length > 0 ? unlockedRegions : ['Africa' as RegionName];

    // Prefer the currently previewed hub's region if valid
    const activePreviewId = previewHubId && ownedIds.includes(previewHubId) ? previewHubId : ownedIds[0];
    const previewHub = REGIONAL_HUBS.find(h => h.id === activePreviewId);
    if (previewHub && activeUnlocked.includes(previewHub.region)) {
      trailerConfigRegion = previewHub.region;
    } else {
      trailerConfigRegion = activeUnlocked[0];
    }

    const hubsInRegion = getOwnedHubsInRegion(S, trailerConfigRegion);
    if (hubsInRegion.length > 0) {
      const matched = hubsInRegion.find(h => h.id === activePreviewId);
      trailerConfigHubId = matched ? matched.id : hubsInRegion[0].id;
    } else {
      trailerConfigHubId = '';
    }
  } else {
    trailerConfigRegion = 'Africa';
    trailerConfigHubId = 'hub_lagos';
  }
  refresh();
});

action('close-trailer-modal', () => {
  selectedTrailerType = null;
  clearTrailerConfirm();
  refresh();
});

action('trailer-config-region', d => {
  const newRegion = (d as any).value as RegionName;
  trailerConfigRegion = newRegion;
  clearTrailerConfirm();

  const S = (window as any).__getStore?.();
  if (S) {
    const hubsInRegion = getOwnedHubsInRegion(S, newRegion);
    trailerConfigHubId = hubsInRegion.length > 0 ? hubsInRegion[0].id : '';
  }
  (window as any).__forceRender = true;
  refresh();
});

action('trailer-config-hub', d => {
  trailerConfigHubId = (d as any).value || '';
  clearTrailerConfirm();
  (window as any).__forceRender = true;
  refresh();
});

action('trailer-qty-sub', () => {
  if (trailerConfigQty > 1) trailerConfigQty--;
  clearTrailerConfirm();
  refresh();
});

action('trailer-qty-add', () => {
  const S = (window as any).__getStore?.();
  if (S && trailerConfigHubId) {
    const cap = canStoreTrailerInHub(S, trailerConfigHubId, trailerConfigQty + 1, true);
    const maxAvail = Math.max(1, cap.capacity - cap.current - cap.pending);
    if (trailerConfigQty < maxAvail) {
      trailerConfigQty++;
    } else {
      toast(`Destination yard only has ${Math.max(0, cap.capacity - cap.current - cap.pending)} free slot(s)`, 'info');
    }
  } else {
    trailerConfigQty++;
  }
  clearTrailerConfirm();
  refresh();
});

action('trailer-qty-preset', d => {
  const nextQty = Math.max(1, Number((d as any).qty) || 1);
  trailerConfigQty = nextQty;
  clearTrailerConfirm();
  refresh();
});

action('execute-trailer-batch-buy', () => {
  if (!selectedTrailerType) return;
  const S = (window as any).__getStore?.();
  if (!S || !trailerConfigHubId) {
    toast('Select a valid destination hub yard first', 'err');
    return;
  }

  const unitPrice = TRAILER_PRICES[selectedTrailerType] || 15000;
  const totalCost = unitPrice * trailerConfigQty;

  if (!trailerBuyConfirm) {
    trailerBuyConfirm = true;
    const hub = REGIONAL_HUBS.find(h => h.id === trailerConfigHubId);
    toast(`⚠️ Tap again to confirm ${trailerConfigQty}x trailer order to ${hub?.city || trailerConfigHubId} for ${fmt(totalCost)}`, 'info');
    trailerConfirmTimer = setTimeout(() => {
      trailerBuyConfirm = false;
      refresh();
    }, 4000);
    refresh();
    return;
  }

  clearTrailerConfirm();
  buyTrailerToYard(selectedTrailerType, trailerConfigHubId, trailerConfigQty);
  previewHubId = trailerConfigHubId;
  selectedTrailerType = null;
  refresh();
});

export default {
  id: 'trailers',
  icon: 'layers',
  label: 'Trailer Market',
  desc: 'Dry vans, refrigerated reefers, flatbeds, tippers & multi-axle lowboys delivered to your hub yards.',
  render: (S: any) => renderTrailerDepot(S, {
    previewHubId,
    searchText: trailerSearchText,
    categoryFilter: trailerCategoryFilter,
    selectedTrailerType,
    configRegion: trailerConfigRegion,
    configHubId: trailerConfigHubId,
    configQty: trailerConfigQty,
    buyConfirm: trailerBuyConfirm
  })
};
