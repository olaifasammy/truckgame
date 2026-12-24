if (import.meta.env.DEV) console.log('Main: Script execution started');

import './app.css'; // Consolidated Navy/Camel/Green theme

import { load, get, set, subscribe, reset, DEF } from './core/store';
import { $, toast } from './core/ui';
import { setFeedbackEnabled } from './core/feedback';
import { find } from './core/router';
import welcomeView, { setWelcomeDismissHandler, setWelcomeOpenHandler, setWelcomeSettingsHandler } from './views/welcome';
import './views/index';
import * as header from './ui/header';
import * as nav from './ui/nav';
import { replenish } from './systems/jobs';
import { fillPool, hireFee, transferFee, skillUpgradeCost } from './systems/drivers';

(window as any).hireFee = hireFee;
(window as any).transferFee = transferFee;
(window as any).skillUpgradeCost = skillUpgradeCost;

import { syncProgressionAudit } from './domain/company/progression';
import { renderAiFloatingWidget } from './components/AiFloatingWidget';
import { renderRoadEventModal } from './components/RoadEventModal';
import { renderTutorialCoach } from './components/TutorialCoach';
import { pushNote } from './systems/notify';
import { tripMs } from './systems/calc';
import { processOfflineAiDispatch } from './domain/ai/ai.engine';
import { executeSimulationStep } from './domain/simulation/engine';
import { syncLiveDomTelemetry } from './domain/simulation/telemetry';
import { activeAuctionModalId, renderModalOverlay } from './views/home/auction-modal';
import { isInboxModalOpen, closeInboxModal, renderInboxModal } from './views/notifications';
import { resetMapUiSelection } from './views/home/map';

if (import.meta.env.DEV) console.log('Main: Imports completed');

if (location.search.includes('reset')) {
  if (import.meta.env.DEV) console.log('Main: Resetting state...');
  reset();
  history.replaceState(null, '', location.pathname);
}

let S: any;
try {
  S = load();
  if (import.meta.env.DEV) console.log('Main: Store loaded', S);
} catch (e: any) {
  console.error('Main: Store load failed!', e);
  if (e instanceof SyntaxError) {
    console.warn('Main: Corrupted state, resetting...');
    reset();
  }
  // Fallback to fresh state
  S = DEF();
}

(window as any).__getStore = get;

// Hardware Back / Browser Back / Swipe-Back Handler: step back through tabHistory to Dashboard
const tabHistory: string[] = [];
let isHandlingPopState = false;
let historySeeded = false;

(window as any).__handleHardwareBack = (): boolean => {
  const st = get();
  if (!st || splashActive) return false;
  if (welcomeSettingsMode) {
    welcomeSettingsMode = false;
    (window as any).__forceRender = true;
    renderApp(get());
    return true;
  }
  if (!st.isAuthenticated || welcomeActive) return false;
  if (isInboxModalOpen()) {
    closeInboxModal();
    return true;
  }
  if (st.storeSec) {
    set((s) => {
      s.storeSec = null;
    });
    return true;
  }
  if (st.tab && st.tab !== 'home') {
    const prev = tabHistory.pop();
    const target = prev && prev !== st.tab ? prev : 'home';
    set((s) => {
      s.tab = target;
    });
    return true;
  }
  return false; // On Dashboard ('home')
};

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    const st = get();
    if (!st || splashActive) return;
    isHandlingPopState = true;
    try {
      const handled = (window as any).__handleHardwareBack?.();
      if (!handled && st.isAuthenticated && !welcomeActive && st.tab && st.tab !== 'home') {
        set((s) => {
          s.tab = 'home';
        });
      }
    } finally {
      isHandlingPopState = false;
    }
  });

  // Left-edge swipe right gesture for mobile webviews & touchscreens
  let swipeStart: { x: number; y: number; time: number } | null = null;
  document.addEventListener('touchstart', (e: TouchEvent) => {
    if (e.touches.length !== 1) {
      swipeStart = null;
      return;
    }
    const touch = e.touches[0];
    if (touch.clientX > 36) {
      swipeStart = null;
      return;
    }
    const target = e.target as HTMLElement | null;
    if (target && (target.closest('#leaflet-map-container') || target.tagName === 'CANVAS' || target.tagName === 'INPUT')) {
      swipeStart = null;
      return;
    }
    swipeStart = { x: touch.clientX, y: touch.clientY, time: Date.now() };
  }, { passive: true });

  document.addEventListener('touchend', (e: TouchEvent) => {
    if (!swipeStart || e.changedTouches.length !== 1) {
      swipeStart = null;
      return;
    }
    const touch = e.changedTouches[0];
    const dx = touch.clientX - swipeStart.x;
    const dy = Math.abs(touch.clientY - swipeStart.y);
    const dt = Date.now() - swipeStart.time;
    swipeStart = null;

    if (dx >= 64 && dy <= 52 && dt <= 650) {
      const st = get();
      if (st?.isAuthenticated && !welcomeActive && (isInboxModalOpen() || (st.tab && st.tab !== 'home'))) {
        if (window.history.state && (window.history.state as any).nexhaulTab) {
          window.history.back();
        } else {
          (window as any).__handleHardwareBack?.();
        }
      }
    }
  }, { passive: true });

  document.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key === 'Escape' && isInboxModalOpen()) {
      closeInboxModal();
    }
  });
}

