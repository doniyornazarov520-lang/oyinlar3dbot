// Platforma adapteri: brauzer / Telegram Mini App / (keyin) desktop va mobil qobiq.
interface TelegramWebApp { ready(): void; expand(): void; disableVerticalSwipes?(): void; requestFullscreen?(): void; lockOrientation?(): void }
const tg = () => (window as { Telegram?: { WebApp?: TelegramWebApp } }).Telegram?.WebApp;

export function initPlatform() {
  const app = tg();
  if (!app) return;
  app.ready(); app.expand(); app.disableVerticalSwipes?.();
}

/** Faqat foydalanuvchi bosgan paytda chaqiriladi. */
export async function goFullscreenLandscape() {
  try {
    await document.documentElement.requestFullscreen?.();
    await (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape');
  } catch { /* iOS Safari qo'llamaydi — foydalanuvchi telefonni o'zi buradi */ }
}

export const store = {
  get<T>(key: string, fallback: T): T {
    try { const s = localStorage.getItem(key); return s ? { ...fallback, ...JSON.parse(s) } : fallback; } catch { return fallback; }
  },
  set(key: string, v: unknown) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* saqlash mumkin emas */ } },
};
