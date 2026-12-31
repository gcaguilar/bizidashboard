'use client';

import { useEffect, useRef, useState } from 'react';
import { useLocation } from '@tanstack/react-router';
import { ThemeToggleButton } from '@/app/dashboard/_components/ThemeToggleButton';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { HeaderSearch } from '@/components/HeaderSearch';
import { HeaderSession } from '@/components/HeaderSession';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { translateNavLabel } from '@/lib/i18n/nav-labels';
import { useT } from '@/lib/i18n/use-locale';
import { appRoutes } from '@/lib/routes';
import {
  getVisiblePublicNavGroups,
  type PublicNavGroupId,
} from '@/lib/public-navigation';
import { useDismissOnOutsideClick } from '@/lib/use-dismiss-on-outside-click';
import { useInstanceConfig } from '@/lib/instance-context';

const GROUP_EVENT_SOURCE: Record<PublicNavGroupId, string> = {
  moving: 'header_moving',
  explore: 'header_explore',
  analyze: 'header_analyze',
  openData: 'header_open_data',
};

function buildNavEvent(source: string, ctaId: string) {
  return {
    source,
    ctaId,
    destination: ctaId,
    sourceRole: 'utility' as const,
    destinationRole: 'hub' as const,
    transitionKind: 'within_public' as const,
  };
}

function normalizePathname(pathname: string | undefined): string {
  const withoutLocale = (pathname ?? '/').replace(/^\/en(?=\/|$)/, '');
  if (withoutLocale.length > 1) {
    return withoutLocale.replace(/\/+$/, '');
  }
  return withoutLocale || '/';
}

