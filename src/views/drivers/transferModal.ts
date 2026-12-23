import { Region } from '../../domain/drivers/drivers.types';
import { transferFee } from './helpers';

export function renderTransferModal(transferDriverObj: any): string {
  if (!transferDriverObj) return '';
  return `
    <div class="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-[1500] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div class="w-full max-w-[400px] bg-[#0f172a] border border-slate-700/80 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden">
        <div class="sm:hidden flex justify-center pt-2.5 pb-0.5">
          <div class="w-10 h-1 rounded-full bg-slate-700"></div>
        </div>

        <div class="px-4 py-3.5 border-b border-slate-800 flex items-start justify-between gap-3">
          <div>
            <h3 class="m-0 text-[15px] font-extrabold text-slate-100">Transfer ${transferDriverObj.name}</h3>
            <div class="text-[11.5px] text-slate-400 mt-0.5 tabular-nums">
              Current: <strong class="text-amber-300">${transferDriverObj.region || 'Africa'}</strong> · Fee: <strong class="text-slate-100">$${(transferFee || 0).toLocaleString()}</strong>
            </div>
          </div>
          <button
            type="button"
            data-act="close-transfer-modal"
            aria-label="Close transfer modal"
            class="w-10 h-10 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 grid place-items-center text-[15px] cursor-pointer shrink-0"
          >✕</button>
        </div>

        <div class="p-4 space-y-2">
          ${(['America', 'Europe', 'Africa', 'Asia'] as Region[]).map(reg => {
            const isCurrent = transferDriverObj.region === reg;
            return `
              <button
                type="button"
                data-act="execute-transfer"
                data-driver-id="${transferDriverObj.id}"
                data-region="${reg}"
                ${isCurrent ? 'disabled' : ''}
                class="w-full min-h-[44px] px-4 rounded-xl text-[13px] font-bold flex items-center justify-between transition-colors ${isCurrent ? 'bg-amber-400/12 border border-amber-400/40 text-amber-300 cursor-not-allowed' : 'bg-[#11192b] hover:bg-slate-800 border border-slate-700 text-slate-100 cursor-pointer'}"
              >
                <span>${isCurrent ? `Assigned to ${reg}` : `Transfer to ${reg}`}</span>
                ${isCurrent ? `<span class="text-[11px] font-semibold">Current</span>` : `<span class="text-slate-400">→</span>`}
              </button>
            `;
          }).join('')}
        </div>
      </div>
    </div>
  `;
}
