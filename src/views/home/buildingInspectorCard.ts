import type { CityBuilding3D } from './map3d-scene';

const BUILDING_MEDIA: Record<string, { img: string; caption: string; actionLabel: string }> = {
  COMPANY_HQ: {
    img: 'images/buildings/company_hq.jpg',
    caption: 'Cross-Dock & Fleet Yard',
    actionLabel: 'Enter Garage',
  },
  GOVERNMENT: {
    img: 'images/buildings/government.jpg',
    caption: 'Ministry of Transport',
    actionLabel: 'Open Dept',
  },
  BANK: {
    img: 'images/buildings/bank.jpg',
    caption: 'Treasury & Credit',
    actionLabel: 'Open Accounts',
  },
  SPARE_PARTS: {
    img: 'images/buildings/spare_parts.jpg',
    caption: 'OEM Parts Warehouse',
    actionLabel: 'Browse Parts',
  },
  DEALERSHIP: {
    img: 'images/buildings/dealership.jpg',
    caption: 'Heavy Truck Showroom',
    actionLabel: 'Shop Trucks',
  },
  TRAILER_MARKET: {
    img: 'images/buildings/trailer_market.jpg',
    caption: 'Trailer Sales Yard',
    actionLabel: 'Shop Trailers',
  },
  FREIGHT_PORT: {
    img: 'images/buildings/freight_port.jpg',
    caption: 'Deep-Water Container Terminal',
    actionLabel: 'Open Network',
  },
  BID_HOUSE: {
    img: 'images/buildings/bid_house.jpg',
    caption: 'Live Dispatch & Auctions',
    actionLabel: 'Open Bid House',
  },
  DISPATCH_HUB: {
    img: 'images/buildings/dispatch_hub.jpg',
    caption: 'Corporate Headquarters',
    actionLabel: 'Open HQ',
  },
  DRIVER_HALL: {
    img: 'images/buildings/driver_hall.jpg',
    caption: 'Driver Recruitment & Cab Training',
    actionLabel: 'Open Drivers',
  },
};

function getBuildingStats(id: string, S: any): Array<{ label: string; value: string }> {
  const trucks = Array.isArray(S?.trucks) ? S.trucks : [];
  const trailers = Array.isArray(S?.trailers) ? S.trailers : [];
  const drivers = Array.isArray(S?.drivers) ? S.drivers : [];
  const active = Array.isArray(S?.active) ? S.active : [];
  const ownedHubs = Array.isArray(S?.hubs) ? S.hubs.filter((h: any) => h?.owned).length : 0;
  const openTenders = Array.isArray(S?.tenders) ? S.tenders.length : 0;
  const money = Number(S?.money) || 0;
  const cashStr = `$${Math.round(money).toLocaleString()}`;

  switch (id) {
    case 'COMPANY_HQ':
      return [
        { label: 'Fleet', value: `${trucks.length} Trucks` },
        { label: 'Active', value: `${active.length} On Road` },
        { label: 'Trailers', value: `${trailers.length} Units` },
      ];
    case 'DRIVER_HALL': {
      const idle = drivers.filter((d: any) => !d?.busy && d?.status !== 'active').length;
      return [
        { label: 'Roster', value: `${drivers.length} Drivers` },
        { label: 'Standby', value: `${idle} Ready` },
      ];
    }
    case 'GOVERNMENT':
      return [
        { label: 'Tenders', value: `${openTenders} Open` },
        { label: 'Status', value: 'DOT Active' },
      ];
    case 'BANK':
      return [
        { label: 'Cash', value: cashStr },
        { label: 'Credit', value: 'Commercial' },
      ];
    case 'SPARE_PARTS':
      return [
        { label: 'Stock', value: 'OEM Supply' },
        { label: 'Cash', value: cashStr },
      ];
    case 'DEALERSHIP':
      return [
        { label: 'Owned', value: `${trucks.length} Trucks` },
        { label: 'Cash', value: cashStr },
      ];
    case 'TRAILER_MARKET':
      return [
        { label: 'Owned', value: `${trailers.length} Trailers` },
        { label: 'Cash', value: cashStr },
      ];
    case 'FREIGHT_PORT':
      return [
        { label: 'Hubs', value: `${ownedHubs} Owned` },
        { label: 'Active', value: `${active.length} Routes` },
      ];
    case 'BID_HOUSE':
      return [
        { label: 'Market', value: 'Live Bids' },
        { label: 'Active', value: `${active.length} Loads` },
      ];
    case 'DISPATCH_HUB':
      return [
        { label: 'Hubs', value: `${ownedHubs} Hubs` },
        { label: 'Loads', value: `${Number(S?.loads) || 0} Done` },
      ];
    default:
      return [];
  }
}

