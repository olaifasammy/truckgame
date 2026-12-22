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
  confirmOverwrite: false
};

let dismissWelcomeCallback: (() => void) | null = null;
export function setWelcomeDismissHandler(fn: () => void) {
  dismissWelcomeCallback = fn;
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
  const filteredHubs = REGIONAL_HUBS.filter(h => h.region === welcomeState.selectedRegion);
  const currentHub = filteredHubs.find(h => h.id === welcomeState.selectedHubId) || filteredHubs[0];
  const companyInputVal = welcomeState.companyVal || (hasSavedGame ? '' : (S.company || 'NexHaul Logistics'));

  return `
    <div class="auth-container">
      <div class="auth-header">
        <div style="display:inline-flex; align-items:center; justify-content:center; width:62px; height:62px; border-radius:18px; background:rgba(255,215,0,0.1); border:1px solid rgba(255,215,0,0.4); margin-bottom:12px; box-shadow:0 0 28px rgba(255,215,0,0.15);">
          ${torqueLineLogoSvg('w-10 h-10')}
        </div>
        <div class="auth-logo">NEXHAUL</div>
        <div class="auth-sublogo">LOGISTICS</div>
        <div class="auth-tagline">Global Freight &amp; Fleet Operations</div>
      </div>

      <div class="auth-card">
        <div style="padding:18px 22px 14px; border-bottom:1px solid var(--line); background:linear-gradient(135deg, var(--s1), var(--s2));">
          <div style="font-size:10px; font-weight:800; color:var(--gold); letter-spacing:1.5px; text-transform:uppercase; font-family:var(--font-mono);">
            WELCOME, DIRECTOR
          </div>
          <div style="font-size:17px; font-weight:800; color:var(--tx); margin-top:4px;">
            ${hasSavedGame ? 'Select Command Mode' : 'Establish Your Command Center'}
          </div>
          <div style="font-size:12px; color:var(--mu); margin-top:4px; line-height:1.45;">
            ${hasSavedGame
              ? 'Resume your active carrier operations or launch a brand-new trucking company.'
              : 'Configure your carrier identity and headquarters hub, then deploy your flagship Scania S730.'}
          </div>
        </div>

        <div class="auth-form">
          ${hasSavedGame && !showForm ? `
            <!-- Continue Existing Game Card -->
            <div style="background:var(--bg); border:1px solid rgba(255,215,0,0.35); border-radius:14px; padding:14px;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px;">
                <div>
                  <div style="font-size:9px; font-weight:800; color:var(--gold); text-transform:uppercase; letter-spacing:1px; font-family:var(--font-mono);">
                    ACTIVE CARRIER SAVE
                  </div>
                  <div style="font-size:16px; font-weight:800; color:var(--tx); margin-top:2px;">
                    ${S.company || 'NexHaul Logistics'}
                  </div>
                  <div style="font-size:11px; color:var(--mu); margin-top:2px;">
                    HQ: <strong style="color:var(--tx);">${S.hqCity || 'Lagos'}</strong>
                  </div>
                </div>
                <div style="text-align:right; font-family:var(--font-mono);">
                  <div style="font-size:14px; font-weight:800; color:var(--grn);">${fmt(S.money)}</div>
                  <div style="font-size:10px; color:var(--mu); margin-top:2px;">${(S.fleet || []).length} Trucks · ${S.loads || 0} Loads</div>
                </div>
              </div>

              <button class="btn gold" style="width:100%; padding:13px 16px; font-size:12px; font-weight:900;" data-act="welcomeContinue">
                Continue Current Game &rarr;
              </button>
            </div>

            <div style="display:flex; align-items:center; gap:10px; color:var(--mu); font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:1px;">
              <div style="flex:1; height:1px; background:var(--line);"></div>
              <span>OR</span>
              <div style="flex:1; height:1px; background:var(--line);"></div>
            </div>

            <button class="btn alt" style="width:100%; padding:12px 16px; font-size:11px;" data-act="welcomeShowNew">
              Create New Company
            </button>
          ` : `
            ${hasSavedGame ? `
              <button class="btn alt" style="align-self:flex-start; padding:6px 12px; font-size:10px;" data-act="welcomeBackToChoice">
                &larr; Back to Saved Game
              </button>
            ` : ''}

            <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px;">
              <div style="background:var(--bg); border:1px solid var(--line); border-radius:10px; padding:10px 8px; text-align:center;">
                <div style="font-size:13px; font-weight:900; color:var(--grn); font-family:var(--font-mono);">$165K</div>
                <div style="font-size:9px; color:var(--mu); text-transform:uppercase; margin-top:2px; font-weight:700;">Seed Capital</div>
              </div>
              <div style="background:var(--bg); border:1px solid var(--line); border-radius:10px; padding:10px 8px; text-align:center;">
                <div style="font-size:13px; font-weight:900; color:var(--gold); font-family:var(--font-mono);">S730</div>
                <div style="font-size:9px; color:var(--mu); text-transform:uppercase; margin-top:2px; font-weight:700;">Flagship Rig</div>
              </div>
              <div style="background:var(--bg); border:1px solid var(--line); border-radius:10px; padding:10px 8px; text-align:center;">
                <div style="font-size:13px; font-weight:900; color:var(--blu); font-family:var(--font-mono);">4 REGIONS</div>
                <div style="font-size:9px; color:var(--mu); text-transform:uppercase; margin-top:2px; font-weight:700;">Global Hubs</div>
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
                ${filteredHubs.map(h => `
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

            <button class="btn ${hasSavedGame && welcomeState.confirmOverwrite ? 'red' : 'gold'}" style="padding:13px 16px; font-size:12px; font-weight:900; margin-top:4px;" data-act="welcomeLaunch">
              ${hasSavedGame && welcomeState.confirmOverwrite ? 'Confirm &amp; Start New Company' : 'Launch New Company &rarr;'}
            </button>
          `}
        </div>
      </div>

      <div class="auth-footer">
        MasterHaul Theme · Systems Online
      </div>
    </div>
  `;
}

action('welcomeContinue', () => {
  set(s => {
    s.isAuthenticated = true;
    s.hasOnboarded = true;
  });
  if (dismissWelcomeCallback) dismissWelcomeCallback();
  toast('Welcome back, Director', 'success');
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
    const filtered = REGIONAL_HUBS.filter(h => h.region === welcomeState.selectedRegion);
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

  const filtered = REGIONAL_HUBS.filter(h => h.region === regionSelect);
  const hub = filtered.find(h => h.id === hubSelect) || filtered[0] || REGIONAL_HUBS[0];

  set(s => {
    const finalCompany = companyInput || 'NexHaul Logistics';
    s.isAuthenticated = true;
    s.hasOnboarded = true;
    s.company = finalCompany;
    s.companyInitials = finalCompany.substring(0, 3).toUpperCase();
    s.hqCity = hub.city;
    s.depots = [hub.id];
    s.unlockedRegions = [hub.region];
    s.hubFacilities = {
      ...(s.hubFacilities || {}),
      [hub.id]: { owned: true, bays: 2, fuel: 15000, repairBay: true }
    };
    if (s.fleet && s.fleet.length > 0 && (!s.active || s.active.length === 0)) {
      s.fleet[0].loc = hub.city;
    }

    const welcome = getWelcomeMessage({
      companyName: finalCompany,
      hqCity: hub.city,
      startingCapital: s.money || 165000
    });
    pushNote(s, welcome.msg, {
      title: welcome.title,
      type: 'system',
      priority: 2,
      body: welcome.body
    });
  });

  welcomeState.showNewCompanyForm = false;
  welcomeState.confirmOverwrite = false;
  if (dismissWelcomeCallback) dismissWelcomeCallback();
  toast('Command Center Online', 'success');
});

export default { render, renderSplash };
