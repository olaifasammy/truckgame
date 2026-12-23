import { fmt } from '../../core/ui';
import {
  CorporateTender,
  MAX_ACTIVE_TENDERS,
  getDynamicCorporateTenders,
  getTenderSignError
} from '../../domain/contracts/tenders';

function renderTenderCard(S: any, tender: CorporateTender, isSigned: boolean): string {
  const signErr = isSigned ? null : getTenderSignError(S, tender);
  const completed = tender.completedLoads || 0;
  const total = Math.max(1, tender.totalLoads || 1);
  const remaining = tender.loadsRemaining ?? Math.max(0, total - completed);
  const progressPct = Math.min(100, Math.round((completed / total) * 100));

  const reqCerts = tender.requiredCerts || [];
  const missingCerts = reqCerts.filter(c => {
    if (c === 'ADR Hazmat') return !S.licenses?.includes('adr_hazmat');
    if (c === 'Cold Chain') return !S.licenses?.includes('cold_chain');
    return false;
  });
  const hasFleet = (S.fleet?.length || 0) >= tender.minFleetSize;
  const hasReputation = (S.reputation ?? 100) >= tender.minReputation;

  return `
    <article class="rounded-2xl bg-[#11192b] border ${isSigned ? 'border-amber-400/50' : !signErr ? 'border-slate-800' : 'border-rose-500/25'} p-4 space-y-3.5">
      <div class="flex items-start justify-between gap-3 flex-wrap">
        <div class="flex items-start gap-3 min-w-0">
          <div class="w-10 h-10 rounded-xl bg-[#0b1220] border border-slate-800 grid place-items-center text-[20px] shrink-0">
            ${tender.icon}
          </div>
          <div class="min-w-0">
            <h4 class="m-0 text-[14px] font-extrabold text-slate-100">${tender.client}</h4>
            <div class="text-[11.5px] text-slate-400 mt-0.5">
              ${tender.industry} · <span class="text-amber-300 font-semibold">${tender.lane}</span>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-2 shrink-0">
          ${isSigned ? `
            <span class="text-[12px] font-bold text-emerald-400">Active Linehaul</span>
            <button
              type="button"
              data-act="cancel-tender"
              data-id="${tender.id}"
              class="min-h-[38px] px-3 rounded-lg bg-[#0b1220] border border-rose-500/40 text-[11.5px] font-bold text-rose-400 hover:bg-rose-500/10 cursor-pointer whitespace-nowrap"
            >
              Terminate
            </button>
          ` : `
            <button
              type="button"
              data-act="sign-tender"
              data-id="${tender.id}"
              ${signErr ? 'disabled' : ''}
              class="min-h-[40px] px-4 rounded-xl bg-amber-400 text-slate-950 text-[12px] font-extrabold hover:bg-amber-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            >
              Sign Agreement
            </button>
          `}
        </div>
      </div>

      <p class="m-0 text-[12px] text-slate-300 leading-relaxed">${tender.desc}</p>

      ${isSigned ? `
        <div class="rounded-xl bg-[#0b1220] border border-slate-800 p-3 space-y-2">
          <div class="flex items-center justify-between gap-2 text-[11.5px] font-mono tabular-nums">
            <span class="text-slate-400 font-sans font-semibold">Contract Progress (${progressPct}%)</span>
            <span class="text-amber-300 font-bold">${completed} / ${total} Delivered · ${remaining} Left</span>
          </div>
          <div class="h-2 rounded-full bg-slate-800 overflow-hidden">
            <div class="h-full bg-amber-400 rounded-full transition-all" style="width:${progressPct}%;"></div>
          </div>
        </div>
      ` : ''}

      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl bg-[#0b1220] border border-slate-800 p-3">
        <div>
          <div class="text-[10.5px] text-slate-400">Pay / Load</div>
          <div class="mt-0.5 font-mono tabular-nums text-[13.5px] font-extrabold text-emerald-400">${fmt(tender.ratePerDelivery)}</div>
        </div>
        <div>
          <div class="text-[10.5px] text-slate-400">SLA Target</div>
          <div class="mt-0.5 font-mono tabular-nums text-[13.5px] font-bold text-slate-100">${tender.slaTarget}% On-Time</div>
        </div>
        <div>
          <div class="text-[10.5px] text-slate-400">Volume</div>
          <div class="mt-0.5 font-mono tabular-nums text-[13.5px] font-bold text-slate-100">${tender.totalLoads} Loads</div>
        </div>
        <div>
          <div class="text-[10.5px] text-slate-400">SLA Bonus</div>
          <div class="mt-0.5 font-mono tabular-nums text-[13.5px] font-extrabold text-amber-300">+${fmt(tender.bonusPayout)}</div>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] font-mono tabular-nums">
        <span class="${hasFleet ? 'text-emerald-400' : 'text-rose-400'}">
          ${hasFleet ? '✓' : '✕'} Fleet ${S.fleet?.length || 0}/${tender.minFleetSize}
        </span>
        <span class="text-slate-600">·</span>
        <span class="${hasReputation ? 'text-emerald-400' : 'text-rose-400'}">
          ${hasReputation ? '✓' : '✕'} Safety ${S.reputation ?? 100}/${tender.minReputation}
        </span>
        ${reqCerts.length > 0 ? `
          <span class="text-slate-600">·</span>
          <span class="${missingCerts.length === 0 ? 'text-emerald-400' : 'text-rose-400'}">
            ${missingCerts.length === 0 ? '✓' : '✕'} Permits: ${reqCerts.join(', ')}
          </span>
        ` : ''}
        ${!isSigned && signErr ? `
          <span class="text-slate-600">·</span>
          <span class="font-sans text-rose-400 font-semibold">${signErr}</span>
        ` : ''}
      </div>
    </article>
  `;
}

