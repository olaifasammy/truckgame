import { TRAIT_REGISTRY } from '../../domain/drivers/drivers.names';
import { hireFee } from './helpers';
import { renderDriverPortraitSvg } from './portraitSvg';

function getInitials(name: string): string {
  const parts = String(name || 'DR').trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return (parts[0] || 'DR').slice(0, 2).toUpperCase();
}

export function renderPoolCard(d: any): string {
  const trait = TRAIT_REGISTRY[d.trait as keyof typeof TRAIT_REGISTRY];
  const cost = hireFee(d);
  const regionStr = d.region || 'Africa';
  const salary = d.salary || 200;
  const initials = getInitials(d.name);

  return `
    <article class="rounded-2xl bg-[#11192b] border border-slate-800 p-3.5 flex items-center justify-between gap-3">
      <div class="flex items-center gap-3 min-w-0 flex-1">
        <div class="w-12 h-12 rounded-xl border border-amber-400/40 overflow-hidden shrink-0 shadow-inner">
          ${renderDriverPortraitSvg(d.name, '#ffd700')}
        </div>
        <div class="min-w-0 flex-1">
          <h3 class="m-0 text-[14px] font-extrabold text-slate-100 truncate">${d.name}</h3>
          <div class="mt-0.5 text-[11.5px] text-slate-400 font-medium truncate tabular-nums">
            ${regionStr} · CDL ${d.skill}★ · $${salary}/d
          </div>
          <div class="mt-0.5 text-[11px] font-semibold text-sky-400 truncate">
            Trait: ${trait?.name || 'Standard'}
          </div>
          ${trait?.desc ? `<div class="mt-0.5 text-[10.5px] text-slate-400 leading-snug line-clamp-2">${trait.desc}</div>` : ''}
        </div>
      </div>

      <div class="flex flex-col items-end gap-1.5 shrink-0">
        <div class="font-mono tabular-nums text-[12.5px] font-extrabold text-amber-300">
          $${cost.toLocaleString()}
        </div>
        <button
          type="button"
          data-act="hire-driver"
          data-id="${d.id}"
          class="min-h-[40px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 text-[12px] font-extrabold cursor-pointer transition-all"
        >
          Hire
        </button>
      </div>
    </article>
  `;
}
