'use client';

import { useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n/use-locale';
import {
  getResolvedTheme,
  getServerTheme,
  setThemePreference,
  subscribeToTheme,
  type Theme,
} from '@/lib/theme-preference';

type ThemeToggleButtonProps = {
  className?: string;
};

export function ThemeToggleButton({
  className = 'ui-icon-button !h-11 !w-11 !min-h-11 !min-w-11 !p-0 md:!h-10 md:!w-10 md:!min-h-10 md:!min-w-10',
}: ThemeToggleButtonProps) {
  const { t } = useT();
  const theme = useSyncExternalStore(subscribeToTheme, getResolvedTheme, getServerTheme);

  const resolvedTheme = theme ?? 'light';
  const nextTheme: Theme = resolvedTheme === 'dark' ? 'light' : 'dark';
  const label = theme === null
    ? t('theme.toggle')
    : nextTheme === 'light'
      ? t('theme.toggleToLight')
      : t('theme.toggleToDark');

  return (
    <Button
      type="button"
      variant="icon-button"
      className={className}
      disabled={theme === null}
      onClick={() => {
        const activeTheme = theme ?? getResolvedTheme();
        const targetTheme: Theme = activeTheme === 'dark' ? 'light' : 'dark';
        setThemePreference(targetTheme);
      }}
      aria-label={label}
      title={label}
    >
      <span aria-hidden="true" className="text-sm leading-none" suppressHydrationWarning>
        {theme === null ? '◌' : (resolvedTheme === 'dark' ? '☀' : '☾')}
      </span>
      <span className="sr-only" suppressHydrationWarning>
        {label}
      </span>
    </Button>
  );
}
