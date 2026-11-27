import {
  AQI_CATEGORIES,
  getAqiCategory,
  resolveEffectiveAqi,
  type AirQualityData,
  type Locale,
  type TranslationBundle,
} from '@airwise/shared';
import { Clock, Droplets, MapPin, Radio, Thermometer, Wind } from 'lucide-react';

interface AqiHeroProps {
  t: TranslationBundle;
  locale: Locale;
  airQuality: AirQualityData | null;
  isLoading: boolean;
}

function formatMetric(value: number | null | undefined, unit: string): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${value} ${unit}`.trim();
}

/**
 * Semi-circular EPA AQI gauge spanning 0 to 400+ across all 6 categories.
 */
function AqiGaugeSvg({
  aqi,
  categoryLabel,
  symbol,
}: {
  aqi: number | null;
  categoryLabel: string;
  symbol: string;
}) {
  const clamped = Math.min(400, Math.max(0, aqi ?? 0));
  const angleDeg = -90 + (clamped / 400) * 180;

  const segments = [
    { start: 0, end: 50, color: '#15803d' },
    { start: 50, end: 100, color: '#ca8a04' },
    { start: 100, end: 150, color: '#ea580c' },
    { start: 150, end: 200, color: '#dc2626' },
    { start: 200, end: 300, color: '#9333ea' },
    { start: 300, end: 400, color: '#881337' },
  ];

  const cx = 140;
  const cy = 128;
  const r = 98;

  const polarToCartesian = (val: number) => {
    const rad = (((val / 400) * 180 - 180) * Math.PI) / 180;
    return {
      x: cx + r * Math.cos(rad),
      y: cy + r * Math.sin(rad),
    };
  };

  return (
    <svg
      viewBox="0 0 280 154"
      role="img"
      aria-label={`US AQI ${aqi ?? 'unavailable'} — ${categoryLabel}`}
      className="mx-auto w-full max-w-[270px]"
    >
      <title>{`US AQI ${aqi ?? 'unavailable'} — ${categoryLabel}`}</title>
      {segments.map((seg) => {
        const p1 = polarToCartesian(seg.start);
        const p2 = polarToCartesian(seg.end);
        return (
          <path
            key={seg.start}
            d={`M ${p1.x} ${p1.y} A ${r} ${r} 0 0 1 ${p2.x} ${p2.y}`}
            fill="none"
            stroke={seg.color}
            strokeWidth="18"
            strokeLinecap="butt"
          />
        );
      })}

      {/* Needle */}
      {aqi !== null && (
        <g transform={`translate(${cx}, ${cy}) rotate(${angleDeg})`}>
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="-84"
            stroke="currentColor"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle cx="0" cy="0" r="7" fill="currentColor" />
        </g>
      )}

      <text
        x={cx}
        y={cy - 18}
        textAnchor="middle"
        className="fill-current text-4xl font-extrabold tabular-nums"
      >
        {aqi ?? '—'}
      </text>
      <text
        x={cx}
        y={cy + 18}
        textAnchor="middle"
        className="fill-current text-xs font-bold opacity-80"
      >
        {symbol} US AQI
      </text>
    </svg>
  );
}

export function AqiHero({ t, locale, airQuality, isLoading }: AqiHeroProps) {
  if (isLoading && !airQuality) {
    return (
      <div className="surface-card mt-5 animate-pulse p-6" aria-busy="true">
        <div className="h-6 w-48 rounded bg-[var(--bg-subtle)]" />
        <div className="mt-4 grid gap-6 lg:grid-cols-12">
          <div className="h-44 rounded-xl bg-[var(--bg-subtle)] lg:col-span-5" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:col-span-7">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="h-20 rounded-xl bg-[var(--bg-subtle)]" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!airQuality) return null;

  const { current, location, bestOutdoorWindow, hourly, isLive, isSimulated, sourceNote } =
    airQuality;
  const effectiveAqi = resolveEffectiveAqi(current.usAqi, current.pm25);
  const category = getAqiCategory(effectiveAqi, current.pm25);
  const maxHourlyPm = Math.max(40, ...hourly.map((h) => h.pm25 ?? 0));

  return (
    <section aria-labelledby="aqi-hero-heading" className="surface-card mt-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-color)] pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <MapPin className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <h2 id="aqi-hero-heading" className="text-xl font-extrabold">
              {location.name}
              {location.admin1 ? `, ${location.admin1}` : ''}, {location.country}
            </h2>
          </div>
          <p className="mt-1 text-xs text-muted">{sourceNote}</p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
            isSimulated
              ? 'bg-amber-200 text-amber-950 dark:bg-amber-900 dark:text-amber-100'
              : isLive
                ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200'
                : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200'
          }`}
        >
          <Radio className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isSimulated ? t.simulatedBadge : isLive ? t.liveBadge : t.fallbackBadge}</span>
        </span>
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-12">
        {/* Left: Gauge + Non-color-only Category Badge */}
        <div className="flex flex-col items-center justify-between rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)]/55 p-4 text-center lg:col-span-5">
          <AqiGaugeSvg
            aqi={effectiveAqi}
            categoryLabel={category.label[locale]}
            symbol={category.symbol}
          />

          <div className="mt-2 w-full">
            <div
              className={`aqi-badge-${category.band} inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-extrabold`}
            >
              <span aria-hidden="true">{category.symbol}</span>
              <span>
                Tier {category.levelNumber}/6 • {category.label[locale]}
              </span>
            </div>
            <p className="mt-2 text-xs text-muted">{category.summary[locale]}</p>
          </div>

          {/* 6-tier AQI scale legend (non-color-only with ranges + symbols) */}
          <div className="mt-4 grid w-full grid-cols-3 gap-1.5 text-[11px] sm:grid-cols-6">
            {AQI_CATEGORIES.map((cat) => {
              const active = cat.band === category.band;
              return (
                <div
                  key={cat.band}
                  className={`aqi-legend-${cat.band} rounded-md border border-t-4 px-1.5 py-1 text-center ${
                    active ? 'ring-2 ring-[var(--text-primary)] font-bold' : 'opacity-85'
                  }`}
                >
                  <div className="tabular-nums leading-tight">
                    <span aria-hidden="true">{cat.symbol} </span>
                    {cat.rangeLabel}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Pollutant Telemetry + Best Outdoor Window + 24h PM2.5 trend */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-7">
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
                {formatMetric(current.windSpeedKmh, 'km/h')} •{' '}
                {formatMetric(current.humidityPct, '%')}
              </p>
            </div>
          </div>

          {bestOutdoorWindow && (
            <div className="rounded-xl border border-[var(--accent)]/40 bg-[var(--accent)]/10 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-2 text-sm font-bold">
                  <Clock className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                  <span>
                    {t.bestOutdoorWindowLabel}:{' '}
                    <span className="tabular-nums">
                      {bestOutdoorWindow.startHour}–{bestOutdoorWindow.endHour}
                    </span>
                  </span>
                </p>
                {bestOutdoorWindow.avgPm25 !== null && (
                  <span className="rounded-md bg-[var(--bg-surface)] px-2 py-0.5 text-xs font-bold tabular-nums">
                    ~{bestOutdoorWindow.avgPm25} µg/m³ PM2.5
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-muted">{bestOutdoorWindow.note}</p>
            </div>
          )}

          {hourly.length > 0 && (
            <figure>
              <figcaption className="mb-1.5 text-xs font-semibold text-muted">
                24h PM2.5 Trend (µg/m³)
              </figcaption>
              <svg
                viewBox={`0 0 ${Math.min(24, hourly.length) * 14} 52`}
                className="h-14 w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)]/40 p-1.5"
                role="img"
                aria-label={`Hourly PM2.5 forecast across ${Math.min(24, hourly.length)} hours, peaking near ${Math.round(maxHourlyPm)} µg/m³`}
              >
                <title>24-hour PM2.5 trend</title>
                {hourly.slice(0, 24).map((pt, idx) => {
                  const val = pt.pm25 ?? 0;
                  const h = Math.max(4, Math.round((val / maxHourlyPm) * 44));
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
                      <title>{`${pt.time.slice(11, 16) || pt.time}: ${pt.pm25 ?? '—'} µg/m³`}</title>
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
                  {hourly.slice(0, 24).map((pt) => (
                    <tr key={pt.time}>
                      <th scope="row">{pt.time.slice(11, 16) || pt.time}</th>
                      <td>{pt.pm25 ?? 'unavailable'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </figure>
          )}
        </div>
      </div>
    </section>
  );
}
