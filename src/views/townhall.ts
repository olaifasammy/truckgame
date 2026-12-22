import { refresh, set } from '../core/store';
import { action } from '../core/ui';
import { ic } from '../core/icons';
import { LOCATIONS, RegionName } from '../data/world';
import { getDailyBidDispatchQuota } from '../domain/freight/bids/quota';
import { renderAuctionCard } from './home/auction-card';
import { renderModalOverlay, activeAuctionModalId } from './home/auction-modal';
import { renderSelectorOverlay, activeSelectorJobId } from './home/truck-selector';
import { homeState } from './home/state';

let townHallRegion: RegionName | 'All' = 'All';

action('townhall-region', (d) => {
  townHallRegion = ((d as any).region || 'All') as RegionName | 'All';
  homeState.selectedRegion = townHallRegion;
  refresh();
});

action('townhall-back', () => {
  set((S) => {
    S.tab = 'home';
  });
});

action('townhall-open-drivers', () => {
  set((S) => {
    S.tab = 'drivers';
  });
});

action('townhall-open-gov', () => {
  set((S) => {
    S.tab = 'government';
  });
});

export default {
  id: 'townhall',
  icon: 'company',
  label: 'Town Hall',
  hidden: true,
  render: (S: any) => {
    if (activeAuctionModalId !== null) {
      setTimeout(() => renderModalOverlay(S), 0);
    }
    if (activeSelectorJobId !== null) {
      setTimeout(() => renderSelectorOverlay(S), 0);
    }

    const allAuctions = S.auctions || [];
    const filteredAuctions = allAuctions.filter((a: any) => {
      if (townHallRegion === 'All') return true;
      const locFrom = LOCATIONS[a.from];
      const locTo = LOCATIONS[a.to];
      return locFrom?.region === townHallRegion || locTo?.region === townHallRegion;
    });

    const quota = getDailyBidDispatchQuota(S);

    return `
      <div style="display:flex; flex-direction:column; gap:12px; padding-bottom:24px;">
        <!-- Town Hall Header Card -->
        <div style="background:linear-gradient(135deg, var(--s1), var(--s2)); border:1px solid var(--line); border-radius:14px; padding:14px; box-shadow:var(--shadow-md);">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:10px;">
            <button class="btn alt" style="padding:6px 10px; font-size:10px; display:inline-flex; align-items:center; gap:5px;" data-act="townhall-back">
              ${ic('back')} Dashboard
            </button>
            <div style="font-size:10px; font-family:var(--font-mono); color:var(--grn); font-weight:800; background:rgba(16,185,129,0.12); border:1px solid rgba(16,185,129,0.3); padding:4px 9px; border-radius:999px;">
              ${quota.freeRemaining}/5 FREE DISPATCHES
            </div>
          </div>

          <div style="display:flex; justify-content:space-between; align-items:flex-end; gap:10px; flex-wrap:wrap;">
            <div>
              <div style="font-size:10px; font-weight:800; color:var(--gold); letter-spacing:1.2px; text-transform:uppercase;">
                TOWN HALL &amp; BID HOUSE
              </div>
              <div style="font-size:18px; font-weight:900; color:var(--tx); margin-top:2px;">
                VIP Freight Auctions
              </div>
              <div style="font-size:11px; color:var(--mu); margin-top:2px;">
                Municipal contract exchange, high-margin VIP bids, and civic licensing.
              </div>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:10px;">
              <button class="btn gold" style="padding:9px 12px; font-size:10px; font-weight:900; flex:1; min-width:140px;" data-act="townhall-open-drivers">
                Driver Recruitment &amp; Licenses &rarr;
              </button>
              <button class="btn alt" style="padding:9px 12px; font-size:10px; font-weight:800; flex:1; min-width:140px;" data-act="townhall-open-gov">
                Gov. Freight Tenders &amp; DOT &rarr;
              </button>
            </div>
          </div>
        </div>

        <!-- Region Filter Strip -->
        <div style="display:flex; gap:6px; overflow-x:auto; padding:2px 0;">
          ${['All', 'Africa', 'Europe', 'America', 'Asia'].map((r) => `
            <button class="btn ${townHallRegion === r ? 'gold' : 'alt'}" style="padding:6px 12px; font-size:10px; flex-shrink:0;" data-act="townhall-region" data-region="${r}">
              ${r}
            </button>
          `).join('')}
        </div>

        <!-- Live VIP Bid Auctions -->
        <div style="display:flex; justify-content:space-between; align-items:center; padding:0 2px;">
          <div style="font-size:11px; font-weight:800; color:var(--gold); letter-spacing:1px; text-transform:uppercase;">
            LIVE BID AUCTIONS (${filteredAuctions.length})
          </div>
          <div style="font-size:10px; color:var(--mu); font-family:var(--font-mono);">
            SECTOR: ${townHallRegion.toUpperCase()}
          </div>
        </div>

        ${filteredAuctions.length > 0
          ? filteredAuctions.map((j: any) => renderAuctionCard(S, j)).join('')
          : `
            <div style="background:var(--s1); border:1px solid var(--line); border-radius:12px; padding:28px; text-align:center; color:var(--mu); font-size:11px; font-family:var(--font-mono);">
              NO LIVE VIP BID AUCTIONS IN THIS SECTOR RIGHT NOW.
            </div>
          `}
      </div>
    `;
  },
};
