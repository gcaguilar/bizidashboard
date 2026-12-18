'use client';

import { useMemo, useState } from 'react';
import { appRoutes } from '@/lib/routes';
import { getBrandName, getCityName, getSiteUrl, getSystemName, getWrappedYear } from '@/lib/site';
import {
  formatCompact,
  formatDayLabel,
  formatDeltaCopy,
  formatNumber,
  formatPercent,
} from '@/lib/wrapped/format';
import {
  getWrappedMethodNote,
  WRAPPED_PLAIN_NOTE,
  WRAPPED_SAMPLE_NOTE,
  type WrappedChartData,
  type WrappedCoverage,
  type WrappedPayload,
  type WrappedStats,
} from '@/lib/wrapped/types';
import { BikeIllustration, CityGridIllustration } from './illustrations';
import { HourChart, MonthlyChart, Sparkline, WeekdayChart } from './charts';
import { copyWrappedLink, downloadWrappedCard, shareWrappedCard, type ShareResult } from './share';

type ScreenProps = { payload: WrappedPayload };
type StatsProps = { stats: WrappedStats; chartData?: WrappedChartData };

function siteHost(): string {
  try {
    return new URL(getSiteUrl()).host;
  } catch {
    return getSiteUrl().replace(/^https?:\/\//i, '').replace(/\/+$/u, '');
  }
}

export function CoverScreen({ payload, onStart }: ScreenProps & { onStart?: () => void }) {
  const { coverage, year } = payload;
  const brandName = getBrandName();
  const cityName = getCityName();
  const systemName = getSystemName();
  const range = coverage.firstDate && coverage.lastDate
    ? `Del ${formatDayLabel(coverage.firstDate)} al ${formatDayLabel(coverage.lastDate)}`
    : `Serie histórica de ${systemName} ${cityName}`;

  return (
    <>
      <div className="wz-copy">
        <p className="wz-kicker">Navidad {year} · {brandName}</p>
        <h1 className="wz-title wz-cover-title">
          <span>{systemName}</span>
          <span>WRAPPED</span>
          <span>{year}</span>
        </h1>
        <p className="wz-lead">{cityName}, este año tampoco has parado.</p>
      </div>
      <div className="wz-body">
        <div className="wz-spacer" />
        <BikeIllustration />
        <div className="wz-spacer" />
        <button type="button" className="wz-cta" onClick={onStart}>
          Revivir nuestro {year} <span aria-hidden="true">→</span>
        </button>
        <p className="wz-note">
          {range} · {coverage.daysWithData} días con datos · {coverage.activeStations} estaciones.
          Un repaso de toda la ciudad, no de tu uso personal.
        </p>
        {payload.isSample ? <p className="wz-note"><strong>{WRAPPED_SAMPLE_NOTE}</strong></p> : null}
      </div>
    </>
  );
}

export function TotalScreen({ stats, coverage }: StatsProps & { coverage?: WrappedCoverage }) {
  const cityName = getCityName();
  const year = getWrappedYear();
  return (
    <>
      <div className="wz-copy">
        <p className="wz-kicker">El año en cifras</p>
        <h2 className="wz-title">{cityName} ha decidido que las piernas eran opcionales.</h2>
      </div>
      <div className="wz-body">
        <p className="wz-hero-number">{formatCompact(stats.totalDemand)}</p>
        <p className="wz-subnumber">
          {formatNumber(stats.totalDemand)} movimientos en las estaciones <small>durante {year}</small>
        </p>
        <div className="wz-spacer" />
        <div className="wz-stat-row">
          <div className="wz-stat-tile">
            <b>{formatNumber(stats.daysWithData)}</b>
            <span>días con datos analizados</span>
          </div>
          <div className="wz-stat-tile">
            <b>{formatNumber(stats.averageDailyDemand)}</b>
            <span>movimientos al día</span>
          </div>
        </div>
        <p className="wz-note">
          <strong>¿Qué es un movimiento?</strong> {WRAPPED_PLAIN_NOTE}
          {coverage?.firstDate && coverage.lastDate
            ? ` Serie disponible del ${formatDayLabel(coverage.firstDate)} al ${formatDayLabel(coverage.lastDate)}.`
            : ''}
        </p>
      </div>
    </>
  );
}

export function PeakDayScreen({ stats, chartData }: StatsProps) {
  const peak = stats.peakDay;
  const cityName = getCityName();
  if (!peak) return <FallbackScreen message="Todavía no hay un día récord con datos suficientes." />;

  const values = (chartData?.daily ?? []).map((row) => row.demand);
  const highlightIndex = values.indexOf(Math.max(...values, 0));
  const chartValues = values.length > 1 ? values : [peak.average, peak.demand * 0.82, peak.demand];
  const chartPeakIndex = chartValues.length === values.length ? highlightIndex : 2;
  return (
    <>
      <div className="wz-copy">
        <p className="wz-kicker">El día legendario</p>
        <h2 className="wz-title">
          El <em>{peak.label}</em> {cityName} tenía cosas que hacer. Y decidió hacerlas sobre ruedas.
        </h2>
      </div>
      <div className="wz-body">
        <p className="wz-hero-number wz-hero-number--red" style={{ fontSize: 'clamp(3.6rem, 17vw, 6rem)' }}>
          {formatNumber(peak.demand)}
        </p>
        <p className="wz-lead">
          Movimientos en un solo día: <strong>{formatPercent(peak.ratio - 1)} por encima</strong> de la media diaria ({formatNumber(peak.average)}).
        </p>
        <div className="wz-spacer" />
        <Sparkline
          values={chartValues}
          highlightIndex={chartPeakIndex}
          label={`Actividad del día ${peak.label}, con ${formatNumber(peak.demand)} movimientos frente a una media de ${formatNumber(peak.average)}`}
        />
        <p className="wz-note">El pico se detecta sobre la serie diaria; no implica un evento concreto.</p>
      </div>
    </>
  );
}

export function PeakHourScreen({ stats, chartData }: StatsProps) {
  const peak = stats.peakHour;
  const cityName = getCityName();
  const year = getWrappedYear();
  if (!peak) return <FallbackScreen message="Todavía no hay una hora punta con datos suficientes." />;

  const hours = chartData?.hourly?.length
    ? chartData.hourly
    : Array.from({ length: 24 }, (_, hour) => ({ hour, demandPerDay: 0, activeDays: 0 }));

  return (
    <>
      <div className="wz-copy">
        <p className="wz-kicker">{cityName} madruga (o no)</p>
        <h2 className="wz-title">Tu ciudad tiene una hora favorita para huir de casa.</h2>
      </div>
      <div className="wz-body">
        <p className="wz-hero-number wz-hero-number--red wz-hour-value">{peak.label}</p>
        <p className="wz-lead">
          A esa hora la red registró <strong>{formatNumber(peak.demandPerDay)} movimientos al día</strong>, un {formatPercent(peak.ratio - 1)} por encima de la media de las 24 franjas.
        </p>
        <div className="wz-spacer" />
        <HourChart
          hours={hours}
          peakHour={peak.hour}
          label={`Perfil horario de ${year}. Hora punta: ${peak.label}`}
        />
        <p className="wz-note">Franjas en hora de {cityName}. Actividad estimada, no viajes contados.</p>
      </div>
    </>
  );
}

export function TopStationScreen({ stats }: StatsProps) {
  const top = stats.topStation;
  const cityName = getCityName();
  if (!top) return <FallbackScreen message="Todavía no hay estaciones con datos suficientes." />;

  return (
    <>
      <div className="wz-copy">
        <p className="wz-kicker">El barrio protagonista</p>
        <h2 className="wz-title">Este lugar ha sido prácticamente una segunda casa.</h2>
      </div>
      <div className="wz-body">
        <p className="wz-station-name">{top.name.replace(/^\d+-\s*/, '')}</p>
        <p className="wz-subnumber">
          {formatNumber(top.demand)} movimientos <small>· {top.ratio.toFixed(1)} veces la media de una estación</small>
        </p>
        <div className="wz-map" aria-hidden="true">
          <CityGridIllustration />
          <span className="wz-pin" />
          <span className="wz-map-label">{cityName} · estación con más actividad</span>
        </div>
        <div className="wz-spacer" />
        {stats.stationsRanking.length > 1 ? (
          <div className="wz-rank">
            {stats.stationsRanking.slice(1, 4).map((station, index) => (
              <div className="wz-rank-item" key={station.id}>
                <b>{index + 2}</b>
                <span className="wz-rank-track">
                  <i style={{ transform: `scaleX(${Math.min(1, station.demand / top.demand)})` }} />
                </span>
                <span>{station.name.replace(/^\d+-\s*/, '').slice(0, 26)}</span>
              </div>
            ))}
          </div>
        ) : null}
        <p className="wz-note">Ranking por cuánto cambia la disponibilidad de cada estación, no por viajes oficiales.</p>
      </div>
    </>
  );
}

export function WeekdayScreen({ stats }: StatsProps) {
  const top = [...stats.weekdays].sort((a, b) => b.demandPerDay - a.demandPerDay)[0];
  const cityName = getCityName();
  return (
    <>
      <div className="wz-copy">
        <p className="wz-kicker">El ritmo de {cityName}</p>
        <h2 className="wz-title">Los lunes también se puede ser feliz. Estadísticamente, al menos.</h2>
      </div>
      <div className="wz-body">
        <p className="wz-lead">
          {top ? (
            <>
              El <strong>{top.label.toLowerCase()}</strong> fue el día más movido, con {formatNumber(top.demandPerDay)} movimientos de media por día.
            </>
          ) : (
            'Cada día tiene su propia manera de mover la ciudad.'
          )}
        </p>
        <div className="wz-spacer" />
        <WeekdayChart
          weekdays={stats.weekdays}
          label={`Actividad media por día de la semana. Laborables: ${formatNumber(stats.weekdayPerDay)} al día. Fin de semana: ${formatNumber(stats.weekendPerDay)} al día.`}
        />
        <div className="wz-stat-row">
          <div className="wz-stat-tile">
            <b>{formatNumber(stats.weekdayPerDay)}</b>
            <span>lunes a viernes · media diaria</span>
          </div>
          <div className="wz-stat-tile">
            <b>{formatNumber(stats.weekendPerDay)}</b>
            <span>sábado y domingo · media diaria</span>
          </div>
        </div>
        <p className="wz-note">
          {stats.weekdayRatio > 0
            ? `Los laborables registraron ${formatDeltaCopy(stats.weekdayRatio - 1)} actividad diaria que el fin de semana.`
            : 'Comparativa no disponible todavía.'}
        </p>
      </div>
    </>
  );
}

export function SurpriseScreen({ stats }: StatsProps) {
  const surprise = stats.surprise;
  if (!surprise) return <FallbackScreen message="Todavía no hay una comparación sorprendente con datos suficientes." />;

  return (
    <>
      <div className="wz-copy">
        <p className="wz-kicker">El momento más inesperado</p>
        <h2 className="wz-title">{surprise.headline}</h2>
      </div>
      <div className="wz-body">
        <p className="wz-hero-number wz-hero-number--red" style={{ fontSize: 'clamp(4rem, 19vw, 7rem)' }}>
          {surprise.valueLabel}
        </p>
        <div className="wz-spacer" />
        <p className="wz-lead">{surprise.detail}</p>
        <p className="wz-note">
          Se comparan meses con cobertura completa y se normaliza por días con datos. {getWrappedMethodNote()}
        </p>
      </div>
    </>
  );
}

export function MovementScreen({ stats }: StatsProps) {
  const peak = stats.peakMonth;
  const calm = stats.calmMonth;
  const cityName = getCityName();
  const year = getWrappedYear();
  return (
    <>
      <div className="wz-copy">
        <p className="wz-kicker">{cityName} en movimiento</p>
        <h2 className="wz-title">Hay meses que pedalean solos.</h2>
      </div>
      <div className="wz-body">
        {peak ? (
          <p className="wz-lead">
            <strong>{peak.label}</strong> marcó el ritmo con {formatNumber(peak.demandPerDay)} movimientos al día
            {calm && calm.key !== peak.key
              ? `, ${formatDeltaCopy(peak.demandPerDay / Math.max(1, calm.demandPerDay) - 1)} que en ${calm.label.toLowerCase()}.`
              : '.'}
          </p>
        ) : (
          <p className="wz-lead">La ciudad ha seguido moviéndose mes a mes.</p>
        )}
        <div className="wz-spacer" />
        <MonthlyChart
          months={stats.months}
          label={`Actividad media diaria por mes en ${year}. Los meses parciales aparecen con trazo discontinuo.`}
        />
        <p className="wz-note">
          <strong>Con pies en la tierra:</strong> no atribuimos cada movimiento a un coche menos ni calculamos CO₂ evitado. Esto es actividad estimada, no impacto ambiental medido. Meses con trazo discontinuo tienen cobertura parcial.
        </p>
      </div>
    </>
  );
}

export function ClosingScreen({ payload }: ScreenProps) {
  const link = useMemo(() => `${getSiteUrl()}${appRoutes.wrapped()}`, []);
  const brandName = getBrandName();
  const cityName = getCityName();
  const year = payload.year;
  const host = siteHost();
  const shareTitle = `${brandName} Wrapped ${year}`;
  const shareText = `${shareTitle}: ${cityName}, este año tampoco has parado.`;
  const [status, setStatus] = useState<string>('');
  const [busy, setBusy] = useState(false);

  async function handleShare() {
    setBusy(true);
    setStatus('Preparando la tarjeta…');
    const result: ShareResult = await shareWrappedCard(payload, link, shareTitle, shareText);

    if (result === 'shared-image' || result === 'shared-link') {
      setBusy(false);
      setStatus(result === 'shared-image' ? '¡Wrapped compartido!' : 'Enlace compartido.');
      return;
    }

    if (result === 'cancelled') {
      setBusy(false);
      setStatus('Compartir cancelado.');
      return;
    }

    // Sin Web Share API (habitual en escritorio) el botón debe hacer algo
    // visible: descargamos la tarjeta y copiamos el enlace.
    const [downloaded, copied] = await Promise.all([
      downloadWrappedCard(payload),
      copyWrappedLink(link),
    ]);
    setBusy(false);

    if (downloaded && copied) {
      setStatus('Imagen descargada y enlace copiado. Compártelo donde quieras.');
    } else if (downloaded) {
      setStatus('Imagen descargada. Copia el enlace para acompañarla.');
    } else if (copied) {
      setStatus('Enlace copiado. Descarga la imagen si quieres acompañarlo.');
    } else {
      setStatus('Tu navegador no permite compartir. Usa los botones de abajo.');
    }
  }

  async function handleDownload() {
    setBusy(true);
    const ok = await downloadWrappedCard(payload);
    setBusy(false);
    setStatus(ok ? 'Imagen descargada.' : 'No se pudo generar la imagen.');
  }

  async function handleCopy() {
    const ok = await copyWrappedLink(link);
    setStatus(ok ? 'Enlace copiado.' : 'No se pudo copiar el enlace.');
  }

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${shareText} ${link}`)}`;

  return (
    <>
      <div className="wz-copy">
        <p className="wz-kicker">El cierre</p>
        <h2 className="wz-title">Y {cityName} ha seguido moviéndose.</h2>
        <p className="wz-lead">{year} ha sido un año de pedales, prisas, recados, cafés y alguna que otra cuesta.</p>
      </div>
      <div className="wz-body">
        <div className="wz-spacer" />
        <p className="wz-closing-year">Nos vemos en {year + 1}.</p>
        <div className="wz-share">
          <button type="button" className="wz-cta" onClick={handleShare} disabled={busy}>
            Compartir el Wrapped <span aria-hidden="true">↗</span>
          </button>
          <button type="button" className="wz-cta wz-cta--ghost" onClick={handleDownload} disabled={busy}>
            Descargar imagen
          </button>
          <button type="button" className="wz-cta wz-cta--ghost" onClick={handleCopy}>
            Copiar enlace
          </button>
          <a className="wz-cta wz-cta--ghost" href={whatsappHref} target="_blank" rel="noopener noreferrer">
            Compartir en WhatsApp
          </a>
        </div>
        <p className="wz-share-status" role="status" aria-live="polite">{status}</p>
        <p className="wz-note">{getWrappedMethodNote()} Hecho con cariño en {host}.</p>
      </div>
    </>
  );
}

function FallbackScreen({ message }: { message: string }) {
  const brandName = getBrandName();
  const year = getWrappedYear();
  return (
    <div className="wz-copy">
      <p className="wz-kicker">{brandName} Wrapped {year}</p>
      <h2 className="wz-title">Esta historia todavía se está escribiendo.</h2>
      <p className="wz-lead">{message}</p>
    </div>
  );
}

export function UnavailableScreen() {
  const brandName = getBrandName();
  const cityName = getCityName();
  const systemName = getSystemName();
  const year = getWrappedYear();
  const host = siteHost();
  return (
    <div className="wz-empty">
      <p className="wz-kicker">{brandName} Wrapped {year}</p>
      <h2 className="wz-title">Aquí no hay cifras inventadas.</h2>
      <p className="wz-lead">
        Ahora mismo no hay datos disponibles para contar el {year} de {systemName} en {cityName}. Prefieren esperar a tener la historia verdadera.
      </p>
      <div className="wz-spacer" />
      <a className="wz-cta wz-cta--ghost" href={appRoutes.home()}>
        Volver a {host}
      </a>
      <p className="wz-note">La experiencia se sirve solo con datos reales del observatorio.</p>
    </div>
  );
}
