import { get, set, refresh, reset } from '../core/store';
import { action, toast } from '../core/ui';
import { ic } from '../core/icons';
import { setFeedbackEnabled } from '../core/feedback';
import { showConfirmModal } from '../core/confirm';
import { homeState } from './home/state';

function ensureSettings(S: any) {
  if (!S.settings) {
    S.settings = {
      mapMode: '2d',
      soundEnabled: true,
      telemetryLive: true,
      autoSave: true,
      distanceUnit: 'km',
      floatingAiWidget: true,
      simTickSpeed: 1,
    };
  } else {
    if (S.settings.floatingAiWidget === undefined) S.settings.floatingAiWidget = true;
    if (S.settings.simTickSpeed === undefined) S.settings.simTickSpeed = 1;
  }
  return S.settings;
}

action('settings-back', () => {
  if ((window as any).__isWelcomeSettingsMode?.()) {
    (window as any).__closeWelcomeSettings?.();
    return;
  }
  set((S) => {
    S.tab = 'home';
  });
});

action('settings-open-homepage', () => {
  (window as any).__openWelcomeHome?.();
});

action('settings-map-mode', (d) => {
  const mode = (d as any).mode;
  if (mode !== '2d' && mode !== 'city' && mode !== 'globe') return;
  set((S) => {
    const st = ensureSettings(S);
    st.mapMode = mode;
    homeState.mapViewMode = mode;
  });
  toast(
    mode === '2d'
      ? 'Map set to 2D City Canvas (Fast)'
      : mode === 'city'
        ? 'Map set to 3D City Hub'
        : 'Map set to 3D Satellite Globe',
    'success'
  );
  refresh();
});

action('settings-toggle', (d) => {
  const key = (d as any).key as string;
  set((S) => {
    const st = ensureSettings(S);
    const currentlyOn = st[key] !== false;
    st[key] = !currentlyOn;
    if (key === 'soundEnabled') {
      setFeedbackEnabled(st[key]);
    }
  });
  refresh();
});

action('settings-unit', (d) => {
  const unit = (d as any).unit === 'mi' ? 'mi' : 'km';
  set((S) => {
    const st = ensureSettings(S);
    st.distanceUnit = unit;
  });
  refresh();
});

action('settings-sim-speed', (d) => {
  const raw = parseFloat((d as any).speed);
  const speed = Number.isFinite(raw) ? Math.min(5, Math.max(0.5, raw)) : 1;
  set((S) => {
    const st = ensureSettings(S);
    st.simTickSpeed = speed;
    // Immediately rescale active jobs' remaining ETAs so the UI reflects the new speed right away
    const now = Date.now();
    const starterScale = (S.loads || 0) < 2 ? 6 : 1;
    if (Array.isArray(S.active)) {
      for (const a of S.active) {
        const baseScale = a.timeScale ?? starterScale;
        const newScale = Math.max(0.5, baseScale * speed);
        const oldScale = Math.max(0.5, a.runtimeScale ?? baseScale);
        if (Math.abs(newScale - oldScale) > 0.001) {
          const ratio = oldScale / newScale;
          if (a.stageEndsAt !== undefined && a.stageEndsAt > now) {
            a.stageEndsAt = now + Math.max(1000, Math.round((a.stageEndsAt - now) * ratio));
          }
          if (a.etaAt !== undefined && a.etaAt > now) {
            a.etaAt = now + Math.max(1000, Math.round((a.etaAt - now) * ratio));
            a.end = Math.round(a.etaAt);
          }
          a.runtimeScale = newScale;
        }
      }
    }
  });
  toast(`Simulation tick speed set to ${speed}x`, 'success');
  refresh();
});

action('settings-reset-save', () => {
  showConfirmModal({
    title: 'Reset Company Save?',
    message: 'This will permanently erase your current company save and return to the Welcome screen.',
    confirmLabel: 'Reset Save',
    danger: true,
    onConfirm: () => {
      reset();
      location.reload();
    }
  });
});

action('settings-show-guide', () => {
  set((S) => {
    S.onboardingDismissed = false;
    S.onboardingCollapsed = false;
    S.tutorialDismissed = false;
    S.tutorialCompleted = false;
    S.tutorialStep = 0;
    S.tab = 'home';
  });
  toast('New Player Operations Guide restored on Dashboard.', 'success');
});

