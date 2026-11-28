import { useMemo } from 'react';
import {
  buildHourlySchedule,
  detectInversionRisk,
  getAqiCategory,
  type AirQualityData,
  type HourlyExposureSlot,
  type InversionRiskResult,
  type Locale,
  type TranslationBundle,
  type UserProfile,
} from '@airwise/shared';
import { ChevronDown, CloudFog, Clock } from 'lucide-react';

interface HourlyScheduleProps {
  t: TranslationBundle;
  locale: Locale;
  airQuality: AirQualityData;
  profile: UserProfile;
}

const REC_BADGE: Record<'safe' | 'caution' | 'mask' | 'indoor', string> = {
  safe: 'bg-emerald-100 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100',
  caution: 'bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-100',
  mask: 'bg-orange-100 text-orange-950 dark:bg-orange-950 dark:text-orange-100',
  indoor: 'bg-rose-100 text-rose-950 dark:bg-rose-950 dark:text-rose-100',
};

const INVERSION_BADGE: Record<'low' | 'moderate' | 'high' | 'severe', string> = {
  low: 'bg-emerald-100 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100',
  moderate: 'bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-100',
  high: 'bg-orange-100 text-orange-950 dark:bg-orange-950 dark:text-orange-100',
  severe: 'bg-rose-100 text-rose-950 dark:bg-rose-950 dark:text-rose-100',
};

