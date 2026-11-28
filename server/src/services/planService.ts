import {
  getAqiCategory,
  type AirQualityData,
  type AirWisePlan,
  type UserProfile,
} from '@airwise/shared';
import { GEMINI_PLAN_JSON_SCHEMA, parseAndValidatePlanJson } from '@airwise/shared/schemas';
import {
  checkModelInSdkList,
  resetGeminiSdkClient,
  runStructuredInteraction,
} from '../clients/geminiClient.js';
import { getConfig, type ServerConfig } from '../config.js';
import { logger } from '../utils/logger.js';
import { TtlCache } from '../utils/ttlCache.js';
import { buildFallbackPlan } from './fallbackPlan.js';
import { buildPlanSystemPrompt, buildPlanUserPrompt } from './prompts.js';

/** Runtime telemetry status for server-side Gemini AI calls. */
export type ModelCallStatus = 'idle' | 'gemini_ok' | 'fallback_no_key' | 'fallback_error';

/** Read-only snapshot of Gemini model availability and last invocation state. */
export interface GeminiStatusSnapshot {
  readonly lastModelCallStatus: ModelCallStatus;
  readonly lastModelCallAt: string | null;
  readonly modelVerified: boolean | null;
}

const planCache = new TtlCache<string, AirWisePlan>(5 * 60 * 1000, 120);
const modelVerifyCache = new TtlCache<string, { verified: boolean | null }>(10 * 60 * 1000, 10);

let lastModelCallStatus: ModelCallStatus | null = null;
let lastModelCallAt: string | null = null;
let modelVerified: boolean | null = null;
let verifyInFlight: Promise<boolean | null> | null = null;

/** Returns the current Gemini status telemetry without triggering network calls. */
export function getGeminiStatus(
  appConfig: Pick<ServerConfig, 'geminiApiKey'> = getConfig(),
): GeminiStatusSnapshot {
  return {
    lastModelCallStatus:
      lastModelCallStatus ?? (appConfig.geminiApiKey ? 'idle' : 'fallback_no_key'),
    lastModelCallAt,
    modelVerified,
  };
}

/** Updates the tracked Gemini execution status and timestamp. */
export function setModelCallStatus(status: ModelCallStatus): void {
  lastModelCallStatus = status;
  lastModelCallAt = new Date().toISOString();
}

/** Clears cached plans, model verification TTL state, and SDK client instances. */
export function clearPlanCache(): void {
  planCache.clear();
  modelVerifyCache.clear();
  resetGeminiSdkClient();
  lastModelCallStatus = null;
  lastModelCallAt = null;
  modelVerified = null;
  verifyInFlight = null;
}

/** Verifies the active Gemini model once per 10-minute TTL window to avoid repeated API billing. */
export async function verifyConfiguredModel(
  appConfig: Pick<ServerConfig, 'geminiApiKey' | 'geminiModel'> = getConfig(),
): Promise<boolean | null> {
  if (!appConfig.geminiApiKey) {
    modelVerified = null;
    return null;
  }
  const cacheKey = `${appConfig.geminiModel}:${appConfig.geminiApiKey}`;
  const cached = modelVerifyCache.get(cacheKey);
  if (cached) {
    modelVerified = cached.verified;
    return cached.verified;
  }
  if (verifyInFlight) return verifyInFlight;

  verifyInFlight = checkModelInSdkList(appConfig.geminiModel, appConfig.geminiApiKey)
    .catch(() => null)
    .then((verified) => {
      modelVerified = verified;
      modelVerifyCache.set(cacheKey, { verified });
      verifyInFlight = null;
      return verified;
    });
  return verifyInFlight;
}

function buildPlanCacheKey(
  airQuality: AirQualityData,
  profile: UserProfile,
  model: string,
): string {
  const aqiBand = getAqiCategory(airQuality.current.usAqi, airQuality.current.pm25).band;
  return JSON.stringify({
    lat: airQuality.location.latitude.toFixed(2),
    lon: airQuality.location.longitude.toFixed(2),
    band: aqiBand,
    isLive: airQuality.isLive,
    sim: airQuality.simulationKind ?? null,
    model,
    profile,
  });
}

const NO_KEY_NOTICE = {
  en: 'Showing offline fallback plan because GEMINI_API_KEY is not configured on the server.',
  hi: 'GEMINI_API_KEY सेट न होने के कारण ऑफ़लाइन फ़ॉलबैक योजना दिखाई जा रही है।',
  es: 'Se muestra el plan de respaldo sin conexión porque falta GEMINI_API_KEY en el servidor.',
  ar: 'يتم عرض خطة احتياطية دون اتصال لعدم ضبط GEMINI_API_KEY على الخادم.',
};

const ERROR_NOTICE = {
  en: 'Gemini AI was temporarily unavailable, so AirWise generated a personalized offline fallback plan.',
  hi: 'Gemini AI अस्थायी रूप से अनुपलब्ध रहा, इसलिए स्मार्ट ऑफ़लाइन फ़ॉलबैक योजना दिखाई गई है।',
  es: 'Gemini AI no estuvo disponible temporalmente; se generó un plan de respaldo personalizado.',
  ar: 'تعذر الوصول إلى Gemini AI مؤقتاً، لذا تم إنشاء خطة احتياطية مخصصة دون اتصال.',
};

/** Generates a validated, prioritized AirWise plan via Gemini or deterministic fallback. */
export async function generatePersonalizedPlan(
  airQuality: AirQualityData,
  profile: UserProfile,
  appConfig: Pick<ServerConfig, 'geminiApiKey' | 'geminiModel'> = getConfig(),
): Promise<AirWisePlan> {
  if (!appConfig.geminiApiKey) {
    setModelCallStatus('fallback_no_key');
    return buildFallbackPlan(airQuality, profile, NO_KEY_NOTICE[profile.locale]);
  }

  const cacheKey = buildPlanCacheKey(airQuality, profile, appConfig.geminiModel);
  const cached = planCache.get(cacheKey);
  if (cached) return cached;

  const systemInstruction = buildPlanSystemPrompt(profile.locale);
  const baseInput = buildPlanUserPrompt(airQuality, profile);

  let lastError: unknown = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const input =
        attempt === 1
          ? baseInput
          : `${baseInput}\n\nRETRY INSTRUCTION: Previous response failed schema validation (${lastError instanceof Error ? lastError.message : 'invalid'}). Return strictly valid JSON.`;

      const rawText = await runStructuredInteraction({
        model: appConfig.geminiModel,
        systemInstruction,
        input,
        schema: GEMINI_PLAN_JSON_SCHEMA,
        apiKey: appConfig.geminiApiKey,
      });

      const validated = parseAndValidatePlanJson(rawText);
      const plan: AirWisePlan = {
        ...validated,
        generatedAt: new Date().toISOString(),
        locale: profile.locale,
        source: 'gemini',
        model: appConfig.geminiModel,
        notice: null,
      };
      planCache.set(cacheKey, plan);
      setModelCallStatus('gemini_ok');
      return plan;
    } catch (err) {
      lastError = err;
      logger.warn('gemini_plan_attempt_failed', { attempt });
    }
  }

  setModelCallStatus('fallback_error');
  return buildFallbackPlan(airQuality, profile, ERROR_NOTICE[profile.locale]);
}
