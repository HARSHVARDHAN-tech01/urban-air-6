import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import {
  DEFAULT_AIR_QUALITY,
  EN_TRANSLATIONS,
  type ActionTip,
  type AirQualityData,
  type AirWisePlan,
} from '@airwise/shared';
import { AqiHero } from '../src/components/AqiHero.js';
import { ChatSection } from '../src/components/ChatSection.js';
import { CommuteComparison } from '../src/components/CommuteComparison.js';
import { ErrorBoundary } from '../src/components/ErrorBoundary.js';
import { HourlySchedule } from '../src/components/HourlySchedule.js';
import { LocationSearch } from '../src/components/LocationSearch.js';
import { PlanSection } from '../src/components/PlanSection.js';
import { ProfileForm } from '../src/components/ProfileForm.js';
import { resolveDropdownKeyIndex } from '../src/components/search/LocationResults.js';
import { DEFAULT_PROFILE } from '../src/lib/storage.js';

function makeTip(id: string): ActionTip {
  return {
    id,
    title: `Action ${id}`,
    action: `Perform ${id}`,
    why_it_matters: 'Cuts fine particle exposure indoors.',
    estimated_impact: 'Estimate: ~15% lower dose.',
    cost_level: 'free',
    effort_level: 'low',
    impact_tier: 'high',
    impact_action_key: 'wet_mop',
  };
}

const GEMINI_PLAN: AirWisePlan = {
  generatedAt: '2026-11-27T06:00:00Z',
  locale: 'en',
  source: 'gemini',
  model: 'gemini-3.8-flash',
  today_snapshot: {
    aqi_category: 'Moderate',
    plain_language_meaning: 'Light haze in early hours.',
    who_is_most_at_risk: ['Asthma patients'],
    key_pollutant_driver: 'PM2.5 22 µg/m³',
    medical_disclaimer: 'Informational guidance only.',
  },
  daily_routine: {
    morning: {
      period: 'morning',
      time_window: '06:00-10:00',
      outdoor_safety: 'caution',
      mask_guidance: 'Optional',
      route_and_commute: 'Park path',
      tips: [makeTip('m1')],
    },
    afternoon: {
      period: 'afternoon',
      time_window: '13:00-16:00',
      outdoor_safety: 'safe',
      mask_guidance: 'None',
      route_and_commute: 'Walk',
      tips: [makeTip('a1')],
    },
    evening: {
      period: 'evening',
      time_window: '18:00-22:00',
      outdoor_safety: 'limit',
      mask_guidance: 'N95',
      route_and_commute: 'Metro',
      tips: [makeTip('e1')],
    },
  },
  indoor_hacks: [makeTip('h1')],
  sustainable_alternatives: [makeTip('s1')],
  community_actions: [makeTip('c1')],
};

