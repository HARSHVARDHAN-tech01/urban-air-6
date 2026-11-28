import { Suspense, lazy } from 'react';
import type {
  AirQualityData,
  AirWisePlan,
  ChatMessage,
  Locale,
  TranslationBundle,
  UserProfile,
} from '@airwise/shared';

const EmergencyAdvisory = lazy(() =>
  import('../components/EmergencyAdvisory.js').then((m) => ({ default: m.EmergencyAdvisory })),
);
const ProfileForm = lazy(() =>
  import('../components/ProfileForm.js').then((m) => ({ default: m.ProfileForm })),
);
const PlanSection = lazy(() =>
  import('../components/PlanSection.js').then((m) => ({ default: m.PlanSection })),
);
const HourlySchedule = lazy(() =>
  import('../components/HourlySchedule.js').then((m) => ({ default: m.HourlySchedule })),
);
const IndoorAirCenter = lazy(() =>
  import('../components/IndoorAirCenter.js').then((m) => ({ default: m.IndoorAirCenter })),
);
const CommuteComparison = lazy(() =>
  import('../components/CommuteComparison.js').then((m) => ({ default: m.CommuteComparison })),
);
const CommunityHub = lazy(() =>
  import('../components/CommunityHub.js').then((m) => ({ default: m.CommunityHub })),
);
const ImpactSection = lazy(() =>
  import('../components/ImpactSection.js').then((m) => ({ default: m.ImpactSection })),
);
const ChatSection = lazy(() =>
  import('../components/ChatSection.js').then((m) => ({ default: m.ChatSection })),
);

function SectionFallback() {
  return <div className="surface-card mt-6 h-36 animate-pulse p-6" aria-busy="true" />;
}

/** Lazily loaded high-severity AQI alert banner wrapped in an appropriately sized Suspense fallback. */
export function LazyEmergencyAdvisory({
  airQuality,
  locale,
}: {
  airQuality: AirQualityData | null;
  locale: Locale;
}) {
  const highSeverity =
    (airQuality?.current.usAqi ?? 0) >= 201 || (airQuality?.current.pm25 ?? 0) >= 125;
  const fallback = highSeverity ? (
    <div
      className="mt-5 h-[180px] animate-pulse rounded-2xl bg-[var(--bg-subtle)]"
      aria-hidden="true"
    />
  ) : null;
  return (
    <Suspense fallback={fallback}>
      <EmergencyAdvisory airQuality={airQuality} locale={locale} />
    </Suspense>
  );
}

interface DashboardSectionsProps {
  t: TranslationBundle;
  locale: Locale;
  profile: UserProfile;
  displayedAirQuality: AirQualityData | null;
  plan: AirWisePlan | null;
  adoptedIdSet: Set<string>;
  selectedPledges: string[];
  chatMessages: ChatMessage[];
  suggestedQuestions: string[];
  isGeneratingPlan: boolean;
  isSendingChat: boolean;
  onProfileChange: (next: UserProfile) => void;
  onSubmitProfile: () => void;
  onToggleAdopt: (tipId: string) => void;
  onTogglePledge: (id: string) => void;
  onSendMessage: (q: string) => Promise<void>;
}

/** Code-split container rendering profile, plan, calculators, impact explorer, and Q&A chat. */
export function LazyDashboardSections(props: DashboardSectionsProps) {
  const { t, locale, profile, displayedAirQuality, plan, adoptedIdSet } = props;
  return (
    <Suspense fallback={<SectionFallback />}>
      <ProfileForm
        t={t}
        profile={profile}
        onChange={props.onProfileChange}
        onSubmit={props.onSubmitProfile}
        isGenerating={props.isGeneratingPlan}
        disabled={!displayedAirQuality}
      />
      <PlanSection
        t={t}
        plan={plan}
        isLoading={props.isGeneratingPlan}
        adoptedIds={adoptedIdSet}
        onToggleAdopt={props.onToggleAdopt}
      />
      {displayedAirQuality && (
        <HourlySchedule t={t} locale={locale} airQuality={displayedAirQuality} profile={profile} />
      )}
      <IndoorAirCenter t={t} locale={locale} />
      {displayedAirQuality && (
        <CommuteComparison
          t={t}
          distanceKm={profile.commuteDistanceKm}
          outdoorPm25={displayedAirQuality.current.pm25}
          currentMode={profile.commuteMode}
        />
      )}
      <CommunityHub
        t={t}
        locale={locale}
        selectedPledges={props.selectedPledges}
        onTogglePledge={props.onTogglePledge}
      />
      {plan && (
        <ImpactSection
          t={t}
          locale={locale}
          airQuality={displayedAirQuality}
          profile={profile}
          plan={plan}
          adoptedIds={adoptedIdSet}
        />
      )}
      {displayedAirQuality && (
        <ChatSection
          t={t}
          locale={locale}
          messages={props.chatMessages}
          suggestedQuestions={props.suggestedQuestions}
          isSending={props.isSendingChat}
          onSendMessage={props.onSendMessage}
        />
      )}
    </Suspense>
  );
}
