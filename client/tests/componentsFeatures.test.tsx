import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import {
  DEFAULT_AIR_QUALITY,
  EN_TRANSLATIONS,
  applySimulationMode,
  type ActionTip,
  type AirWisePlan,
} from '@airwise/shared';
import { ChatSection } from '../src/components/ChatSection.js';
import { CommunityHub } from '../src/components/CommunityHub.js';
import { CommuteComparison } from '../src/components/CommuteComparison.js';
import { HourlySchedule } from '../src/components/HourlySchedule.js';
import { ImpactSection } from '../src/components/ImpactSection.js';
import { IndoorAirCenter } from '../src/components/IndoorAirCenter.js';
import { PlanSection } from '../src/components/PlanSection.js';
import { DEFAULT_PROFILE } from '../src/lib/storage.js';

function makeTip(
  id: string,
  cost: ActionTip['cost_level'],
  key: ActionTip['impact_action_key'],
): ActionTip {
  return {
    id,
    title: `Action ${id}`,
    action: `Do action ${id}`,
    why_it_matters: 'Cuts fine PM2.5 inhalation.',
    estimated_impact: 'Estimate: ~20% lower exposure.',
    cost_level: cost,
    effort_level: 'low',
    impact_tier: 'high',
    impact_action_key: key,
  };
}

const TEST_PLAN: AirWisePlan = {
  generatedAt: '2026-11-27T06:00:00Z',
  locale: 'en',
  source: 'fallback',
  model: 'deterministic-fallback',
  notice: 'Offline fallback active for test.',
  today_snapshot: {
    aqi_category: 'Very Unhealthy',
    plain_language_meaning: 'Heavy winter smog near ground level.',
    who_is_most_at_risk: ['Children with asthma', 'Older adults'],
    key_pollutant_driver: 'PM2.5 212 µg/m³',
    medical_disclaimer: 'Informational guidance only; consult a doctor.',
  },
  daily_routine: {
    morning: {
      period: 'morning',
      time_window: '06:00-10:00',
      outdoor_safety: 'avoid',
      mask_guidance: 'N95',
      route_and_commute: 'Avoid main roads',
      tips: [makeTip('m1', 'free', 'avoid_peak_outdoor')],
    },
    afternoon: {
      period: 'afternoon',
      time_window: '13:00-16:00',
      outdoor_safety: 'caution',
      mask_guidance: 'N95 outdoors',
      route_and_commute: 'Brief trip',
      tips: [makeTip('a1', 'under_500_inr', 'n95_mask')],
    },
    evening: {
      period: 'evening',
      time_window: '18:00-22:00',
      outdoor_safety: 'limit',
      mask_guidance: 'N95',
      route_and_commute: 'Metro',
      tips: [makeTip('e1', 'free', 'seal_drafts')],
    },
  },
  indoor_hacks: [
    makeTip('h1', 'free', 'wet_mop'),
    makeTip('h2', 'under_500_inr', 'seal_drafts'),
    makeTip('h3', 'purifier_level', 'corsi_rosenthal_or_purifier'),
  ],
  sustainable_alternatives: [
    makeTip('s1', 'free', 'commute_shift_metro_bus'),
    makeTip('s2', 'free', 'stop_open_burning'),
  ],
  community_actions: [
    makeTip('c1', 'under_500_inr', 'stop_open_burning'),
    makeTip('c2', 'free', 'wet_mop'),
  ],
};

async function expectNoAxeViolations(container: HTMLElement) {
  const results = await axe.run(container, {
    rules: {
      'color-contrast': { enabled: false },
    },
  });
  expect(results.violations).toEqual([]);
}

