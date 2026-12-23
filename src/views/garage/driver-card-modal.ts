import { refresh } from '../../core/store';
import { action } from '../../core/ui';
import { GameState } from '../../types/state';
import { renderEmployedCard } from '../drivers/employedCard';

let garageDriverModalId: number | null = null;

export function getGarageDriverModalId(): number | null {
  return garageDriverModalId;
}

export function openGarageDriverModal(driverId: number): void {
  if (!Number.isFinite(driverId) || driverId <= 0) return;
  garageDriverModalId = driverId;
  refresh();
}

export function closeGarageDriverModal(silent = false): void {
  if (garageDriverModalId === null) return;
  garageDriverModalId = null;
  if (!silent) refresh();
}

action('close-garage-driver-modal', () => {
  closeGarageDriverModal();
});

export function renderGarageDriverModal(S: GameState): string {
  if (garageDriverModalId === null) return '';
  const driver = (S.drivers || []).find((d: any) => d.id === garageDriverModalId);
  if (!driver) {
    garageDriverModalId = null;
    return '';
  }

  return `
    <div class="fixed inset-0 z-[1100] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        class="fixed inset-0 bg-slate-950/80 backdrop-blur-sm"
        data-act="close-garage-driver-modal"
        aria-hidden="true"
      ></div>
      <div class="relative z-10 w-full max-w-[460px] max-h-[88vh] flex flex-col bg-[#0f172a] border border-slate-700/80 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden">
        <div class="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
          <div class="w-10 h-1 rounded-full bg-slate-700"></div>
        </div>
        <div class="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div class="min-w-0">
            <div class="text-[10px] font-bold text-amber-300 uppercase tracking-wider">Driver Profile Card</div>
            <div class="text-[14px] font-extrabold text-slate-100 truncate">${driver.name}</div>
          </div>
          <button
            type="button"
            data-act="close-garage-driver-modal"
            aria-label="Close driver card"
            class="w-9 h-9 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 grid place-items-center text-[15px] cursor-pointer shrink-0 border-0"
          >✕</button>
        </div>
        <div class="flex-1 overflow-y-auto p-3">
          ${renderEmployedCard(driver, S, true)}
        </div>
      </div>
    </div>
  `;
}
