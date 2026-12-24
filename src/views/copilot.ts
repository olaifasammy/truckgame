import { ic } from '../core/icons';
import { action, fmtCompact } from '../core/ui';
import { get, refresh, set } from '../core/store';
import { processCopilotMessage } from '../domain/ai/copilot.engine';
import { CopilotMessage } from '../domain/ai/copilot.types';

let copilotMessages: CopilotMessage[] = [
  {
    id: 'msg-welcome',
    sender: 'assistant',
    text: 'NexHaul Copilot ready. Tap a quick action below or enter any command such as "list hubs", "dispatch hub lagos", "staff idle trucks", "show auctions", or "daily pnl".',
    timestamp: Date.now(),
    actions: [
      { label: 'List Hubs', prompt: 'list hubs' },
      { label: 'Hub Jobs Summary', prompt: 'hub jobs' },
      { label: 'Dispatch Idle Fleet', prompt: 'dispatch all idle trucks' },
      { label: 'Daily P&L', prompt: 'daily pnl' }
    ]
  }
];

const API_KEY_STORAGE = 'nexhaul.copilot.apiKey';

let userInputText = '';
let apiKeyInput = typeof localStorage !== 'undefined' ? (localStorage.getItem(API_KEY_STORAGE) || '') : '';
let showApiKeyBar = false;
type QuickCat = 'hubs' | 'dispatch' | 'fleet' | 'drivers' | 'finance';
let activeQuickCat: QuickCat = 'hubs';
let isThinking = false;

const QUICK_COMMANDS: Record<QuickCat, { label: string; prompt: string }[]> = {
  hubs: [
    { label: 'List Hubs', prompt: 'list hubs' },
    { label: 'Hub Jobs Summary', prompt: 'hub jobs' },
    { label: 'Unlock Europe', prompt: 'unlock region europe' },
    { label: 'Unlock America', prompt: 'unlock region america' }
  ],
  dispatch: [
    { label: 'Dispatch All Idle', prompt: 'dispatch all idle trucks' },
    { label: 'Live Auctions', prompt: 'show auctions' },
    { label: '30-Day Tenders', prompt: 'show tenders' },
    { label: 'Enable AI Auto', prompt: 'enable ai dispatch' }
  ],
  fleet: [
    { label: 'Suggest Trucks', prompt: 'suggest trucks to buy' },
    { label: 'Fleet Status', prompt: 'fleet status' },
    { label: 'Service Idle Fleet', prompt: 'service idle fleet' },
    { label: 'Buy Box Trailer', prompt: 'buy trailer box' }
  ],
  drivers: [
    { label: 'Drivers & Pool', prompt: 'drivers' },
    { label: 'Staff Idle Trucks', prompt: 'staff idle trucks' },
    { label: 'Hire Driver', prompt: 'hire driver' },
    { label: 'Buy ADR License', prompt: 'buy license adr_hazmat' }
  ],
  finance: [
    { label: 'Daily P&L', prompt: 'daily pnl' },
    { label: 'Credit & Loans', prompt: 'loan status' },
    { label: 'Take $50k Loan', prompt: 'take loan 50000' },
    { label: 'Enable Crypto Bot', prompt: 'enable crypto bot' }
  ]
};

async function runPrompt(prompt: string) {
  if (!prompt.trim() || isThinking) return;
  const clean = prompt.trim();

  copilotMessages.push({
    id: `msg-${Date.now()}-u`,
    sender: 'user',
    text: clean,
    timestamp: Date.now()
  });
  isThinking = true;
  refresh();
  scrollToBottom();

  try {
    const result = await processCopilotMessage(
      get(),
      clean,
      apiKeyInput.trim() || undefined,
      set
    );

    copilotMessages.push({
      id: `msg-${Date.now()}-a`,
      sender: 'assistant',
      text: result.reply,
      timestamp: Date.now(),
      toolCall: result.toolCall,
      actions: result.actions
    });
  } catch (e: any) {
    copilotMessages.push({
      id: `msg-${Date.now()}-err`,
      sender: 'assistant',
      text: `Error processing command: ${e?.message || e}`,
      timestamp: Date.now()
    });
  } finally {
    isThinking = false;
    refresh();
    scrollToBottom();
  }
}

action('copilot-send', () => {
  const prompt = userInputText.trim();
  if (!prompt) return;
  userInputText = '';
  runPrompt(prompt);
});

action('copilot-quick', d => {
  const prompt = (d as any).prompt;
  if (prompt) runPrompt(prompt);
});

action('copilot-cat', d => {
  activeQuickCat = (d as any).cat || 'hubs';
  refresh();
});

action('copilot-toggle-key', () => {
  showApiKeyBar = !showApiKeyBar;
  refresh();
});

