import { readStorageText, subscribeToStorage, writeStorageText } from '@/lib/use-storage-value';

export const THEME_STORAGE_KEY = 'bizidashboard-theme';
export const LEGACY_THEME_STORAGE_KEY = 'theme';

const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)';

export type Theme = 'light' | 'dark';
export type ThemePreference = Theme | 'auto';

function parseThemePreference(raw: string | null): Theme | null {
  return raw === 'light' || raw === 'dark' ? raw : null;
}

export function readThemePreference(): ThemePreference {
  const modern = parseThemePreference(readStorageText(THEME_STORAGE_KEY));
  if (modern) return modern;
  return parseThemePreference(readStorageText(LEGACY_THEME_STORAGE_KEY)) ?? 'auto';
}

function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(DARK_MEDIA_QUERY).matches;
}

export function resolveThemePreference(
  preference: ThemePreference,
  prefersDark: boolean,
): Theme {
  if (preference === 'auto') {
    return prefersDark ? 'dark' : 'light';
  }
  return preference;
}

export function getResolvedTheme(): Theme {
  return resolveThemePreference(readThemePreference(), getSystemPrefersDark());
}

export function getServerTheme(): null {
  return null;
}

/**
 * Applies the same DOM contract as the inline script in `__root.tsx`:
 * exclusive `light`/`dark` classes, `data-theme` only for explicit
 * preferences (removed in auto mode) and the resolved `color-scheme`.
 */
export function applyThemePreference(preference: ThemePreference): Theme {
  const resolved = resolveThemePreference(preference, getSystemPrefersDark());
  if (typeof document === 'undefined') return resolved;

  const root = document.documentElement;
  root.classList.remove('light', 'dark');
  root.classList.add(resolved);

  if (preference === 'auto') {
    root.removeAttribute('data-theme');
  } else {
    root.setAttribute('data-theme', preference);
  }
  root.style.colorScheme = resolved;

  return resolved;
}

export function setThemePreference(theme: Theme): void {
  applyThemePreference(theme);
  writeStorageText(THEME_STORAGE_KEY, theme);
}

function getDarkMediaQuery(): MediaQueryList | null {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return null;
  }
  return window.matchMedia(DARK_MEDIA_QUERY);
}

function addMediaListener(query: MediaQueryList, listener: () => void): void {
  if (typeof query.addEventListener === 'function') {
    query.addEventListener('change', listener);
  } else {
    query.addListener(listener);
  }
}

function removeMediaListener(query: MediaQueryList, listener: () => void): void {
  if (typeof query.removeEventListener === 'function') {
    query.removeEventListener('change', listener);
  } else {
    query.removeListener(listener);
  }
}

export function subscribeToTheme(onStoreChange: () => void): () => void {
  const syncTheme = () => {
    applyThemePreference(readThemePreference());
    onStoreChange();
  };

  const unsubscribeStorage = subscribeToStorage(syncTheme);
  const mediaQuery = getDarkMediaQuery();
  const handleMediaChange = () => {
    syncTheme();
  };

  if (mediaQuery) {
    addMediaListener(mediaQuery, handleMediaChange);
  }

  // Keep the document coherent with the persisted/system preference on mount.
  applyThemePreference(readThemePreference());

  return () => {
    unsubscribeStorage();
    if (mediaQuery) {
      removeMediaListener(mediaQuery, handleMediaChange);
    }
  };
}
