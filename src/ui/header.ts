import { $, fmt, action } from '../core/ui';
import { set } from '../core/store';
import { ic } from '../core/icons';
import { getCompanyProgression, renderProgressLogoRing } from '../domain/company/progression';

let lastHeaderHtml = '';

action('header-back', () => {
  const handled = (window as any).__handleHardwareBack?.();
  if (!handled) {
    set((S) => {
      S.tab = 'home';
    });
  }
});

export function render(S: any) {
  const unreadCount = (S.notes || []).filter((n: any) => !n.read).length;
  const h = $('header');
  if (!h) return;

  const prog = getCompanyProgression(S);
  const bonds = (S.coins || 0) >= 1000
    ? Math.round(S.coins || 0).toLocaleString()
    : (S.coins || 0) % 1 === 0
      ? (S.coins || 0)
      : (S.coins || 0).toFixed(1);

  const showBackBtn = Boolean(S.tab && S.tab !== 'home');

  const nextHtml = `
    <div class="app-header-bar">
      <!-- Left: Back Button (on subpages) + App Logo Ring + Carrier Identity -->
      <div style="display:flex; align-items:center; gap:7px; min-width:0; flex:1;">
        ${showBackBtn ? `
          <button class="app-icon-btn" data-act="header-back" aria-label="Back" title="Back" style="flex-shrink:0;">
            ${ic('back')}
          </button>
        ` : ''}
        <div class="app-header-brand" data-act="tab" data-id="company" role="button" tabindex="0" title="Logistics HQ · ${prog.title}">
          <div class="app-header-avatar">
            ${renderProgressLogoRing(S, 38, 2.5)}
          </div>
          <div class="app-header-title-wrap">
            <div class="app-header-company">${S.company}</div>
            <div class="app-header-meta">
              <span class="app-rank-pill" style="background:${prog.color}1f; color:${prog.color}; border-color:${prog.color}55;">
                ${prog.title.toUpperCase()}
              </span>
              <span class="app-hq-pill">${S.hqCity || 'HQ'}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Right: Capital Capsule + Action Icons -->
      <div class="app-header-right">
        <div class="app-wallet-pill" data-act="tab" data-id="finance" role="button" tabindex="0" title="Finance &amp; Fleet Bonds">
          <span class="app-wallet-cash" id="hdr-cash-val">${fmt(S.money)}</span>
          <span class="app-wallet-bonds" title="Fleet Bonds">
            <span class="app-bond-dot">◆</span>
            <span id="hdr-coin-val">${bonds}</span>
          </span>
        </div>

        <div class="app-header-actions">
          <button class="app-icon-btn" data-act="tab" data-id="notifications" aria-label="Corporate Inbox (${unreadCount} unread)" title="Corporate Inbox">
            ${ic('bell')}
            ${unreadCount > 0 ? `<span class="app-icon-badge">${unreadCount > 99 ? '99+' : unreadCount}</span>` : ''}
          </button>

          <button class="app-icon-btn gold" data-act="tab" data-id="rankings" aria-label="Global Leaderboard Rankings" title="Global Leaderboard">
            ${ic('up')}
          </button>

          <button class="app-icon-btn" data-act="tab" data-id="settings" aria-label="Settings" title="Settings">
            ${ic('settings')}
          </button>
        </div>
      </div>
    </div>
  `;

  if (nextHtml !== lastHeaderHtml) {
    h.innerHTML = nextHtml;
    lastHeaderHtml = nextHtml;
  }
}