export function renderTendersTab(S: any): string {
  const signedTenders: CorporateTender[] = Array.isArray(S.corporateTenders) ? S.corporateTenders : [];
  const signedIds = new Set(signedTenders.map(t => t.id));
  const openOffers = getDynamicCorporateTenders(S).filter(t => !signedIds.has(t.id));

  return `
    <div class="space-y-4">
      <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 flex items-center justify-between gap-3 flex-wrap">
        <div class="min-w-0">
          <h3 class="m-0 text-[14px] font-extrabold text-slate-100">Enterprise 30-Day Linehaul Contracts</h3>
          <p class="m-0 text-[11.5px] text-slate-400 mt-0.5">
            Dedicated multi-load shipper tenders. Complete scheduled consignments on time to earn SLA volume bonuses.
          </p>
        </div>
        <div class="font-mono tabular-nums text-[12.5px] font-bold text-amber-300 shrink-0">
          ${signedTenders.length} / ${MAX_ACTIVE_TENDERS} Active Contracts
        </div>
      </section>

      ${signedTenders.length > 0 ? `
        <section class="space-y-2.5">
          <h4 class="m-0 px-1 text-[12.5px] font-bold uppercase tracking-wide text-slate-300">
            Active Signed Agreements (${signedTenders.length})
          </h4>
          <div class="space-y-3">
            ${signedTenders.map(t => renderTenderCard(S, t, true)).join('')}
          </div>
        </section>
      ` : ''}

      <section class="space-y-2.5">
        <h4 class="m-0 px-1 text-[12.5px] font-bold uppercase tracking-wide text-slate-300">
          Available Shipper RFPs (${openOffers.length})
        </h4>
        ${openOffers.length === 0 ? `
          <div class="rounded-2xl bg-[#11192b] border border-slate-800 p-6 text-center text-[12px] text-slate-400">
            All current rotation shipper tenders are active or no lanes are eligible yet.
          </div>
        ` : `
          <div class="space-y-3">
            ${openOffers.map(t => renderTenderCard(S, t, false)).join('')}
          </div>
        `}
      </section>
    </div>
  `;
}