function isActiveHref(pathname: string, href: string): boolean {
  const current = normalizePathname(pathname);
  const target = (href.split(/[?#]/, 1)[0] || '/').replace(/\/+$/, '') || '/';
  return current === target || (target !== '/' && current.startsWith(`${target}/`));
}

export default function Header() {
  const { locale, t } = useT();
  const instance = useInstanceConfig();
  const pathname = useLocation().pathname;
  const visibleGroups = getVisiblePublicNavGroups(instance);
  const [openDesktopGroup, setOpenDesktopGroup] = useState<PublicNavGroupId | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const groupButtonRefs = useRef<Partial<Record<PublicNavGroupId, HTMLButtonElement | null>>>({});
  const mobileButtonRef = useRef<HTMLButtonElement | null>(null);

  useDismissOnOutsideClick(openDesktopGroup !== null, '[data-nav-group]', () =>
    setOpenDesktopGroup(null)
  );
  useDismissOnOutsideClick(mobileOpen, '[data-mobile-nav]', () => setMobileOpen(false));

  useEffect(() => {
    if (!openDesktopGroup && !mobileOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') {
        return;
      }

      if (mobileOpen) {
        setMobileOpen(false);
        mobileButtonRef.current?.focus();
        return;
      }

      if (openDesktopGroup) {
        const groupId = openDesktopGroup;
        setOpenDesktopGroup(null);
        groupButtonRefs.current[groupId]?.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, openDesktopGroup]);

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--border)] bg-[var(--background)]/80 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-1.5 px-2 py-2 sm:gap-2 sm:px-3 sm:py-3 md:gap-3 md:px-4">
        <TrackedLink
          href={appRoutes.home()}
          className="min-w-0 truncate text-lg font-bold text-[var(--foreground)] max-[360px]:text-base md:shrink-0"
        >
          {instance.brandName}
        </TrackedLink>

        <nav
          aria-label={t('nav.mainAriaLabel')}
          className="hidden min-w-0 flex-1 items-center gap-x-1 text-sm md:flex"
        >
          {visibleGroups.map((group) => {
            const groupActive = group.items.some((item) => isActiveHref(pathname, item.href));
            const isOpen = openDesktopGroup === group.id;
            const menuId = `desktop-nav-group-${group.id}`;

            return (
              <div key={group.id} className="relative" data-nav-group>
                <Button
                  ref={(node) => {
                    groupButtonRefs.current[group.id] = node;
                  }}
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setOpenDesktopGroup((current) => (current === group.id ? null : group.id))
                  }
                  aria-expanded={isOpen}
                  aria-controls={menuId}
                  aria-haspopup="true"
                  className={`min-h-0 px-2 py-1 text-xs font-semibold hover:text-[var(--foreground)] ${
                    groupActive || isOpen ? 'text-[var(--foreground)]' : 'text-[var(--muted)]'
                  }`}
                >
                  {t(group.labelKey)}
                  <span aria-hidden="true" className="ml-1 text-[10px]">
                    ▾
                  </span>
                </Button>
                {isOpen && (
                  <div
                    id={menuId}
                    role="group"
                    aria-label={t(group.labelKey)}
                    className={`absolute top-full z-50 mt-2 flex min-w-[12rem] flex-col gap-1 rounded-xl border border-[var(--border)] bg-[var(--card)] p-2 shadow-lg ${
                      group.id === 'openData' || group.id === 'analyze' ? 'right-0' : 'left-0'
                    }`}
                  >
                    {group.items.map((link) => {
                      const active = isActiveHref(pathname, link.href);
                      return (
                        <TrackedLink
                          key={link.href}
                          href={link.href}
                          ctaEvent={buildNavEvent(GROUP_EVENT_SOURCE[group.id], link.ctaId)}
                          aria-current={active ? 'page' : undefined}
                          onClick={() => setOpenDesktopGroup(null)}
                          className={`rounded-lg px-3 py-2 text-sm transition hover:bg-[var(--secondary)] hover:text-[var(--foreground)] ${
                            active
                              ? 'bg-[var(--secondary)] font-semibold text-[var(--foreground)]'
                              : 'text-[var(--muted)]'
                          }`}
                        >
                          {translateNavLabel(locale, link)}
                        </TrackedLink>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Button
            ref={mobileButtonRef}
            type="button"
            variant="ghost"
            size="icon"
            className="!h-11 !w-11 !min-h-11 !min-w-11 !p-0 !text-base font-bold text-[var(--muted)] hover:text-[var(--foreground)] md:hidden"
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-panel"
            aria-label={mobileOpen ? t('nav.closeMenu') : t('nav.openMenu')}
            onClick={() => {
              setMobileOpen((value) => !value);
              setOpenDesktopGroup(null);
            }}
          >
            <span aria-hidden="true">{mobileOpen ? '✕' : '☰'}</span>
          </Button>
          <LanguageSwitcher />
          <HeaderSearch />
          <ThemeToggleButton />
          <HeaderSession />
        </div>
      </div>

      {mobileOpen && (
        <div
          id="mobile-nav-panel"
          data-mobile-nav
          className="max-h-[calc(100dvh-3.75rem)] overflow-y-auto overscroll-contain border-t border-[var(--border)] bg-[var(--card)] md:hidden"
        >
          <nav
            aria-label={t('nav.mainAriaLabel')}
            className="mx-auto flex max-w-[1280px] flex-col gap-4 px-2 py-3 text-sm sm:px-3"
          >
            {visibleGroups.map((group) => (
              <section key={group.id} aria-labelledby={`mobile-nav-group-${group.id}`}>
                <h2
                  id={`mobile-nav-group-${group.id}`}
                  className="px-1 pb-1 text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--muted)]"
                >
                  {t(group.labelKey)}
                </h2>
                <div className="grid grid-cols-1 gap-1 min-[420px]:grid-cols-2">
                  {group.items.map((link) => {
                    const active = isActiveHref(pathname, link.href);
                    return (
                      <TrackedLink
                        key={link.href}
                        href={link.href}
                        ctaEvent={buildNavEvent('header_mobile', link.ctaId)}
                        aria-current={active ? 'page' : undefined}
                        onClick={() => setMobileOpen(false)}
                        className={`flex min-h-11 items-center rounded-lg px-3 py-2 transition hover:bg-[var(--secondary)] hover:text-[var(--foreground)] ${
                          active
                            ? 'bg-[var(--secondary)] font-semibold text-[var(--foreground)]'
                            : 'text-[var(--muted)]'
                        }`}
                      >
                        {translateNavLabel(locale, link)}
                      </TrackedLink>
                    );
                  })}
                </div>
              </section>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}