export default {
  id: 'settings',
  icon: 'settings',
  label: 'Settings',
  hidden: true,
  render: (S: any) => {
    const st = ensureSettings(S);
    const activeMap = st.mapMode || homeState.mapViewMode || '2d';

    const mapOptions: Array<{ id: '2d' | 'city' | 'globe'; title: string; desc: string; badge: string }> = [
      {
        id: '2d',
        title: '2D City Map (Highway Trucker)',
        desc: 'Crisp ultra-fast 2D coastal city canvas with live traffic, harbor port, and zero WebGL lag.',
        badge: 'FASTEST',
      },
      {
        id: 'city',
        title: '3D City Operations Map',
        desc: 'Interactive Three.js 3D coastal city with orbit camera and building pins.',
        badge: '3D',
      },
      {
        id: 'globe',
        title: '3D Satellite Globe',
        desc: 'Global Earth sphere with great-circle route arcs and live truck telemetry cones.',
        badge: 'EARTH',
      },
    ];

    return `
      <div style="display:flex; flex-direction:column; gap:12px; padding-bottom:24px;">
        <div style="background:linear-gradient(135deg, var(--s1), var(--s2)); border:1px solid var(--line); border-radius:14px; padding:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <button class="btn alt" style="padding:6px 10px; font-size:10px; display:inline-flex; align-items:center; gap:5px;" data-act="settings-back">
              ${ic('back')} ${(window as any).__isWelcomeSettingsMode?.() ? 'Homepage' : 'Dashboard'}
            </button>
            <span style="font-size:10px; font-family:var(--font-mono); color:var(--gold); font-weight:800;">SYSTEM CONFIG</span>
          </div>
          <div style="font-size:18px; font-weight:900; color:var(--tx);">App Settings</div>
          <div style="font-size:11px; color:var(--mu); margin-top:2px;">
            Configure map renderer, simulation preferences, and company data.
          </div>
        </div>

        <!-- Map View Mode Selector -->
        <div style="background:var(--s1); border:1px solid var(--line); border-radius:14px; padding:14px;">
          <div style="font-size:11px; font-weight:800; color:var(--gold); letter-spacing:1px; text-transform:uppercase; margin-bottom:10px;">
            Dashboard Map Renderer
          </div>
          <div style="display:flex; flex-direction:column; gap:8px;">
            ${mapOptions
              .map((opt) => {
                const isSelected = activeMap === opt.id;
                return `
                  <button
                    data-act="settings-map-mode"
                    data-mode="${opt.id}"
                    style="text-align:left; padding:11px 12px; border-radius:12px; cursor:pointer; background:${isSelected ? 'rgba(255,215,0,0.12)' : 'var(--bg)'}; border:1px solid ${isSelected ? 'var(--gold)' : 'var(--line)'}; display:flex; justify-content:space-between; align-items:center; gap:10px;"
                  >
                    <div style="min-width:0; flex:1;">
                      <div style="display:flex; align-items:center; gap:6px;">
                        <span style="font-size:13px; font-weight:800; color:${isSelected ? 'var(--gold)' : 'var(--tx)'};">${opt.title}</span>
                        <span style="font-size:10.5px; font-family:var(--font-mono); padding:2px 6px; border-radius:999px; background:${isSelected ? 'var(--gold)' : 'var(--s2)'}; color:${isSelected ? '#090d16' : 'var(--mu)'}; font-weight:900;">${opt.badge}</span>
                      </div>
                      <div style="font-size:11px; color:var(--mu); margin-top:3px; line-height:1.35;">${opt.desc}</div>
                    </div>
                    <span style="width:18px; height:18px; border-radius:50%; border:2px solid ${isSelected ? 'var(--gold)' : 'var(--line)'}; background:${isSelected ? 'var(--gold)' : 'transparent'}; flex-shrink:0;"></span>
                  </button>
                `;
              })
              .join('')}
          </div>
        </div>

        <!-- Gameplay & Display Toggles -->
        <div style="background:var(--s1); border:1px solid var(--line); border-radius:14px; padding:14px; display:flex; flex-direction:column; gap:10px;">
          <div style="font-size:11px; font-weight:800; color:var(--gold); letter-spacing:1px; text-transform:uppercase;">
            Preferences
          </div>

          ${[
            { key: 'floatingAiWidget', label: 'Floating AI Icon', desc: 'Show or hide the draggable AI Copilot shortcut on screen' },
            { key: 'telemetryLive', label: 'Live Telemetry Sync', desc: 'Update truck ETAs and odometers every second' },
            { key: 'autoSave', label: 'Background Auto-Save', desc: 'Persist company state automatically every 10 seconds' },
            { key: 'soundEnabled', label: 'SFX, Haptics & Alerts', desc: 'Synthesized truck horn, delivery chimes, vibration, and alert sounds' },
          ]
            .map((item) => {
              const on = st[item.key] !== false;
              return `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding:8px 0; border-bottom:1px solid var(--line);">
                  <div>
                    <div style="font-size:12px; font-weight:800; color:var(--tx);">${item.label}</div>
                    <div style="font-size:10.5px; color:var(--mu);">${item.desc}</div>
                  </div>
                  <button class="btn ${on ? 'gold' : 'alt'}" style="padding:6px 12px; font-size:10px; min-width:54px;" data-act="settings-toggle" data-key="${item.key}">
                    ${on ? 'ON' : 'OFF'}
                  </button>
                </div>
              `;
            })
            .join('')}

          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding-top:4px;">
            <div>
              <div style="font-size:12px; font-weight:800; color:var(--tx);">Distance Units</div>
              <div style="font-size:10.5px; color:var(--mu);">Display route distances in kilometers or miles</div>
            </div>
            <div style="display:flex; gap:5px;">
              <button class="btn ${st.distanceUnit !== 'mi' ? 'gold' : 'alt'}" style="padding:6px 10px; font-size:10px;" data-act="settings-unit" data-unit="km">KM</button>
              <button class="btn ${st.distanceUnit === 'mi' ? 'gold' : 'alt'}" style="padding:6px 10px; font-size:10px;" data-act="settings-unit" data-unit="mi">MI</button>
            </div>
          </div>

          <div style="display:flex; flex-direction:column; gap:8px; padding-top:8px; border-top:1px solid var(--line);">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <div>
                <div style="font-size:12px; font-weight:800; color:var(--tx);">Simulation Tick Speed</div>
                <div style="font-size:10.5px; color:var(--mu);">Control fleet travel speed and trip progression multiplier</div>
              </div>
              <span style="font-size:11px; font-family:var(--font-mono); font-weight:900; color:var(--gold); background:rgba(255,215,0,0.12); border:1px solid rgba(255,215,0,0.35); padding:2px 8px; border-radius:6px;">${Number(st.simTickSpeed || 1)}x</span>
            </div>
            <div style="display:flex; gap:5px; flex-wrap:wrap;">
              ${[0.5, 1, 1.5, 2, 2.5, 3, 4, 5].map((spd) => {
                const active = Number(st.simTickSpeed || 1) === spd;
                return `<button class="btn ${active ? 'gold' : 'alt'}" style="padding:6px 10px; font-size:10px; flex:1; min-width:44px; font-family:var(--font-mono); font-weight:900;" data-act="settings-sim-speed" data-speed="${spd}">${spd}x</button>`;
              }).join('')}
            </div>
          </div>

          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding-top:8px; border-top:1px solid var(--line);">
            <div>
              <div style="font-size:12px; font-weight:800; color:var(--tx);">New Player Operations Guide</div>
              <div style="font-size:10.5px; color:var(--mu);">Show the interactive 4-step starter checklist on Dashboard</div>
            </div>
            <button class="btn alt" style="padding:6px 10px; font-size:10px;" data-act="settings-show-guide">Show Guide</button>
          </div>
        </div>

        ${!(window as any).__isWelcomeSettingsMode?.() ? `
          <div style="background:var(--s1); border:1px solid var(--line); border-radius:14px; padding:14px; display:flex; justify-content:space-between; align-items:center; gap:10px;">
            <div>
              <div style="font-size:12px; font-weight:800; color:var(--tx);">Main Menu / Homepage</div>
              <div style="font-size:10.5px; color:var(--mu);">Return to the launcher screen without losing your saved game.</div>
            </div>
            <button class="btn alt" style="padding:7px 12px; font-size:10px;" data-act="settings-open-homepage">
              Homepage
            </button>
          </div>
        ` : ''}

        <!-- Company Data -->
        <div style="background:var(--s1); border:1px solid rgba(239,68,68,0.35); border-radius:14px; padding:14px; display:flex; justify-content:space-between; align-items:center; gap:10px;">
          <div>
            <div style="font-size:12px; font-weight:800; color:#f87171;">Reset Company Save</div>
            <div style="font-size:10.5px; color:var(--mu);">Wipe current career and start fresh from Welcome screen.</div>
          </div>
          <button class="btn alt" style="padding:7px 12px; font-size:10px; border-color:#ef4444; color:#f87171;" data-act="settings-reset-save">
            Reset
          </button>
        </div>
      </div>
    `;
  },
};
