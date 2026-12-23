/**
 * Smart AI Floating Icon Component
 * Draggable anywhere on the screen, displays when any AI feature is active.
 * Tapping opens the AI Copilot console.
 */

import { ic } from '../core/icons';
import { set, refresh } from '../core/store';

let posX = typeof window !== 'undefined' ? window.innerWidth - 75 : 300;
let posY = typeof window !== 'undefined' ? window.innerHeight - 150 : 500;
let isDragging = false;
let startX = 0;
let startY = 0;
let hasDragged = false;

export function renderAiFloatingWidget(S: any): string {
  if (S?.settings?.floatingAiWidget === false) return '';
  const aiState = S.aiState || {};
  const isSubActive = !!(aiState.subscriptionActive && Date.now() < (aiState.expiresTimestamp || 0));
  const isMaintActive = !!aiState.maintenanceAddonActive;
  const isCryptoActive = !!S.aiCryptoBot?.enabled;

  const isAnyActive = isSubActive || isMaintActive || isCryptoActive;
  if (!isAnyActive || S.tab === 'dispatch' || S.tab === 'copilot') return '';

  return `
    <div id="ai-floating-widget"
      role="button"
      tabindex="0"
      aria-label="Open AI Copilot"
      class="fixed z-[9999] cursor-grab select-none touch-none"
      style="left:${posX}px; top:${posY}px;"
      onmousedown="window.__aiWidgetStart(event)"
      ontouchstart="window.__aiWidgetStart(event)"
      onclick="window.__aiWidgetClick(event)">
      <div class="w-[52px] h-[52px] rounded-2xl bg-gradient-to-br from-[#162138] to-[#0c1322] border border-amber-400/70 shadow-[0_10px_28px_rgba(2,6,23,0.6)] flex items-center justify-center text-amber-300 text-[21px] active:scale-95 transition-transform">
        ${ic('cpu')}
      </div>
    </div>
  `;
}

if (typeof window !== 'undefined') {
  (window as any).__aiWidgetStart = (e: MouseEvent | TouchEvent) => {
    isDragging = true;
    hasDragged = false;
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    startX = clientX - posX;
    startY = clientY - posY;

    const onMove = (moveEvent: MouseEvent | TouchEvent) => {
      if (!isDragging) return;
      hasDragged = true;
      const moveX = 'touches' in moveEvent ? moveEvent.touches[0].clientX : moveEvent.clientX;
      const moveY = 'touches' in moveEvent ? moveEvent.touches[0].clientY : moveEvent.clientY;
      posX = Math.max(10, Math.min(window.innerWidth - 64, moveX - startX));
      posY = Math.max(70, Math.min(window.innerHeight - 100, moveY - startY));

      const widget = document.getElementById('ai-floating-widget');
      if (widget) {
        widget.style.left = `${posX}px`;
        widget.style.top = `${posY}px`;
      }
    };

    const onEnd = () => {
      isDragging = false;
      window.removeEventListener('mousemove', onMove as any);
      window.removeEventListener('mouseup', onEnd);
      window.removeEventListener('touchmove', onMove as any);
      window.removeEventListener('touchend', onEnd);
    };

    window.addEventListener('mousemove', onMove as any);
    window.addEventListener('mouseup', onEnd);
    window.addEventListener('touchmove', onMove as any);
    window.addEventListener('touchend', onEnd);
  };

  (window as any).__aiWidgetClick = () => {
    if (hasDragged) return;
    set(S => { S.tab = 'copilot'; });
    refresh();
  };
}
