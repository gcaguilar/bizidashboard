'use client';

import type { ReactNode } from 'react';
import { SiteBreadcrumbs } from '@/app/_components/SiteBreadcrumbs';

export type InteriorBreadcrumb = {
  label: string;
  href?: string;
};

export type InteriorHeaderProps = {
  title: string;
  description?: ReactNode;
  breadcrumbs?: InteriorBreadcrumb[];
  actions?: ReactNode;
  meta?: ReactNode;
};

/**
 * Cabecera estándar para páginas interiores. Reutiliza la superficie
 * `.ui-page-hero`, los tokens semánticos del tema y `SiteBreadcrumbs` para
 * mantener el rastreo de migas existente. El título siempre es el único H1
 * de la página.
 */
export function InteriorHeader({
  title,
  description,
  breadcrumbs,
  actions,
  meta,
}: InteriorHeaderProps) {
  const hasBreadcrumbs = Boolean(breadcrumbs && breadcrumbs.length > 0);

  return (
    <header className="ui-page-hero">
      {hasBreadcrumbs ? (
        <SiteBreadcrumbs
          items={(breadcrumbs ?? []).map((item) => ({
            label: item.label,
            href: item.href ?? null,
          }))}
        />
      ) : null}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 max-w-4xl">
          <h1 className="text-3xl font-black leading-tight text-[var(--foreground)] md:text-4xl">
            {title}
          </h1>
          {description ? (
            <div className="mt-3 text-sm text-[var(--muted)] md:text-base">
              {description}
            </div>
          ) : null}
        </div>
        {meta ? (
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
            {meta}
          </div>
        ) : null}
      </div>

      {actions ? <div className="flex flex-wrap gap-3">{actions}</div> : null}
    </header>
  );
}
