import { PUBLICATION_PALETTE as printColors } from '@/lib/chart-palette';
import { useRef, useState } from 'react';
import { toCsv } from '@/lib/csv';
import { pressAction } from '@/lib/press-events';
import type { PublicationChart } from '@/lib/press-charts';

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  pressAction('press_chart_download');
}

function Chart({
  chart: c,
  source,
}: {
  chart: PublicationChart;
  source: string;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const [failed, setFailed] = useState(false);
  const height = c.line ? 550 : 218 + 48 * c.points.length;
  const max = Math.max(1, ...c.points.map((p) => p.value));
  const x = (i: number) => 90 + (820 * i) / (c.points.length - 1);
  const y = (v: number) => 420 - (260 * v) / max;
  async function download(format: string) {
    setFailed(false);
    try {
      const name = c.id + '-' + c.period + '.' + format;
      if (format === 'csv')
        return save(
          new Blob(
            [
              '\uFEFF',
              toCsv(
                [
                  'Grupo',
                  c.title + ' (' + c.unit + ')',
                  'Periodo',
                  'Fuente',
                  'Nota',
                ],
                c.points.map((p) => [
                  p.label,
                  p.value,
                  c.period,
                  source,
                  c.note,
                ]),
              ),
            ],
            { type: 'text/csv;charset=utf-8' },
          ),
          name,
        );
      const svg = new Blob(
        [new XMLSerializer().serializeToString(ref.current!)],
        { type: 'image/svg+xml' },
      );
      if (format === 'svg') return save(svg, name);
      const url = URL.createObjectURL(svg);
      try {
        const img = new Image();
        img.src = url;
        await img.decode();
        const canvas = document.createElement('canvas');
        canvas.width = 2000;
        canvas.height = 2 * height;
        canvas.getContext('2d')!.drawImage(img, 0, 0, 2000, 2 * height);
        const png = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve),
        );
        if (!png) throw Error('PNG');
        save(png, name);
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch {
      setFailed(true);
    }
  }
  return (
    <article className="min-w-0 space-y-3">
      <h3 className="text-lg font-bold">{c.title}</h3>
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        width="1000"
        height={height}
        viewBox={'0 0 1000 ' + height}
        className="h-auto w-full rounded-lg"
        role="img"
        aria-label={c.title + ' · ' + c.period}
        fill={printColors.ink}
        fontFamily="sans-serif"
        fontSize="19"
      >
        <rect width="1000" height={height} fill="white" />
        <text x="36" y="52" fontSize="34" fontWeight="bold">
          {c.title}
        </text>
        <text x="36" y="94">
          {c.period} · {c.unit}
        </text>
        {c.line ? (
          <>
            <path d="M75 143V420H945" stroke={printColors.axis} fill="none" />
            <text x="48" y="420">
              0
            </text>
            <polyline
              points={c.points.map((p, i) => x(i) + ',' + y(p.value)).join(' ')}
              fill="none"
              stroke={printColors.series}
              strokeWidth="5"
            />
            {c.points.map((p, i) => (
              <g key={p.label}>
                <circle cx={x(i)} cy={y(p.value)} r="5" fill={printColors.series} />
                <text
                  x={x(i)}
                  y={y(p.value) - 14}
                  textAnchor="middle"
                  fontSize="16"
                >
                  {p.value}
                </text>
                <text x={x(i)} y="450" textAnchor="middle" fontSize="16">
                  {p.label}
                </text>
              </g>
            ))}
          </>
        ) : (
          c.points.map((p, i) => (
            <g key={p.label} transform={'translate(36 ' + (126 + 48 * i) + ')'}>
              <text
                y="20"
                fontSize="18"
                textLength={p.label.length > 36 ? 375 : undefined}
                lengthAdjust="spacingAndGlyphs"
              >
                {p.label}
              </text>
              <rect
                x="400"
                width={(430 * p.value) / max}
                height="24"
                rx="4"
                fill={printColors.series}
              />
              <text x="920" y="20" textAnchor="end">
                {p.value}
              </text>
            </g>
          ))
        )}
        <text x="36" y={height - 51}>
          {c.note}
        </text>
        <text
          x="36"
          y={height - 20}
          fontSize="16"
          textLength={source.length > 96 ? 920 : undefined}
          lengthAdjust="spacingAndGlyphs"
        >
          {source}
        </text>
      </svg>
      <p className="text-sm">
        {c.period} · {c.unit}
      </p>
      <div className="flex flex-wrap gap-2">
        {['png', 'svg', 'csv'].map((f) => (
          <button
            type="button"
            className="ui-inline-action"
            key={f}
            onClick={() => void download(f)}
            aria-label={c.title + ' ' + f.toUpperCase()}
          >
            {f.toUpperCase()}
          </button>
        ))}
      </div>
      {failed && (
        <p role="alert">
          No se pudo descargar el gráfico. Prueba otro formato.
        </p>
      )}
      <details
        onToggle={(e) => {
          if (e.currentTarget.open) pressAction('press_chart_preview');
        }}
      >
        <summary>Ver cifras</summary>
        <ul>
          {c.points.map((p) => (
            <li key={p.label}>
              {p.label} · {p.value} {c.unit}
            </li>
          ))}
        </ul>
        <p>{c.note}</p>
      </details>
    </article>
  );
}
export function PressGallery({
  charts,
  source,
}: {
  charts: PublicationChart[];
  source: string;
}) {
  const [all, setAll] = useState(false);
  return (
    <>
      <div className="my-5 grid items-start gap-6 lg:grid-cols-3">
        {charts.slice(0, all ? undefined : 3).map((c) => (
          <Chart key={c.id} chart={c} source={source} />
        ))}
      </div>
      {charts.length > 3 && (
        <button
          type="button"
          className="ui-inline-action"
          aria-expanded={all}
          onClick={() => setAll(!all)}
        >
          {all ? 'Mostrar menos' : 'Ver todos los gráficos'}
        </button>
      )}
    </>
  );
}
