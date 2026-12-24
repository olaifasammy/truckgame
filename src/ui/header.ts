import { $, fmtCompact, fmtCompactNum } from '../core/ui';
import { ic } from '../core/icons';
import { getCompanyProgression, renderProgressLogoRing } from '../domain/company/progression';
import { computeGameSimClock } from '../domain/simulation/solar';

let lastHeaderHtml = '';
let lastMoneyVal: number | null = null;

const goldCoinSvg = () => `
  <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" class="shrink-0 block">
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
  const simClock = computeGameSimClock(S, Date.now());
  const simClockText = `D${simClock.simDay} ${simClock.formattedTime}`;
  const compactCash = fmtCompact(S.money || 0);
  const compactBonds = fmtCompactNum(S.coins || 0);
  const unreadBadge = unreadCount > 99 ? '99+' : `${unreadCount}`;

  const nextHtml = `
    <div class="w-full flex items-center justify-between gap-2">
      <!-- Left: Company Crest + Company Name & Rank -->
      <div class="flex items-center gap-2.5 min-w-0 flex-1">
        <button
          type="button"
          data-act="tab"
          data-id="home"
          aria-label="Return to Dashboard"
          title="Return to Dashboard"
          class="relative shrink-0 p-0 bg-transparent border-0 cursor-pointer active:scale-95 transition-transform after:content-[''] after:absolute after:-inset-1"
        >
          ${renderProgressLogoRing(S, 40, 3)}
        </button>

        <div class="min-w-0 flex-1 flex flex-col justify-center">
          <button
            type="button"
            data-act="tab"
            data-id="home"
            title="Return to Dashboard"
            class="text-left bg-transparent border-0 p-0 cursor-pointer text-[13.5px] font-extrabold tracking-tight text-slate-100 uppercase truncate leading-tight"
          >
            ${S.company}
          </button>

          <div class="flex items-center gap-1.5 min-w-0 mt-0.5">
            <button
              type="button"
              data-act="tab"
              data-id="company"
              title="Open Company HQ"
              class="text-left bg-transparent border-0 p-0 cursor-pointer text-[11px] font-bold truncate leading-tight"
              style="color:${prog.color};"
            >
              ${prog.title}
            </button>
            <span aria-hidden="true" class="text-slate-600 text-[10px] shrink-0 leading-none">&middot;</span>
            <span
              id="hdr-sim-clock"
              title="Game Simulation Time"
              class="font-mono tabular-nums text-[10.5px] font-bold text-sky-300/90 leading-tight shrink-0 whitespace-nowrap"
            >${simClockText}</span>
          </div>
        </div>
      </div>

      <!-- Right: Currency Pill + Bell Notification Icon Beside It -->
      <div class="flex items-center gap-2 shrink-0">
        <button
          type="button"
          id="hdr-wallet-pill"
          data-act="tab"
          data-id="finance"
          title="Account Office &amp; Fleet Bonds"
          class="flex items-center gap-2 px-2.5 h-[34px] rounded-lg bg-[#0f172a] border border-slate-700/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] cursor-pointer active:scale-95 transition-transform whitespace-nowrap"
        >
          <span id="hdr-cash-val" class="font-mono tabular-nums text-[12.5px] font-bold text-emerald-400 leading-none">${compactCash}</span>
          <span aria-hidden="true" class="w-px h-3 bg-slate-700"></span>
          <span class="inline-flex items-center gap-1 font-mono tabular-nums text-[12px] font-bold text-amber-300 leading-none" title="Fleet Bonds (FLB)">
            ${goldCoinSvg()}
            <span id="hdr-coin-val">${compactBonds}</span>
          </span>
        </button>

        <button
          type="button"
          data-act="open-inbox-modal"
          aria-label="${unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}"
          title="Notifications"
          class="relative inline-flex items-center justify-center w-[34px] h-[34px] rounded-lg bg-[#0f172a] hover:bg-slate-800 border ${unreadCount > 0 ? 'border-amber-400/50 text-amber-300' : 'border-slate-700/80 text-slate-300'} cursor-pointer active:scale-95 transition-all shrink-0 after:content-[''] after:absolute after:-inset-1"
        >
          <span class="inline-flex items-center justify-center text-[15px]">${ic('bell')}</span>
          ${unreadCount > 0 ? `<span class="absolute -top-1.5 -right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white font-mono tabular-nums text-[9.5px] font-bold grid place-items-center leading-none border border-[#0b1120]">${unreadBadge}</span>` : ''}
        </button>
      </div>
    </div>
  `;

  const curMoney = Number(S.money) || 0;
  if (nextHtml !== lastHeaderHtml) {
    h.innerHTML = nextHtml;
    lastHeaderHtml = nextHtml;
  }
  if (lastMoneyVal !== null && curMoney > lastMoneyVal) {
    const pill = document.getElementById('hdr-wallet-pill');
    if (pill) {
      pill.classList.remove('cash-pulse');
      void pill.offsetWidth;
      pill.classList.add('cash-pulse');
    }
  }
  lastMoneyVal = curMoney;
}
