'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode, TouchEvent } from 'react';

import { getBrandName, getCityName, getSiteUrl, getSystemName } from '@/lib/site';
import type { WrappedPayload } from '@/lib/wrapped/types';
import { Confetti } from './illustrations';
import {
  ClosingScreen,
  CoverScreen,
  MovementScreen,
  PeakDayScreen,
  PeakHourScreen,
  SurpriseScreen,
  TopStationScreen,
  TotalScreen,
  UnavailableScreen,
  WeekdayScreen,
} from './screens';

type Slide = {
  id: string;
  label: string;
  className: string;
  content: ReactNode;
};

/** Debe coincidir con la animación `wz-progress-fill` de wrapped.css. */
const AUTOPLAY_MS = 6000;

export function WrappedExperience({ payload }: { payload: WrappedPayload }) {
  const brandName = getBrandName();
  const cityName = getCityName();
  const systemName = getSystemName();
  const siteHost = (() => {
    try {
      return new URL(getSiteUrl()).host;
    } catch {
      return getSiteUrl().replace(/^https?:\/\//i, '').replace(/\/+$/u, '');
    }
  })();
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<'forward' | 'back'>('forward');
  const [playing, setPlaying] = useState(true);
  const [pageVisible, setPageVisible] = useState(true);
  const [runId, setRunId] = useState(0);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const goTo = useCallback((target: number, dir: 'forward' | 'back' = 'forward') => {
    setDirection(dir);
    setIndex(Math.max(0, target));
  }, []);

  const slides = useMemo<Slide[]>(() => {
    if (payload.status === 'unavailable') {
      return [{ id: 'sin-datos', label: 'Sin datos', className: 'wz-empty', content: <UnavailableScreen /> }];
    }

    const stats = payload.stats;
    const chartData = payload.chartData;
    const statsProps = { stats, chartData };

    return [
      {
        id: 'portada',
        label: 'Portada',
        className: 'wz-cover',
        content: <CoverScreen payload={payload} onStart={() => goTo(1)} />,
      },
      { id: 'cifras', label: 'El año en cifras', className: '', content: <TotalScreen {...statsProps} coverage={payload.coverage} /> },
      { id: 'dia', label: 'El día legendario', className: '', content: <PeakDayScreen {...statsProps} /> },
      { id: 'hora', label: 'La hora favorita', className: '', content: <PeakHourScreen {...statsProps} /> },
      { id: 'estacion', label: 'El barrio protagonista', className: '', content: <TopStationScreen {...statsProps} /> },
      { id: 'semana', label: `El ritmo de ${cityName}`, className: '', content: <WeekdayScreen {...statsProps} /> },
      { id: 'sorpresa', label: 'El momento inesperado', className: '', content: <SurpriseScreen {...statsProps} /> },
      { id: 'movimiento', label: `${cityName} en movimiento`, className: '', content: <MovementScreen {...statsProps} /> },
      { id: 'cierre', label: 'El cierre y cómo compartir', className: 'wz-closing', content: <ClosingScreen payload={payload} /> },
    ];
  }, [payload, goTo, cityName]);

  const total = slides.length;
  const safeIndex = Math.min(index, total - 1);
  const next = useCallback(() => setIndex((current) => Math.min(current + 1, total - 1)), [total]);
  const previous = useCallback(() => setIndex((current) => Math.max(current - 1, 0)), []);

  useEffect(() => {
    document.body.dataset.wrapped = 'true';
    return () => {
      delete document.body.dataset.wrapped;
    };
  }, []);

  useEffect(() => {
    function onVisibilityChange() {
      setPageVisible(!document.hidden);
    }
    onVisibilityChange();
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  // Con movimiento reducido no arrancamos el avance automático.
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      if (query.matches) setPlaying(false);
    };
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!playing || !pageVisible || safeIndex >= total - 1) return;
    const timer = window.setTimeout(() => {
      setDirection('forward');
      next();
    }, AUTOPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [playing, pageVisible, safeIndex, total, next]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;

      const target = event.target;
      if (target instanceof HTMLElement) {
        if (target.isContentEditable) return;
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
        // Espacio debe activar el botón enfocado; las flechas siguen navegando
        // aunque el foco esté en un botón (p. ej. tras pulsar una flecha lateral).
        if (event.key === ' ' && ['BUTTON', 'A'].includes(target.tagName)) return;
      }

      if (event.key === 'ArrowRight' || event.key === 'PageDown' || event.key === ' ') {
        event.preventDefault();
        setDirection('forward');
        next();
      } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault();
        setDirection('back');
        previous();
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [next, previous]);

  function togglePlaying() {
    if (!playing) setRunId((current) => current + 1);
    setPlaying((current) => !current);
  }

  function onTouchStart(event: TouchEvent) {
    const touch = event.touches[0];
    if (touch) touchStart.current = { x: touch.clientX, y: touch.clientY };
  }

  function onTouchEnd(event: TouchEvent) {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const touch = event.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
    if (dx < 0) {
      setDirection('forward');
      next();
    } else {
      setDirection('back');
      previous();
    }
  }

  return (
    <div
      className="wz-root"
      role="region"
      aria-roledescription="historia"
      aria-label={`${brandName} Wrapped ${payload.year}`}
    >
      <div
        className="wz-stage"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        <div className="wz-confetti-wrap" aria-hidden="true">
          <Confetti />
          <span className="wz-glow wz-glow--a" />
          <span className="wz-glow wz-glow--b" />
        </div>

        <div className="wz-topbar">
          <div className="wz-brand">
            <span><strong>{siteHost}</strong></span>
            <span>
              {payload.isSample ? <span className="wz-sample">Datos de ejemplo</span> : `${systemName} ${cityName}`}
            </span>
          </div>
          <div className="wz-progress" data-playing={playing && pageVisible} aria-hidden="true">
            {slides.map((slide, slideIndex) => {
              const isActive = slideIndex === safeIndex;
              return (
                <span
                  key={`${slide.id}-${isActive ? `${runId}-${pageVisible}` : 'idle'}`}
                  data-done={slideIndex < safeIndex}
                  data-active={isActive}
                />
              );
            })}
          </div>
        </div>

        {slides.map((slide, slideIndex) => (
          <section
            key={slide.id}
            className={`wz-slide ${slide.className}`}
            data-active={slideIndex === safeIndex}
            data-direction={slideIndex === safeIndex ? direction : undefined}
            role="group"
            aria-roledescription="diapositiva"
            aria-label={`${slideIndex + 1} de ${total}: ${slide.label}`}
            aria-hidden={slideIndex !== safeIndex}
          >
            {slide.content}
          </section>
        ))}

        {safeIndex > 0 && safeIndex < total - 1 ? (
          <button
            type="button"
            className="wz-nav wz-nav--prev"
            onClick={() => { setDirection('back'); previous(); }}
            aria-label="Diapositiva anterior"
          />
        ) : null}
        {safeIndex < total - 1 ? (
          <button
            type="button"
            className="wz-nav wz-nav--next"
            onClick={() => { setDirection('forward'); next(); }}
            aria-label="Diapositiva siguiente"
          />
        ) : null}

        <div className="wz-bottom">
          <span className="wz-hint">
            {safeIndex === total - 1 ? 'Fin de la historia' : 'Toca o desliza'} <b aria-hidden="true">→</b>
          </span>
          <div className="wz-bottom-actions">
            <span>
              {String(safeIndex + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
            </span>
            {safeIndex < total - 1 ? (
              <button
                type="button"
                className="wz-icon-btn wz-play"
                onClick={togglePlaying}
                aria-label={playing ? 'Pausar el avance automático' : 'Reanudar el avance automático'}
              >
                <span aria-hidden="true">{playing ? '❙❙' : '▶'}</span>
              </button>
            ) : null}
            <button
              type="button"
              className="wz-icon-btn"
              onClick={() => { setDirection('back'); previous(); }}
              disabled={safeIndex === 0}
              aria-label="Volver atrás"
            >
              ←
            </button>
          </div>
        </div>

        <span className="sr-only" aria-live="polite">
          Diapositiva {safeIndex + 1} de {total}: {slides[safeIndex]?.label}
        </span>
      </div>
    </div>
  );
}
