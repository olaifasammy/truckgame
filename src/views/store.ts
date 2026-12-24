import { ic } from '../core/icons';
import { action, fmt } from '../core/ui';
import { set } from '../core/store';
import { list, find } from '../stores/registry';
import '../stores/index';

const STANDALONE_MARKET_TABS = new Set(['dealership', 'trailers', 'parts']);

action('store-open', d => set(S => {
  const id = (d as any).id;
  if (id && STANDALONE_MARKET_TABS.has(id)) {
    S.storeSec = null;
    S.tab = id;
    return;
  }
  S.tab = 'store';
  S.storeSec = id || null;
}));

action('store-back', () => set(S => { S.storeSec = null; }));

const card = (s: any) => `<div class="card row" style="cursor:pointer; ${s.soon ? 'opacity:0.6;filter:grayscale(1);' : ''}" ${s.soon ? '' : `data-act="store-open" data-id="${s.id}"`}>
 <div class="ico">${ic(s.icon)}</div>
 <div class="info"><div class="c">${s.label || s.name}</div><div class="d">${s.desc}</div></div>
 ${s.soon ? '<span style="font-size:10.5px;font-weight:900;color:var(--mu);">COMING SOON</span>' : ic('chev')}
</div>`;

export default {
  id: 'store',
  icon: 'store',
  label: 'Store',
  render(S: any) {
    const s = S.storeSec && find(S.storeSec);
    if (s) {
      return `<div class="top" style="background:var(--bg);border:none;"><div class="row" data-act="store-back" style="cursor:pointer;">${ic('back')} <span style="font-weight:800;font-size:16px;">${s.label || s.name}</span></div></div>` + s.render(S);
    }

    const storeItems = list().map(card).join('');

    return `
      <div style="padding: 16px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 20px;">
          <div style="display:flex; flex-direction:column;">
            <span style="font-size:11px; font-weight:800; color:var(--gold); letter-spacing:1px; text-transform:uppercase;">Logistics Marketplace</span>
            <span class="mu-tx" style="font-size:10.5px; font-family:var(--font-mono);">COMMERCIAL PROCUREMENT</span>
          </div>
          <div style="text-align:right;">
            <div style="font-size:10.5px; color:var(--mu); text-transform:uppercase; font-family:var(--font-mono);">OPERATING CAPITAL</div>
            <div style="font-size:14px; font-weight:900; color:var(--grn); font-family:var(--font-mono);">${fmt(S.money || 0)}</div>
          </div>
        </div>

        <div style="display:flex; flex-direction:column; gap:12px;">
          ${storeItems}
        </div>

        <div style="margin-top: 24px; padding: 14px 16px; background: rgba(13,148,136,0.06); border: 1px dashed rgba(13,148,136,0.28); border-radius: 12px; text-align: center;">
          <div style="font-size: 10px; color: var(--mu); font-family:var(--font-mono); line-height: 1.5;">
            Select an authorized procurement market above or enter directly from your city map pins:
            Truck Dealership, Trailer Market, or Spare Parts Supply.
          </div>
        </div>
      </div>
    `;
  }
};
