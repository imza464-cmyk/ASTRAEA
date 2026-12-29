export interface TelegramWebAppUser {
  id?: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  language_code?: string;
}

export interface TelegramSafeAreaInset {
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
}

export interface TelegramHapticFeedback {
  impactOccurred?: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
  notificationOccurred?: (type: 'error' | 'success' | 'warning') => void;
  selectionChanged?: () => void;
}

export interface TelegramWebApp {
  initData?: string;
  initDataUnsafe?: {
    user?: TelegramWebAppUser;
    start_param?: string;
  };
  platform?: string;
  version?: string;
  isExpanded?: boolean;
  isFullscreen?: boolean;
  safeAreaInset?: TelegramSafeAreaInset;
  contentSafeAreaInset?: TelegramSafeAreaInset;
  HapticFeedback?: TelegramHapticFeedback;
  ready?: () => void;
  expand?: () => void;
  requestFullscreen?: () => void;
  exitFullscreen?: () => void;
  disableVerticalSwipes?: () => void;
  enableClosingConfirmation?: () => void;
  disableClosingConfirmation?: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  setBottomBarColor?: (color: string) => void;
  onEvent?: (eventType: string, handler: () => void) => void;
  offEvent?: (eventType: string, handler: () => void) => void;
}

export type TelegramHapticKind = 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error';

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

const ASTRAEA_SPACE_BG = '#050814';
const MOBILE_PLATFORMS = new Set(['android', 'ios', 'android_x']);

function clampInset(value: unknown, max = 160): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return 0;
  return Math.min(max, Math.round(value));
}

export function getTelegramWebApp(): TelegramWebApp | null {
  if (typeof window === 'undefined') return null;
  const tg = window.Telegram?.WebApp;
  if (!tg) return null;
  const hasInitData = typeof tg.initData === 'string' && tg.initData.length > 0;
  const hasKnownPlatform =
    typeof tg.platform === 'string' && tg.platform.length > 0 && tg.platform !== 'unknown';
  return hasInitData || hasKnownPlatform ? tg : null;
}

export function isTelegramMiniApp(tgOverride?: TelegramWebApp | null): boolean {
  return Boolean(tgOverride !== undefined ? tgOverride : getTelegramWebApp());
}

export function sanitizeTelegramCaptainName(user?: TelegramWebAppUser | null): string | null {
  if (!user || typeof user !== 'object') return null;
  const parts = [user.first_name, user.last_name]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map((v) => v.replace(/[<>]/g, '').trim());

  const fullName = parts.join(' ').replace(/\s+/g, ' ').trim();
  if (fullName) return fullName.slice(0, 24);

  if (typeof user.username === 'string') {
    const cleanUser = user.username.replace(/[<>@]/g, '').trim();
    if (cleanUser) return cleanUser.slice(0, 24);
  }
  return null;
}

export function getTelegramCaptainName(tgOverride?: TelegramWebApp | null): string | null {
  const tg = tgOverride !== undefined ? tgOverride : getTelegramWebApp();
  return sanitizeTelegramCaptainName(tg?.initDataUnsafe?.user);
}

export function resolveTelegramStartMode(
  search?: string,
  tgOverride?: TelegramWebApp | null,
): 'explore' | 'combat' {
  const query =
    search !== undefined
      ? search
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
  const params = new URLSearchParams(query);
  const explicitMode = params.get('mode')?.toLowerCase();
  if (explicitMode === 'combat') return 'combat';
  if (explicitMode === 'explore') return 'explore';

  const tg = tgOverride !== undefined ? tgOverride : getTelegramWebApp();
  const startParam = tg?.initDataUnsafe?.start_param?.trim().toLowerCase() ?? '';
  if (startParam === 'combat' || startParam === 'savas') {
    return 'combat';
  }
  return 'explore';
}

export function triggerTelegramHaptic(
  kind: TelegramHapticKind,
  tgOverride?: TelegramWebApp | null,
): void {
  const tg = tgOverride !== undefined ? tgOverride : getTelegramWebApp();
  const haptic = tg?.HapticFeedback;
  if (!haptic) return;
  try {
    if (kind === 'success' || kind === 'warning' || kind === 'error') {
      haptic.notificationOccurred?.(kind);
    } else {
      haptic.impactOccurred?.(kind);
    }
  } catch {
    // Ignore haptic failures on desktop/unsupported Telegram clients
  }
}

export function setTelegramClosingConfirmation(
  enabled: boolean,
  tgOverride?: TelegramWebApp | null,
): void {
  const tg = tgOverride !== undefined ? tgOverride : getTelegramWebApp();
  if (!tg) return;
  try {
    if (enabled) {
      tg.enableClosingConfirmation?.();
    } else {
      tg.disableClosingConfirmation?.();
    }
  } catch {
    // Ignore on older clients
  }
}

export function isTelegramFullscreen(tgOverride?: TelegramWebApp | null): boolean {
  const tg = tgOverride !== undefined ? tgOverride : getTelegramWebApp();
  return Boolean(tg?.isFullscreen);
}