export function renderBuildingInspectorCard(selected: CityBuilding3D, S: any): string {
  const media = BUILDING_MEDIA[selected.id] || {
    img: 'images/buildings/dispatch_hub.jpg',
    caption: selected.district,
    actionLabel: 'Open',
  };
  const stats = getBuildingStats(selected.id, S);

  return `
    <div style="position:fixed; left:50%; transform:translateX(-50%); bottom:calc(10px + env(safe-area-inset-bottom)); width:calc(100% - 18px); max-width:700px; z-index:45; background:rgba(10,17,34,0.97); border:1px solid rgba(255,215,0,0.32); border-radius:16px; overflow:hidden; box-shadow:0 14px 36px rgba(0,0,0,0.72);">
      <div style="display:flex; align-items:stretch; gap:0; min-height:112px;">
        <!-- Real Photo Preview -->
        <div style="position:relative; width:128px; min-width:128px; max-width:136px; flex-shrink:0; background:#0f172a; overflow:hidden;">
          <img
            src="${media.img}"
            alt="${selected.name}"
            loading="eager"
            style="width:100%; height:100%; object-fit:cover; display:block;"
          />
          <div style="position:absolute; inset:0; background:linear-gradient(90deg, rgba(10,17,34,0) 58%, rgba(10,17,34,0.82) 100%); pointer-events:none;"></div>
          <span style="position:absolute; top:7px; left:7px; width:9px; height:9px; border-radius:50%; background:${selected.pinColor}; box-shadow:0 0 0 2px rgba(10,17,34,0.9), 0 0 10px ${selected.pinColor};"></span>
          ${selected.hasNotification ? `<span style="position:absolute; bottom:6px; left:6px; font-size:10px; font-weight:900; letter-spacing:0.4px; text-transform:uppercase; color:#090d16; background:#ffd700; padding:2px 6px; border-radius:999px;">Active</span>` : ''}
        </div>

        <!-- Building Details & Action -->
        <div style="flex:1; min-width:0; padding:10px 12px 10px 11px; display:flex; flex-direction:column; justify-content:space-between; gap:6px;">
          <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:8px;">
            <div style="min-width:0; flex:1;">
              <div style="font-size:10px; font-weight:800; font-family:var(--font-mono); color:var(--gold); text-transform:uppercase; letter-spacing:0.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                ${selected.district}
              </div>
              <div style="font-size:14.5px; font-weight:900; color:#f8fafc; line-height:1.18; margin-top:1px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                ${selected.name}
              </div>
            </div>
            <button
              class="btn alt"
              data-act="closeBuilding3D"
              aria-label="Close"
              title="Close"
              style="width:28px; height:28px; min-height:28px; padding:0; font-size:15px; line-height:1; border-radius:999px; flex-shrink:0; background:rgba(30,41,59,0.9); border:1px solid rgba(148,163,184,0.28); color:#cbd5e1;"
            >&times;</button>
          </div>

          <div style="font-size:11px; color:#cbd5e1; line-height:1.35; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;">
            ${selected.description}
          </div>

          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:nowrap;">
            <div style="display:flex; align-items:center; gap:5px; overflow-x:auto; min-width:0; scrollbar-width:none;">
              ${stats.map(st => `
                <span style="flex-shrink:0; font-size:10px; font-weight:800; font-family:var(--font-mono); color:#e2e8f0; background:rgba(255,255,255,0.06); border:1px solid rgba(148,163,184,0.2); padding:3px 7px; border-radius:999px; white-space:nowrap;">
                  <span style="color:#94a3b8; font-weight:700;">${st.label}:</span> ${st.value}
                </span>
              `).join('')}
            </div>

            <button
              class="btn gold"
              data-act="enterBuilding3D"
              data-id="${selected.id}"
              style="padding:7px 12px; min-height:32px; font-size:11px; font-weight:900; flex-shrink:0; border-radius:9px; white-space:nowrap;"
            >
              ${media.actionLabel} &rarr;
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
}
