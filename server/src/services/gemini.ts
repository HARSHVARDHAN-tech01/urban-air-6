import { GoogleGenAI } from '@google/genai';
import {
  GEMINI_PLAN_JSON_SCHEMA,
  parseAndValidatePlanJson,
  sanitizePlainText,
  type AirQualityData,
  type AirWisePlan,
  type ChatMessage,
  type Locale,
  type UserProfile,
} from '@airwise/shared';
import { config } from '../config.js';
import { TtlCache } from '../utils/ttlCache.js';
import { buildFallbackChatReply, buildFallbackPlan } from './fallbackPlan.js';
import {
  buildChatSystemPrompt,
  buildPlanSystemPrompt,
  buildPlanUserPrompt,
} from './prompts.js';

let cachedClient: GoogleGenAI | null = null;
const planCache = new TtlCache<string, AirWisePlan>(5 * 60 * 1000, 100);

export function clearGeminiCaches(): void {
  planCache.clear();
  cachedClient = null;
}

function getGenAIClient(): GoogleGenAI | null {
  if (!config.geminiApiKey) return null;
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey: config.geminiApiKey });
  }
  return cachedClient;
}

function buildPlanCacheKey(airQuality: AirQualityData, profile: UserProfile): string {
  return JSON.stringify({
    lat: airQuality.location.latitude.toFixed(2),
    lon: airQuality.location.longitude.toFixed(2),
    aqi: airQuality.current.usAqi,
    pm25: airQuality.current.pm25,
    isLive: airQuality.isLive,
    profile,
  });
}

/**
 * Generates a structured personalized AirWise plan using Gemini Interactions API
 * (`gemini-3.8-flash` by default) with Zod schema validation, retry on malformed output,
 * and automatic deterministic fallback if the API key is missing or calls fail.
 */
export async function generatePersonalizedPlan(
  airQuality: AirQualityData,
  profile: UserProfile,
): Promise<AirWisePlan> {
  const client = getGenAIClient();
  if (!client) {
    return buildFallbackPlan(
      airQuality,
      profile,
      profile.locale === 'hi'
        ? 'GEMINI_API_KEY सेट न होने के कारण स्थानीय स्मार्ट फ़ॉलबैक योजना दिखाई जा रही है।'
        : 'Showing smart offline fallback plan because GEMINI_API_KEY is not configured on the server.',
    );
  }

  const cacheKey = buildPlanCacheKey(airQuality, profile);
  const cachedPlan = planCache.get(cacheKey);
  if (cachedPlan) {
    return cachedPlan;
  }

  const systemInstruction = buildPlanSystemPrompt(profile.locale);
  const baseInput = buildPlanUserPrompt(airQuality, profile);

  let lastError: unknown = null;

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const promptInput =
        attempt === 1
          ? baseInput
          : `${baseInput}\n\nIMPORTANT RETRY NOTE: Previous output failed JSON schema validation (${lastError instanceof Error ? lastError.message : 'invalid schema'}). Return strictly valid JSON matching every required key and enum value.`;

      const interaction = await client.interactions.create({
        model: config.geminiModel,
        system_instruction: systemInstruction,
        input: promptInput,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: GEMINI_PLAN_JSON_SCHEMA,
        },
        store: false,
      });

      const rawText = interaction.output_text;
      if (!rawText) {
        throw new Error('Gemini returned empty output_text');
      }

      const validated = parseAndValidatePlanJson(rawText);

      const planResult: AirWisePlan = {
        ...validated,
        generatedAt: new Date().toISOString(),
        locale: profile.locale,
        source: 'gemini',
        model: config.geminiModel,
        notice: null,
      };
      planCache.set(cacheKey, planResult);
      return planResult;
    } catch (err) {
      lastError = err;
      if (config.nodeEnv !== 'test') {
        console.warn(`[AirWise Gemini Plan] Attempt ${attempt} failed:`, err);
      }
    }
  }

  return buildFallbackPlan(
    airQuality,
    profile,
    profile.locale === 'hi'
      ? 'Gemini AI अस्थायी रूप से अनुपलब्ध रहा, इसलिए आपके लाइव AQI पर आधारित स्मार्ट फ़ॉलबैक योजना दिखाई गई है।'
      : 'Gemini AI was temporarily unavailable, so AirWise generated a personalized fallback plan grounded in your live readings.',
  );
}

/**
 * Grounded follow-up conversational chat powered by Gemini Interactions API.
 * Attempts stateful continuation via `previous_interaction_id` when supplied,
 * seamlessly falling back to stateless history context if expired or omitted.
 */
export async function generateGroundedChatReply(params: {
  message: string;
  locale: Locale;
  profile: UserProfile;
  airQuality: AirQualityData;
  planSummary?: string;
  history: ChatMessage[];
  previousInteractionId?: string;
}): Promise<{
  reply: string;
  interactionId?: string;
  source: 'gemini' | 'fallback';
  disclaimer: string;
}> {
  const { message, locale, profile, airQuality, planSummary, history, previousInteractionId } =
    params;

  const disclaimer =
    locale === 'hi'
      ? 'केवल जानकारी हेतु, चिकित्सीय सलाह नहीं। अस्थमा या गंभीर लक्षणों के लिए डॉक्टर से मिलें।'
      : 'Informational guidance only, not medical advice. Consult a doctor for asthma or respiratory symptoms.';

  const client = getGenAIClient();
  if (!client) {
    const fallback = buildFallbackChatReply(message, airQuality, profile, locale);
    return {
      reply: fallback.reply,
      source: 'fallback',
      disclaimer: fallback.disclaimer,
    };
  }

  const systemInstruction = buildChatSystemPrompt(locale, airQuality, profile, planSummary);

  // First try stateful turn chaining if client provided a previousInteractionId
  if (previousInteractionId) {
    try {
      const interaction = await client.interactions.create({
        model: config.geminiModel,
        system_instruction: systemInstruction,
        input: message,
        previous_interaction_id: previousInteractionId,
        store: true,
      });
      if (interaction.output_text) {
        return {
          reply: sanitizePlainText(interaction.output_text, true),
          interactionId: interaction.id,
          source: 'gemini',
          disclaimer,
        };
      }
    } catch {
      // Fall through to stateless history request if interaction ID expired
    }
  }

  const recentHistory = history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'User' : 'AirWise'}: ${sanitizePlainText(m.content, true)}`)
    .join('\n');

  const cleanMessage = sanitizePlainText(message, true);
  const combinedInput = recentHistory
    ? `Recent conversation:\n${recentHistory}\n\nNew user question: ${cleanMessage}`
    : cleanMessage;

  try {
    const interaction = await client.interactions.create({
      model: config.geminiModel,
      system_instruction: systemInstruction,
      input: combinedInput,
      store: true,
    });
    if (!interaction.output_text) {
      throw new Error('Empty chat response from Gemini');
    }
    return {
      reply: sanitizePlainText(interaction.output_text, true),
      interactionId: interaction.id,
      source: 'gemini',
      disclaimer,
    };
  } catch (err) {
    if (config.nodeEnv !== 'test') {
      console.warn('[AirWise Gemini Chat] Falling back:', err);
    }
    const fallback = buildFallbackChatReply(message, airQuality, profile, locale);
    return {
      reply: fallback.reply,
      source: 'fallback',
      disclaimer: fallback.disclaimer,
    };
  }
}

