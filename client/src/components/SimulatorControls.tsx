import type { SimulationMode, TranslationBundle } from '@airwise/shared';
import { CloudSun, Flame, RotateCcw } from 'lucide-react';

interface SimulatorControlsProps {
  t: TranslationBundle;
  mode: SimulationMode;
  onChangeMode: (next: SimulationMode) => void;
}

/**
 * Clearly labeled demo simulation bar allowing judges and households to test
 * severe smog spikes and clear-sky conditions without waiting for real weather events.
 */
export function SimulatorControls({ t, mode, onChangeMode }: SimulatorControlsProps) {
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-[var(--border-color)] bg-[var(--bg-subtle)]/40 p-3">
      <div className="flex items-center gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-muted">
          {t.simulatorHeading}
        </span>
        {mode !== 'live' && (
          <span className="rounded-md bg-amber-200 px-2 py-0.5 text-[11px] font-extrabold text-amber-950 dark:bg-amber-900 dark:text-amber-100">
            {t.simulatedBadge}
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            onChangeMode('severe_smog');
          }}
          aria-pressed={mode === 'severe_smog'}
          className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-colors ${
            mode === 'severe_smog'
              ? 'border-rose-700 bg-rose-700 text-white'
              : 'border-[var(--border-color)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)]'
          }`}
        >
          <Flame className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.simulateSmogBtn}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onChangeMode('clear_day');
          }}
          aria-pressed={mode === 'clear_day'}
          className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-colors ${
            mode === 'clear_day'
              ? 'border-emerald-700 bg-emerald-700 text-white'
              : 'border-[var(--border-color)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)]'
          }`}
        >
          <CloudSun className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.simulateClearBtn}</span>
        </button>

        {mode !== 'live' && (
          <button
            type="button"
            onClick={() => {
              onChangeMode('live');
            }}
            className="btn-secondary inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 text-xs"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.restoreLiveBtn}</span>
          </button>
        )}
      </div>
    </div>
  );
}
