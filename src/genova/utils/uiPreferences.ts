export type ThemePreference = 'light' | 'dark' | 'auto';
export type MobileMenuPosition = 'center' | 'bottom';

const THEME_STORAGE_KEY = 'genova_ui_theme';
const MOBILE_MENU_POS_STORAGE_KEY = 'genova_ui_mobile_menu_position';

export function getStoredThemePreference(): ThemePreference {
  if (typeof window === 'undefined') return 'auto';
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'auto') {
      return raw;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'auto';
}

export function setStoredThemePreference(theme: ThemePreference): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage access errors
  }
}

export function getStoredMobileMenuPosition(): MobileMenuPosition {
  if (typeof window === 'undefined') return 'center';
  try {
    const raw = window.localStorage.getItem(MOBILE_MENU_POS_STORAGE_KEY);
    if (raw === 'center' || raw === 'bottom') {
      return raw;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'center';
}

export function setStoredMobileMenuPosition(position: MobileMenuPosition): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MOBILE_MENU_POS_STORAGE_KEY, position);
  } catch {
    // Ignore storage access errors
  }
}

export function resolveSystemDarkMode(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function applyThemePreference(theme: ThemePreference): boolean {
  const isDark = theme === 'dark' || (theme === 'auto' && resolveSystemDarkMode());
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
  }
  return isDark;
}
