import { $, action } from '../core/ui';
import { set } from '../core/store';
import { openInboxModal } from '../views/notifications';

action('tab', d => {
  const id = (d as any).id;
  if (id === 'notifications') {
    openInboxModal();
    return;
  }
  set(S => {
    S.storeSec = null;
    S.tab = id;
  });
});

export function render(_S: any) {
  const navEl = $('nav');
  if (!navEl) return;
  navEl.innerHTML = '';
  navEl.style.display = 'none';
}
