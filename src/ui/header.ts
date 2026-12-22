import { $, fmtCompact, fmtCompactNum } from '../core/ui';
import { ic } from '../core/icons';
import { getCompanyProgression, renderProgressLogoRing } from '../domain/company/progression';

let lastHeaderHtml = '';

const goldCoinSvg = () => `
  <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" style="flex-shrink:0; display:block;">
    <defs>
      <linearGradient id="flb-coin-grad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#fde047" />
        <stop offset="55%" stop-color="#f59e0b" />
        <stop offset="100%" stop-color="#b45309" />
      </linearGradient>
    </defs>
    <circle cx="12" cy="12" r="10.5" fill="url(#flb-coin-grad)" stroke="#fef08a" stroke-width="1.3" />
    <circle cx="12" cy="12" r="7.2" fill="none" stroke="#78350f" stroke-width="1" stroke-opacity="0.45" />
    <path d="M12 7v10M9.8 9.2h3.7a1.7 1.7 0 010 3.4H10m0 0h3.9a1.8 1.8 0 010 3.6H9.8" fill="none" stroke="#451a03" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
`;

export function render(S: any) {
  const unreadCount = (S.notes || []).filter((n: any) => !n.read).length;
  const h = $('header');
  if (!h) return;

  const prog = getCompanyProgression(S);
  const compactCash = fmtCompact(S.money || 0);
  const compactBonds = fmtCompactNum(S.coins || 0);
  const hqCity = S.hqCity || 'HQ';

  const nextHtml = `
    <div class="app-header-shell">
      <div class="app-header-bar">
        <!-- Left: Company Icon & Name (tapping takes user to Dashboard) -->
        <div class="app-header-brand" data-act="tab" data-id="home" role="button" tabindex="0" title="Return to Dashboard">
          <div class="app-header-avatar">
            ${renderProgressLogoRing(S, 36, 2.5)}
          </div>
          <div class="app-header-title-wrap">
            <div class="app-header-company">${S.company}</div>
          </div>
        </div>

        <!-- Right: Single-line Compact Currency & Gold Coin FLB -->
        <div class="app-header-right">
          <div class="app-wallet-pill" data-act="tab" data-id="finance" role="button" tabindex="0" title="Finance &amp; Fleet Bonds">
            <span class="app-wallet-cash" id="hdr-cash-val">${compactCash}</span>
            <span class="app-wallet-sep" aria-hidden="true">·</span>
            <span class="app-wallet-bonds" title="Fleet Bonds (FLB)">
              ${goldCoinSvg()}
              <span id="hdr-coin-val">${compactBonds}</span>
            </span>
          </div>
        </div>
      </div>

      <div class="app-header-subrow">
        <div class="app-header-meta-line" data-act="tab" data-id="company" role="button" tabindex="0" title="Open Company HQ">
          <span style="color:${prog.color}; font-weight:700;">${prog.title}</span>
          <span aria-hidden="true">·</span>
          <span>${hqCity}</span>
        </div>

        <button
          type="button"
          class="app-inbox-trigger"
          data-act="open-inbox-modal"
          aria-label="Corporate Inbox (${unreadCount} unread)"
          title="Corporate Inbox"
        >
          ${ic('bell')}
          <span>Inbox</span>
          ${unreadCount > 0 ? `<span class="app-inbox-count">${unreadCount > 99 ? '99+' : unreadCount}</span>` : ''}
        </button>
      </div>
    </div>
  `;

  if (nextHtml !== lastHeaderHtml) {
    h.innerHTML = nextHtml;
    lastHeaderHtml = nextHtml;
  }
}
