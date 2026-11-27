import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import {
  DEFAULT_AIR_QUALITY,
  DEMO_SCENARIOS,
  EN_TRANSLATIONS,
  applySimulationMode,
} from '@airwise/shared';
import { DemoScenarios } from '../src/components/DemoScenarios.js';
import { EmergencyAdvisory } from '../src/components/EmergencyAdvisory.js';
import { ErrorBoundary } from '../src/components/ErrorBoundary.js';
import { Header } from '../src/components/Header.js';
import { LocationSearch } from '../src/components/LocationSearch.js';
import { ProfileForm } from '../src/components/ProfileForm.js';
import { SimulatorControls } from '../src/components/SimulatorControls.js';
import { TipCard } from '../src/components/TipCard.js';
import { DEFAULT_PROFILE } from '../src/lib/storage.js';

async function expectNoAxeViolations(container: HTMLElement) {
  const results = await axe.run(container, {
    rules: {
      // jsdom does not resolve CSS variables or layout painting
      'color-contrast': { enabled: false },
    },
  });
  expect(results.violations).toEqual([]);
}

describe('Core UI Components and WCAG Accessibility', () => {
  it('renders Header controls, invokes callbacks, and passes axe audit', async () => {
    const onLocale = vi.fn();
    const onTheme = vi.fn();
    const onReset = vi.fn();

    const { container } = render(
      <Header
        t={EN_TRANSLATIONS}
        locale="en"
        onLocaleChange={onLocale}
        effectiveTheme="light"
        themePref="system"
        onToggleTheme={onTheme}
        hasSavedData={true}
        onResetSaved={onReset}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /العربية/ }));
    expect(onLocale).toHaveBeenCalledWith('ar');

    fireEvent.click(screen.getByRole('button', { name: /Toggle color theme/i }));
    expect(onTheme).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: EN_TRANSLATIONS.clearSavedData }));
    expect(onReset).toHaveBeenCalledTimes(1);

    await expectNoAxeViolations(container);
  });

  it('debounces LocationSearch autocomplete at 300ms, supports keyboard selection, and passes axe audit', async () => {
    vi.useFakeTimers();
    const onSelect = vi.fn();
    const onUseLocation = vi.fn();

    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              results: [
                {
                  id: 10,
                  name: 'Lucknow',
                  admin1: 'Uttar Pradesh',
                  country: 'India',
                  latitude: 26.85,
                  longitude: 80.95,
                },
                {
                  id: 11,
                  name: 'Ludhiana',
                  admin1: 'Punjab',
                  country: 'India',
                  latitude: 30.9,
                  longitude: 75.85,
                },
              ],
            }),
            { status: 200 },
          ),
      ),
    );

    const { container } = render(
      <LocationSearch
        t={EN_TRANSLATIONS}
        onSelectLocation={onSelect}
        onUseMyLocation={onUseLocation}
        isLocating={false}
        isLoadingAq={false}
      />,
    );

    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'Lu' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(350);
    });

    const listbox = screen.getByRole('listbox');
    expect(listbox).toBeTruthy();

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowUp' });
    fireEvent.keyDown(input, { key: 'Escape' });
    fireEvent.focus(input);
    fireEvent.submit(input.closest('form')!);
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ name: 'Lucknow' }));

    fireEvent.change(input, { target: { value: '' } });
    fireEvent.change(input, { target: { value: 'Zzz' } });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ results: [] }), { status: 200 })),
    );
    await act(async () => {
      fireEvent.submit(input.closest('form')!);
    });
    expect(screen.getByRole('alert')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: EN_TRANSLATIONS.useMyLocation }));
    expect(onUseLocation).toHaveBeenCalledTimes(1);

    vi.useRealTimers();
    await expectNoAxeViolations(container);
  });

  it('shows friendly message with Retry button in aria-live region when search API returns non-JSON 500 or is unreachable', async () => {
    const onSelect = vi.fn();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response('<html><body>500 FUNCTION_INVOCATION_FAILED</body></html>', { status: 500 }),
      )
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            results: [
              {
                id: 1,
                name: 'New Delhi',
                admin1: 'Delhi',
                country: 'India',
                latitude: 28.61,
                longitude: 77.2,
              },
            ],
          }),
          { status: 200 },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    const { container } = render(
      <LocationSearch
        t={EN_TRANSLATIONS}
        onSelectLocation={onSelect}
        onUseMyLocation={vi.fn()}
        isLocating={false}
        isLoadingAq={false}
      />,
    );

    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'New Delhi' } });

    await act(async () => {
      fireEvent.submit(input.closest('form')!);
    });

    const liveRegion = container.querySelector('[aria-live="polite"]');
    expect(liveRegion).toBeTruthy();
    expect(liveRegion?.textContent).toContain(EN_TRANSLATIONS.searchUnavailableError);
    expect(liveRegion?.textContent).not.toContain('status 500');

    // Retry while still unreachable keeps friendly message without crashing or showing raw fetch error
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: EN_TRANSLATIONS.retryButton }));
    });
    expect(liveRegion?.textContent).toContain(EN_TRANSLATIONS.searchUnavailableError);
    expect(liveRegion?.textContent).not.toContain('Failed to fetch');

    // Retry after API recovers commits selection cleanly and clears error
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: EN_TRANSLATIONS.retryButton }));
    });
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ name: 'New Delhi' }));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('triggers Household, Commute, Dwelling, Ventilation, Purifier, and Budget inputs cleanly in ProfileForm', async () => {
    const onChange = vi.fn();
    const onSubmit = vi.fn();

    const { container } = render(
      <ProfileForm
        t={EN_TRANSLATIONS}
        profile={DEFAULT_PROFILE}
        onChange={onChange}
        onSubmit={onSubmit}
        isGenerating={false}
        disabled={false}
      />,
    );

    fireEvent.click(
      screen.getByRole('radio', { name: EN_TRANSLATIONS.householdOptions.students! }),
    );
    fireEvent.click(
      screen.getByRole('checkbox', { name: EN_TRANSLATIONS.sensitivityOptions.none! }),
    );
    fireEvent.click(
      screen.getByRole('checkbox', { name: EN_TRANSLATIONS.sensitivityOptions.allergies! }),
    );
    fireEvent.change(screen.getByLabelText(EN_TRANSLATIONS.commuteModeLabel), {
      target: { value: 'metro' },
    });
    fireEvent.change(screen.getByLabelText(EN_TRANSLATIONS.ventilationLabel), {
      target: { value: 'sealed_ac' },
    });
    fireEvent.click(
      screen.getByRole('radio', { name: EN_TRANSLATIONS.dwellingOptions.independent_house! }),
    );
    fireEvent.click(screen.getByRole('checkbox', { name: EN_TRANSLATIONS.purifierLabel }));
    fireEvent.click(screen.getByRole('radio', { name: EN_TRANSLATIONS.budgetOptions.flexible! }));

    const distanceSlider = screen.getByRole('slider');
    fireEvent.change(distanceSlider, { target: { value: '18' } });
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ commuteDistanceKm: 18 }));

    fireEvent.submit(distanceSlider.closest('form')!);
    expect(onSubmit).toHaveBeenCalledTimes(1);

    await expectNoAxeViolations(container);
  });

  it('renders DemoScenarios and SimulatorControls toggles cleanly and passes axe audit', async () => {
    const onSelect = vi.fn();
    const onChangeMode = vi.fn();

    const { container } = render(
      <div>
        <DemoScenarios
          t={EN_TRANSLATIONS}
          locale="en"
          activeScenarioId={DEMO_SCENARIOS[0]!.id}
          onSelectScenario={onSelect}
        />
        <SimulatorControls t={EN_TRANSLATIONS} mode="severe_smog" onChangeMode={onChangeMode} />
      </div>,
    );

    fireEvent.click(screen.getByRole('button', { name: new RegExp(DEMO_SCENARIOS[1]!.title.en) }));
    expect(onSelect).toHaveBeenCalledWith(DEMO_SCENARIOS[1]);

    fireEvent.click(screen.getByRole('button', { name: EN_TRANSLATIONS.restoreLiveBtn }));
    expect(onChangeMode).toHaveBeenCalledWith('live');

    await expectNoAxeViolations(container);
  });

  it('renders EmergencyAdvisory with role=alert on severe AQI and hides on clean air', async () => {
    const { container, rerender } = render(
      <EmergencyAdvisory
        airQuality={applySimulationMode(DEFAULT_AIR_QUALITY, 'severe_smog')}
        locale="en"
      />,
    );
    expect(screen.getByRole('alert')).toBeTruthy();
    await expectNoAxeViolations(container);

    rerender(
      <EmergencyAdvisory
        airQuality={applySimulationMode(DEFAULT_AIR_QUALITY, 'clear_day')}
        locale="en"
      />,
    );
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('catches child rendering errors cleanly in ErrorBoundary', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    function Boom(): never {
      throw new Error('Test render boom');
    }

    const { container } = render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText(/Test render boom/)).toBeTruthy();
    spy.mockRestore();
    await expectNoAxeViolations(container);
  });

  it.each(['free', 'under_500_inr', 'purifier_level'] as const)(
    'renders TipCard cost tier %s with toggle state and passes axe audit',
    async (costTier) => {
      const onAdopt = vi.fn();
      const { container } = render(
        <TipCard
          tip={{
            id: `t-${costTier}`,
            title: `Title ${costTier}`,
            action: 'Action step',
            why_it_matters: 'Matters for lungs',
            estimated_impact: 'Estimate: ~20%',
            cost_level: costTier,
            effort_level: 'low',
            impact_tier: 'high',
            impact_action_key: 'wet_mop',
          }}
          t={EN_TRANSLATIONS}
          isAdopted={costTier === 'free'}
          onToggleAdopt={onAdopt}
        />,
      );
      fireEvent.click(screen.getByRole('button'));
      expect(onAdopt).toHaveBeenCalledWith(`t-${costTier}`);
      await expectNoAxeViolations(container);
    },
  );
});
