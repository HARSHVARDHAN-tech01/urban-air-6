import {
  getAqiCategory,
  type AirQualityCurrent,
  type BestOutdoorWindow,
  type HourlyPoint,
  type TranslationBundle,
} from '@airwise/shared';
import { Clock, Droplets, Thermometer, Wind } from 'lucide-react';

function formatMetric(value: number | null | undefined, unit: string): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${String(value)} ${unit}`.trim();
}

/** Responsive grid rendering PM2.5, PM10, NO2, O3, wind speed, and relative humidity metrics. */
export function PollutantMetricsGrid({
  t,
  current,
}: {
  t: TranslationBundle;
  current: AirQualityCurrent;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <div className="surface-subtle p-3">
        <p className="text-xs font-semibold text-muted">{t.metrics.pm25}</p>
        <p className="mt-1 text-xl font-extrabold tabular-nums">
          {formatMetric(current.pm25, 'µg/m³')}
        </p>
      </div>
      <div className="surface-subtle p-3">
        <p className="text-xs font-semibold text-muted">{t.metrics.pm10}</p>
        <p className="mt-1 text-xl font-extrabold tabular-nums">
          {formatMetric(current.pm10, 'µg/m³')}
        </p>
      </div>
      <div className="surface-subtle p-3">
        <p className="text-xs font-semibold text-muted">{t.metrics.euAqi}</p>
        <p className="mt-1 text-xl font-extrabold tabular-nums">
          {formatMetric(current.europeanAqi, '')}
        </p>
      </div>
      <div className="surface-subtle p-3">
        <p className="text-xs font-semibold text-muted">
          {t.metrics.no2} / {t.metrics.o3}
        </p>
        <p className="mt-1 text-sm font-bold tabular-nums">
          {formatMetric(current.no2, '')} / {formatMetric(current.o3, 'µg/m³')}
        </p>
      </div>
      <div className="surface-subtle p-3">
        <p className="flex items-center gap-1 text-xs font-semibold text-muted">
          <Thermometer className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.metrics.temp}</span>
        </p>
        <p className="mt-1 text-xl font-extrabold tabular-nums">
          {formatMetric(current.temperatureC, '°C')}
        </p>
      </div>
      <div className="surface-subtle p-3">
        <p className="flex items-center gap-1 text-xs font-semibold text-muted">
          <Wind className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {t.metrics.wind} &amp; <Droplets className="inline h-3 w-3" aria-hidden="true" />
          </span>
        </p>
        <p className="mt-1 text-sm font-bold tabular-nums">
          {formatMetric(current.windSpeedKmh, 'km/h')} • {formatMetric(current.humidityPct, '%')}
        </p>
      </div>
    </div>
  );
}

/** Highlight card presenting today's lowest-exposure outdoor and ventilation window. */
export function BestWindowCallout({
  t,
  windowData,
}: {
  t: TranslationBundle;
  windowData: BestOutdoorWindow;
}) {
  return (
    <div className="rounded-xl border border-[var(--accent)]/40 bg-[var(--accent)]/10 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-bold">
          <Clock className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          <span>
            {t.bestOutdoorWindowLabel}:{' '}
            <span className="tabular-nums">
              {windowData.startHour}–{windowData.endHour}
            </span>
          </span>
        </p>
        {windowData.avgPm25 !== null && (
          <span className="rounded-md bg-[var(--bg-surface)] px-2 py-0.5 text-xs font-bold tabular-nums">
            ~{windowData.avgPm25} µg/m³ PM2.5
          </span>
        )}
      </div>
      <p className="mt-1 text-xs text-muted">{windowData.note}</p>
    </div>
  );
}

/** Accessible 24-hour PM2.5 SVG sparkline paired with a screen-reader HTML data table. */
export function TrendSparkline({ hourly }: { hourly: HourlyPoint[] }) {
  const maxHourlyPm = Math.max(40, ...hourly.map((h) => h.pm25 ?? 0));
  const slice = hourly.slice(0, 24);
  return (
    <figure>
      <figcaption className="mb-1.5 text-xs font-semibold text-muted">
        24h PM2.5 Trend (µg/m³)
      </figcaption>
      <svg
        viewBox={`0 0 ${String(slice.length * 14)} 52`}
        className="h-14 w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)]/40 p-1.5"
        role="img"
        aria-label={`Hourly PM2.5 forecast across ${String(slice.length)} hours, peaking near ${String(Math.round(maxHourlyPm))} µg/m³`}
      >
        <title>24-hour PM2.5 trend</title>
        {slice.map((pt, idx) => {
          const h = Math.max(4, Math.round(((pt.pm25 ?? 0) / maxHourlyPm) * 44));
          const barCat = getAqiCategory(pt.usAqi, pt.pm25);
          return (
            <rect
              key={pt.time}
              x={idx * 14 + 2}
              y={48 - h}
              width={10}
              height={h}
              rx={2}
              fill={barCat.hexColor}
            >
              <title>{`${pt.time.slice(11, 16) || pt.time}: ${pt.pm25 !== null ? String(pt.pm25) : '—'} µg/m³`}</title>
            </rect>
          );
        })}
      </svg>
      <table className="visually-hidden">
        <caption>24-hour PM2.5 sparkline readings</caption>
        <thead>
          <tr>
            <th scope="col">Time</th>
            <th scope="col">PM2.5 (µg/m³)</th>
          </tr>
        </thead>
        <tbody>
          {slice.map((pt) => (
            <tr key={pt.time}>
              <th scope="row">{pt.time.slice(11, 16) || pt.time}</th>
              <td>{pt.pm25 ?? 'unavailable'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
