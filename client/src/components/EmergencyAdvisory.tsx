import { buildEmergencyAdvisory, type AirQualityData, type Locale } from '@airwise/shared';
import { ShieldAlert } from 'lucide-react';

interface EmergencyAdvisoryProps {
  airQuality: AirQualityData | null;
  locale: Locale;
}

/**
 * High-priority emergency banner shown when US AQI >= 201 or PM2.5 >= 125 µg/m³.
 * Uses role="alert" so assistive technologies announce severe pollution hazards immediately.
 */
export function EmergencyAdvisory({ airQuality, locale }: EmergencyAdvisoryProps) {
  const advisory = buildEmergencyAdvisory(airQuality);
  if (!advisory) return null;

  const isHazardous = advisory.severity === 'hazardous';

  return (
    <div
      role="alert"
      className={`mt-5 rounded-2xl border-2 p-4 sm:p-5 ${
        isHazardous
          ? 'border-rose-700 bg-rose-50 text-rose-950 dark:border-rose-400 dark:bg-rose-950/70 dark:text-rose-50'
          : 'border-purple-700 bg-purple-50 text-purple-950 dark:border-purple-400 dark:bg-purple-950/70 dark:text-purple-50'
      }`}
    >
      <div className="flex items-start gap-3">
        <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
        <div className="space-y-2">
          <p className="text-base font-extrabold">{advisory.headline[locale]}</p>
          <ul className="list-disc space-y-1 ps-5 text-sm">
            {advisory.actions[locale].map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p className="text-xs font-semibold opacity-90">{advisory.disclaimer[locale]}</p>
        </div>
      </div>
    </div>
  );
}