let lastRenderedTab = '';
let lastViewHtml = '';
let lastWidgetHtml = '';
let lastInboxHtml = '';
let lastRoadEventHtml = '';
let lastTutorialHtml = '';
let lastRenderTime = 0;
let splashActive = true;
let welcomeActive = true;

let welcomeSettingsMode = false;

setWelcomeDismissHandler(() => {
  welcomeActive = false;
  welcomeSettingsMode = false;
  tabHistory.length = 0;
  historySeeded = false;
  if (isInboxModalOpen()) closeInboxModal();
  resetMapUiSelection();
  lastRenderedTab = '';
  (window as any).__forceRender = true;
  renderApp(get());
});

setWelcomeOpenHandler(() => {
  welcomeActive = true;
  welcomeSettingsMode = false;
  (window as any).__forceRender = true;
  renderApp(get());
});

setWelcomeSettingsHandler((open: boolean) => {
  welcomeSettingsMode = open;
  (window as any).__forceRender = true;
  renderApp(get());
});

(window as any).__isWelcomeSettingsMode = () => welcomeSettingsMode;
(window as any).__closeWelcomeSettings = () => {
  welcomeSettingsMode = false;
  (window as any).__forceRender = true;
  renderApp(get());
};
(window as any).__openWelcomeHome = () => {
  welcomeActive = true;
  welcomeSettingsMode = false;
  (window as any).__forceRender = true;
  renderApp(get());
};

