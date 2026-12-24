/**
 * Game Feel & Feedback Engine (Web Audio API SFX + Haptics + Celebration Banner)
 * Zero external audio assets — works 100% offline inside Android WebView.
 */

export type SfxKind = 'click' | 'dispatch' | 'cash' | 'success' | 'alert' | 'levelup';
export type HapticKind = 'light' | 'medium' | 'heavy';

let audioCtx: AudioContext | null = null;
let feedbackEnabled = true;

export function setFeedbackEnabled(enabled: boolean): void {
  feedbackEnabled = enabled;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  volume: number,
  type: OscillatorType = 'sine',
  endFreq?: number
): void {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playSfx(kind: SfxKind): void {
  if (!feedbackEnabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    switch (kind) {
      case 'click':
        tone(ctx, 520, 0, 0.045, 0.04, 'triangle', 380);
        break;
      case 'dispatch':
        // Double heavy-rig air horn pulse
        tone(ctx, 146.8, 0, 0.14, 0.08, 'sawtooth');
        tone(ctx, 185.0, 0, 0.14, 0.06, 'sawtooth');
        tone(ctx, 146.8, 0.19, 0.24, 0.09, 'sawtooth');
        tone(ctx, 185.0, 0.19, 0.24, 0.06, 'sawtooth');
        break;
      case 'cash':
        // Bright ascending register chime
        tone(ctx, 659.25, 0, 0.12, 0.07, 'sine');
        tone(ctx, 880, 0.08, 0.14, 0.08, 'sine');
        tone(ctx, 1174.66, 0.16, 0.26, 0.09, 'triangle');
        break;
      case 'success':
        tone(ctx, 523.25, 0, 0.1, 0.06, 'triangle');
        tone(ctx, 659.25, 0.08, 0.18, 0.07, 'triangle');
        break;
      case 'levelup':
        tone(ctx, 440, 0, 0.12, 0.07, 'triangle');
        tone(ctx, 554.37, 0.1, 0.12, 0.08, 'triangle');
        tone(ctx, 659.25, 0.2, 0.14, 0.09, 'triangle');
        tone(ctx, 880, 0.31, 0.32, 0.1, 'sine');
        break;
      case 'alert':
        tone(ctx, 420, 0, 0.1, 0.07, 'square', 320);
        tone(ctx, 320, 0.13, 0.14, 0.06, 'square', 260);
        break;
    }
  } catch {
    // Ignore autoplay/device audio restrictions silently
  }
}

export function triggerHaptic(kind: HapticKind = 'light'): void {
  if (!feedbackEnabled) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    const pattern = kind === 'heavy' ? [22, 30, 22] : kind === 'medium' ? 18 : 8;
    navigator.vibrate(pattern);
  } catch {
    // Ignore unsupported vibration environments
  }
}

export interface CelebrationPayload {
  title: string;
  subtitle: string;
  amountLabel?: string;
  metaChips?: string[];
  accent?: 'gold' | 'emerald' | 'sky';
}

export function showCelebration(payload: CelebrationPayload): void {
  if (typeof document === 'undefined') return;
  playSfx(payload.accent === 'gold' ? 'cash' : 'success');
  triggerHaptic('medium');

  const existing = document.getElementById('nexhaul-celebration-banner');
  if (existing) existing.remove();

  const accentBorder = payload.accent === 'emerald'
    ? '#10b981'
    : payload.accent === 'sky'
      ? '#38bdf8'
      : '#ffd700';

  const card = document.createElement('div');
  card.id = 'nexhaul-celebration-banner';
  card.style.cssText = [
    'position:fixed',
    'top:68px',
    'left:50%',
    'transform:translateX(-50%) translateY(-16px) scale(0.96)',
    'z-index:2000',
    'width:min(92vw, 390px)',
    `background:linear-gradient(135deg, rgba(11,17,32,0.97), rgba(20,27,45,0.97))`,
    `border:1px solid ${accentBorder}`,
    'border-radius:14px',
    'padding:12px 14px',
    'box-shadow:0 18px 40px rgba(0,0,0,0.55), 0 0 24px rgba(255,215,0,0.12)',
    'opacity:0',
    'transition:all 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
    'pointer-events:auto',
    'cursor:pointer'
  ].join(';');

  const chipsHtml = (payload.metaChips || [])
    .map(c => `<span style="font-size:10.5px;font-weight:800;font-family:var(--font-mono);color:#e2e8f0;background:rgba(255,255,255,0.07);border:1px solid rgba(255,255,255,0.12);padding:2px 7px;border-radius:999px;">${c}</span>`)
    .join('');

  card.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
      <div style="min-width:0;">
        <div style="font-size:11px;font-weight:900;letter-spacing:0.6px;text-transform:uppercase;color:${accentBorder};">${payload.title}</div>
        <div style="font-size:13px;font-weight:800;color:#f8fafc;margin-top:2px;">${payload.subtitle}</div>
      </div>
      ${payload.amountLabel ? `<div style="font-size:16px;font-weight:900;font-family:var(--font-mono);color:#10b981;white-space:nowrap;">${payload.amountLabel}</div>` : ''}
    </div>
    ${chipsHtml ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">${chipsHtml}</div>` : ''}
  `;

  card.addEventListener('click', () => card.remove());
  document.body.appendChild(card);

  requestAnimationFrame(() => {
    card.style.opacity = '1';
    card.style.transform = 'translateX(-50%) translateY(0) scale(1)';
  });

  setTimeout(() => {
    if (!card.isConnected) return;
    card.style.opacity = '0';
    card.style.transform = 'translateX(-50%) translateY(-12px) scale(0.97)';
    setTimeout(() => card.remove(), 300);
  }, 4200);
}

// Listen for decoupled domain delivery/reward events
if (typeof window !== 'undefined') {
  window.addEventListener('nexhaul:celebration', (ev: Event) => {
    const custom = ev as CustomEvent<CelebrationPayload>;
    if (custom?.detail) showCelebration(custom.detail);
  });
  window.addEventListener('nexhaul:sfx', (ev: Event) => {
    const custom = ev as CustomEvent<SfxKind>;
    if (custom?.detail) playSfx(custom.detail);
  });
}
