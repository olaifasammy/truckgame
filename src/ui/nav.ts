import { ic } from '../core/icons';
import { $, action } from '../core/ui';
import { set } from '../core/store';
import { list } from '../core/router';

action('tab', d => set(S => { S.tab = (d as any).id; }));

let lastNavHtml = '';

export function render(S: any) {
  const navEl = $('nav');
  if (!navEl) return;
  const nextHtml = list().filter(v => !v.hidden && v.id !== 'notifications' && v.id !== 'government').map(v => {
    const isHQ = v.id === 'company';

    return `
      <div class="tab ${isHQ ? 'hq' : ''} ${v.id === S.tab ? 'on' : ''}" data-act="tab" data-id="${v.id}" role="button" tabindex="0" aria-label="${isHQ ? 'HQ Depot' : v.label}" style="position:relative;">
        ${isHQ ? `
          <div class="i-wrap">
            ${ic(v.icon)}
            <span class="hq-label">HQ DEPOT</span>
          </div>
        ` : `
          ${ic(v.icon)}
          ${v.label}
        `}
      </div>
    `;
  }).join('');

  if (nextHtml !== lastNavHtml) {
    navEl.innerHTML = nextHtml;
    lastNavHtml = nextHtml;
  }
}
