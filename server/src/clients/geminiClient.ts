import { GoogleGenAI } from '@google/genai';
import { getConfig } from '../config.js';

const GEMINI_INTERACTION_TIMEOUT_MS = 20_000;
const GEMINI_MODELS_TIMEOUT_MS = 8_000;

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey = '';

/** Factory constructing a configured `GoogleGenAI` client when `apiKey` is non-empty. */
export function createGeminiClient(apiKey: string): GoogleGenAI | null {
  const trimmed = apiKey.trim();
  return trimmed ? new GoogleGenAI({ apiKey: trimmed }) : null;
}

/** Returns a lazily initialized `GoogleGenAI` SDK client cached by API key. */
export function getGeminiSdkClient(apiKey: string = getConfig().geminiApiKey): GoogleGenAI | null {
  const trimmed = apiKey.trim();
  if (!trimmed) return null;
  if (!cachedClient || cachedApiKey !== trimmed) {
    cachedClient = createGeminiClient(trimmed);
    cachedApiKey = trimmed;
  }
  return cachedClient;
}

/** Resets the cached SDK client instance (intended for tests). */
export function resetGeminiSdkClient(): void {
  cachedClient = null;
  cachedApiKey = '';
}

/**
 * Executes a stateless structured-JSON interaction (`store: false`) with request timeout.
 */
export async function runStructuredInteraction(params: {
  model: string;
  systemInstruction: string;
  input: string;
  schema: Record<string, unknown>;
  apiKey?: string;
}): Promise<string> {
  const client = getGeminiSdkClient(params.apiKey);
  if (!client) {
    throw new Error('GEMINI_API_KEY not configured');
  }
  const interaction = await client.interactions.create(
    {
      model: params.model,
      system_instruction: params.systemInstruction,
      input: params.input,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: params.schema,
      },
      store: false,
    },
    { signal: AbortSignal.timeout(GEMINI_INTERACTION_TIMEOUT_MS) },
  );
  if (!interaction.output_text) {
    throw new Error('Gemini returned empty output_text');
  }
  return interaction.output_text;
}

/**
 * Executes a stateless conversational interaction (`store: false`) with request timeout.
 */
export async function runStatelessChatInteraction(params: {
  model: string;
  systemInstruction: string;
  input: string;
  apiKey?: string;
}): Promise<string> {
  const client = getGeminiSdkClient(params.apiKey);
  if (!client) {
    throw new Error('GEMINI_API_KEY not configured');
  }
  const interaction = await client.interactions.create(
    {
      model: params.model,
      system_instruction: params.systemInstruction,
      input: params.input,
      store: false,
    },
    { signal: AbortSignal.timeout(GEMINI_INTERACTION_TIMEOUT_MS) },
  );
  if (!interaction.output_text) {
    throw new Error('Gemini returned empty chat output_text');
  }
  return interaction.output_text;
}

/** Checks if the configured model appears in the account's model list within timeout. */
export async function checkModelInSdkList(
  targetModel: string,
  apiKey?: string,
): Promise<boolean | null> {
  const client = getGeminiSdkClient(apiKey);
  if (!client) return null;
  const pager = await client.models.list({
    config: {
      pageSize: 50,
      abortSignal: AbortSignal.timeout(GEMINI_MODELS_TIMEOUT_MS),
    },
  });
  const prefixed = `models/${targetModel}`;
  for await (const m of pager) {
    if (m.name === prefixed || m.name === targetModel) {
      return true;
    }
  }
  return false;
}
