import { set, refresh } from '../core/store';
import { action, fmt } from '../core/ui';
import { ic } from '../core/icons';
import { markRead, deleteNote, markAllRead, deleteSelected, markSelectedRead, Notification } from '../systems/notify';

type InboxFilter = 'all' | 'unread' | 'ops' | 'finance';

let selectedIds = new Set<string>();
let expandedId: string | null = null;
let inboxModalOpen = false;
let confirmDeleteBatch = false;
let activeFilter: InboxFilter = 'all';

export function isInboxModalOpen(): boolean {
  return inboxModalOpen;
}

export function openInboxModal() {
  inboxModalOpen = true;
  confirmDeleteBatch = false;
  (window as any).__forceRender = true;
  refresh();
}

export function closeInboxModal() {
  if (!inboxModalOpen) return;
  inboxModalOpen = false;
  confirmDeleteBatch = false;
  expandedId = null;
  selectedIds.clear();
  (window as any).__forceRender = true;
  refresh();
}

action('open-inbox-modal', () => openInboxModal());
action('close-inbox-modal', () => closeInboxModal());
action('inbox-modal-noop', () => {});

action('inbox-set-filter', d => {
  const f = ((d as any).filter || 'all') as InboxFilter;
  activeFilter = f;
  confirmDeleteBatch = false;
  refresh();
});

action('note-read', d => {
  set(S => markRead(S, (d as any).id));
  refresh();
});

action('note-delete', d => {
  set(S => deleteNote(S, (d as any).id));
  selectedIds.delete((d as any).id);
  confirmDeleteBatch = false;
  refresh();
});

action('note-expand', d => {
  const id = (d as any).id;
  expandedId = expandedId === id ? null : id;
  if (expandedId) {
    set(S => markRead(S, id));
  }
  refresh();
});

action('note-sel-toggle', d => {
  const id = (d as any).id;
  confirmDeleteBatch = false;
  if (selectedIds.has(id)) selectedIds.delete(id);
  else selectedIds.add(id);
  refresh();
});

action('note-sel-all', () => {
  const S = (window as any).__getStore?.();
  if (!S) return;
  confirmDeleteBatch = false;
  const visibleIds = filterNotes(S.notes || []).map((n: any) => n.id);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every(id => selectedIds.has(id));
  if (allVisibleSelected) {
    visibleIds.forEach(id => selectedIds.delete(id));
  } else {
    visibleIds.forEach(id => selectedIds.add(id));
  }
  refresh();
});

action('note-mark-all-read', () => {
  set(S => markAllRead(S));
  confirmDeleteBatch = false;
  refresh();
});

action('note-delete-selected', () => {
  if (selectedIds.size === 0) return;
  if (!confirmDeleteBatch) {
    confirmDeleteBatch = true;
    refresh();
    return;
  }
  set(S => deleteSelected(S, Array.from(selectedIds)));
  selectedIds.clear();
  confirmDeleteBatch = false;
  refresh();
});

action('note-read-selected', () => {
  if (selectedIds.size === 0) return;
  set(S => markSelectedRead(S, Array.from(selectedIds)));
  selectedIds.clear();
  confirmDeleteBatch = false;
  refresh();
});

function filterNotes(notes: Notification[]): Notification[] {
  if (activeFilter === 'unread') return notes.filter(n => !n.read);
  if (activeFilter === 'ops') return notes.filter(n => n.type === 'ops' || n.type === 'tender' || n.type === 'alert' || n.type === 'compliance');
  if (activeFilter === 'finance') return notes.filter(n => n.type === 'finance');
  return notes;
}

const TYPE_META: Record<string, { label: string; icon: string; tone: string }> = {
  alert: { label: 'Alert', icon: 'alert', tone: 'text-rose-400 bg-rose-500/12 border-rose-500/25' },
  finance: { label: 'Finance', icon: 'cash', tone: 'text-emerald-400 bg-emerald-500/12 border-emerald-500/25' },
  ops: { label: 'Dispatch', icon: 'truck', tone: 'text-sky-400 bg-sky-500/12 border-sky-500/25' },
  system: { label: 'System', icon: 'cpu', tone: 'text-indigo-400 bg-indigo-500/12 border-indigo-500/25' },
  tender: { label: 'Contract', icon: 'briefcase', tone: 'text-amber-300 bg-amber-400/12 border-amber-400/25' },
  compliance: { label: 'Compliance', icon: 'shield', tone: 'text-amber-300 bg-amber-400/12 border-amber-400/25' }
};