function scrollToBottom() {
  if (typeof window !== 'undefined') {
    setTimeout(() => {
      const box = document.getElementById('copilot-messages-box');
      if (box) box.scrollTop = box.scrollHeight;
    }, 40);
  }
}

if (typeof window !== 'undefined') {
  (window as any).__copilotInput = (val: string) => {
    userInputText = val;
  };
  (window as any).__copilotApiKey = (val: string) => {
    apiKeyInput = val;
    try {
      const trimmed = val.trim();
      if (trimmed) localStorage.setItem(API_KEY_STORAGE, trimmed);
      else localStorage.removeItem(API_KEY_STORAGE);
    } catch {}
  };
}

action('copilot-clear-key', () => {
  apiKeyInput = '';
  try {
    localStorage.removeItem(API_KEY_STORAGE);
  } catch {}
  refresh();
});

action('copilot-api-key', (d) => {
  apiKeyInput = (d as any).value || '';
  try {
    if (apiKeyInput.trim()) localStorage.setItem(API_KEY_STORAGE, apiKeyInput.trim());
    else localStorage.removeItem(API_KEY_STORAGE);
  } catch {}
});

action('copilot-input', (d) => {
  userInputText = (d as any).value || '';
});

action('copilot-clear-chat', () => {
  copilotMessages = [
    {
      id: `msg-welcome-${Date.now()}`,
      sender: 'assistant',
      text: 'Chat cleared. NexHaul Copilot is ready for your next command.',
      timestamp: Date.now(),
      actions: [
        { label: 'List Hubs', prompt: 'list hubs' },
        { label: 'Dispatch Idle Fleet', prompt: 'dispatch all idle trucks' },
        { label: 'Daily P&L', prompt: 'daily pnl' }
      ]
    }
  ];
  refresh();
});

