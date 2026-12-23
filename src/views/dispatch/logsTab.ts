import { ic } from '../../core/icons';

export function renderLogsTab(aiState: any): string {
  const logs = aiState?.logs || [];

  return `
    <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-4 space-y-3">
      <div class="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-800/80">
        <div>
          <h3 class="m-0 text-[14.5px] font-bold text-slate-100">Telemetry Audit Log</h3>
          <p class="mt-0.5 mb-0 text-[11.5px] text-slate-400">Recent autonomous dispatch, servicing, and constraint events</p>
        </div>
        <button
          type="button"
          data-act="ai-clear-logs"
          class="min-h-[36px] px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-[11.5px] font-semibold cursor-pointer"
        >
          Clear
        </button>
      </div>

      <div class="space-y-2 max-h-[380px] overflow-y-auto pr-0.5">
        ${logs.length === 0 ? `
          <div class="py-10 text-center rounded-xl bg-slate-950/60 border border-dashed border-slate-800 text-[12.5px] text-slate-400">
            No neural telemetry logs recorded yet.
          </div>
        ` : logs.map((log: any) => {
          const isFail = log.status === 'failed';
          const isMaint = log.status === 'serviced';
          const icon = isFail ? 'alert' : isMaint ? 'wrench' : 'bolt';
          const tone = isFail ? 'text-rose-400 border-rose-500/30 bg-rose-500/10' : isMaint ? 'text-amber-300 border-amber-400/30 bg-amber-400/10' : 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10';
          const statusWord = isFail ? 'Blocked' : isMaint ? 'Serviced' : 'Dispatched';

          return `
            <div class="flex items-start gap-2.5 p-3 rounded-xl bg-slate-950/65 border border-slate-800/90">
              <div class="w-8 h-8 rounded-lg border shrink-0 grid place-items-center text-[13px] ${tone}">
                ${ic(icon)}
              </div>
              <div class="flex-1 min-w-0">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[12.5px] font-bold text-slate-100 truncate">${statusWord} · ${log.truckName || 'Fleet Unit'}</span>
                  <span class="font-mono tabular-nums text-[10.5px] text-slate-500 shrink-0">${log.simTimeFormatted || 'Live'}</span>
                </div>
                <div class="text-[11.5px] text-slate-300 mt-0.5 leading-snug">${log.message}</div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </section>
  `;
}