function renderItem(n: Notification) {
  const meta = TYPE_META[n.type] || { label: 'Notice', icon: 'bell', tone: 'text-slate-300 bg-slate-800 border-slate-700' };
  const isExpanded = expandedId === n.id;
  const isSelected = selectedIds.has(n.id);
  const priorityLabel = n.priority === 2 ? 'Urgent' : n.priority === 1 ? 'Important' : '';

  return `
    <div class="rounded-xl border transition-colors overflow-hidden ${isSelected ? 'border-amber-400/80 bg-slate-800/80' : isExpanded ? 'border-slate-700 bg-slate-800/65' : n.read ? 'border-slate-800/90 bg-slate-900/45' : 'border-amber-400/30 bg-slate-800/55'}">
      <div class="flex items-start gap-2.5 p-3 cursor-pointer" data-act="note-expand" data-id="${n.id}">
        <!-- Expanded hitbox checkbox -->
        <button
          type="button"
          data-act="note-sel-toggle"
          data-id="${n.id}"
          aria-label="Select notification"
          class="relative mt-1 w-5 h-5 rounded-md border shrink-0 grid place-items-center cursor-pointer transition-colors after:content-[''] after:absolute after:-inset-2.5 ${isSelected ? 'bg-amber-400 border-amber-400 text-slate-950' : 'bg-slate-900/80 border-slate-600 text-transparent'}"
        >
          <span class="text-[11px] font-black leading-none">${isSelected ? '✓' : ''}</span>
        </button>

        <!-- Category Icon -->
        <div class="w-9 h-9 rounded-lg border shrink-0 grid place-items-center text-[15px] ${meta.tone}">
          ${ic(meta.icon)}
        </div>

        <!-- Text Content -->
        <div class="flex-1 min-w-0">
          <div class="flex items-center justify-between gap-2">
            <div class="text-[13px] ${n.read ? 'font-semibold text-slate-300' : 'font-bold text-slate-50'} truncate">
              ${n.title}
            </div>
            <span class="font-mono tabular-nums text-[10.5px] text-slate-400 shrink-0">${fmt.time(n.at)}</span>
          </div>

          <div class="text-[12px] ${n.read ? 'text-slate-400/80' : 'text-slate-300'} truncate mt-0.5 leading-snug">
            ${n.msg}
          </div>

          <div class="flex items-center gap-1.5 text-[10.5px] text-slate-500 mt-1">
            <span>${meta.label}</span>
            ${priorityLabel ? `<span aria-hidden="true">·</span><span class="${n.priority === 2 ? 'text-rose-400 font-semibold' : 'text-amber-300 font-semibold'}">${priorityLabel}</span>` : ''}
            ${!n.read ? `<span aria-hidden="true">·</span><span class="text-amber-300 font-semibold">Unread</span>` : ''}
          </div>
        </div>

        <div class="mt-2 text-slate-500 shrink-0 transition-transform duration-150 ${isExpanded ? 'rotate-90 text-slate-200' : ''}">
          ${ic('chev')}
        </div>
      </div>

      ${isExpanded ? `
        <div class="px-3.5 pb-3.5 pt-2.5 border-t border-slate-800/90 bg-slate-950/45">
          <div class="text-[12.5px] text-slate-200 leading-relaxed whitespace-pre-wrap">${n.body || n.msg}</div>

          <div class="flex items-center justify-between gap-3 mt-3 pt-2.5 border-t border-slate-800/70">
            <span class="text-[11px] font-mono tabular-nums text-slate-500">${meta.label} · ${fmt.time(n.at)}</span>
            <button
              type="button"
              data-act="note-delete"
              data-id="${n.id}"
              class="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 text-[11.5px] font-semibold cursor-pointer active:scale-95 transition-all"
            >
              <span class="text-[12px]">${ic('trash')}</span>
              <span>Delete</span>
            </button>
          </div>
        </div>
      ` : ''}
    </div>
  `;
}

