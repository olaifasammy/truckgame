import { action, toast } from '../core/ui';
import { set, refresh } from '../core/store';
import { resolvePendingRoadEventChoice, type PendingRoadEvent } from '../domain/simulation/road-events-choices';
import { playSfx, triggerHaptic } from '../core/feedback';

action('road-event-choose', (d) => {
  const choiceId = (d as any).choice === 'fast' ? 'fast' : 'safe';
  let result: { ok: boolean; message: string; paidUsd: number } = { ok: false, message: '', paidUsd: 0 };

  set((S) => {
    result = resolvePendingRoadEventChoice(S, choiceId);
  });

  if (result.ok) {
    playSfx(result.paidUsd > 0 ? 'cash' : 'success');
    triggerHaptic('medium');
    toast(result.paidUsd > 0 ? `${result.message} (-$${result.paidUsd})` : result.message, 'success');
  } else if (result.message) {
    toast(result.message, 'info');
  }
  refresh();
});

action('road-event-dismiss', () => {
  set((S) => {
    // Auto-select safe option so truck never stays blocked
    if (S.pendingRoadEvent) {
      resolvePendingRoadEventChoice(S, 'safe');
    }
  });
  refresh();
});

export function renderRoadEventModal(S: any): string {
  const ev: PendingRoadEvent | null = S?.pendingRoadEvent || null;
  if (!ev) return '';

  const accent =
    ev.severity === 'critical' || ev.severity === 'major'
      ? '#ef4444'
      : ev.category === 'regulatory'
        ? '#f59e0b'
        : '#38bdf8';

  const icon =
    ev.category === 'accident' ? '💥' :
    ev.category === 'regulatory' ? '🚨' :
    ev.category === 'mechanical' ? '🔧' : '🚧';

  const canAffordFast = (Number(S?.money) || 0) >= (ev.choices[0]?.costUsd || 0);

  return `
    <div
      style="position:fixed; inset:0; z-index:9950; background:rgba(2,6,23,0.72); backdrop-filter:blur(4px); display:flex; align-items:center; justify-content:center; padding:16px;"
      role="dialog"
      aria-modal="true"
      aria-label="En-route incident decision"
    >
      <div style="width:100%; max-width:410px; background:linear-gradient(160deg,#0f172a,#090f1f); border:1px solid ${accent}; border-radius:18px; overflow:hidden; box-shadow:0 22px 54px rgba(0,0,0,0.78);">
        <div style="padding:14px 16px 12px; border-bottom:1px solid rgba(148,163,184,0.16); display:flex; justify-content:space-between; align-items:flex-start; gap:10px; background:rgba(255,255,255,0.02);">
          <div style="min-width:0;">
            <div style="display:flex; align-items:center; gap:6px;">
              <span style="font-size:15px;">${icon}</span>
              <span style="font-size:10px; font-weight:900; letter-spacing:0.8px; text-transform:uppercase; color:${accent}; font-family:var(--font-mono);">
                EN-ROUTE INCIDENT · ${ev.km} KM
              </span>
            </div>
            <div style="font-size:16px; font-weight:900; color:#f8fafc; margin-top:4px; line-height:1.2;">
              ${ev.title}
            </div>
            <div style="font-size:11px; color:#94a3b8; margin-top:2px; font-weight:700;">
              ${ev.truckName}${ev.driverName ? ` · Driver: ${ev.driverName}` : ''}
            </div>
          </div>
          <button
            data-act="road-event-dismiss"
            aria-label="Take safe option"
            style="width:28px; height:28px; border-radius:999px; border:1px solid rgba(148,163,184,0.28); background:rgba(30,41,59,0.9); color:#cbd5e1; font-size:15px; line-height:1; cursor:pointer; flex-shrink:0;"
          >&times;</button>
        </div>

        <div style="padding:14px 16px 16px;">
          <p style="margin:0 0 14px; font-size:12px; color:#cbd5e1; line-height:1.45;">
            ${ev.description}
          </p>

          <div style="display:flex; flex-direction:column; gap:9px;">
            ${ev.choices.map((c) => {
              const isFast = c.id === 'fast';
              const disabled = isFast && !canAffordFast;
              return `
                <button
                  data-act="road-event-choose"
                  data-choice="${c.id}"
                  ${disabled ? 'disabled' : ''}
                  style="width:100%; text-align:left; padding:11px 13px; border-radius:12px; cursor:${disabled ? 'not-allowed' : 'pointer'}; opacity:${disabled ? '0.5' : '1'}; border:1px solid ${isFast ? 'rgba(255,215,0,0.45)' : 'rgba(56,189,248,0.35)'}; background:${isFast ? 'linear-gradient(135deg, rgba(255,215,0,0.14), rgba(245,158,11,0.06))' : 'rgba(15,23,42,0.95)'}; color:#f8fafc; display:flex; justify-content:space-between; align-items:center; gap:10px;"
                >
                  <div style="min-width:0;">
                    <div style="font-size:12.5px; font-weight:900; color:${isFast ? '#ffd700' : '#38bdf8'};">${c.label}</div>
                    <div style="font-size:11px; color:#cbd5e1; margin-top:2px;">${c.effectHint}</div>
                  </div>
                  <span style="font-size:12px; font-weight:900; font-family:var(--font-mono); color:${c.costUsd > 0 ? '#f8fafc' : '#10b981'}; flex-shrink:0;">
                    ${c.costUsd > 0 ? `-$${c.costUsd}` : 'FREE'}
                  </span>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    </div>
  `;
}
