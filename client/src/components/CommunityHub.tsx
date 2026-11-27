import { useId, useMemo, useState } from 'react';
import {
  COMMUNITY_PLEDGES,
  calculateCommunityPledgeTotals,
  type Locale,
  type TranslationBundle,
} from '@airwise/shared';
import { CheckSquare, Square, Users } from 'lucide-react';

interface CommunityHubProps {
  t: TranslationBundle;
  locale: Locale;
  selectedPledges: string[];
  onTogglePledge: (id: string) => void;
}

const RWA_CHECKLIST: readonly Record<Locale, string>[] = [
  {
    en: 'Replace night guard wood bonfires with safe electric heaters',
    hi: 'रात्रि सुरक्षा गार्डों के लिए लकड़ी अलाव की जगह इलेक्ट्रिक हीटर',
    es: 'Sustituir fogatas de vigilantes nocturnos por calefactores eléctricos',
    ar: 'استبدال نيران الحراس الليلية بمدافئ كهربائية آمنة',
  },
  {
    en: 'Enforce water sprinkling before sweeping apartment driveways',
    hi: 'सड़क व पार्किंग में झाड़ू से पहले पानी छिड़काव अनिवार्य करना',
    es: 'Exigir riego previo al barrido de accesos y estacionamientos',
    ar: 'تطبيق رش الماء قبل كنس الممرات ومواقف السيارات',
  },
  {
    en: 'Move school outdoor sports indoors whenever US AQI > 200',
    hi: 'US AQI > 200 होने पर स्कूल खेल और असेंबली घर के अंदर करना',
    es: 'Trasladar deportes escolares bajo techo cuando US AQI > 200',
    ar: 'نقل الرياضة المدرسية للداخل عندما يتجاوز US AQI 200',
  },
  {
    en: 'Designate no-idling drop-off zones outside school & society gates',
    hi: 'स्कूल और सोसाइटी गेट के बाहर नो-आइडलिंग ड्रॉप-ऑफ ज़ोन बनाना',
    es: 'Crear zonas sin motor encendido frente a escuelas y portones',
    ar: 'تخصيص مناطق منع تشغيل المحرك أثناء الانتظار أمام المدارس والبوابات',
  },
];

/**
 * Interactive community pledge tracker and RWA/School action checklist
 * computing collective CO₂e and PM2.5 averted totals.
 */
export function CommunityHub({ t, locale, selectedPledges, onTogglePledge }: CommunityHubProps) {
  const householdsId = useId();
  const [households, setHouseholds] = useState(10);
  const [checkedRwa, setCheckedRwa] = useState<string[]>([]);

  const totals = useMemo(
    () => calculateCommunityPledgeTotals(selectedPledges, households),
    [selectedPledges, households],
  );

  function toggleRwaItem(key: string) {
    setCheckedRwa((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
    );
  }

  return (
    <section aria-labelledby="community-hub-heading" className="surface-card mt-6 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="community-hub-heading" className="flex items-center gap-2 text-xl font-extrabold">
            <Users className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
            <span>{t.communityHubTitle}</span>
          </h2>
          <p className="mt-1 text-sm text-muted">{t.communityHubSubtitle}</p>
        </div>

        <span className="rounded-full border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3 py-1 text-xs font-bold">
          {t.estimateBadge}
        </span>
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-12">
        {/* Neighborhood Pledges */}
        <div className="space-y-4 lg:col-span-7">
          <div className="surface-subtle p-3.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor={householdsId} className="text-xs font-bold">
                {t.householdsCountLabel}
              </label>
              <span className="text-sm font-extrabold tabular-nums">{households}</span>
            </div>
            <input
              id={householdsId}
              type="range"
              min={1}
              max={100}
              value={households}
              aria-valuetext={`${households} participating households`}
              onChange={(e) => setHouseholds(Number(e.target.value))}
              className="mt-1 h-8 w-full cursor-pointer"
            />
          </div>

          <div className="space-y-2">
            {COMMUNITY_PLEDGES.map((pledge) => {
              const active = selectedPledges.includes(pledge.id);
              return (
                <button
                  key={pledge.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onTogglePledge(pledge.id)}
                  className={`flex min-h-[48px] w-full items-start gap-3 rounded-xl border p-3 text-start transition-colors ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent)]/10'
                      : 'border-[var(--border-color)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)]/40'
                  }`}
                >
                  {active ? (
                    <CheckSquare
                      className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]"
                      aria-hidden="true"
                    />
                  ) : (
                    <Square className="mt-0.5 h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
                  )}
                  <div>
                    <p className="text-sm font-bold">{pledge.label[locale]}</p>
                    <p className="text-xs text-muted">{pledge.impactNote[locale]}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Running Totals & RWA Checklist */}
        <div className="space-y-4 lg:col-span-5">
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent)]/10 p-4 tabular-nums">
            <div>
              <p className="text-xs text-muted">CO₂e Averted ({t.estimateBadge})</p>
              <p className="mt-1 text-2xl font-extrabold text-[var(--accent)]">
                {(totals.totalCo2SavedGramsDay / 1000).toFixed(1)} kg/day
              </p>
            </div>
            <div>
              <p className="text-xs text-muted">PM2.5 Averted ({t.estimateBadge})</p>
              <p className="mt-1 text-2xl font-extrabold">
                {totals.totalPm25AvertedGramsDay} g/day
              </p>
            </div>
          </div>

          <div className="surface-subtle p-4">
            <h3 className="text-sm font-extrabold">{t.rwaChecklistTitle}</h3>
            <ul className="mt-3 space-y-2">
              {RWA_CHECKLIST.map((item) => {
                const key = item.en;
                const done = checkedRwa.includes(key);
                return (
                  <li key={key}>
                    <label className="flex min-h-[40px] cursor-pointer items-start gap-2.5 text-xs">
                      <input
                        type="checkbox"
                        checked={done}
                        onChange={() => toggleRwaItem(key)}
                        className="mt-0.5 h-4 w-4 shrink-0"
                      />
                      <span className={done ? 'line-through opacity-75' : ''}>{item[locale]}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