describe('UI empty states, ErrorBoundary fallback, sparse metrics, and keyboard helpers', () => {
  it('renders ErrorBoundary default fallback message, triggers onError, and reloads on click', () => {
    const onError = vi.fn();
    const reloadSpy = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...window.location, reload: reloadSpy },
    });

    function Boom(): null {
      throw new Error('');
    }
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    render(
      <ErrorBoundary onError={onError}>
        <Boom />
      </ErrorBoundary>,
    );
    expect(screen.getByText('Something went wrong while rendering AirWise.')).toBeTruthy();
    expect(onError).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Reload AirWise' }));
    expect(reloadSpy).toHaveBeenCalledTimes(1);
  });

  it('renders sparse AqiHero, HourlySchedule, PlanSection tiers, ProfileForm sensitivity reset, and dropdown dismissal', () => {
    const sparseAq: AirQualityData = {
      ...DEFAULT_AIR_QUALITY,
      isLive: false,
      isSimulated: false,
      location: {
        id: 1,
        name: 'SmallTown',
        country: 'India',
        countryCode: 'IN',
        latitude: 28,
        longitude: 77,
      },
      bestOutdoorWindow: {
        startHour: '14:00',
        endHour: '16:00',
        avgPm25: null,
        note: 'Estimated calm window.',
      },
      current: {
        pm25: null,
        pm10: null,
        usAqi: 18,
        europeanAqi: null,
        no2: null,
        o3: null,
        temperatureC: null,
        windSpeedKmh: null,
        humidityPct: null,
        timestamp: '2026-11-27T08:00:00Z',
      },
      hourly: [
        {
          time: '08:00',
          pm25: null,
          pm10: null,
          usAqi: null,
          temperatureC: null,
          windSpeedKmh: null,
          humidityPct: null,
        },
        {
          time: '2026-11-27T14:00:00Z',
          pm25: 10,
          pm10: 18,
          usAqi: 42,
          temperatureC: 24,
          windSpeedKmh: 19,
          humidityPct: 40,
        },
      ],
    };

    const { rerender } = render(
      <AqiHero t={EN_TRANSLATIONS} locale="en" airQuality={null} isLoading={false} />,
    );
    expect(screen.queryByRole('heading')).toBeNull();

    rerender(<AqiHero t={EN_TRANSLATIONS} locale="en" airQuality={sparseAq} isLoading={false} />);
    expect(screen.getByText(EN_TRANSLATIONS.fallbackBadge)).toBeTruthy();

    rerender(
      <AqiHero
        t={EN_TRANSLATIONS}
        locale="en"
        airQuality={{ ...sparseAq, isSimulated: true }}
        isLoading={false}
      />,
    );
    expect(screen.getByText(EN_TRANSLATIONS.simulatedBadge)).toBeTruthy();

    render(
      <HourlySchedule
        t={EN_TRANSLATIONS}
        locale="en"
        airQuality={sparseAq}
        profile={DEFAULT_PROFILE}
      />,
    );
    expect(screen.getByText(EN_TRANSLATIONS.inversionTitle)).toBeTruthy();

    render(
      <PlanSection
        t={EN_TRANSLATIONS}
        plan={GEMINI_PLAN}
        isLoading={false}
        adoptedIds={new Set()}
        onToggleAdopt={vi.fn()}
      />,
    );
    expect(screen.getByText(/gemini-3\.8-flash/)).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: EN_TRANSLATIONS.costLabels.purifier_level }),
    );
    expect(screen.getByText(/No indoor tips in this cost tier/i)).toBeTruthy();

    const onProfileChange = vi.fn();
    render(
      <ProfileForm
        t={EN_TRANSLATIONS}
        profile={{ ...DEFAULT_PROFILE, healthSensitivities: ['asthma'] }}
        onChange={onProfileChange}
        onSubmit={vi.fn()}
        isGenerating={false}
        disabled={false}
      />,
    );
    const checkboxes = screen.getAllByRole('checkbox');
    const asthmaCheckbox = checkboxes[0];
    const noneCheckbox = checkboxes[3];
    if (asthmaCheckbox) fireEvent.click(asthmaCheckbox);
    expect(onProfileChange).toHaveBeenCalledWith(
      expect.objectContaining({ healthSensitivities: ['none'] }),
    );
    if (noneCheckbox) fireEvent.click(noneCheckbox);
    expect(onProfileChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ healthSensitivities: ['none'] }),
    );

    const commuteSelect = screen.getByLabelText(EN_TRANSLATIONS.commuteModeLabel);
    fireEvent.change(commuteSelect, { target: { value: 'invalid_option' } });
    fireEvent.change(screen.getByLabelText(EN_TRANSLATIONS.ventilationLabel), {
      target: { value: 'invalid_vent' },
    });

    render(
      <CommuteComparison t={EN_TRANSLATIONS} distanceKm={5} outdoorPm25={null} currentMode="car" />,
    );
    expect(screen.getByRole('heading', { name: EN_TRANSLATIONS.commuteCompareTitle })).toBeTruthy();

    render(
      <ChatSection
        t={EN_TRANSLATIONS}
        locale="en"
        messages={[
          {
            role: 'assistant',
            content: 'Cloud reply',
            timestamp: '2026-11-27T08:00:00Z',
            source: 'gemini',
          },
        ]}
        suggestedQuestions={[]}
        isSending={true}
        onSendMessage={async () => Promise.resolve()}
      />,
    );
    expect(screen.getByText(EN_TRANSLATIONS.chatThinking)).toBeTruthy();

    render(
      <LocationSearch
        t={EN_TRANSLATIONS}
        onSelectLocation={vi.fn()}
        onUseMyLocation={vi.fn()}
        isLocating={false}
        isLoadingAq={false}
      />,
    );
    fireEvent.mouseDown(document.body);
    expect(resolveDropdownKeyIndex('Tab', 0, 2)).toBeNull();
    expect(resolveDropdownKeyIndex('ArrowUp', 0, 3)).toBe(2);
  });
});
