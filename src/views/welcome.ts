import { get, set, reset } from '../core/store';
import { $, fmt, toast, action } from '../core/ui';
import { ic, torqueLineLogoSvg } from '../core/icons';
import { REGIONAL_HUBS } from '../domain/logistics/network';
import { pushNote } from '../systems/notify';
import { getWelcomeMessage } from '../domain/notifications/templates/welcome';

const welcomeState = {
  selectedRegion: 'Africa' as string,
  selectedHubId: '' as string,
  companyVal: '',
  showNewCompanyForm: false,
  confirmOverwrite: false,
};

let dismissWelcomeCallback: (() => void) | null = null;
let openWelcomeCallback: (() => void) | null = null;
let openWelcomeSettingsCallback: ((open: boolean) => void) | null = null;

export function setWelcomeDismissHandler(fn: () => void) {
  dismissWelcomeCallback = fn;
}

export function setWelcomeOpenHandler(fn: () => void) {
  openWelcomeCallback = fn;
}

export function setWelcomeSettingsHandler(fn: (open: boolean) => void) {
  openWelcomeSettingsCallback = fn;
}

function getTimeGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return 'GOOD MORNING';
  if (hr < 17) return 'GOOD AFTERNOON';
  if (hr < 21) return 'GOOD EVENING';
  return 'GOOD NIGHT';
}

function getInitials(name: string): string {
  const words = (name || 'NH').trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return (words[0] || 'NH').slice(0, 2).toUpperCase();
}

export function renderSplash(): string {
  return `
    <div class="splash-screen" role="status" aria-label="Loading NexHaul Logistics">
      <div class="splash-badge">
        ${torqueLineLogoSvg('w-12 h-12')}
      </div>
      <div class="auth-logo">NEXHAUL</div>
      <div class="auth-sublogo">LOGISTICS</div>
      <div class="auth-tagline">MasterHaul Command Edition</div>
      <div class="splash-progress-track">
        <div class="splash-progress-fill"></div>
      </div>
      <div style="margin-top:14px; font-size:11px; color:var(--mu); font-family:var(--font-mono); letter-spacing:0.6px;">
        SYNCHRONIZING FLEET &amp; TELEMATICS...
      </div>
    </div>
  `;
}

