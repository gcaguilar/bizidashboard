'use client';

import { TrackedLink } from '@/app/_components/TrackedLink';
import { localizePath, type Locale } from '@/lib/i18n/locales';
import { appRoutes } from '@/lib/routes';
import type { RedistributionCopy } from './redistribution-copy';

export function RedistributionGuide({
  copy,
  locale,
}: {
  copy: RedistributionCopy;
  locale: Locale;
}) {
  return (
    <>
      <section className="ui-section-card" aria-labelledby="redistribution-concepts-title">
        <div className="max-w-4xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
            {copy.conceptsEyebrow}
          </p>
          <h2
            id="redistribution-concepts-title"
            className="mt-1 text-xl font-black text-[var(--foreground)]"
          >
            {copy.conceptsTitle}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
            {copy.conceptsIntro}
          </p>
        </div>

        <ul className="grid gap-3 md:grid-cols-2">
          {[
            copy.conceptBalance,
            copy.conceptShortage,
            copy.conceptAccumulation,
            copy.conceptRecurring,
          ].map((concept) => (
            <li key={concept.title} className="ui-surface-block">
              <h3 className="text-sm font-semibold text-[var(--foreground)]">
                {concept.title}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
                {concept.body}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="ui-section-card" aria-labelledby="redistribution-period-title">
        <div className="max-w-4xl">
          <h2
            id="redistribution-period-title"
            className="text-xl font-black text-[var(--foreground)]"
          >
            {copy.periodTitle}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
            {copy.periodIntro}
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {copy.periodItems.map((item) => (
            <article key={item.title} className="ui-surface-block">
              <h3 className="text-sm font-semibold text-[var(--foreground)]">
                {item.title}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
                {item.body}
              </p>
            </article>
          ))}
        </div>

        <div className="rounded-xl border border-[var(--warning)]/30 bg-[var(--warning)]/10 p-4">
          <h3 className="text-sm font-semibold text-[var(--foreground)]">
            {copy.limitationsTitle}
          </h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-[var(--muted)]">
            {copy.limitations.map((limitation) => (
              <li key={limitation}>{limitation}</li>
            ))}
          </ul>
        </div>
      </section>

      <section
        className="ui-section-card border border-[var(--primary)]/30"
        aria-labelledby="redistribution-advanced-title"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-3xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
              {copy.advancedEyebrow}
            </p>
            <h2
              id="redistribution-advanced-title"
              className="mt-1 text-xl font-black text-[var(--foreground)]"
            >
              {copy.advancedTitle}
            </h2>
          </div>
          <TrackedLink
            href={localizePath(appRoutes.dashboardRedistribucion(), locale)}
            navigationEvent={{
              source: 'redistribucion_page_advanced',
              destination: 'dashboard_redistribucion',
              sourceRole: 'hub',
              destinationRole: 'dashboard',
              transitionKind: 'to_dashboard',
            }}
            className="ui-primary-button"
          >
            {copy.advancedLink}
          </TrackedLink>
        </div>
        <p className="max-w-4xl text-sm leading-relaxed text-[var(--muted)]">
          {copy.advancedBody}
        </p>
      </section>

      <section
        className="ui-section-card border border-[var(--warning)]/35"
        aria-labelledby="redistribution-estimates-title"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="ui-chip" data-state="warning">
            {copy.estimatesBadge}
          </span>
          <h2
            id="redistribution-estimates-title"
            className="text-xl font-black text-[var(--foreground)]"
          >
            {copy.estimatesTitle}
          </h2>
        </div>
        <p className="max-w-4xl text-sm leading-relaxed text-[var(--foreground)]">
          {copy.estimatesBody}
        </p>
        <ul className="grid gap-2 text-xs leading-relaxed text-[var(--muted)] md:grid-cols-2">
          {copy.estimatesBullets.map((bullet) => (
            <li key={bullet} className="ui-surface-block">
              {bullet}
            </li>
          ))}
        </ul>
      </section>

      <section className="ui-section-card" aria-labelledby="redistribution-groups-title">
        <div className="max-w-4xl">
          <h2
            id="redistribution-groups-title"
            className="text-xl font-black text-[var(--foreground)]"
          >
            {copy.classificationTitle}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
            {copy.classificationIntro}
          </p>
        </div>

        <ol className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {copy.groups.map((group) => (
            <li key={group.code} className="ui-surface-block">
              <div className="flex items-center gap-2">
                <span className="ui-chip">{group.code}</span>
                <h3 className="text-sm font-semibold text-[var(--foreground)]">
                  {group.title}
                </h3>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
                {group.description}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="ui-section-card" aria-labelledby="redistribution-data-title">
        <div className="max-w-4xl">
          <h2
            id="redistribution-data-title"
            className="text-xl font-black text-[var(--foreground)]"
          >
            {copy.dataNoteTitle}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
            {copy.dataNoteBody}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <TrackedLink
            href={localizePath(appRoutes.methodology(), locale)}
            navigationEvent={{
              source: 'redistribucion_page_data',
              destination: 'methodology',
              sourceRole: 'hub',
              destinationRole: 'utility',
              transitionKind: 'within_public',
            }}
            className="ui-inline-action"
          >
            {copy.dataNoteMethodology}
          </TrackedLink>
          <TrackedLink
            href={localizePath(appRoutes.status(), locale)}
            navigationEvent={{
              source: 'redistribucion_page_data',
              destination: 'status',
              sourceRole: 'hub',
              destinationRole: 'utility',
              transitionKind: 'within_public',
            }}
            className="ui-inline-action"
          >
            {copy.dataNoteStatus}
          </TrackedLink>
        </div>
      </section>
    </>
  );
}
