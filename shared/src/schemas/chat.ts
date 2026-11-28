import { z } from 'zod';
import { AirQualityDataSchema } from './airQuality.js';
import { LocaleSchema, UserProfileSchema } from './profile.js';

/** Zod validator for an individual chat turn in conversation history. */
export const ChatMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().min(1).max(4000),
  timestamp: z.string(),
  source: z.enum(['gemini', 'fallback']).optional(),
});

/** Strict Zod validator for POST `/api/chat` follow-up question requests. */
export const ChatRequestSchema = z
  .object({
    message: z.string().trim().min(1).max(1200),
    locale: LocaleSchema.default('en'),
    profile: UserProfileSchema,
    airQuality: AirQualityDataSchema,
    planSummary: z.string().max(4000).optional(),
    history: z.array(ChatMessageSchema).max(20).default([]),
  })
  .strict();