function renderApp(st: any) {
  try {
    const viewEl = $('view');
    if (!viewEl) return;

    // Throttle rendering to ~20fps to prevent extreme flickering and CPU load
    const now = Date.now();
    const force = !!(window as any).__forceRender; (window as any).__forceRender = false;
    if (!force && now - lastRenderTime < 50 && lastRenderedTab === st.tab) return;
    lastRenderTime = now;

    const appEl = $('app');
    const headerEl = $('header');
    const navEl = $('nav');

    if (splashActive) {
      if (appEl) appEl.classList.add('no-chrome');
      if (headerEl) headerEl.style.display = 'none';
      if (navEl) navEl.style.display = 'none';
      const splashHtml = welcomeView.renderSplash();
      if (lastRenderedTab !== 'splash' || lastViewHtml !== splashHtml || force) {
        viewEl.innerHTML = splashHtml;
        lastViewHtml = splashHtml;
      }
      lastRenderedTab = 'splash';
      return;
    }

    if (welcomeActive || (!st.isAuthenticated && !st.hasOnboarded)) {
      if (welcomeSettingsMode) {
        const settingsView = find('settings');
        if (appEl) appEl.classList.add('no-chrome');
        if (headerEl) headerEl.style.display = 'none';
        if (navEl) navEl.style.display = 'none';
        if (settingsView) {
          const settingsHtml = `<div style="padding:14px 12px 28px; min-height:100vh; background:var(--bg); box-sizing:border-box;">${settingsView.render(st)}</div>`;
          if (lastRenderedTab !== 'welcome-settings' || lastViewHtml !== settingsHtml || force) {
            viewEl.innerHTML = settingsHtml;
            lastViewHtml = settingsHtml;
          }
          lastRenderedTab = 'welcome-settings';
          return;
        }
      }
      if (appEl) appEl.classList.add('no-chrome');
      if (headerEl) headerEl.style.display = 'none';
      if (navEl) navEl.style.display = 'none';
      const welcomeHtml = welcomeView.render(st);
      if (lastRenderedTab !== 'welcome' || lastViewHtml !== welcomeHtml || force) {
        viewEl.innerHTML = welcomeHtml;
        lastViewHtml = welcomeHtml;
      }
      lastRenderedTab = 'welcome';
      return;
    }

    if (appEl) appEl.classList.remove('no-chrome');
    if (headerEl) { headerEl.style.display = 'flex'; header.render(st); }
    if (navEl) { navEl.style.display = 'none'; nav.render(st); }

    const targetTab = st.tab || 'home';
    setFeedbackEnabled(st.settings?.soundEnabled !== false);
    if (!historySeeded && typeof window !== 'undefined') {
      historySeeded = true;
      try {
        window.history.replaceState({ nexhaulRoot: true, tab: targetTab }, '');
      } catch (_e) {}
    }
    if (lastRenderedTab && lastRenderedTab !== targetTab && lastRenderedTab !== 'splash' && lastRenderedTab !== 'welcome') {
      if (targetTab === 'home') {
        tabHistory.length = 0;
      } else {
        if (!isHandlingPopState && tabHistory[tabHistory.length - 1] !== lastRenderedTab) {
          tabHistory.push(lastRenderedTab);
          if (tabHistory.length > 10) tabHistory.shift();
        }
        if (!isHandlingPopState && typeof window !== 'undefined') {
          try {
            window.history.pushState({ nexhaulTab: targetTab }, '');
          } catch (_e) {}
        }
      }
    }
    const view = find(targetTab && find(targetTab) ? targetTab : 'home');
    
    // Prevent view re-render disruption if user is actively typing in an input, textarea, or select
    const activeEl = document.activeElement;
    const isInputFocused = activeEl && ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeEl.tagName);
    if (!force && isInputFocused && lastRenderedTab === targetTab) {
      return;
    }

    if (view) {
      const newHtml = view.render(st);
      
      if (lastViewHtml !== newHtml || lastRenderedTab !== targetTab || force) {
        lastViewHtml = newHtml;
        const scrollY = window.scrollY;
        const scrollableElements = viewEl.querySelectorAll('[style*="overflow"], [class*="scroll"]');
        const scrollStates: { scrollTop: number; scrollLeft: number }[] = [];
        scrollableElements.forEach(el => {
          scrollStates.push({ scrollTop: el.scrollTop, scrollLeft: el.scrollLeft });
        });

        const oldMap = document.getElementById('leaflet-map-container');
        
        if (oldMap && lastRenderedTab === targetTab) {
          const tempDiv = document.createElement('div');
          tempDiv.innerHTML = newHtml;
          const newMapPlaceholder = tempDiv.querySelector('#leaflet-map-container');
          
          if (newMapPlaceholder) {
            const nextHeight = (newMapPlaceholder as HTMLElement).style.height;
            if (nextHeight && oldMap.style.height !== nextHeight) {
              oldMap.style.height = nextHeight;
            }
            newMapPlaceholder.replaceWith(oldMap);
            viewEl.innerHTML = '';
            while (tempDiv.firstChild) viewEl.appendChild(tempDiv.firstChild);
          } else {
            viewEl.innerHTML = newHtml;
          }
        } else {
          if (lastRenderedTab !== targetTab) {
            viewEl.classList.remove('view-enter');
            void viewEl.offsetWidth;
            viewEl.classList.add('view-enter');
          }
          viewEl.innerHTML = newHtml;
        }

        window.scrollTo(0, scrollY);

        const newScrollableElements = viewEl.querySelectorAll('[style*="overflow"], [class*="scroll"]');
        newScrollableElements.forEach((el, idx) => {
          if (scrollStates[idx]) {
            el.scrollTop = scrollStates[idx].scrollTop;
            el.scrollLeft = scrollStates[idx].scrollLeft;
          }
        });

        syncLiveDomTelemetry(st, Date.now());
      }
    } else {
      viewEl.innerHTML = 'View not found';
      lastViewHtml = '';
    }
    
    lastRenderedTab = targetTab;

    // Render or update smart AI floating widget only when its markup changes
    let widgetContainer = document.getElementById('ai-widget-root');
    if (!widgetContainer) {
      widgetContainer = document.createElement('div');
      widgetContainer.id = 'ai-widget-root';
      document.body.appendChild(widgetContainer);
    }
    const nextWidgetHtml = renderAiFloatingWidget(st);
    if (nextWidgetHtml !== lastWidgetHtml) {
      widgetContainer.innerHTML = nextWidgetHtml;
      lastWidgetHtml = nextWidgetHtml;
    }

    // Render or update Corporate Inbox modal overlay cleanly across any route
    let inboxContainer = document.getElementById('inbox-modal-root');
    if (!inboxContainer) {
      inboxContainer = document.createElement('div');
      inboxContainer.id = 'inbox-modal-root';
      document.body.appendChild(inboxContainer);
    }
    const nextInboxHtml = renderInboxModal(st);
    if (nextInboxHtml !== lastInboxHtml) {
      inboxContainer.innerHTML = nextInboxHtml;
      lastInboxHtml = nextInboxHtml;
    }

    // Render or update interactive En-Route Road Event 2-choice modal across any screen
    let roadEventContainer = document.getElementById('road-event-modal-root');
    if (!roadEventContainer) {
      roadEventContainer = document.createElement('div');
      roadEventContainer.id = 'road-event-modal-root';
      document.body.appendChild(roadEventContainer);
    }
    const nextRoadEventHtml = renderRoadEventModal(st);
    if (nextRoadEventHtml !== lastRoadEventHtml) {
      roadEventContainer.innerHTML = nextRoadEventHtml;
      lastRoadEventHtml = nextRoadEventHtml;
    }

    // Render or update interactive First-Run Tutorial Coach across any screen
    let tutorialContainer = document.getElementById('tutorial-coach-root');
    if (!tutorialContainer) {
      tutorialContainer = document.createElement('div');
      tutorialContainer.id = 'tutorial-coach-root';
      document.body.appendChild(tutorialContainer);
    }
    const nextTutorialHtml = renderTutorialCoach(st);
    if (nextTutorialHtml !== lastTutorialHtml) {
      tutorialContainer.innerHTML = nextTutorialHtml;
      lastTutorialHtml = nextTutorialHtml;
    }
  } catch (e: any) {
    console.error('Main: Render crash', e);
    const viewEl = $('view');
    if (viewEl) {
      viewEl.innerHTML = `<div style="padding:20px;color:#ef4444;background:#111;min-height:100vh;">CRASH: ${e.message}<pre>${e.stack}</pre></div>`;
    }
  }
}

