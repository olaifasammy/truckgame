import { set, refresh } from '../core/store';
import { action, fmt } from '../core/ui';
import { ic } from '../core/icons';
import { markRead, deleteNote, markAllRead, deleteSelected, markSelectedRead, Notification } from '../systems/notify';

let selectedIds = new Set<string>();
let expandedId: string | null = null;
let inboxModalOpen = false;
let confirmDeleteBatch = false;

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

action('open-inbox-modal', () => {
  openInboxModal();
});

action('close-inbox-modal', () => {
  closeInboxModal();
});

action('inbox-modal-noop', () => {
  // Absorbs clicks inside modal card so backdrop close does not fire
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
  const allIds = (S.notes || []).map((n: any) => n.id);
  if (allIds.length > 0 && selectedIds.size === allIds.length) selectedIds.clear();
  else selectedIds = new Set(allIds);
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

function renderItem(n: Notification) {
  const typeColors: Record<string, string> = {
    alert: '#ef4444',
    finance: '#10b981',
    ops: '#3b82f6',
    system: '#6366f1',
    tender: '#f59e0b',
    compliance: '#ec4899'
  };

  const color = typeColors[n.type] || '#94a3b8';
  const isExpanded = expandedId === n.id;
  const isSelected = selectedIds.has(n.id);

  return `
    <div
      style="background:${isExpanded ? 'var(--s2)' : n.read ? 'rgba(255,255,255,0.02)' : 'rgba(255,215,0,0.05)'}; border:1px solid ${isSelected ? 'var(--gold)' : n.read ? 'var(--line)' : 'rgba(255,215,0,0.28)'}; border-radius:10px; margin-bottom:8px; overflow:hidden;"
    >
      <div style="display:flex; align-items:center; padding:11px 12px; gap:10px; cursor:pointer;" data-act="note-expand" data-id="${n.id}">
        <button
          type="button"
          data-act="note-sel-toggle"
          data-id="${n.id}"
          aria-label="Select message"
          style="width:18px; height:18px; border:1.5px solid ${isSelected ? 'var(--gold)' : 'rgba(148,163,184,0.45)'}; border-radius:4px; display:grid; place-items:center; flex-shrink:0; background:${isSelected ? 'var(--gold)' : 'transparent'}; padding:0; cursor:pointer;"
        >
          ${isSelected ? `<span style="color:#0b1120; font-size:11px; font-weight:900; line-height:1;">✓</span>` : ''}
        </button>

        <div style="width:3px; height:22px; background:${color}; border-radius:2px; flex-shrink:0;"></div>

        <div style="flex:1; min-width:0;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <div style="font-weight:${n.read ? '600' : '800'}; color:${n.read ? 'var(--mu)' : 'var(--tx)'}; font-size:12.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
              ${n.priority > 0 ? (n.priority === 2 ? '🚨 ' : '⚠️ ') : ''}${n.title}
            </div>
            <div style="font-size:10px; color:var(--mu); font-family:var(--font-mono); flex-shrink:0;">${fmt.time(n.at)}</div>
          </div>
          <div style="font-size:11.5px; color:${n.read ? 'rgba(148,163,184,0.65)' : 'var(--mu)'}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:2px;">
            ${n.msg}
          </div>
        </div>

        <div style="font-size:10px; color:var(--mu); transition:transform 0.16s ease; transform:rotate(${isExpanded ? '90deg' : '0deg'}); flex-shrink:0;">
          ${ic('chev')}
        </div>
      </div>

      ${isExpanded ? `
        <div style="padding:10px 14px 12px 42px; border-top:1px solid var(--line); background:rgba(11,17,32,0.35);">
          <div style="font-size:12px; color:var(--tx); line-height:1.55; white-space:pre-wrap;">
            ${n.body || n.msg}
          </div>

          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-top:12px;">
            <span style="font-size:9.5px; color:var(--mu); font-family:var(--font-mono);">${n.type.toUpperCase()}</span>
            <button
              type="button"
              class="btn alt"
              style="padding:4px 10px; font-size:10px; font-weight:800; color:#ef4444; border-color:rgba(239,68,68,0.35);"
              data-act="note-delete"
              data-id="${n.id}"
            >
              Delete
            </button>
          </div>
        </div>
      ` : ''}
    </div>
  `;
}

function renderInboxBody(S: any): string {
  const notes = S.notes || [];
  const unreadCount = notes.filter((n: any) => !n.read).length;
  const allSelected = notes.length > 0 && selectedIds.size === notes.length;

  return `
    <div style="display:flex; flex-direction:column; gap:10px;">
      <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center; background:var(--bg); padding:8px 10px; border-radius:10px; border:1px solid var(--line);">
        <button type="button" class="btn alt" style="padding:5px 10px; font-size:10px; font-weight:800; display:inline-flex; align-items:center; gap:6px;" data-act="note-sel-all">
          <span style="width:13px; height:13px; border:1.5px solid ${allSelected ? 'var(--gold)' : 'rgba(148,163,184,0.45)'}; border-radius:3px; display:inline-grid; place-items:center; background:${allSelected ? 'var(--gold)' : 'transparent'};">
            ${allSelected ? `<span style="color:#0b1120; font-size:9px; font-weight:900; line-height:1;">✓</span>` : ''}
          </span>
          Select All
        </button>

        ${selectedIds.size > 0 ? `
          <button type="button" class="btn alt" style="padding:5px 10px; font-size:10px; font-weight:800; color:var(--grn);" data-act="note-read-selected">Mark Read</button>
          <button type="button" class="btn alt" style="padding:5px 10px; font-size:10px; font-weight:800; color:#ef4444; border-color:rgba(239,68,68,0.4);" data-act="note-delete-selected">
            ${confirmDeleteBatch ? `Confirm Delete (${selectedIds.size})` : `Delete (${selectedIds.size})`}
          </button>
        ` : unreadCount > 0 ? `
          <button type="button" class="btn alt" style="padding:5px 10px; font-size:10px; font-weight:800; color:var(--gold); margin-left:auto;" data-act="note-mark-all-read">Mark All Read</button>
        ` : ''}
      </div>

      <div style="max-height:58vh; overflow-y:auto; padding-right:2px;">
        ${notes.length === 0 ? `
          <div style="padding:44px 16px; text-align:center; background:var(--bg); border:1px dashed var(--line); border-radius:10px;">
            <div style="font-size:32px; margin-bottom:10px; filter:grayscale(1);">📩</div>
            <div style="font-weight:800; color:var(--tx); font-size:14px;">Inbox Empty</div>
            <div style="font-size:11px; color:var(--mu); margin-top:4px;">All dispatch alerts and carrier notices are cleared.</div>
          </div>
        ` : notes.map((n: any) => renderItem(n)).join('')}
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
      style="position:fixed; inset:0; background:rgba(11,17,32,0.78); backdrop-filter:blur(6px); z-index:1600; display:flex; align-items:center; justify-content:center; padding:14px;"
    >
      <div
        data-act="inbox-modal-noop"
        role="dialog"
        aria-modal="true"
        aria-label="Company Communications Inbox"
        style="width:100%; max-width:500px; max-height:86vh; background:var(--s1); border:1px solid var(--line); border-radius:16px; box-shadow:0 24px 64px rgba(0,0,0,0.65); display:flex; flex-direction:column; overflow:hidden;"
      >
        <div style="display:flex; justify-content:space-between; align-items:center; padding:14px 16px; border-bottom:1px solid var(--line); background:var(--s2);">
          <div>
            <div style="font-size:15px; font-weight:900; color:var(--tx);">Company Communications</div>
            <div style="font-size:11px; color:var(--mu); margin-top:2px; font-family:var(--font-mono); font-variant-numeric:tabular-nums;">
              ${unreadCount} unread · ${notes.length} total
            </div>
          </div>
          <button
            type="button"
            data-act="close-inbox-modal"
            aria-label="Close inbox"
            style="width:32px; height:32px; border-radius:8px; background:var(--s1); border:1px solid var(--line); color:var(--tx); font-size:14px; font-weight:800; cursor:pointer; display:grid; place-items:center;"
          >✕</button>
        </div>

        <div style="padding:14px 16px; overflow:hidden;">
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
      <div style="padding:12px 4px 24px; max-width:640px; margin:0 auto;">
        <div style="margin-bottom:12px;">
          <h2 style="margin:0; font-size:18px; font-weight:900; color:var(--tx);">Company Communications</h2>
          <p style="margin:4px 0 0; color:var(--mu); font-size:11px; font-family:var(--font-mono);">${unreadCount} unread · ${notes.length} total</p>
        </div>
        ${renderInboxBody(S)}
      </div>
    `;
  }
};
