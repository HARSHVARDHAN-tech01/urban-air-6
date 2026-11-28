import { GoogleGenAI } from '@google/genai';
import { config } from '../config.js';

const GEMINI_INTERACTION_TIMEOUT_MS = 20_000;
const GEMINI_MODELS_TIMEOUT_MS = 8_000;

let cachedClient: GoogleGenAI | null = null;

/** Returns a lazily initialized GoogleGenAI SDK client when GEMINI_API_KEY is configured. */
export function getGeminiSdkClient(): GoogleGenAI | null {
  if (!config.geminiApiKey) return null;
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey: config.geminiApiKey });
  }
  return cachedClient;
}

export function resetGeminiSdkClient(): void {
  cachedClient = null;
}

/**
 * Executes a stateless structured-JSON interaction (`store: false`).
 */
export async function runStructuredInteraction(params: {
  model: string;
  systemInstruction: string;
  input: string;
  schema: Record<string, unknown>;
}): Promise<string> {
  const client = getGeminiSdkClient();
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
 * Executes a stateless conversational interaction (`store: false` for chat privacy).
 */
export async function runStatelessChatInteraction(params: {
  model: string;
  systemInstruction: string;
  input: string;
}): Promise<string> {
  const client = getGeminiSdkClient();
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

/** Checks if the configured model appears in the account's model list. */
export async function checkModelInSdkList(targetModel: string): Promise<boolean | null> {
  const client = getGeminiSdkClient();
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
