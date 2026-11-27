import { useMemo, useState } from 'react';
import type {
  AirQualityData,
  AirWisePlan,
  ChatMessage,
  Locale,
  UserProfile,
} from '@airwise/shared';
import { sendChatMessage } from '../lib/api.js';

const STARTER_QUESTIONS: Record<Locale, string[]> = {
  en: [
    'Is it safe for my 6-year-old to play outside today?',
    'When is the least polluted hour to open windows for 15 minutes?',
    'What mask and route lowers exposure for my commute today?',
  ],
  hi: [
    'क्या आज मेरे 6 साल के बच्चे का बाहर खेलना सुरक्षित है?',
    'आज खिड़कियाँ किस समय खोलना सबसे कम जोखिम भरा होगा?',
    'मेरी यात्रा के लिए कौन-सा मास्क और रास्ता बेहतर है?',
  ],
  es: [
    '¿Es seguro que mi hijo de 6 años juegue afuera hoy?',
    '¿Cuál es la hora más limpia para ventilar 15 minutos hoy?',
    '¿Qué mascarilla y ruta reducen mi exposición al viajar hoy?',
  ],
  ar: [
    'هل من الآمن لطفلي البالغ 6 سنوات اللعب في الخارج اليوم؟',
    'ما أفضل ساعة لفتح النوافذ لمدة 15 دقيقة اليوم؟',
    'ما نوع الكمامة والمسار الأفضل لتقليل تعرضي أثناء التنقل اليوم؟',
  ],
};

/**
 * Manages stateless grounded follow-up chat state without client-side interaction IDs.
 */
export function useChat(initialMessages: ChatMessage[], locale: Locale) {
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(initialMessages);
  const [isSendingChat, setIsSendingChat] = useState(false);

  const suggestedQuestions = useMemo(() => STARTER_QUESTIONS[locale], [locale]);

  async function submitQuestion(params: {
    question: string;
    airQuality: AirQualityData | null;
    profile: UserProfile;
    plan: AirWisePlan | null;
    onError: (msg: string) => void;
  }) {
    const { question, airQuality, profile, plan, onError } = params;
    if (!airQuality) return;

    const userMsg: ChatMessage = {
      role: 'user',
      content: question,
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...chatMessages, userMsg];
    setChatMessages(nextHistory);
    setIsSendingChat(true);

    const planSummary = plan
      ? `${plan.today_snapshot.aqi_category}. ${plan.today_snapshot.plain_language_meaning}`
      : undefined;

    try {
      const response = await sendChatMessage({
        message: question,
        locale,
        profile: { ...profile, locale },
        airQuality,
        planSummary,
        history: chatMessages.slice(-8),
      });

      const assistantMsg: ChatMessage = {
        role: 'assistant',
        content: response.reply,
        timestamp: new Date().toISOString(),
        source: response.source,
      };
      setChatMessages([...nextHistory, assistantMsg]);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to send follow-up question.');
    } finally {
      setIsSendingChat(false);
    }
  }

  function clearChat() {
    setChatMessages([]);
  }

  return {
    chatMessages,
    isSendingChat,
    suggestedQuestions,
    submitQuestion,
    clearChat,
  };
}