describe('Feature Sections, Tools, Charts, and WCAG Accessibility', () => {
  it('renders PlanSection loading skeleton and cost filter controls cleanly', async () => {
    const onAdopt = vi.fn();
    const { container, rerender } = render(
      <PlanSection
        t={EN_TRANSLATIONS}
        plan={null}
        isLoading={true}
        adoptedIds={new Set()}
        onToggleAdopt={onAdopt}
      />,
    );
    expect(container.querySelector('[aria-busy="true"]')).toBeTruthy();

    rerender(
      <PlanSection
        t={EN_TRANSLATIONS}
        plan={TEST_PLAN}
        isLoading={false}
        adoptedIds={new Set(['m1', 'h1'])}
        onToggleAdopt={onAdopt}
      />,
    );

    expect(screen.getByText(EN_TRANSLATIONS.offlineBadge)).toBeTruthy();
    expect(screen.getByText('Action h1')).toBeTruthy();
    expect(screen.getByText('Action h3')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: EN_TRANSLATIONS.costLabels.free! }));
    expect(screen.queryByText('Action h3')).toBeNull();

    fireEvent.click(
      screen.getAllByRole('button', { name: EN_TRANSLATIONS.adoptedActionLabel })[0]!,
    );
    expect(onAdopt).toHaveBeenCalled();

    await expectNoAxeViolations(container);
  });

  it('renders HourlySchedule with inversion detector and accessible data table twin', async () => {
    const { container, rerender } = render(
      <HourlySchedule
        t={EN_TRANSLATIONS}
        locale="en"
        airQuality={DEFAULT_AIR_QUALITY}
        profile={DEFAULT_PROFILE}
      />,
    );

    expect(screen.getByText(EN_TRANSLATIONS.inversionTitle)).toBeTruthy();
    expect(screen.getByRole('table')).toBeTruthy();
    await expectNoAxeViolations(container);

    rerender(
      <HourlySchedule
        t={EN_TRANSLATIONS}
        locale="en"
        airQuality={applySimulationMode(DEFAULT_AIR_QUALITY, 'clear_day')}
        profile={DEFAULT_PROFILE}
      />,
    );
    expect(screen.getAllByText(EN_TRANSLATIONS.hourlyRecommendations.safe!).length).toBeGreaterThan(
      0,
    );

    rerender(
      <HourlySchedule
        t={EN_TRANSLATIONS}
        locale="en"
        airQuality={{ ...DEFAULT_AIR_QUALITY, hourly: [] }}
        profile={DEFAULT_PROFILE}
      />,
    );
    expect(container.textContent).toBe('');
  });

  it('updates IndoorAirCenter CADR math reactively when room dimensions change', async () => {
    const { container } = render(<IndoorAirCenter t={EN_TRANSLATIONS} locale="en" />);
    const lenInput = screen.getByLabelText(EN_TRANSLATIONS.cadrLengthLabel);
    const widInput = screen.getByLabelText(EN_TRANSLATIONS.cadrWidthLabel);
    const hgtInput = screen.getByLabelText(EN_TRANSLATIONS.cadrHeightLabel);
    const achInput = screen.getByLabelText(new RegExp(EN_TRANSLATIONS.cadrAchLabel));
    const unitInput = screen.getByLabelText('Unit CADR (CFM)');
    fireEvent.change(lenInput, { target: { value: '' } });
    fireEvent.change(lenInput, { target: { value: '25' } });
    fireEvent.change(widInput, { target: { value: '' } });
    fireEvent.change(widInput, { target: { value: '16' } });
    fireEvent.change(hgtInput, { target: { value: '' } });
    fireEvent.change(hgtInput, { target: { value: '10' } });
    fireEvent.change(achInput, { target: { value: '5' } });
    fireEvent.change(unitInput, { target: { value: '' } });
    fireEvent.change(unitInput, { target: { value: '300' } });
    expect(screen.getAllByText(/CFM/).length).toBeGreaterThan(0);
    expect(screen.getByText(EN_TRANSLATIONS.corsiTitle)).toBeTruthy();
    await expectNoAxeViolations(container);
  });

  it('renders CommuteComparison SVG chart and accessible 6-mode table', async () => {
    const { container } = render(
      <CommuteComparison t={EN_TRANSLATIONS} distanceKm={10} outdoorPm25={180} currentMode="car" />,
    );
    expect(screen.getByRole('table')).toBeTruthy();
    expect(screen.getByText(/Selected/)).toBeTruthy();
    await expectNoAxeViolations(container);
  });

  it('updates CommunityHub totals as pledges and household sliders change', async () => {
    const onTogglePledge = vi.fn();
    const { container } = render(
      <CommunityHub
        t={EN_TRANSLATIONS}
        locale="en"
        selectedPledges={['carpool', 'no_waste_burning']}
        onTogglePledge={onTogglePledge}
      />,
    );

    const slider = screen.getByRole('slider');
    fireEvent.change(slider, { target: { value: '25' } });
    expect(screen.getByText('25')).toBeTruthy();

    const pledgeBtns = screen.getAllByRole('button', { pressed: true });
    expect(pledgeBtns.length).toBe(2);
    fireEvent.click(pledgeBtns[0]!);
    expect(onTogglePledge).toHaveBeenCalled();

    // Toggle RWA action checklist item twice to cover add + remove paths
    const rwaCheckbox = screen.getByRole('checkbox', {
      name: /Replace night guard wood bonfires/i,
    });
    fireEvent.click(rwaCheckbox);
    fireEvent.click(rwaCheckbox);

    await expectNoAxeViolations(container);
  });

  it('computes ImpactSection score, charts, table twin, and passes axe audit', async () => {
    const { container } = render(
      <ImpactSection
        t={EN_TRANSLATIONS}
        locale="en"
        airQuality={DEFAULT_AIR_QUALITY}
        profile={DEFAULT_PROFILE}
        plan={TEST_PLAN}
        adoptedIds={new Set(['m1', 'a1', 'e1', 's1'])}
      />,
    );

    expect(screen.getByText(/\/ 100/)).toBeTruthy();
    expect(screen.getByText(EN_TRANSLATIONS.assumptionsTitle)).toBeTruthy();
    await expectNoAxeViolations(container);
  });

  it('submits starter prompt chips, guards IME Enter composition, and displays Gemini/Offline badges in ChatSection', async () => {
    const onSend = vi.fn().mockResolvedValue(undefined);
    const { container, rerender } = render(
      <ChatSection
        t={EN_TRANSLATIONS}
        locale="en"
        messages={[
          { role: 'user', content: 'Safe to jog?', timestamp: '2026-11-27T06:00:00Z' },
          {
            role: 'assistant',
            content: 'Avoid jogging during morning smog.',
            timestamp: '2026-11-27T06:00:05Z',
            source: 'gemini',
          },
          {
            role: 'assistant',
            content: 'Fallback advice active.',
            timestamp: '2026-11-27T06:00:10Z',
            source: 'fallback',
          },
        ]}
        suggestedQuestions={['Should my 6yo stay indoors?']}
        isSending={false}
        onSendMessage={onSend}
      />,
    );

    expect(screen.getByText(EN_TRANSLATIONS.geminiBadge)).toBeTruthy();
    expect(screen.getByText(EN_TRANSLATIONS.offlineBadge)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Should my 6yo stay indoors?' }));
    expect(onSend).toHaveBeenCalledWith('Should my 6yo stay indoors?');

    const textarea = screen.getByRole('textbox');
    fireEvent.change(textarea, { target: { value: 'Check PM2.5' } });
    fireEvent.keyDown(textarea, { key: 'Enter', isComposing: true, keyCode: 229 });
    expect(onSend).toHaveBeenCalledTimes(1);

    fireEvent.submit(textarea.closest('form')!);
    expect(onSend).toHaveBeenCalledWith('Check PM2.5');

    // Empty submit should be ignored and Enter key triggers submit
    fireEvent.change(textarea, { target: { value: '   ' } });
    fireEvent.submit(textarea.closest('form')!);
    expect(onSend).toHaveBeenCalledTimes(2);

    fireEvent.change(textarea, { target: { value: 'Ventilation time?' } });
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false });
    expect(onSend).toHaveBeenCalledWith('Ventilation time?');

    rerender(
      <ChatSection
        t={EN_TRANSLATIONS}
        locale="en"
        messages={[]}
        suggestedQuestions={[]}
        isSending={true}
        onSendMessage={onSend}
      />,
    );
    expect(screen.getByText(EN_TRANSLATIONS.chatThinking)).toBeTruthy();

    await expectNoAxeViolations(container);
  });
});