subscribe(st => renderApp(st));

try {
  // Initial render trigger (shows splash screen first)
  renderApp(S);

  // Transition out of splash screen into Welcome or Command Center
  setTimeout(() => {
    splashActive = false;
    (window as any).__forceRender = true;
    renderApp(get());
  }, 1500);

  // Welcome & Offline Catchup logic
  if (S.isAuthenticated || S.hasOnboarded) {
    const lastActiveStr = localStorage.getItem('last_active');
    const now = Date.now();
    
    if (!lastActiveStr) {
       toast('Welcome to NexHaul!', 'success');
    } else {
       const lastActive = parseInt(lastActiveStr, 10);
       const elapsed = now - lastActive;
       if (elapsed > 1000 * 30) { // More than 30 seconds away
          const hrs = Math.floor(elapsed / 3600000);
          const mins = Math.floor((elapsed % 3600000) / 60000);
          const timeStr = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
          
          toast(`Synchronizing operations... (${timeStr} offline)`, 'info');
          if (elapsed > 1000 * 60 * 5) {
            toast('Welcome back, Director', 'success');
          }
       }
       if (S.aiState?.offlineDispatchActive && now < (S.aiState?.offlineExpiresTimestamp || 0) && elapsed > 15000) {
          const offRes = processOfflineAiDispatch(S, elapsed);
          if (offRes.dispatches > 0) {
             pushNote(S, `Autonomous Offline AI Dispatcher executed ${offRes.dispatches} consignments while you were away.`, { title: 'OFFLINE DISPATCH', type: 'ops' });
             toast(`Offline AI Dispatcher: ${offRes.dispatches} loads processed`, 'success');
          }
       }
    }
    
    localStorage.setItem('last_active', now.toString());
  }

  // Initial synchronization step
  set(st => {
    const now = Date.now();
    
    // Ensure lastTick is valid for economic catch-up
    if (!st.lastTick) st.lastTick = now;
    
    replenish(st);
    fillPool(st);
    syncProgressionAudit(st);
    executeSimulationStep(st, now);
  });

  // Smart Central Simulation Tick Orchestration
  let lastSaveTimestamp = Date.now();

  const runSimulationTick = () => {
    const st = get();
    if (!st || !st.isAuthenticated) return;
    const now = Date.now();
    localStorage.setItem('last_active', now.toString());

    // 1. Authoritative Domain Step across subsystems
    const tickResult = executeSimulationStep(st, now);

    // 2. Intelligent Reactive Persistence:
    // When structural operational changes occur (deliveries completed, repairs finished, trucks dispatched, or trades executed),
    // persist state and trigger reactive store subscribers cleanly
    if (tickResult.hasStructuralChange || (tickResult.botTraded && st.tab === 'finance')) {
      set(() => {}); // Persist and trigger subscribers
      lastSaveTimestamp = now;
    } else {
      if (tickResult.bidChanged && activeAuctionModalId !== null) {
        renderModalOverlay(st);
      }
      
      if (now - lastSaveTimestamp > 10000) {
        // Background heartbeat save (every 10s) to avoid expensive JSON.stringify on the main thread every second
        try {
          localStorage.setItem('sam.v3', JSON.stringify(st));
          lastSaveTimestamp = now;
        } catch (e) {}
      }
    }

    // 3. Surgical in-place DOM telemetry sync (live ETAs, progress bars, tickers, odometers, telematics)
    syncLiveDomTelemetry(st, now);
  };

  // Run simulation interval every 1 second
  setInterval(runSimulationTick, 1000);

  // Background tab visibility & sleep recovery management
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        const st = get();
        if (!st || !st.isAuthenticated) return;
        const now = Date.now();
        const lastActive = parseInt(localStorage.getItem('last_active') || '0', 10);
        const elapsed = now - lastActive;

        // When returning to foreground, run immediate catch-up & sync live map visuals
        if (elapsed > 1500) {
          runSimulationTick();
          if (st.tab === 'home') {
            set(() => {});
          }
        }
      }
    });
  }
} catch (e: any) {
  console.error('Main: Initialization error', e);
  const viewEl = $('view');
  if (viewEl) {
    viewEl.innerHTML = `<div style="padding:20px;color:#ef4444;background:#111;min-height:100vh;">INIT ERROR: ${e.message}<pre>${e.stack}</pre></div>`;
  }
}
