'use client';

import { useMemo, useState } from 'react';
import { TrackedLink } from '@/app/_components/TrackedLink';
import {
  formatCityEventDate,
  formatCityEventDateRange,
  getCityEventPath,
  groupCityEventsByCategory,
  type CityEvent,
  type CityEventCategory,
} from '@/lib/city-events';
import type { Locale } from '@/lib/i18n/locales';
import {
  getEventCategoryLabel,
  getEventHolidayScopeLabel,
  getEventStatusLabel,
  type EventTranslator,
} from '@/lib/i18n/events';
import {
  buildEventCalendarMonths,
  filterCityEventsByCategory,
  getCalendarWeekdayLabels,
  getEventTemporalState,
  type CalendarMonth,
} from './event-view-model';
import { EventSourceLink } from './EventSourceLink';

type CategoryFilter = CityEventCategory | 'all';
type YearView = 'calendar' | 'chronology';

function temporalLabel(
  event: CityEvent,
  generatedAt: string,
  locale: Locale,
  t: EventTranslator,
): string {
  const state = getEventTemporalState(event, generatedAt);
  if (state === 'future') return t('event.year.temporal.future');
  if (state === 'ongoing') return t('event.year.temporal.ongoing');
  return getEventStatusLabel(state === 'cancelled' ? 'cancelled' : 'completed', locale);
}

function EventYearCard({
  event,
  generatedAt,
  locale,
  t,
}: {
  event: CityEvent;
  generatedAt: string;
  locale: Locale;
  t: EventTranslator;
}) {
  const temporal = getEventTemporalState(event, generatedAt);
  return (
    <article className="ui-surface-block flex h-full flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
        <span className="font-bold uppercase tracking-[0.08em]">
          {formatCityEventDateRange(event, locale)}
        </span>
        <span className="ui-chip">{getEventCategoryLabel(event.category, locale)}</span>
      </div>
      <h3 className="text-base font-black leading-snug text-[var(--foreground)]">
        {event.title}
      </h3>
      <p className="text-sm leading-6 text-[var(--muted)]">{event.summary}</p>
      <div className="flex flex-wrap items-center gap-2">
        <span className="ui-chip">
          {event.isPublicHoliday
            ? t('event.year.card.holiday')
            : t('event.year.card.event')}
        </span>
        <span
          className="ui-chip"
          data-state={temporal === 'cancelled' ? 'error' : undefined}
        >
          {temporalLabel(event, generatedAt, locale, t)}
        </span>
        {event.verification === 'pending' ? (
          <span className="ui-chip" data-state="warning">
            {t('event.year.card.pending')}
          </span>
        ) : (
          <span className="ui-chip" data-state="success">
            {t('event.year.card.verified')}
          </span>
        )}
        {event.holidayScope ? (
          <span className="ui-chip">
            {getEventHolidayScopeLabel(event.holidayScope, locale)}
          </span>
        ) : null}
      </div>
      <div className="mt-auto space-y-1 border-t border-[var(--border)] pt-2 text-xs leading-5 text-[var(--muted)]">
        <p>
          <span className="font-semibold text-[var(--foreground)]">
            {t('event.year.card.source')}:
          </span>{' '}
          <EventSourceLink
            source={event.source}
            sourceKey={`${event.year}-${event.slug}`}
            surface="events_year"
          />
        </p>
        {event.sourceVerifiedAt ? (
          <p>
            {t('event.year.card.verifiedOn', {
              date: formatCityEventDate(event.sourceVerifiedAt, locale),
            })}
          </p>
        ) : null}
        <div className="pt-1">
          <TrackedLink
            className="ui-inline-action"
            href={getCityEventPath(event.year, event.slug)}
            ctaEvent={{
              source: 'events_year',
              ctaId: 'open_event',
              destination: 'event_detail',
              sourceRole: 'hub',
              destinationRole: 'detail',
              transitionKind: 'within_public',
            }}
          >
            {t('event.year.card.open', { title: event.title })}
          </TrackedLink>
        </div>
      </div>
    </article>
  );
}

