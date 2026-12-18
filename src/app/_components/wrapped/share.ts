import { getBrandName, getCityName, getSiteUrl, getSystemName } from '@/lib/site';
import { formatCompact, formatDayLabel, formatNumber } from '@/lib/wrapped/format';
import type { WrappedPayload } from '@/lib/wrapped/types';
import { getWrappedMethodNote } from '@/lib/wrapped/types';

const WIDTH = 1080;
const HEIGHT = 1350;

function siteHost(): string {
  try {
    return new URL(getSiteUrl()).host;
  } catch {
    return getSiteUrl().replace(/^https?:\/\//i, '').replace(/\/+$/u, '');
  }
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fill();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3
): number {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    } else {
      current = candidate;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);

  lines.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight));
  return y + lines.length * lineHeight;
}

/** Dibuja la tarjeta 4:5 (1080×1350) lista para historias de redes sociales. */
export function renderWrappedCard(payload: WrappedPayload): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D no disponible');

  const { stats, coverage, year } = payload;
  const city = getCityName();
  const system = getSystemName();
  const brand = getBrandName();
  const host = siteHost();

  const background = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  background.addColorStop(0, '#260b18');
  background.addColorStop(0.55, '#0e0710');
  background.addColorStop(1, '#190a12');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  for (const [cx, cy, radius, color] of [
    [920, 120, 420, 'rgba(255,59,77,0.30)'],
    [80, 1180, 380, 'rgba(255,138,91,0.20)'],
    [540, 660, 300, 'rgba(123,227,192,0.08)'],
  ] as const) {
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    glow.addColorStop(0, color);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(255,245,236,0.66)';
  ctx.font = '700 24px Inter, sans-serif';
  ctx.fillText(host, 72, 86);

  ctx.fillStyle = '#ffd27d';
  ctx.font = '800 25px Inter, sans-serif';
  ctx.fillText(`${brand.toUpperCase()} WRAPPED ${year}`, 72, 150);

  ctx.fillStyle = '#fff5ec';
  ctx.font = '900 62px Inter, sans-serif';
  wrapText(ctx, `${city}, este año`, 72, 244, WIDTH - 144, 70, 2);
  ctx.fillStyle = '#ff8a5b';
  wrapText(ctx, 'tampoco ha parado.', 72, 314, WIDTH - 144, 70, 2);

  ctx.fillStyle = 'rgba(255,245,236,0.78)';
  ctx.font = '600 26px Inter, sans-serif';
  ctx.fillText(`MOVIMIENTOS EN LAS ESTACIONES · ${year}`, 72, 408);

  ctx.fillStyle = '#ff8a5b';
  ctx.font = '900 180px Inter, sans-serif';
  ctx.fillText(formatCompact(stats.totalDemand), 64, 590);

  ctx.fillStyle = 'rgba(255,245,236,0.72)';
  ctx.font = '600 28px Inter, sans-serif';
  ctx.fillText(`${formatNumber(stats.totalDemand)} movimientos`, 72, 638);

  const tiles: Array<{ title: string; value: string }> = [
    { title: 'HORA PICO', value: stats.peakHour?.label ?? '—' },
    { title: 'ESTACIÓN REINA', value: stats.topStation?.name ?? '—' },
    { title: 'DÍA RÉCORD', value: stats.peakDay ? formatDayLabel(stats.peakDay.date) : '—' },
  ];

  tiles.forEach((tile, index) => {
    const x = 72 + index * 320;
    ctx.fillStyle = 'rgba(255,245,236,0.06)';
    roundedRect(ctx, x, 700, 296, 196, 24);
    ctx.strokeStyle = 'rgba(255,245,236,0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, 700, 296, 196, 24);
    ctx.stroke();

    ctx.fillStyle = '#ffd27d';
    ctx.font = '800 22px Inter, sans-serif';
    ctx.fillText(tile.title, x + 24, 744);

    ctx.fillStyle = '#fff5ec';
    ctx.font = '800 34px Inter, sans-serif';
    wrapText(ctx, tile.value.replace(/^\d+-\s*/, ''), x + 24, 820, 248, 42, 3);
  });

  ctx.fillStyle = 'rgba(255,245,236,0.86)';
  ctx.font = '800 34px Inter, sans-serif';
  const monthText = coverage.firstDate && coverage.lastDate
    ? `${coverage.daysWithData} días con datos · ${coverage.activeStations} estaciones`
    : `Datos del observatorio de ${system} ${city}`;
  wrapText(ctx, monthText, 72, 1010, WIDTH - 144, 44, 2);

  ctx.fillStyle = 'rgba(255,245,236,0.54)';
  ctx.font = '500 22px Inter, sans-serif';
  wrapText(ctx, getWrappedMethodNote(), 72, 1130, WIDTH - 144, 32, 4);

  ctx.fillStyle = '#ff8a5b';
  ctx.font = '800 24px Inter, sans-serif';
  ctx.fillText(`${host}/wrapped`, 72, 1270);

  return canvas;
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

export function downloadWrappedCard(payload: WrappedPayload): Promise<boolean> {
  const canvas = renderWrappedCard(payload);
  return toBlob(canvas).then((blob) => {
    if (!blob) return false;
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `wrapped-${payload.year}.png`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    return true;
  });
}

export type ShareResult = 'shared-image' | 'shared-link' | 'cancelled' | 'unsupported';

/** Web Share API con imagen cuando el navegador lo permite; si no, enlace. */
export async function shareWrappedCard(
  payload: WrappedPayload,
  link: string,
  title: string,
  text: string
): Promise<ShareResult> {
  if (typeof navigator === 'undefined') return 'unsupported';

  if (typeof navigator.canShare === 'function' && typeof navigator.share === 'function') {
    try {
      const blob = await toBlob(renderWrappedCard(payload));
      if (blob) {
        const file = new File([blob], `wrapped-${payload.year}.png`, { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title, text });
          return 'shared-image';
        }
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
      // Si falla el archivo, se intenta compartir solo el enlace.
    }

    try {
      await navigator.share({ title, text, url: link });
      return 'shared-link';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    }
  }

  return 'unsupported';
}

export async function copyWrappedLink(link: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(link);
    return true;
  } catch {
    return false;
  }
}
