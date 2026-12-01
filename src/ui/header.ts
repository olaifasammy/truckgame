import { $, fmt } from '../core/ui';
import { ic } from '../core/icons';
import { getCompanyProgression, renderProgressLogoRing } from '../domain/company/progression';

let lastHeaderHtml = '';

export function render(S: any) {
  const unreadCount = (S.notes || []).filter((n: any) => !n.read).length;
  const h = $('header');
  if (!h) return;

  const prog = getCompanyProgression(S);

  // Commercial DOT registration number derived deterministically from company name
  const dotNumber = 3800000 + (Math.abs(S.company.split('').reduce((acc: number, char: string) => acc + char.charCodeAt(0), 0) * 123) % 99999);

  const nextHtml = `
    <div style="width:100%; display:flex; justify-content:space-between; align-items:center; gap:8px;">
      <!-- Left: Logo Ring & Carrier Identity with Rank -->
      <div style="display:flex; align-items:center; gap:8px; min-width:0; cursor:pointer;" data-act="tab" data-id="company" title="Logistics HQ · Current Rank: ${prog.title}">
        ${renderProgressLogoRing(S, 36, 2.5)}
        <div style="min-width:0;">
          <div style="display:flex; align-items:center; gap:6px;">
            <span style="font-size:13px; font-weight:900; color:var(--tx); letter-spacing:0.2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; text-transform:uppercase;">
              ${S.company}
            </span>
            <span style="font-size:10px; font-family:monospace; color:var(--mu); opacity:0.85;">DOT#${dotNumber}</span>
          </div>
          <div style="display:flex; align-items:center; gap:5px; margin-top:2px;">
            <span style="display:inline-flex; align-items:center; background:${prog.color}15; color:${prog.color}; border:1px solid ${prog.color}45; padding:1px 5px; border-radius:4px; font-weight:800; font-family:monospace; font-size:10px; letter-spacing:0.3px;">
              ${prog.title.toUpperCase()}
            </span>
            <span style="font-size:10px; color:var(--mu); font-family:monospace;">
              ${prog.percent}% XP
            </span>
          </div>
        </div>
      </div>

      <!-- Right: Operating Capital, Bonds & Tactical Controls -->
      <div style="display:flex; align-items:center; gap:8px; flex-shrink:0;">
        <div style="text-align:right; font-family:monospace; line-height:1.25;">
          <div style="font-size:13px; font-weight:900; color:var(--grn);" id="hdr-cash-val" title="Operating Cash">
            ${fmt(S.money)}
          </div>
          <div style="font-size:10px; font-weight:800; color:var(--gold); display:flex; align-items:center; justify-content:flex-end; gap:3px;" title="Fleet Bonds">
            <span style="color:var(--mu); font-size:10px;">BONDS:</span>
            <span id="hdr-coin-val">${(S.coins || 0) >= 1000 ? Math.round(S.coins || 0).toLocaleString() : (S.coins || 0) % 1 === 0 ? S.coins || 0 : (S.coins || 0).toFixed(2)}</span>
          </div>
        </div>

        <div style="display:flex; align-items:center; gap:6px;">
          <!-- Corporate Inbox Trigger -->
          <button class="bell" data-act="tab" data-id="notifications" aria-label="Corporate Inbox (${unreadCount} unread)" style="background:var(--s2); border:1px solid rgba(255,255,255,0.12); border-radius:7px; width:34px; height:34px; display:grid; place-items:center; cursor:pointer; position:relative; padding:0; margin-left:0; color:${unreadCount > 0 ? 'var(--gold)' : 'var(--mu)'};" title="Corporate Inbox · ${unreadCount} Unread Alerts">
            ${ic('bell')}
            ${unreadCount > 0 ? `
              <span style="position:absolute; top:-4px; right:-4px; background:var(--red); color:#fff; font-size:9px; font-weight:900; min-width:15px; height:15px; border-radius:8px; display:grid; place-items:center; padding:0 3px; font-family:monospace; border:1px solid #000;">
                ${unreadCount}
              </span>
            ` : ''}
          </button>

          <!-- Carrier Rankings -->
          <button class="rank-btn" data-act="tab" data-id="rankings" aria-label="Global Leaderboard Rankings" style="background:var(--s2); border:1px solid rgba(255,255,255,0.12); border-radius:7px; width:34px; height:34px; display:grid; place-items:center; cursor:pointer; color:var(--gold); padding:0;" title="Global Leaderboard Rankings">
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
