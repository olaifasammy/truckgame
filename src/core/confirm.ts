/**
 * Styled MasterHaul In-App Confirmation Modal
 * Replaces ugly native window.confirm() dialogs on mobile Android WebView.
 */
export interface ConfirmModalOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
}

export function showConfirmModal(opts: ConfirmModalOptions): void {
  if (typeof document === 'undefined') {
    opts.onConfirm();
    return;
  }

  const existing = document.getElementById('nexhaul-confirm-overlay');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'nexhaul-confirm-overlay';
  overlay.style.cssText = [
    'position:fixed',
    'inset:0',
    'z-index:2500',
    'background:rgba(4,9,20,0.78)',
    'backdrop-filter:blur(5px)',
    'display:flex',
    'align-items:center',
    'justify-content:center',
    'padding:18px'
  ].join(';');

  const accent = opts.danger ? '#ef4444' : '#ffd700';
  const btnBg = opts.danger ? '#dc2626' : '#ffd700';
  const btnText = opts.danger ? '#ffffff' : '#0b1120';

  overlay.innerHTML = `
    <div style="width:100%;max-width:360px;background:#0f172a;border:1px solid ${accent};border-radius:14px;padding:18px;box-shadow:0 24px 60px rgba(0,0,0,0.65);">
      <div style="font-size:15px;font-weight:900;color:#f8fafc;margin-bottom:6px;">${opts.title}</div>
      <div style="font-size:13px;line-height:1.45;color:#cbd5e1;margin-bottom:16px;">${opts.message}</div>
      <div style="display:flex;gap:10px;">
        <button id="nexhaul-confirm-cancel" type="button" style="flex:1;min-height:42px;border-radius:10px;border:1px solid #334155;background:#1e293b;color:#e2e8f0;font-size:13px;font-weight:800;cursor:pointer;">
          ${opts.cancelLabel || 'Cancel'}
        </button>
        <button id="nexhaul-confirm-ok" type="button" style="flex:1;min-height:42px;border-radius:10px;border:none;background:${btnBg};color:${btnText};font-size:13px;font-weight:900;cursor:pointer;">
          ${opts.confirmLabel || 'Confirm'}
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  const close = () => overlay.remove();
  overlay.querySelector('#nexhaul-confirm-cancel')?.addEventListener('click', close);
  overlay.querySelector('#nexhaul-confirm-ok')?.addEventListener('click', () => {
    close();
    opts.onConfirm();
  });
}
