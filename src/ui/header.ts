import { $, fmt } from '../core/ui';
import { ic, torqueLineLogoSvg } from '../core/icons';
import { getCompanyProgression, renderProgressLogoRing } from '../domain/company/progression';

let lastHeaderHtml = '';

export function render(S: any) {
  const unreadCount = (S.notes || []).filter((n: any) => !n.read).length;
  const h = $('header');
  if (!h) return;

  const prog = getCompanyProgression(S);

  // Commercial DOT registration number derived deterministically from company name
  const nextHtml = `
    <div style="width:100%; display:flex; justify-content:space-between; align-items:center; gap:8px;">
      <!-- Left: TorqueLine Brand, Logo Ring & Carrier Identity with Rank -->
      <div style="display:flex; align-items:center; gap:8px; min-width:0; cursor:pointer;" data-act="tab" data-id="company" title="Logistics HQ · Current Rank: ${prog.title}">
        <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
          ${torqueLineLogoSvg('w-8 h-8')}
          ${renderProgressLogoRing(S, 34, 2.5)}
        </div>
        <div style="min-width:0;">
          <div style="font-size:13px; font-weight:800; color:var(--tx); letter-spacing:0.2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; text-transform:uppercase;">
            ${S.company}
          </div>
          <div style="display:flex; align-items:center; gap:5px; margin-top:2px;">
            <span style="display:inline-flex; align-items:center; background:${prog.color}18; color:${prog.color}; border:1px solid ${prog.color}45; padding:1px 5px; border-radius:4px; font-weight:700; font-family:var(--font-mono); font-size:10px; letter-spacing:0.3px;">
              ${prog.title.toUpperCase()}
            </span>
          </div>
        </div>
      </div>

      <!-- Right: Operating Capital, Bonds & Tactical Controls -->
      <div style="display:flex; align-items:center; gap:8px; flex-shrink:0;">
        <div style="text-align:right; font-family:var(--font-mono); line-height:1.25;">
          <div style="font-size:13px; font-weight:700; color:var(--grn);" id="hdr-cash-val" title="Operating Cash">
            ${fmt(S.money)}
          </div>
          <div style="font-size:10px; font-weight:600; color:var(--gold); display:flex; align-items:center; justify-content:flex-end; gap:3px;" title="Fleet Bonds">
            <span style="color:var(--mu); font-size:10px;">BONDS:</span>
            <span id="hdr-coin-val">${(S.coins || 0) >= 1000 ? Math.round(S.coins || 0).toLocaleString() : (S.coins || 0) % 1 === 0 ? S.coins || 0 : (S.coins || 0).toFixed(2)}</span>
          </div>
        </div>

        <div style="display:flex; align-items:center; gap:6px;">
          <!-- Corporate Inbox Trigger -->
          <button class="bell" data-act="tab" data-id="notifications" aria-label="Corporate Inbox (${unreadCount} unread)" style="background:var(--s2); border:1px solid var(--line); border-radius:8px; width:34px; height:34px; display:grid; place-items:center; cursor:pointer; position:relative; padding:0; margin-left:0; color:${unreadCount > 0 ? 'var(--gold)' : 'var(--mu)'};" title="Corporate Inbox · ${unreadCount} Unread Alerts">
            ${ic('bell')}
            ${unreadCount > 0 ? `
              <span style="position:absolute; top:-4px; right:-4px; background:var(--red); color:#fff; font-size:9px; font-weight:800; min-width:15px; height:15px; border-radius:8px; display:grid; place-items:center; padding:0 3px; font-family:var(--font-mono); border:1.5px solid #fff;">
                ${unreadCount}
              </span>
            ` : ''}
          </button>

          <!-- Carrier Rankings -->
          <button class="rank-btn" data-act="tab" data-id="rankings" aria-label="Global Leaderboard Rankings" style="background:var(--s2); border:1px solid var(--line); border-radius:8px; width:34px; height:34px; display:grid; place-items:center; cursor:pointer; color:var(--gold); padding:0;" title="Global Leaderboard Rankings">
            ${ic('up')}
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