function MonthCalendarGrid({
  month,
  weekdays,
  locale,
  t,
}: {
  month: CalendarMonth;
  weekdays: string[];
  locale: Locale;
  t: EventTranslator;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[320px] table-fixed border-collapse text-center text-xs">
        <caption className="sr-only">
          {t('event.year.calendar.caption', { month: month.label })}
        </caption>
        <thead>
          <tr>
            {weekdays.map((weekday, index) => (
              <th
                key={`${weekday}-${index}`}
                scope="col"
                className="pb-1 font-bold uppercase tracking-[0.06em] text-[var(--muted)]"
              >
                {weekday}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {month.weeks.map((week, weekIndex) => (
            <tr key={`${month.month}-week-${weekIndex}`}>
              {week.map((cell, dayIndex) => (
                <td
                  key={`${month.month}-${weekIndex}-${dayIndex}`}
                  className="h-11 border border-[var(--border)] p-1 align-top md:h-14"
                >
                  {cell.dateKey && cell.day !== null ? (
                    <div className="flex h-full flex-col items-center justify-between gap-1">
                      <span
                        className={
                          cell.events.length > 0
                            ? 'font-bold text-[var(--foreground)]'
                            : 'text-[var(--muted)]'
                        }
                      >
                        {cell.day}
                      </span>
                      {cell.events.length > 0 ? (
                        <span className="flex flex-wrap items-center justify-center gap-0.5">
                          <span className="sr-only">
                            {t('event.year.calendar.dayWithEvents', {
                              date: formatCityEventDate(cell.dateKey, locale),
                              events: cell.events.map((event) => event.title).join(', '),
                            })}
                          </span>
                          {cell.events.slice(0, 3).map((event) => (
                            <span
                              key={`${cell.dateKey}-${event.id}`}
                              aria-hidden="true"
                              className={
                                event.isPublicHoliday
                                  ? 'inline-block h-2 w-2 rounded-full bg-[var(--primary)]'
                                  : 'inline-block h-2 w-2 rounded-sm bg-[var(--foreground)]'
                              }
                            />
                          ))}
                          {cell.events.length > 3 ? (
                            <span className="text-[10px] font-bold text-[var(--muted)]">
                              +{cell.events.length - 3}
                            </span>
                          ) : null}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function EventYearExplorer({
  year,
  events,
  generatedAt,
  locale,
  t,
}: {
  year: number;
  events: CityEvent[];
  generatedAt: string;
  locale: Locale;
  t: EventTranslator;
}) {
  const [view, setView] = useState<YearView>('calendar');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const categoryGroups = useMemo(() => groupCityEventsByCategory(events, locale), [events, locale]);
  const filteredEvents = useMemo(
    () => filterCityEventsByCategory(events, category),
    [events, category],
  );
  const calendarMonths = useMemo(
    () => buildEventCalendarMonths(year, filteredEvents, locale),
    [year, filteredEvents, locale],
  );
  const weekdays = useMemo(() => getCalendarWeekdayLabels(locale), [locale]);
  const chronology = useMemo(
    () =>
      [...filteredEvents].sort(
        (left, right) =>
          left.from.localeCompare(right.from) ||
          left.to.localeCompare(right.to) ||
          left.title.localeCompare(right.title),
      ),
    [filteredEvents],
  );

  return (
    <div className="space-y-4">
      <section
        className="ui-section-card space-y-4"
        aria-labelledby={`events-explorer-${year}`}
      >
        <h2
          id={`events-explorer-${year}`}
          className="text-xl font-black text-[var(--foreground)]"
        >
          {t('event.year.explorer.title', { year })}
        </h2>
        <div className="flex flex-wrap items-start gap-4">
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--muted)]">
              {t('event.year.view.label')}
            </p>
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label={t('event.year.view.label')}
            >
              {(['calendar', 'chronology'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  className={`ui-inline-action ${
                    view === option
                      ? 'border-[var(--primary)] text-[var(--primary-strong)]'
                      : ''
                  }`}
                  aria-pressed={view === option}
                  onClick={() => setView(option)}
                >
                  {t(
                    option === 'calendar'
                      ? 'event.year.view.calendar'
                      : 'event.year.view.chronology',
                  )}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--muted)]">
              {t('event.year.filter.label')}
            </p>
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label={t('event.year.filter.label')}
            >
              <button
                type="button"
                className={`ui-inline-action ${
                  category === 'all'
                    ? 'border-[var(--primary)] text-[var(--primary-strong)]'
                    : ''
                }`}
                aria-pressed={category === 'all'}
                onClick={() => setCategory('all')}
              >
                {t('event.year.filter.all')} ({events.length})
              </button>
              {categoryGroups.map((group) => (
                <button
                  key={group.category}
                  type="button"
                  className={`ui-inline-action ${
                    category === group.category
                      ? 'border-[var(--primary)] text-[var(--primary-strong)]'
                      : ''
                  }`}
                  aria-pressed={category === group.category}
                  onClick={() => setCategory(group.category)}
                >
                  {group.label} ({group.events.length})
                </button>
              ))}
            </div>
          </div>
        </div>
        <div
          className="flex flex-wrap items-center gap-3 text-xs text-[var(--muted)]"
          aria-label={t('event.year.calendar.legend')}
        >
          <span className="ui-legend-item">
            <span
              aria-hidden="true"
              className="inline-block h-2 w-2 rounded-full bg-[var(--primary)]"
            />
            {t('event.year.card.holiday')}
          </span>
          <span className="ui-legend-item">
            <span
              aria-hidden="true"
              className="inline-block h-2 w-2 rounded-sm bg-[var(--foreground)]"
            />
            {t('event.year.card.event')}
          </span>
        </div>
      </section>

      {filteredEvents.length === 0 ? (
        <section className="ui-section-card" role="status">
          <p className="text-sm leading-6 text-[var(--muted)]">
            {t('event.year.filter.empty', { year })}
          </p>
        </section>
      ) : view === 'calendar' ? (
        <div className="space-y-4">
          {calendarMonths.map((month) => (
            <section
              key={month.month}
              className="ui-section-card space-y-4"
              aria-labelledby={`events-month-${month.month}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2
                  id={`events-month-${month.month}`}
                  className="text-xl font-black text-[var(--foreground)]"
                >
                  {month.label}
                </h2>
                <span className="ui-chip">
                  {t('event.index.year.entries', { count: month.events.length })}
                </span>
              </div>
              <MonthCalendarGrid month={month} weekdays={weekdays} locale={locale} t={t} />
              <div className="grid gap-3 md:grid-cols-2">
                {month.events.map((event) => (
                  <EventYearCard
                    key={`${month.month}-${event.id}`}
                    event={event}
                    generatedAt={generatedAt}
                    locale={locale}
                    t={t}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <section
          className="ui-section-card"
          aria-label={t('event.year.chronology.label', { year })}
        >
          <ol className="relative space-y-4 border-l border-[var(--border)] pl-4 md:pl-6">
            {chronology.map((event) => (
              <li key={event.id} className="relative">
                <span
                  aria-hidden="true"
                  className={`absolute -left-[1.34rem] top-5 inline-block h-3 w-3 border-2 border-[var(--card)] md:-left-[1.84rem] ${
                    event.isPublicHoliday
                      ? 'rounded-full bg-[var(--primary)]'
                      : 'rounded-sm bg-[var(--foreground)]'
                  }`}
                />
                <EventYearCard
                  event={event}
                  generatedAt={generatedAt}
                  locale={locale}
                  t={t}
                />
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
