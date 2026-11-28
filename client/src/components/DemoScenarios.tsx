import {
  DEMO_SCENARIOS,
  type DemoScenario,
  type Locale,
  type TranslationBundle,
} from '@airwise/shared';
import { Sparkles } from 'lucide-react';

interface DemoScenariosProps {
  t: TranslationBundle;
  locale: Locale;
  activeScenarioId: string | null;
  onSelectScenario: (scenario: DemoScenario) => void;
}

/** Interactive preset scenario cards allowing one-click testing across households and smog levels. */
export function DemoScenarios({
  t,
  locale,
  activeScenarioId,
  onSelectScenario,
}: DemoScenariosProps) {
  return (
    <section aria-labelledby="demo-scenarios-title" className="mt-4">
      <div className="mb-2 flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
        <h2
          id="demo-scenarios-title"
          className="text-xs font-bold uppercase tracking-wider text-muted"
        >
          {t.demoScenariosHeading}
        </h2>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-3">
        {DEMO_SCENARIOS.map((scenario) => {
          const isSelected = activeScenarioId === scenario.id;
          return (
            <button
              key={scenario.id}
              type="button"
              onClick={() => {
                onSelectScenario(scenario);
              }}
              aria-pressed={isSelected}
              className={`min-h-[48px] rounded-xl border p-3 text-left transition-all ${
                isSelected
                  ? 'border-[var(--accent)] bg-[var(--accent)]/10 shadow-sm'
                  : 'border-[var(--border-color)] bg-[var(--bg-surface)] hover:border-[var(--accent)]/60'
              }`}
            >
              <span className="inline-block rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-bold text-[var(--accent)]">
                {scenario.badge[locale]}
              </span>
              <p className="mt-1.5 text-sm font-bold leading-snug">{scenario.title[locale]}</p>
              <p className="mt-0.5 text-xs text-muted">{scenario.subtitle[locale]}</p>
            </button>
          );
        })}
      </div>
    </section>
  );
}
