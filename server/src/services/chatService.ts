import type {
  AirQualityData,
  ChatMessage,
  ChatResponse,
  Locale,
  UserProfile,
} from '@airwise/shared';
import { sanitizePlainText } from '@airwise/shared/schemas';
import { runStatelessChatInteraction } from '../clients/geminiClient.js';
import { getConfig, type ServerConfig } from '../config.js';
import { logger } from '../utils/logger.js';
import { buildFallbackChatReply } from './fallbackPlan.js';
import { setModelCallStatus } from './planService.js';
import { buildChatSystemPrompt, delimitUntrustedData } from './prompts.js';

const CHAT_DISCLAIMERS: Record<Locale, string> = {
  en: 'Informational guidance only, not medical advice. Consult a doctor for asthma or respiratory symptoms.',
  hi: 'केवल जानकारी हेतु, चिकित्सीय सलाह नहीं। अस्थमा या गंभीर लक्षणों के लिए डॉक्टर से मिलें।',
  es: 'Guía informativa únicamente, no consejo médico. Consulte a un médico por asma o síntomas respiratorios.',
  ar: 'إرشادات معلوماتية فقط وليست استشارة طبية. استشر طبيباً لحالات الربو أو أعراض التنفس.',
};

/** Input parameters accepted by {@link generateGroundedChatReply}. */
export interface GroundedChatParams {
  readonly message: string;
  readonly locale: Locale;
  readonly profile: UserProfile;
  readonly airQuality: AirQualityData;
  readonly planSummary?: string;
  readonly history: ChatMessage[];
  readonly appConfig?: Pick<ServerConfig, 'geminiApiKey' | 'geminiModel'>;
}

/**
 * Generates a stateless (`store: false`) grounded follow-up reply with delimited untrusted inputs
 * and automatic deterministic fallback.
 */
export async function generateGroundedChatReply(params: GroundedChatParams): Promise<ChatResponse> {
  const { message, locale, profile, airQuality, planSummary, history } = params;
  const activeConfig = params.appConfig ?? getConfig();
  const disclaimer = CHAT_DISCLAIMERS[locale];

  if (!activeConfig.geminiApiKey) {
    setModelCallStatus('fallback_no_key');
    const fallback = buildFallbackChatReply(message, airQuality, profile, locale);
    return { reply: fallback.reply, source: 'fallback', disclaimer: fallback.disclaimer };
  }

  const systemInstruction = buildChatSystemPrompt(locale, airQuality, profile, planSummary);
  const delimitedTurns = history
    .slice(-6)
    .map((m, idx) =>
      delimitUntrustedData(
        `history_${m.role}_${String(idx)}`,
        `${m.role === 'user' ? 'User' : 'AirWise'}: ${sanitizePlainText(m.content, true)}`,
      ),
    )
    .join('\n');

  const delimitedQuestion = delimitUntrustedData('user_question', message);
  const input = delimitedTurns ? `${delimitedTurns}\n\n${delimitedQuestion}` : delimitedQuestion;

  try {
    const rawReply = await runStatelessChatInteraction({
      model: activeConfig.geminiModel,
      systemInstruction,
      input,
      apiKey: activeConfig.geminiApiKey,
    });
    setModelCallStatus('gemini_ok');
    return {
      reply: sanitizePlainText(rawReply, true),
      source: 'gemini',
      disclaimer,
    };
  } catch {
    logger.warn('gemini_chat_fallback');
    setModelCallStatus('fallback_error');
    const fallback = buildFallbackChatReply(message, airQuality, profile, locale);
    return { reply: fallback.reply, source: 'fallback', disclaimer: fallback.disclaimer };
  }
}
