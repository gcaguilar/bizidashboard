import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { createReportTranslator } from '@/lib/i18n/reports';

export type ReportSectionNavItem = {
  id: string;
  label: string;
};

type ReportSectionNavProps = {
  items: ReportSectionNavItem[];
  locale?: Locale;
};

function NavList({ items }: { items: ReportSectionNavItem[] }) {
  return (
    <ol className="space-y-1 text-sm">
      {items.map((item) => (
        <li key={item.id}>
          <a
            href={`#${item.id}`}
            className="block rounded-md px-2 py-1.5 text-[var(--muted)] transition hover:bg-[var(--secondary)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]"
          >
            {item.label}
          </a>
        </li>
      ))}
    </ol>
  );
}

/**
 * Índice contextual del informe: lateral y pegajoso en escritorio, plegable en
 * móvil. Los enlaces usan anclas estables para poder compartir una sección.
 */
export function ReportSectionNav({ items, locale = DEFAULT_LOCALE }: ReportSectionNavProps) {
  const t = createReportTranslator(locale);
  if (items.length === 0) {
    return null;
  }

  return (
    <aside className="lg:sticky lg:top-24 lg:order-2 lg:self-start" aria-label={t('report.month.toc.title')}>
      <details className="ui-section-card lg:hidden">
        <summary className="min-h-11 cursor-pointer text-sm font-bold text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]">
          {t('report.month.toc.mobile')}
        </summary>
        <nav aria-label={t('report.month.toc.title')} className="mt-3">
          <NavList items={items} />
        </nav>
      </details>
      <nav className="ui-section-card hidden lg:block" aria-label={t('report.month.toc.title')}>
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
          {t('report.month.toc.title')}
        </p>
        <div className="mt-2">
          <NavList items={items} />
        </div>
      </nav>
    </aside>
  );
}
