import type { WrappedHourRow, WrappedMonth, WrappedWeekday } from '@/lib/wrapped/types';

const AXIS = 'rgba(255,245,236,0.42)';

type ChartProps = { label: string };

export function HourChart({
  hours,
  peakHour,
  label,
}: { hours: WrappedHourRow[]; peakHour: number | null } & ChartProps) {
  const max = Math.max(1, ...hours.map((row) => row.demandPerDay));
  const barWidth = 300 / 24 - 3.5;

  return (
    <svg className="wz-chart" viewBox="0 0 320 152" role="img" aria-label={label}>
      <title>{label}</title>
      <line x1="8" y1="122" x2="312" y2="122" stroke={AXIS} strokeWidth="1" />
      {hours.map((row, index) => {
        const height = Math.max(2, (row.demandPerDay / max) * 92);
        const isPeak = row.hour === peakHour && row.activeDays > 0;
        return (
          <g key={row.hour}>
            <rect
              x={10 + index * (300 / 24)}
              y={122 - height}
              width={barWidth}
              height={height}
              rx={barWidth / 2}
              fill={isPeak ? '#ff8a5b' : row.activeDays > 0 ? 'rgba(255,245,236,0.28)' : 'rgba(255,245,236,0.08)'}
            />
            {isPeak ? (
              <text x={10 + index * (300 / 24) + barWidth / 2} y={122 - height - 6} textAnchor="middle" fontSize="9" fill="#ffd27d">
                PICO
              </text>
            ) : null}
          </g>
        );
      })}
      {[0, 6, 12, 18, 23].map((hour) => (
        <text key={hour} x={14 + hour * (300 / 24)} y="143" fontSize="9" fill={AXIS}>
          {String(hour).padStart(2, '0')}
        </text>
      ))}
    </svg>
  );
}

export function WeekdayChart({
  weekdays,
  label,
}: { weekdays: WrappedWeekday[] } & ChartProps) {
  const max = Math.max(1, ...weekdays.map((row) => row.demandPerDay));
  const top = Math.max(0, ...weekdays.map((row) => row.demandPerDay));

  return (
    <svg className="wz-chart" viewBox="0 0 320 160" role="img" aria-label={label}>
      <title>{label}</title>
      <line x1="6" y1="124" x2="314" y2="124" stroke={AXIS} strokeWidth="1" />
      {weekdays.map((row, index) => {
        const height = Math.max(4, (row.demandPerDay / max) * 96);
        const isTop = row.demandPerDay === top && top > 0;
        const x = 12 + index * 43;
        return (
          <g key={row.isoDay}>
            <rect
              x={x}
              y={124 - height}
              width="30"
              height={height}
              rx="9"
              fill={isTop ? '#ff8a5b' : row.isoDay > 5 ? 'rgba(123,227,192,0.5)' : 'rgba(255,245,236,0.24)'}
            />
            <text x={x + 15} y="143" textAnchor="middle" fontSize="10" fill={isTop ? '#ffd27d' : AXIS}>
              {row.shortLabel}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function MonthlyChart({
  months,
  label,
}: { months: WrappedMonth[] } & ChartProps) {
  const max = Math.max(1, ...months.map((month) => month.demandPerDay));
  const top = Math.max(0, ...months.map((month) => month.demandPerDay));
  const slot = 300 / Math.max(1, months.length);
  const width = Math.max(6, slot - 7);

  return (
    <svg className="wz-chart" viewBox="0 0 320 154" role="img" aria-label={label}>
      <title>{label}</title>
      <line x1="8" y1="118" x2="312" y2="118" stroke={AXIS} strokeWidth="1" />
      {months.map((month, index) => {
        const height = Math.max(3, (month.demandPerDay / max) * 84);
        const isTop = month.demandPerDay === top && top > 0;
        const x = 10 + index * slot;
        return (
          <g key={month.key}>
            <rect
              x={x}
              y={118 - height}
              width={width}
              height={height}
              rx={width / 2.4}
              fill={isTop ? '#ff8a5b' : 'rgba(255,245,236,0.24)'}
              stroke={month.isPartial ? 'rgba(255,210,125,0.7)' : 'none'}
              strokeDasharray={month.isPartial ? '3 2' : undefined}
            />
            <text x={x + width / 2} y="138" textAnchor="middle" fontSize="8.5" fill={isTop ? '#ffd27d' : AXIS}>
              {month.key.slice(5)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function Sparkline({
  values,
  highlightIndex,
  label,
}: { values: number[]; highlightIndex: number } & ChartProps) {
  const max = Math.max(1, ...values);
  const min = Math.min(...values, 0);
  const range = Math.max(1, max - min);
  const width = 320;
  const height = 104;
  const pointCount = Math.min(values.length, 72);
  const step = values.length > 1 ? (values.length - 1) / (pointCount - 1) : 1;
  const points = Array.from({ length: pointCount }, (_, index) => {
    const valueIndex = Math.min(values.length - 1, Math.round(index * step));
    return {
      x: (index / Math.max(1, pointCount - 1)) * width,
      y: height - ((values[valueIndex] - min) / range) * (height - 14) - 7,
      valueIndex,
    };
  });
  const path = points.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(' ');
  const peak = points.find((point) => point.valueIndex === highlightIndex) ?? points[0];

  return (
    <svg className="wz-chart" viewBox="0 0 320 118" role="img" aria-label={label}>
      <title>{label}</title>
      <defs>
        <linearGradient id="wz-spark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgba(255,138,91,0.42)" />
          <stop offset="100%" stopColor="rgba(255,138,91,0)" />
        </linearGradient>
      </defs>
      <path d={`${path} L${width} ${height} L0 ${height} Z`} fill="url(#wz-spark)" />
      <path d={path} fill="none" stroke="#ff8a5b" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {peak ? <circle cx={peak.x} cy={peak.y} r="5" fill="#ffd27d" stroke="#1b0a16" strokeWidth="2" /> : null}
    </svg>
  );
}
