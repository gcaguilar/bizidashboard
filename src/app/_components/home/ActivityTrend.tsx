'use client';

import { Component, Suspense, lazy, useEffect, useRef, useState, type ErrorInfo, type ReactNode } from 'react';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { formatActivityTrendMessage } from '@/lib/activity-trend-copy';
import { useT } from '@/lib/i18n/use-locale';
import { useInstanceConfig } from '@/lib/instance-context';
import { appRoutes } from '@/lib/routes';
import { captureExceptionWithContext } from '@/lib/sentry-reporting';

// El contenido (consulta, controles y gráfico) se descarga solo cuando la
// sección se acerca al viewport; así no compite con el hero de la portada.
const ActivityTrendContent = lazy(() =>
  import('./ActivityTrendContent').then((module) => ({
    default: module.ActivityTrendContent,
  })),
);

class ActivityTrendErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    captureExceptionWithContext(error, {
      area: 'home.activity_trend',
      operation: 'render',
      extra: { componentStack: info.componentStack },
    });
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

function ActivityTrendLoading({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      className="mt-4 flex h-56 flex-col items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-6 text-center text-sm text-[var(--muted)]"
    >
      <span className="inline-flex h-10 w-full max-w-[280px] animate-pulse items-end justify-center gap-1" aria-hidden="true">
        {[38, 62, 48, 80, 56, 92, 68].map((height, index) => (
          <span
            key={index}
            className="w-5 rounded-t-md bg-[var(--border)]"
            style={{ height: `${height}%` }}
          />
        ))}
      </span>
      <span>{label}</span>
    </div>
  );
}

function ActivityTrendUnavailable() {
  const { locale } = useT();
  const copy = (key: Parameters<typeof formatActivityTrendMessage>[1]) =>
    formatActivityTrendMessage(locale, key);

  return (
    <section
      className="ui-section-card"
      role="alert"
      aria-labelledby="home-activity-trend-title"
      data-section="home-activity-trend"
    >
      <p className="stat-label">{copy('activityTrend.kicker')}</p>
      <h2 id="home-activity-trend-title" className="mt-1 text-xl font-black text-[var(--foreground)]">
        {copy('activityTrend.title')}
      </h2>
      <p className="mt-2 text-sm font-semibold text-[var(--foreground)]">
        {copy('activityTrend.error.title')}
      </p>
      <p className="mt-1 text-sm text-[var(--muted)]">
        {copy('activityTrend.error.description')}
      </p>
      <div className="mt-3">
        <TrackedLink
          href={appRoutes.statsEvolucion()}
          ctaEvent={{
            source: 'home_activity_trend',
            ctaId: 'open_evolution',
            destination: 'stats_evolution',
            sourceRole: 'home',
            destinationRole: 'hub',
            transitionKind: 'within_public',
          }}
          className="ui-inline-action"
        >
          {copy('activityTrend.link.evolution')}
        </TrackedLink>
      </div>
    </section>
  );
}

export function ActivityTrend() {
  const { locale } = useT();
  const instance = useInstanceConfig();
  const [isVisible, setIsVisible] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);
  const loadingLabel = formatActivityTrendMessage(locale, 'activityTrend.loading');

  useEffect(() => {
    if (isVisible) {
      return;
    }

    const node = sectionRef.current;
    if (!node) {
      return;
    }

    if (typeof IntersectionObserver === 'undefined') {
      // Entornos sin IntersectionObserver (tests o navegadores antiguos).
      const timer = setTimeout(() => setIsVisible(true), 0);
      return () => clearTimeout(timer);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px' },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [isVisible]);

  return (
    <ActivityTrendErrorBoundary fallback={<ActivityTrendUnavailable />}>
      <section
        ref={sectionRef}
        className="ui-section-card"
        aria-labelledby="home-activity-trend-title"
        data-section="home-activity-trend"
      >
        <p className="stat-label">{formatActivityTrendMessage(locale, 'activityTrend.kicker')}</p>
        <h2 id="home-activity-trend-title" className="mt-1 text-xl font-black text-[var(--foreground)]">
          {formatActivityTrendMessage(locale, 'activityTrend.title')}
        </h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          {formatActivityTrendMessage(locale, 'activityTrend.subtitle', {
            system: instance.systemName,
            city: instance.cityName,
          })}
        </p>

        {isVisible ? (
          <Suspense fallback={<ActivityTrendLoading label={loadingLabel} />}>
            <ActivityTrendContent />
          </Suspense>
        ) : (
          <ActivityTrendLoading label={loadingLabel} />
        )}
      </section>
    </ActivityTrendErrorBoundary>
  );
}
