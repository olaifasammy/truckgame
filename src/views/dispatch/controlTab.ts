import { ic } from '../../core/icons';
import { blocker } from '../../systems/jobs';
import { renderCargoBadge } from '../../domain/freight/cargo/cargo-svgs';
import { getDispatchNeuralNetwork } from '../../domain/ai/neuralNetwork';
import { calculateDispatchFeatureVector } from '../../domain/ai/ai.engine';
import { CustomsEngine } from '../../domain/dispatch/customs';
import { isJobExemptFromRouteLock } from '../../domain/hubs/routes';

export interface ControlTabCtx {
  S: any;
  isSubActive: boolean;
  isEngineRunning: boolean;
  idleTrucks: any[];
  availableJobs: any[];
}

export function renderControlTab(ctx: ControlTabCtx): string {
  const { S, isSubActive, isEngineRunning, idleTrucks, availableJobs } = ctx;
  const aiState = S.aiState || {};

  return `
    <!-- Engine Control Deck -->
    <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-4">
      <div class="flex items-start justify-between gap-3">
        <div>
          <h3 class="m-0 text-[15px] font-bold text-slate-100">Continuous Dispatch Engine</h3>
          <p class="mt-1 mb-0 text-[12px] text-slate-400 leading-relaxed">
            ${isEngineRunning
              ? 'Evaluating Hub Freight Boards and VIP contracts automatically each simulation tick using your active strategy.'
              : isSubActive
                ? 'Background matching is paused. Resume the engine to dispatch idle fleet units automatically.'
                : 'An active AI Corporate License is required to run autonomous background freight matching.'}
          </p>
        </div>

        <span class="shrink-0 inline-flex items-center gap-1.5 text-[11px] font-semibold ${isEngineRunning ? 'text-emerald-400' : isSubActive ? 'text-amber-300' : 'text-rose-400'}">
          <span class="text-[13px]">${isEngineRunning ? ic('activity') : isSubActive ? ic('clock') : ic('shield')}</span>
          <span>${isEngineRunning ? 'Running' : isSubActive ? 'Paused' : 'Locked'}</span>
        </span>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-800/80">
        ${isSubActive ? `
          <button
            type="button"
            data-act="ai-toggle-engine"
            class="min-h-[44px] px-4 rounded-xl font-semibold text-[13px] flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all ${isEngineRunning ? 'bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100' : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold'}"
          >
            <span class="text-[15px]">${ic('activity')}</span>
            <span>${isEngineRunning ? 'Pause Engine' : 'Resume Engine'}</span>
          </button>
        ` : `
          <button
            type="button"
            data-act="open-ai-subscription"
            class="min-h-[44px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[13px] flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all"
          >
            <span class="text-[15px]">${ic('shield')}</span>
            <span>Select License Plan</span>
          </button>
        `}

        <button
          type="button"
          data-act="ai-execute-now"
          ${!isSubActive || idleTrucks.length === 0 ? 'disabled' : ''}
          class="min-h-[44px] px-4 rounded-xl font-bold text-[13px] flex items-center justify-center gap-2 transition-all ${!isSubActive || idleTrucks.length === 0 ? 'bg-slate-900 border border-slate-800 text-slate-500 cursor-not-allowed' : 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer active:scale-[0.98]'}"
        >
          <span class="text-[15px]">${ic('bolt')}</span>
          <span>Run Bulk Dispatch (${idleTrucks.length})</span>
        </button>
      </div>
    </section>

    <!-- Market Bulletin Match Inspector -->
    <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3">
      <div class="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-800/80">
        <div>
          <h3 class="m-0 text-[14.5px] font-bold text-slate-100">Live Market Match Inspector</h3>
          <p class="mt-0.5 mb-0 text-[11.5px] text-slate-400">Real-time neural scoring across active freight boards</p>
        </div>
        <span class="font-mono tabular-nums text-[11.5px] font-semibold text-emerald-400">${availableJobs.length} loads</span>
      </div>

      <div class="space-y-2 max-h-[340px] overflow-y-auto pr-0.5">
        ${availableJobs.length === 0 ? `
          <div class="py-8 px-4 text-center rounded-xl bg-slate-950/60 border border-dashed border-slate-800">
            <div class="text-[13px] font-semibold text-slate-200">No active freight loads on board</div>
            <p class="mt-1 mb-0 text-[11.5px] text-slate-400">AI matches only live market contracts and never fabricates freight.</p>
          </div>
        ` : availableJobs.slice(0, 8).map((j: any) => {
          const blockerReason = blocker(S, j);
          const borderInfo = CustomsEngine.inspectRoute(S, j.from, j.to);
          const isMatchable = !blockerReason && idleTrucks.length > 0;
          const borderHoldFlag = isMatchable && borderInfo.isCrossBorder && !borderInfo.cleared;
          const candidateTruck = idleTrucks[0] || (S.fleet || [])[0];
          let neuralFit = 68;
          if (candidateTruck) {
            const drv = (S.drivers || []).find((d: any) => d.id === candidateTruck.driverId);
            const fv = calculateDispatchFeatureVector(S, candidateTruck, j, drv);
            const rawFit = getDispatchNeuralNetwork(aiState.neuralWeights).forward(fv);
            neuralFit = Math.max(55, Math.min(99, Math.round((rawFit * 0.45 + 0.55) * 100)));
          }

          return `
            <div class="flex items-center gap-3 p-2.5 rounded-xl bg-slate-950/65 border border-slate-800/90">
              <div class="shrink-0">
                ${renderCargoBadge(j.cargoId || j.cargo || 'general_freight', { size: 32, isAuctionWon: !!j.isAuctionWon })}
              </div>

              <div class="flex-1 min-w-0">
                <div class="flex items-center justify-between gap-2">
                  <div class="text-[13px] font-bold text-slate-100 truncate">${j.cargo || j.cargoId || 'Freight Load'}</div>
                  <div class="font-mono tabular-nums text-[13px] font-bold text-emerald-400 shrink-0">$${(j.pay || 0).toLocaleString()}</div>
                </div>

                <div class="flex items-center justify-between gap-2 mt-1 text-[11px]">
                  <span class="text-slate-400 truncate">${j.from} → ${j.to} · ${(j.km || 0).toLocaleString()} km${isJobExemptFromRouteLock(j) ? ' · Contract Exempt' : ''}</span>
                  <span class="font-mono tabular-nums font-semibold shrink-0 ${!isMatchable ? 'text-rose-400' : borderHoldFlag ? 'text-amber-300' : 'text-emerald-400'}">
                    ${neuralFit}% fit · ${isMatchable ? (borderHoldFlag ? 'Border Hold (+4h)' : 'Eligible') : blockerReason || 'No idle unit'}
                  </span>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </section>
  `;
}