export default {
  id: 'copilot',
  icon: 'cpu',
  label: 'AI Copilot',
  hidden: true,
  render(S: any) {
    const ownedHubs = (S.depots || []).length;
    const cmds = QUICK_COMMANDS[activeQuickCat] || QUICK_COMMANDS.hubs;
    const hasKey = !!apiKeyInput.trim();
    const cats: { id: QuickCat; label: string }[] = [
      { id: 'hubs', label: 'Hubs' },
      { id: 'dispatch', label: 'Dispatch' },
      { id: 'fleet', label: 'Fleet' },
      { id: 'drivers', label: 'Drivers' },
      { id: 'finance', label: 'Finance' }
    ];

    return `
      <div class="py-2 max-w-[780px] mx-auto flex flex-col gap-2.5 h-[calc(100vh-94px)] min-h-[480px]">
        <!-- Top Assistant Header -->
        <header class="rounded-2xl bg-[#11192b] border border-slate-800 px-3.5 py-3 flex items-center justify-between gap-3 shrink-0">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-10 h-10 rounded-xl bg-amber-400/12 border border-amber-400/30 text-amber-300 grid place-items-center shrink-0 text-[18px]">
              ${ic('cpu')}
            </div>
            <div class="min-w-0">
              <h2 class="m-0 text-[15px] font-extrabold text-slate-100 truncate">NexHaul Copilot</h2>
              <div class="text-[11px] font-mono tabular-nums text-slate-400 truncate mt-0.5">
                ${ownedHubs} hubs · ${S.fleet?.length || 0} trucks · ${fmtCompact(S.money || 0)}
              </div>
            </div>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-act="copilot-clear-chat"
              title="Clear Chat"
              class="min-h-[36px] px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-slate-300 cursor-pointer whitespace-nowrap"
            >
              Clear
            </button>
            <button
              type="button"
              data-act="tab"
              data-id="dispatch"
              class="min-h-[36px] px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
            >
              AI Dispatch
            </button>
            <button
              type="button"
              data-act="copilot-toggle-key"
              title="Configure Optional Gemini API Key"
              class="min-h-[36px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${hasKey ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-300' : 'bg-slate-900 border-slate-700 text-slate-300'}"
            >
              <span class="text-[12px]">${ic('key')}</span>
              <span>${hasKey ? 'Key Set' : 'API Key'}</span>
            </button>
          </div>
        </header>

        ${showApiKeyBar ? `
          <div class="rounded-xl bg-[#11192b] border border-slate-800 p-2.5 flex items-center gap-2 shrink-0">
            <input
              type="password"
              placeholder="Optional Gemini API Key (AIza...)"
              value="${apiKeyInput.replace(/"/g, '&quot;')}"
              class="flex-1 min-w-0 h-[38px] px-3 rounded-lg bg-slate-950 border border-slate-700 focus:border-amber-400 text-[12.5px] text-slate-100 outline-none"
              data-act="copilot-api-key"
            />
            ${hasKey ? `
              <button
                type="button"
                data-act="copilot-clear-key"
                class="min-h-[38px] px-3 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-400 text-[11.5px] font-semibold cursor-pointer"
              >
                Clear
              </button>
            ` : ''}
          </div>
        ` : ''}

        <!-- Quick Command Dock -->
        <section class="rounded-2xl bg-[#11192b] border border-slate-800 p-2.5 space-y-2 shrink-0">
          <div class="flex items-center gap-1 p-1 rounded-xl bg-slate-950/80 border border-slate-800 overflow-x-auto">
            ${cats.map(cat => `
              <button
                type="button"
                data-act="copilot-cat"
                data-cat="${cat.id}"
                class="flex-1 min-w-[60px] min-h-[32px] px-2 rounded-lg text-[11.5px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${activeQuickCat === cat.id ? 'bg-amber-400 text-slate-950 font-bold' : 'text-slate-400 hover:text-slate-200'}"
              >
                ${cat.label}
              </button>
            `).join('')}
          </div>

          <div class="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            ${cmds.map(c => `
              <button
                type="button"
                data-act="copilot-quick"
                data-prompt="${c.prompt}"
                class="shrink-0 min-h-[34px] px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700/90 text-[11.5px] font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap active:scale-95 transition-transform"
              >
                <span class="text-amber-300 text-[12px]">${ic('bolt')}</span>
                <span>${c.label}</span>
              </button>
            `).join('')}
          </div>
        </section>

        <!-- Conversation Thread -->
        <div id="copilot-messages-box" class="flex-1 min-h-0 overflow-y-auto rounded-2xl bg-[#0e1627] border border-slate-800 p-3.5 space-y-3">
          ${copilotMessages.map(msg => {
            const isUser = msg.sender === 'user';
            const time = new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            if (isUser) {
              return `
                <div class="flex flex-col items-end gap-1">
                  <div class="max-w-[85%] rounded-2xl rounded-tr-sm bg-amber-400/14 border border-amber-400/35 px-3.5 py-2.5 text-[13px] text-slate-100 leading-relaxed whitespace-pre-wrap">${msg.text}</div>
                  <span class="text-[10px] font-mono tabular-nums text-slate-500 pr-1">${time}</span>
                </div>
              `;
            }

            return `
              <div class="flex flex-col items-start gap-1.5">
                <div class="flex items-center gap-1.5 text-[10.5px] text-slate-400 pl-1">
                  <span class="text-amber-300 font-semibold">Copilot</span>
                  <span aria-hidden="true">·</span>
                  <span class="font-mono tabular-nums">${time}</span>
                </div>

                <div class="max-w-[94%] rounded-2xl rounded-tl-sm bg-[#141f35] border border-slate-800 px-3.5 py-3 text-[13px] text-slate-100 leading-relaxed whitespace-pre-wrap">
                  ${msg.text}
                  ${msg.toolCall ? `
                    <div class="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center gap-1.5 text-[11px] font-mono text-emerald-400">
                      <span>${ic('check')}</span>
                      <span>Executed ${msg.toolCall.name}</span>
                    </div>
                  ` : ''}
                </div>

                ${msg.actions && msg.actions.length > 0 ? `
                  <div class="flex flex-wrap gap-1.5 pt-0.5">
                    ${msg.actions.map(a => `
                      <button
                        type="button"
                        data-act="copilot-quick"
                        data-prompt="${a.prompt}"
                        class="min-h-[34px] px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11.5px] font-semibold text-amber-300 cursor-pointer active:scale-95 transition-transform"
                      >
                        ${a.label}
                      </button>
                    `).join('')}
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}

          ${isThinking ? `
            <div class="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-[12px] text-amber-300">
              <span class="spinner" style="width:14px; height:14px;"></span>
              <span>Processing command...</span>
            </div>
          ` : ''}
        </div>

        <!-- Bottom Composer -->
        <div class="rounded-2xl bg-[#11192b] border border-slate-800 p-2 flex items-center gap-2 shrink-0">
          <input
            type="text"
            placeholder="Command fleet, hubs, dispatch, or finances..."
            value="${userInputText.replace(/"/g, '&quot;')}"
            class="flex-1 min-w-0 h-[44px] px-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-amber-400 text-[14px] text-slate-100 placeholder:text-slate-500 outline-none"
            data-act="copilot-input"
            onkeydown="if(event.key==='Enter'){event.preventDefault(); document.querySelector('[data-act=copilot-send]').click();}"
          />
          <button
            type="button"
            data-act="copilot-send"
            aria-label="Send command"
            class="w-[44px] h-[44px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 grid place-items-center shrink-0 cursor-pointer active:scale-95 transition-transform"
          >
            <span class="text-[17px]">${ic('send')}</span>
          </button>
        </div>
      </div>
    `;
  }
};
