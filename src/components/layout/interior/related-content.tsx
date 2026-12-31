'use client';

import { useId } from 'react';
import { useLocation } from '@tanstack/react-router';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { resolveRouteKeyFromPathname } from '@/lib/analytics';
import {
  getLocaleFromPathname,
  localizePath,
  stripLocalePrefix,
  type Locale,
} from '@/lib/i18n/locales';
import { translate } from '@/lib/i18n/messages';

/**
 * `useLocation` requiere un RouterProvider. Algunas pruebas y renderizados
 * aislados de componentes no lo montan; en ese caso se usa la ruta raíz.
 */
function useOptionalLocation(): { pathname?: string; publicHref?: string } | null {
  try {
    // El hook se llama siempre una vez; el try solo cubre renders aislados sin
    // RouterProvider (tests y previsualizaciones de componentes).
    // oxlint-disable-next-line react-hooks/rules-of-hooks
    return useLocation();
  } catch {
    return null;
  }
}

export const MAX_RELATED_LINKS = 4;

export type RelatedContentLink = {
  href: string;
  label: string;
  description?: string;
};

export type RelatedContentProps = {
  title?: string;
  links: RelatedContentLink[];
};

const ABSOLUTE_URL_PATTERN = /^https?:\/\//i;

function isInternalHref(href: string): boolean {
  return href.startsWith('/') && !href.startsWith('//');
}

function splitHref(href: string): { pathname: string; suffix: string } {
  const match = /^([^?#]*)(.*)$/.exec(href);
  const rawPath = match?.[1] ?? href;
  const suffix = match?.[2] ?? '';

  if (ABSOLUTE_URL_PATTERN.test(rawPath)) {
    try {
      return { pathname: new URL(rawPath).pathname, suffix };
    } catch {
      return { pathname: rawPath, suffix };
    }
  }

  return { pathname: rawPath, suffix };
}

/** Ruta canónica sin prefijo de idioma, barra final ni query/hash. */
function canonicalPathname(rawPath: string): string {
  if (!rawPath) {
    return '/';
  }
  const withLeadingSlash = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
  const withoutLocale = stripLocalePrefix(withLeadingSlash);
  return withoutLocale.length > 1 ? withoutLocale.replace(/\/+$/, '') : withoutLocale;
}

function hrefKey(href: string): string {
  if (!isInternalHref(href)) {
    return href;
  }
  const { pathname, suffix } = splitHref(href);
  return `${canonicalPathname(pathname)}${suffix}`;
}

function localizeHref(href: string, locale: Locale): string {
  return isInternalHref(href) ? localizePath(href, locale) : href;
}

/**
 * Bloque de contenido relacionado para páginas interiores. Deduplica por
 * destino canónico, excluye la ruta actual y limita a cuatro enlaces. Los
 * enlaces internos se localizan con `localizePath` y se rastrean con
 * `TrackedLink` (evento de navegación `navigation_click`).
 */
export function RelatedContent({ title, links }: RelatedContentProps) {
  const headingId = `related-content-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const location = useOptionalLocation();
  const publicHref = location?.publicHref ?? location?.pathname ?? '/';
  const locale: Locale = getLocaleFromPathname(publicHref);
  const currentPath = canonicalPathname(splitHref(publicHref).pathname);

  const seen = new Set<string>();
  const visibleLinks: Array<RelatedContentLink & { localizedHref: string; key: string }> = [];

  for (const link of links) {
    if (visibleLinks.length >= MAX_RELATED_LINKS) {
      break;
    }

    const href = link.href.trim();
    if (!href) {
      continue;
    }

    const key = hrefKey(href);
    if (!key || seen.has(key)) {
      continue;
    }

    if (isInternalHref(href)) {
      const { pathname } = splitHref(href);
      if (canonicalPathname(pathname) === currentPath) {
        continue;
      }
    }

    seen.add(key);
    visibleLinks.push({
      href,
      key,
      label: link.label,
      description: link.description,
      localizedHref: localizeHref(href, locale),
    });
  }

  if (visibleLinks.length === 0) {
    return null;
  }

  const heading = title?.trim()
    ? title
    : translate(locale, 'interior.related.title');

  return (
    <section className="ui-section-card" aria-labelledby={headingId}>
      <h2 id={headingId} className="text-xl font-black text-[var(--foreground)]">
        {heading}
      </h2>
      <ul className="mt-2 grid gap-3 md:grid-cols-2">
        {visibleLinks.map((link) => {
          const internal = isInternalHref(link.href);
          return (
            <li key={link.key}>
              <TrackedLink
                href={link.localizedHref}
                navigationEvent={{
                  source: 'related_content',
                  destination: internal
                    ? resolveRouteKeyFromPathname(link.href)
                    : 'external',
                  module: 'related_content',
                  transitionKind: internal ? 'within_public' : 'external',
                }}
                className="ui-surface-block ui-surface-block-interactive block h-full"
              >
                <p className="text-sm font-semibold text-[var(--foreground)]">
                  {link.label}
                </p>
                {link.description ? (
                  <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
                    {link.description}
                  </p>
                ) : null}
              </TrackedLink>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
