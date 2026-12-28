export type ThemeMode = 'light' | 'dark';

const THEME_KEY = 'vintago_theme_v1';

export function applyTheme(mode: ThemeMode): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', mode === 'dark');
  try {
    window.localStorage.setItem(THEME_KEY, mode);
  } catch {
    // Ignore
  }
}

export function initTheme(preferred?: 'light' | 'dark' | 'system'): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    if (preferred === 'light' || preferred === 'dark') {
      applyTheme(preferred);
      return preferred;
    }
    const stored = window.localStorage.getItem(THEME_KEY);
    if (stored === 'light' || stored === 'dark') {
      applyTheme(stored);
      return stored;
    }
    const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    const next: ThemeMode = prefersDark ? 'dark' : 'light';
    applyTheme(next);
    return next;
  } catch {
    return 'light';
  }
}