function InversionBanner({
  t,
  locale,
  inversion,
}: {
  t: TranslationBundle;
  locale: Locale;
  inversion: InversionRiskResult;
}) {
  return (
    <div className="surface-subtle mt-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-extrabold">
          <CloudFog className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          <span>{t.inversionTitle}</span>
        </h3>
        <span
          className={`rounded-full px-3 py-1 text-xs font-extrabold tabular-nums ${INVERSION_BADGE[inversion.level]}`}
        >
          {t.inversionLevels[inversion.level]} ({inversion.score}/100)
        </span>
      </div>
      <p className="mt-2 text-sm">{inversion.explanation[locale]}</p>
      {inversion.factors.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2 text-xs text-muted">
          {inversion.factors.map((factor) => (
            <li
              key={factor}
              className="rounded-md border border-[var(--border-color)] bg-[var(--bg-surface)] px-2.5 py-1"
            >
              {factor}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function HourlyExposureFigure({
  t,
  schedule,
}: {
  t: TranslationBundle;
  schedule: HourlyExposureSlot[];
}) {
  const maxPm = Math.max(40, ...schedule.map((s) => s.pm25 ?? 0));
  const chartW = Math.max(300, schedule.length * 24);
  return (
    <figure className="mt-5">
      <div className="overflow-x-auto rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)]/30 p-3">
        <svg
          viewBox={`0 0 ${String(chartW)} 110`}
          className="h-32 w-full min-w-[440px]"
          role="img"
          aria-label={`${t.hourlyTitle}. ${String(schedule.length)} hourly readings, max PM2.5 ${String(Math.round(maxPm))} µg/m³.`}
        >
          <title>{t.hourlyTitle}</title>
          {schedule.map((slot, idx) => {
            const barH = Math.max(8, Math.round(((slot.pm25 ?? 0) / maxPm) * 72));
            const x = idx * 24 + 4;
            const cat = getAqiCategory(slot.usAqi, slot.pm25);
            return (
              <g key={slot.time}>
                {slot.isBestWindow && (
                  <rect
                    x={x - 2}
                    y={2}
                    width={20}
                    height={80}
                    rx={3}
                    fill="var(--accent)"
                    opacity={0.18}
                  />
                )}
                <rect x={x} y={80 - barH} width={16} height={barH} rx={3} fill={cat.hexColor}>
                  <title>{`${slot.hourLabel}: ${slot.pm25 !== null ? String(slot.pm25) : '—'} µg/m³ • ${t.hourlyRecommendations[slot.recommendation]}`}</title>
                </rect>
                {idx % 3 === 0 && (
                  <text
                    x={x + 8}
                    y={98}
                    textAnchor="middle"
                    className="fill-current text-[9px] font-semibold opacity-80"
                  >
                    {slot.hourLabel.slice(0, 2)}h
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <figcaption className="mt-2 text-xs text-muted">
        {t.estimateBadge}: Shaded teal columns mark the lowest relative exposure window.
      </figcaption>
    </figure>
  );
}

function HourlySlotRow({ t, slot }: { t: TranslationBundle; slot: HourlyExposureSlot }) {
  return (
    <tr
      className={`border-b border-[var(--border-color)]/50 ${slot.isBestWindow ? 'bg-[var(--accent)]/10 font-semibold' : ''}`}
    >
      <th scope="row" className="py-2 pe-3">
        {slot.hourLabel} {slot.isBestWindow ? '★' : ''}
      </th>
      <td className="py-2 pe-3">{slot.usAqi ?? '—'}</td>
      <td className="py-2 pe-3">{slot.pm25 !== null ? `${String(slot.pm25)} µg/m³` : '—'}</td>
      <td className="py-2 pe-3">
        {slot.windSpeedKmh ?? '—'} km/h • {slot.temperatureC ?? '—'}°C
      </td>
      <td className="py-2 pe-3">
        <span
          className={`inline-block rounded px-2 py-0.5 font-bold ${REC_BADGE[slot.recommendation]}`}
        >
          {t.hourlyRecommendations[slot.recommendation]}
        </span>
      </td>
      <td className="py-2">{t.ventilationActions[slot.ventilationAdvice]}</td>
    </tr>
  );
}

function HourlyScheduleTable({
  t,
  schedule,
}: {
  t: TranslationBundle;
  schedule: HourlyExposureSlot[];
}) {
  return (
    <details className="mt-4 rounded-xl border border-[var(--border-color)] p-3.5" open>
      <summary className="flex cursor-pointer items-center justify-between text-sm font-bold">
        <span>{t.dataTableSummary}</span>
        <ChevronDown className="h-4 w-4" aria-hidden="true" />
      </summary>
      <div className="mt-3 max-h-72 overflow-auto">
        <table className="w-full border-collapse text-start text-xs">
          <caption className="mb-2 text-start font-semibold text-muted">{t.hourlyTitle}</caption>
          <thead>
            <tr className="border-b border-[var(--border-color)]">
              <th scope="col" className="py-2 pe-3 font-bold">
                Hour
              </th>
              <th scope="col" className="py-2 pe-3 font-bold">
                US AQI
              </th>
              <th scope="col" className="py-2 pe-3 font-bold">
                PM2.5
              </th>
              <th scope="col" className="py-2 pe-3 font-bold">
                Wind / Temp
              </th>
              <th scope="col" className="py-2 pe-3 font-bold">
                Guidance
              </th>
              <th scope="col" className="py-2 font-bold">
                Windows
              </th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {schedule.map((slot) => (
              <HourlySlotRow key={slot.time} t={t} slot={slot} />
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/**
 * Displays the pure thermal-inversion risk detector and a 24-hour forecast schedule
 * with native SVG exposure bars plus an accessible semantic data table twin.
 */
export function HourlySchedule({ t, locale, airQuality, profile }: HourlyScheduleProps) {
  const schedule = useMemo(() => buildHourlySchedule(airQuality, profile), [airQuality, profile]);
  const inversion = useMemo(
    () =>
      detectInversionRisk({
        pm25: airQuality.current.pm25,
        windSpeedKmh: airQuality.current.windSpeedKmh,
        temperatureC: airQuality.current.temperatureC,
        humidityPct: airQuality.current.humidityPct,
      }),
    [airQuality],
  );

  if (schedule.length === 0) return null;

  return (
    <section aria-labelledby="hourly-schedule-heading" className="surface-card mt-6 p-5 sm:p-6">
      <div>
        <h2 id="hourly-schedule-heading" className="flex items-center gap-2 text-xl font-extrabold">
          <Clock className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
          <span>{t.hourlyTitle}</span>
        </h2>
        <p className="mt-1 text-sm text-muted">{t.hourlySubtitle}</p>
      </div>
      <InversionBanner t={t} locale={locale} inversion={inversion} />
      <HourlyExposureFigure t={t} schedule={schedule} />
      <HourlyScheduleTable t={t} schedule={schedule} />
    </section>
  );
}