function renderInboxBody(S: any): string {
  const notes: Notification[] = S.notes || [];
  const unreadCount = notes.filter(n => !n.read).length;
  const visible = filterNotes(notes);
  const allVisibleSelected = visible.length > 0 && visible.every(n => selectedIds.has(n.id));

  const tabs: { id: InboxFilter; label: string }[] = [
    { id: 'all', label: `All (${notes.length})` },
    { id: 'unread', label: `Unread (${unreadCount})` },
    { id: 'ops', label: 'Dispatch' },
    { id: 'finance', label: 'Finance' }
  ];

  return `
    <div class="flex flex-col gap-3 min-h-0 flex-1">
      <!-- Segmented Category Tabs -->
      <div class="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-950/80 border border-slate-800">
        ${tabs.map(t => `
          <button
            type="button"
            data-act="inbox-set-filter"
            data-filter="${t.id}"
            class="min-h-[36px] px-2 rounded-lg text-[11.5px] font-semibold whitespace-nowrap truncate cursor-pointer transition-colors ${activeFilter === t.id ? 'bg-slate-800 text-amber-300 shadow-sm' : 'text-slate-400 hover:text-slate-200'}"
          >
            ${t.label}
          </button>
        `).join('')}
      </div>

      <!-- Bulk Controls Bar -->
      <div class="flex flex-wrap items-center justify-between gap-2 px-1">
        <button
          type="button"
          data-act="note-sel-all"
          class="inline-flex items-center gap-2 min-h-[38px] px-2.5 rounded-lg bg-slate-900/70 border border-slate-800 text-[12px] font-semibold text-slate-200 cursor-pointer active:scale-95 transition-transform"
        >
          <span class="w-4 h-4 rounded border grid place-items-center text-[10px] font-black ${allVisibleSelected ? 'bg-amber-400 border-amber-400 text-slate-950' : 'border-slate-600 text-transparent'}">✓</span>
          <span>Select All</span>
        </button>

        <div class="flex items-center gap-2">
          ${selectedIds.size > 0 ? `
            <button
              type="button"
              data-act="note-read-selected"
              class="min-h-[38px] px-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[12px] font-semibold cursor-pointer active:scale-95 transition-transform"
            >
              Mark Read
            </button>
            <button
              type="button"
              data-act="note-delete-selected"
              class="min-h-[38px] px-3 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-400 text-[12px] font-semibold cursor-pointer active:scale-95 transition-transform"
            >
              ${confirmDeleteBatch ? `Confirm (${selectedIds.size})` : `Delete (${selectedIds.size})`}
            </button>
          ` : unreadCount > 0 ? `
            <button
              type="button"
              data-act="note-mark-all-read"
              class="min-h-[38px] px-3 rounded-lg bg-amber-400/12 border border-amber-400/30 text-amber-300 text-[12px] font-semibold cursor-pointer active:scale-95 transition-transform"
            >
              Mark All Read
            </button>
          ` : ''}
        </div>
      </div>

      <!-- Message Feed -->
      <div class="flex-1 overflow-y-auto space-y-2 pr-0.5 max-h-[56vh] sm:max-h-[54vh]">
        ${visible.length === 0 ? `
          <div class="py-12 px-4 text-center rounded-2xl bg-slate-950/60 border border-dashed border-slate-800">
            <div class="w-12 h-12 rounded-2xl bg-slate-900 border border-slate-800 text-slate-500 grid place-items-center mx-auto mb-3 text-[20px]">
              ${ic('mail')}
            </div>
            <div class="text-[14px] font-bold text-slate-200">${notes.length === 0 ? 'Inbox Clear' : 'No matching notices'}</div>
            <div class="text-[12px] text-slate-400 mt-1">
              ${notes.length === 0 ? 'Dispatch alerts, contract awards, and financial statements appear here.' : 'Switch filters above to view other messages.'}
            </div>
          </div>
        ` : visible.map(n => renderItem(n)).join('')}
      </div>
    </div>
  `;
}

export function renderInboxModal(S: any): string {
  if (!inboxModalOpen || !S) return '';
  const notes = S.notes || [];
  const unreadCount = notes.filter((n: any) => !n.read).length;

  return `
    <div
      id="inbox-modal-overlay"
      data-act="close-inbox-modal"
      class="fixed inset-0 z-[1600] bg-slate-950/80 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
    >
      <div
        data-act="inbox-modal-noop"
        role="dialog"
        aria-modal="true"
        aria-label="Company Communications Inbox"
        class="w-full max-w-[520px] max-h-[88vh] bg-[#11192b] border border-slate-700/80 rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        <!-- Mobile Sheet Drag Handle -->
        <div class="sm:hidden pt-2.5 pb-1 flex justify-center bg-[#151f33]">
          <div class="w-10 h-1 rounded-full bg-slate-700"></div>
        </div>

        <!-- Modal Header -->
        <div class="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-800 bg-[#151f33]">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-9 h-9 rounded-xl bg-amber-400/12 border border-amber-400/25 text-amber-300 grid place-items-center shrink-0 text-[16px]">
              ${ic('mail')}
            </div>
            <div class="min-w-0">
              <h2 class="m-0 text-[15px] font-bold text-slate-100 truncate">Company Communications</h2>
              <div class="text-[11.5px] font-mono tabular-nums text-slate-400 mt-0.5">
                ${unreadCount} unread · ${notes.length} total
              </div>
            </div>
          </div>

          <button
            type="button"
            data-act="close-inbox-modal"
            aria-label="Close inbox"
            class="w-10 h-10 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-700 text-slate-200 text-[15px] font-bold grid place-items-center cursor-pointer active:scale-95 transition-transform shrink-0"
          >✕</button>
        </div>

        <!-- Modal Body -->
        <div class="p-4 flex flex-col min-h-0 flex-1 overflow-hidden">
          ${renderInboxBody(S)}
        </div>
      </div>
    </div>
  `;
}

export default {
  id: 'notifications',
  label: 'Inbox',
  icon: 'mail',
  hidden: true,
  render(S: any) {
    const notes = S.notes || [];
    const unreadCount = notes.filter((n: any) => !n.read).length;

    return `
      <div class="py-3 max-w-[640px] mx-auto">
        <div class="mb-3">
          <h2 class="m-0 text-[18px] font-bold text-slate-100">Company Communications</h2>
          <p class="mt-1 mb-0 text-[12px] font-mono tabular-nums text-slate-400">${unreadCount} unread · ${notes.length} total</p>
        </div>
        ${renderInboxBody(S)}
      </div>
    `;
  }
};