export function render(S: any): string {
  const hasSavedGame = Boolean(S && (S.isAuthenticated || S.hasOnboarded));
  const showForm = !hasSavedGame || welcomeState.showNewCompanyForm;
  const filteredHubs = REGIONAL_HUBS.filter((h) => h.region === welcomeState.selectedRegion);
  const currentHub = filteredHubs.find((h) => h.id === welcomeState.selectedHubId) || filteredHubs[0];
  const companyInputVal = welcomeState.companyVal || (hasSavedGame ? '' : S.company || 'NexHaul Logistics');
  const initials = getInitials(S?.company || 'NexHaul');
  const truckCount = (S?.fleet || []).length;
  const dayNum = Math.max(1, Math.floor((S?.day || 1)));
  const greeting = getTimeGreeting();

  // Subtle decorative starry horizon & night city skyline in NexHaul Navy / Gold / Emerald palette
  const backdrop = `
    <div style="position:fixed; inset:0; max-width:720px; margin:0 auto; pointer-events:none; overflow:hidden; z-index:0;">
      <div style="position:absolute; inset:0; background:
        radial-gradient(circle at 78% 12%, rgba(255,215,0,0.16) 0%, rgba(255,215,0,0.04) 22%, transparent 45%),
        radial-gradient(circle at 50% 0%, rgba(16,185,129,0.14) 0%, transparent 48%),
        linear-gradient(180deg, #132238 0%, #0b1120 46%, #070c16 100%);"></div>
      <!-- Glowing moon disc -->
      <div style="position:absolute; top:48px; right:36px; width:54px; height:54px; border-radius:50%; background:radial-gradient(circle at 35% 35%, #fef9c3 0%, #fde68a 58%, #d4af37 100%); opacity:0.86; box-shadow:0 0 36px rgba(255,215,0,0.28);">
        <span style="position:absolute; top:14px; left:16px; width:8px; height:8px; border-radius:50%; background:rgba(15,23,42,0.12);"></span>
        <span style="position:absolute; top:28px; left:28px; width:11px; height:11px; border-radius:50%; background:rgba(15,23,42,0.1);"></span>
      </div>
      <!-- Subtle twinkling specks -->
      <div style="position:absolute; inset:0; opacity:0.5; background-image:
        radial-gradient(1.5px 1.5px at 14% 18%, #f8fafc, transparent),
        radial-gradient(1px 1px at 28% 9%, #fde68a, transparent),
        radial-gradient(1.5px 1.5px at 42% 24%, #e2e8f0, transparent),
        radial-gradient(1px 1px at 66% 16%, #10b981, transparent),
        radial-gradient(1.5px 1.5px at 88% 28%, #f8fafc, transparent),
        radial-gradient(1px 1px at 18% 42%, #fde68a, transparent),
        radial-gradient(1px 1px at 82% 52%, #e2e8f0, transparent),
        radial-gradient(1.2px 1.2px at 10% 68%, #94a3b8, transparent),
        radial-gradient(1px 1px at 91% 74%, #fde68a, transparent);"></div>
      <!-- Silhouette city skyline at bottom -->
      <svg viewBox="0 0 420 110" preserveAspectRatio="none" style="position:absolute; bottom:0; left:0; width:100%; height:110px; opacity:0.52;">
        <path d="M0,110 L0,76 L26,76 L26,56 L48,56 L48,68 L72,68 L72,40 L98,40 L98,64 L126,64 L126,52 L152,52 L152,72 L182,72 L182,34 L214,34 L214,58 L244,58 L244,44 L276,44 L276,66 L306,66 L306,28 L334,28 L334,62 L364,62 L364,48 L394,48 L394,70 L420,70 L420,110 Z" fill="#0d1729"/>
        <rect x="80" y="48" width="4" height="4" fill="#ffd700" opacity="0.65"/>
        <rect x="88" y="58" width="4" height="4" fill="#10b981" opacity="0.65"/>
        <rect x="190" y="44" width="4" height="4" fill="#ffd700" opacity="0.7"/>
        <rect x="200" y="54" width="4" height="4" fill="#38bdf8" opacity="0.6"/>
        <rect x="314" y="38" width="4" height="4" fill="#ffd700" opacity="0.75"/>
        <rect x="322" y="50" width="4" height="4" fill="#10b981" opacity="0.7"/>
        <rect x="372" y="56" width="4" height="4" fill="#ffd700" opacity="0.55"/>
        <rect x="34" y="64" width="4" height="4" fill="#38bdf8" opacity="0.5"/>
      </svg>
    </div>
  `;

  return `
    <div style="position:relative; min-height:100dvh; padding:calc(28px + env(safe-area-inset-top)) 18px calc(32px + env(safe-area-inset-bottom)); box-sizing:border-box; display:flex; flex-direction:column; align-items:center;">
      ${backdrop}

      <div style="position:relative; z-index:1; width:100%; max-width:440px; display:flex; flex-direction:column; gap:14px;">
        <!-- Top Brand Hero -->
        <div style="display:flex; flex-direction:column; align-items:center; text-align:center; padding-top:14px; padding-bottom:6px;">
          <div style="display:inline-flex; align-items:center; justify-content:center; width:74px; height:74px; border-radius:20px; background:rgba(255,215,0,0.08); border:1px solid rgba(255,215,0,0.38); margin-bottom:14px; box-shadow:0 0 38px rgba(255,215,0,0.16);">
            ${torqueLineLogoSvg('w-12 h-12')}
          </div>
          <div style="font-size:10.5px; font-weight:800; color:#94a3b8; letter-spacing:2.4px; text-transform:uppercase; font-family:var(--font-mono);">
            ${greeting}
          </div>
          <h1 style="margin:6px 0 4px; font-size:32px; line-height:1.1; font-weight:900; color:#f8fafc; letter-spacing:-0.02em;">
            NexHaul Logistics
          </h1>
          <div style="font-size:13.5px; color:#94a3b8; max-width:300px; line-height:1.4;">
            From one flagship rig to a global freight empire.
          </div>
        </div>

        ${hasSavedGame && !showForm ? `
          <!-- Primary Hero Action: Continue Playing -->
          <button
            data-act="welcomeContinue"
            style="width:100%; text-align:left; cursor:pointer; display:flex; align-items:center; gap:13px; padding:15px 16px; border-radius:20px; background:rgba(20, 27, 45, 0.88); border:1px solid rgba(255,215,0,0.28); box-shadow:0 10px 28px rgba(0,0,0,0.42); backdrop-filter:blur(10px);"
          >
            <div style="width:46px; height:46px; border-radius:50%; background:rgba(30,41,59,0.95); border:1.5px solid rgba(255,215,0,0.5); color:#ffd700; display:grid; place-items:center; font-weight:900; font-size:14px; font-family:var(--font-mono); flex-shrink:0;">
              ${initials}
            </div>
            <div style="min-width:0; flex:1;">
              <div style="font-size:10.5px; font-weight:800; color:#94a3b8; letter-spacing:1.4px; text-transform:uppercase; font-family:var(--font-mono);">
                CONTINUE PLAYING
              </div>
              <div style="font-size:17px; font-weight:900; color:#f8fafc; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:1px;">
                ${S.company || 'NexHaul Logistics'}
              </div>
              <div style="font-size:11.5px; color:#94a3b8; font-family:var(--font-mono); margin-top:1px;">
                Day ${dayNum} · ${fmt(S.money)} · ${truckCount} ${truckCount === 1 ? 'Truck' : 'Trucks'}
              </div>
            </div>
            <div style="width:42px; height:42px; border-radius:50%; background:linear-gradient(135deg, #ffd700, #d4af37); color:#0b1120; display:grid; place-items:center; flex-shrink:0; box-shadow:0 4px 16px rgba(255,215,0,0.34);">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="6,4 20,12 6,20"/></svg>
            </div>
          </button>

          <!-- Secondary Actions: New Company & Settings -->
          <button
            data-act="welcomeShowNew"
            style="width:100%; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:9px; padding:14px 18px; border-radius:999px; background:rgba(20, 27, 45, 0.9); border:1px solid rgba(148,163,184,0.22); color:#f8fafc; font-size:14px; font-weight:800; box-shadow:0 6px 18px rgba(0,0,0,0.32);"
          >
            <span style="color:#ffd700; display:inline-flex;">${ic('plus')}</span>
            <span>New Company</span>
          </button>

          <button
            data-act="welcomeOpenSettings"
            style="width:100%; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:9px; padding:14px 18px; border-radius:999px; background:rgba(20, 27, 45, 0.9); border:1px solid rgba(148,163,184,0.22); color:#f8fafc; font-size:14px; font-weight:800; box-shadow:0 6px 18px rgba(0,0,0,0.32);"
          >
            <span style="color:#10b981; display:inline-flex;">${ic('settings')}</span>
            <span>Settings</span>
          </button>

          <div style="text-align:center; font-size:11.5px; color:#94a3b8; margin-top:-4px; margin-bottom:4px;">
            Configure map renderer, units &amp; preferences
          </div>

          <!-- Featured Gradient Card: Command Map -->
          <button
            data-act="welcomeContinue"
            style="width:100%; text-align:left; cursor:pointer; display:flex; align-items:center; gap:14px; padding:17px 16px; border-radius:20px; border:1px solid rgba(52,211,153,0.45); background:linear-gradient(135deg, #0f766e 0%, #065f46 52%, #1e3a5f 100%); box-shadow:0 12px 30px rgba(6,95,70,0.38);"
          >
            <div style="width:48px; height:48px; border-radius:50%; background:rgba(255,255,255,0.16); color:#f8fafc; display:grid; place-items:center; flex-shrink:0;">
              ${ic('map')}
            </div>
            <div style="min-width:0; flex:1;">
              <div style="display:flex; align-items:center; gap:8px;">
                <span style="font-size:16px; font-weight:900; color:#f8fafc;">Command Map</span>
                <span style="font-size:10.5px; font-weight:900; color:#0b1120; background:#ffd700; padding:2px 7px; border-radius:999px; font-family:var(--font-mono);">LIVE</span>
              </div>
              <div style="font-size:12px; color:rgba(241,245,249,0.88); margin-top:3px; line-height:1.38;">
                Open the coastal city hub to manage dispatches, depots, repairs, finance, and port corridors.
              </div>
            </div>
            <span style="color:rgba(255,255,255,0.85); font-size:18px; flex-shrink:0;">&rsaquo;</span>
          </button>

          <!-- Outlined Gold Card: Market / Dealership -->
          <button
            data-act="welcomeOpenStore"
            style="width:100%; text-align:left; cursor:pointer; display:flex; align-items:center; gap:14px; padding:17px 16px; border-radius:20px; background:rgba(20, 27, 45, 0.88); border:1.5px solid rgba(255,215,0,0.42); box-shadow:0 10px 26px rgba(0,0,0,0.38);"
          >
            <div style="width:48px; height:48px; border-radius:50%; background:linear-gradient(135deg, #d4af37, #a16207); color:#0b1120; display:grid; place-items:center; flex-shrink:0; box-shadow:0 4px 12px rgba(255,215,0,0.25);">
              ${ic('store')}
            </div>
            <div style="min-width:0; flex:1;">
              <div style="font-size:16px; font-weight:900; color:#f8fafc;">Logistics Marketplace</div>
              <div style="font-size:12px; color:#94a3b8; margin-top:3px; line-height:1.38;">
                Truck dealerships, commercial trailer market, and OEM spare parts supply.
              </div>
            </div>
            <span style="color:#ffd700; font-size:18px; flex-shrink:0;">&rsaquo;</span>
          </button>
        ` : `
          <!-- New Company Setup Card (Preserves full region/hub selection & overwrite check) -->
          <div style="background:rgba(20, 27, 45, 0.94); border:1px solid rgba(255,215,0,0.28); border-radius:20px; padding:18px; box-shadow:0 12px 32px rgba(0,0,0,0.45); display:flex; flex-direction:column; gap:12px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              ${hasSavedGame ? `
                <button class="btn alt" style="padding:6px 12px; font-size:10.5px;" data-act="welcomeBackToChoice">
                  &larr; Back to Home
                </button>
              ` : `
                <span style="font-size:10px; font-weight:800; color:#ffd700; letter-spacing:1.2px; text-transform:uppercase; font-family:var(--font-mono);">NEW CARRIER SETUP</span>
              `}
              <button class="btn alt" style="padding:6px 10px; font-size:10.5px; display:inline-flex; align-items:center; gap:5px;" data-act="welcomeOpenSettings">
                ${ic('settings')} Settings
              </button>
            </div>

            <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px;">
              <div style="background:var(--bg); border:1px solid var(--line); border-radius:10px; padding:10px 8px; text-align:center;">
                <div style="font-size:13px; font-weight:900; color:var(--grn); font-family:var(--font-mono);">$165K</div>
                <div style="font-size:10.5px; color:var(--mu); text-transform:uppercase; margin-top:2px; font-weight:700;">Seed Capital</div>
              </div>
              <div style="background:var(--bg); border:1px solid var(--line); border-radius:10px; padding:10px 8px; text-align:center;">
                <div style="font-size:13px; font-weight:900; color:var(--gold); font-family:var(--font-mono);">S730</div>
                <div style="font-size:10.5px; color:var(--mu); text-transform:uppercase; margin-top:2px; font-weight:700;">Flagship Rig</div>
              </div>
              <div style="background:var(--bg); border:1px solid var(--line); border-radius:10px; padding:10px 8px; text-align:center;">
                <div style="font-size:13px; font-weight:900; color:var(--blu); font-family:var(--font-mono);">4 REGIONS</div>
                <div style="font-size:10.5px; color:var(--mu); text-transform:uppercase; margin-top:2px; font-weight:700;">Global Hubs</div>
              </div>
            </div>

            <div>
              <label for="welcome-company" style="font-size:10px; color:var(--mu); font-weight:700; text-transform:uppercase; letter-spacing:0.8px; display:block; margin-bottom:6px;">
                Carrier Name
              </label>
              <div class="auth-input-group">
                <span class="auth-input-icon">${ic('company')}</span>
                <input type="text" id="welcome-company" class="auth-input" value="${companyInputVal}" placeholder="e.g. Apex Freight" autocomplete="off" data-act="welcomeCompanyInput">
              </div>
            </div>

            <div>
              <label for="welcome-region" style="font-size:10px; color:var(--mu); font-weight:700; text-transform:uppercase; letter-spacing:0.8px; display:block; margin-bottom:6px;">
                Starting Operating Region
              </label>
              <select id="welcome-region" class="auth-input" style="padding-left:14px; cursor:pointer;" data-act="welcomeChangeRegion">
                <option value="Africa" ${welcomeState.selectedRegion === 'Africa' ? 'selected' : ''}>Africa (ECOWAS &amp; Sahel)</option>
                <option value="Europe" ${welcomeState.selectedRegion === 'Europe' ? 'selected' : ''}>Europe (Schengen &amp; Atlantic)</option>
                <option value="America" ${welcomeState.selectedRegion === 'America' ? 'selected' : ''}>North America (Interstate)</option>
                <option value="Asia" ${welcomeState.selectedRegion === 'Asia' ? 'selected' : ''}>Asia (Pacific &amp; Silk Road)</option>
              </select>
            </div>

            <div>
              <label for="welcome-hub" style="font-size:10px; color:var(--mu); font-weight:700; text-transform:uppercase; letter-spacing:0.8px; display:block; margin-bottom:6px;">
                Headquarters Hub (Free)
              </label>
              <select id="welcome-hub" class="auth-input" style="padding-left:14px; cursor:pointer;" data-act="welcomeChangeHub">
                ${filteredHubs.map((h) => `
                  <option value="${h.id}" ${currentHub?.id === h.id ? 'selected' : ''}>${h.name} (${h.city})</option>
                `).join('')}
              </select>
              ${currentHub ? `
                <div style="font-size:11px; color:var(--mu); margin-top:6px; line-height:1.4;">
                  ${currentHub.desc}
                </div>
              ` : ''}
            </div>

            ${hasSavedGame && welcomeState.confirmOverwrite ? `
              <div class="auth-error" style="text-align:left;">
                Creating a new company will erase your current save (${S.company}). Tap again to confirm.
              </div>
            ` : ''}

            <button class="btn ${hasSavedGame && welcomeState.confirmOverwrite ? 'red' : 'gold'}" style="padding:13px 16px; font-size:12px; font-weight:900; margin-top:2px;" data-act="welcomeLaunch">
              ${hasSavedGame && welcomeState.confirmOverwrite ? 'Confirm &amp; Start New Company' : 'Launch New Company &rarr;'}
            </button>
          </div>
        `}
      </div>
    </div>
  `;
}

action('welcomeContinue', () => {
  set((s) => {
    s.isAuthenticated = true;
    s.hasOnboarded = true;
    s.tab = 'home';
    s.storeSec = null;
  });
  if (dismissWelcomeCallback) dismissWelcomeCallback();
  toast('Welcome back, Director', 'success');
});

action('welcomeOpenStore', () => {
  set((s) => {
    s.isAuthenticated = true;
    s.hasOnboarded = true;
    s.tab = 'store';
    s.storeSec = null;
  });
  if (dismissWelcomeCallback) dismissWelcomeCallback();
});

action('welcomeOpenSettings', () => {
  if (openWelcomeSettingsCallback) {
    openWelcomeSettingsCallback(true);
  }
});

action('welcomeOpenHomeMenu', () => {
  if (openWelcomeCallback) {
    openWelcomeCallback();
  }
});

action('welcomeShowNew', () => {
  welcomeState.showNewCompanyForm = true;
  welcomeState.confirmOverwrite = false;
  set(() => {});
});

action('welcomeBackToChoice', () => {
  welcomeState.showNewCompanyForm = false;
  welcomeState.confirmOverwrite = false;
  set(() => {});
});

action('welcomeCompanyInput', (d) => {
  if (typeof d.value === 'string') {
    welcomeState.companyVal = d.value;
  }
});

action('welcomeChangeRegion', (d) => {
  if (d.value) {
    welcomeState.selectedRegion = d.value;
    const filtered = REGIONAL_HUBS.filter((h) => h.region === welcomeState.selectedRegion);
    welcomeState.selectedHubId = filtered[0]?.id || '';
    set(() => {});
  }
});

action('welcomeChangeHub', (d) => {
  if (d.value) {
    welcomeState.selectedHubId = d.value;
  }
});

action('welcomeLaunch', async () => {
  const current = get();
  const hasSavedGame = Boolean(current && (current.isAuthenticated || current.hasOnboarded));

  const companyInput = ($('welcome-company') as HTMLInputElement)?.value?.trim();
  const regionSelect = ($('welcome-region') as HTMLSelectElement)?.value || welcomeState.selectedRegion;
  const hubSelect = ($('welcome-hub') as HTMLSelectElement)?.value || welcomeState.selectedHubId;

  if (hasSavedGame && !welcomeState.confirmOverwrite) {
    welcomeState.companyVal = companyInput || welcomeState.companyVal;
    welcomeState.confirmOverwrite = true;
    set(() => {});
    return;
  }

  if (hasSavedGame) {
    await reset();
  }

  const filtered = REGIONAL_HUBS.filter((h) => h.region === regionSelect);
  const hub = filtered.find((h) => h.id === hubSelect) || filtered[0] || REGIONAL_HUBS[0];

  set((s) => {
    const finalCompany = companyInput || 'NexHaul Logistics';
    s.isAuthenticated = true;
    s.hasOnboarded = true;
    s.tab = 'home';
    s.company = finalCompany;
    s.companyInitials = finalCompany.substring(0, 3).toUpperCase();
    s.hqCity = hub.city;
    s.depots = [hub.id];
    s.unlockedRegions = [hub.region];
    s.hubFacilities = {
      ...(s.hubFacilities || {}),
      [hub.id]: { owned: true, bays: 2, fuel: 15000, repairBay: true },
    };
    if (s.fleet && s.fleet.length > 0 && (!s.active || s.active.length === 0)) {
      s.fleet[0].loc = hub.city;
    }

    const welcome = getWelcomeMessage({
      companyName: finalCompany,
      hqCity: hub.city,
      startingCapital: s.money || 165000,
    });
    pushNote(s, welcome.msg, {
      title: welcome.title,
      type: 'system',
      priority: 2,
      body: welcome.body,
    });
  });

  welcomeState.showNewCompanyForm = false;
  welcomeState.confirmOverwrite = false;
  if (dismissWelcomeCallback) dismissWelcomeCallback();
  toast('Command Center Online', 'success');
});

export default { render, renderSplash };