export function toggleTelegramFullscreen(tgOverride?: TelegramWebApp | null): boolean {
  const tg = tgOverride !== undefined ? tgOverride : getTelegramWebApp();
  if (!tg) return false;
  try {
    if (tg.isFullscreen) {
      tg.exitFullscreen?.();
      return false;
    }
    if (typeof tg.requestFullscreen === 'function') {
      tg.requestFullscreen();
      return true;
    }
    tg.expand?.();
    return Boolean(tg.isExpanded);
  } catch {
    return Boolean(tg.isFullscreen);
  }
}

export function syncTelegramSafeAreas(tg: TelegramWebApp): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const safe = tg.safeAreaInset ?? {};
  const content = tg.contentSafeAreaInset ?? {};

  const top = clampInset((safe.top ?? 0) + (content.top ?? 0));
  const bottom = clampInset((safe.bottom ?? 0) + (content.bottom ?? 0));
  const left = clampInset((safe.left ?? 0) + (content.left ?? 0));
  const right = clampInset((safe.right ?? 0) + (content.right ?? 0));

  root.style.setProperty('--tg-top-inset', `${top}px`);
  root.style.setProperty('--tg-bottom-inset', `${bottom}px`);
  root.style.setProperty('--tg-left-inset', `${left}px`);
  root.style.setProperty('--tg-right-inset', `${right}px`);
  root.classList.toggle('tg-fullscreen', Boolean(tg.isFullscreen));
}

export function initTelegramMiniApp(tgOverride?: TelegramWebApp | null): () => void {
  const tg = tgOverride !== undefined ? tgOverride : getTelegramWebApp();
  if (!tg) return () => {};

  if (typeof document !== 'undefined') {
    document.documentElement.classList.add('tg-mini-app');
    if (tg.platform) {
      document.documentElement.dataset.tgPlatform = tg.platform;
    }
  }

  try {
    tg.ready?.();
    tg.expand?.();
    tg.disableVerticalSwipes?.();
    tg.setHeaderColor?.(ASTRAEA_SPACE_BG);
    tg.setBackgroundColor?.(ASTRAEA_SPACE_BG);
    tg.setBottomBarColor?.(ASTRAEA_SPACE_BG);

    const platform = (tg.platform ?? '').toLowerCase();
    if (MOBILE_PLATFORMS.has(platform) && !tg.isFullscreen) {
      tg.requestFullscreen?.();
    }
  } catch {
    // Graceful fallback on older Telegram WebApp versions
  }

  syncTelegramSafeAreas(tg);

  const handleLayoutChange = () => {
    syncTelegramSafeAreas(tg);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('resize'));
    }
  };

  const events = ['viewportChanged', 'safeAreaChanged', 'contentSafeAreaChanged', 'fullscreenChanged'];
  for (const ev of events) {
    try {
      tg.onEvent?.(ev, handleLayoutChange);
    } catch {
      // Ignore unsupported event subscriptions
    }
  }

  // Mirror body dataset changes into Telegram closing confirmation & tactile haptics
  let observer: MutationObserver | null = null;
  if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined' && document.body) {
    const body = document.body;
    let prevState = body.dataset.state ?? 'title';
    let prevHp = Number.parseInt(body.dataset.hp ?? '5', 10) || 5;
    let prevRelics = Number.parseInt(body.dataset.relics ?? '0', 10) || 0;
    let prevScore = Number.parseInt(body.dataset.score ?? '0', 10) || 0;
    let lastScoreHapticAt = 0;

    observer = new MutationObserver(() => {
      const state = body.dataset.state ?? 'title';
      const hp = Number.parseInt(body.dataset.hp ?? '0', 10);
      const relics = Number.parseInt(body.dataset.relics ?? '0', 10);
      const score = Number.parseInt(body.dataset.score ?? '0', 10);

      if (state !== prevState) {
        setTelegramClosingConfirmation(state === 'playing', tg);
        if (state === 'gameover') {
          triggerTelegramHaptic(hp > 0 ? 'success' : 'error', tg);
        }
        prevState = state;
      }

      if (Number.isFinite(hp) && hp < prevHp && state === 'playing') {
        triggerTelegramHaptic('heavy', tg);
      }
      if (Number.isFinite(hp)) prevHp = hp;

      if (Number.isFinite(relics) && relics > prevRelics && state === 'playing') {
        triggerTelegramHaptic('success', tg);
      }
      if (Number.isFinite(relics)) prevRelics = relics;

      if (Number.isFinite(score) && score > prevScore && state === 'playing') {
        const now = Date.now();
        if (now - lastScoreHapticAt > 180) {
          triggerTelegramHaptic('light', tg);
          lastScoreHapticAt = now;
        }
      }
      if (Number.isFinite(score)) prevScore = score;
    });

    observer.observe(body, {
      attributes: true,
      attributeFilter: ['data-state', 'data-hp', 'data-relics', 'data-score'],
    });
  }

  return () => {
    observer?.disconnect();
    setTelegramClosingConfirmation(false, tg);
    for (const ev of events) {
      try {
        tg.offEvent?.(ev, handleLayoutChange);
      } catch {
        // Ignore cleanup errors
      }
    }
  };
}
