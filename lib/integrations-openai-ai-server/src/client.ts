import OpenAI from "openai";

/** Shown to users whenever the AI provider rejects or lacks a key. */
export const AI_KEY_ERROR_MESSAGE = "AI provider key is invalid or missing";

/** Thrown when the AI provider cannot be used because its key is missing or rejected. */
export class AiConfigError extends Error {
  constructor(message = AI_KEY_ERROR_MESSAGE) {
    super(message);
    this.name = "AiConfigError";
  }
}

let client: OpenAI | null = null;

/**
 * Builds the client on first use, so the server can boot without AI
 * credentials and only AI calls fail (with a clear message).
 */
export function getOpenAI(): OpenAI {
  if (client) return client;
  const apiKey = process.env.AI_INTEGRATIONS_OPENAI_API_KEY;
  const baseURL = process.env.AI_INTEGRATIONS_OPENAI_BASE_URL;
  if (!apiKey || !baseURL) {
    throw new AiConfigError(
      `${AI_KEY_ERROR_MESSAGE}. Set AI_INTEGRATIONS_OPENAI_API_KEY and AI_INTEGRATIONS_OPENAI_BASE_URL.`,
    );
  }
  client = new OpenAI({ apiKey, baseURL });
  return client;
}

/** Lazy stand-in for the OpenAI client: nothing is checked until a property is used. */
export const openai: OpenAI = new Proxy({} as OpenAI, {
  get(_target, prop) {
    const real = getOpenAI();
    const value = Reflect.get(real, prop, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});

/** True when the error means the AI key is missing, invalid or not allowed. */
export function isAiAuthError(error: unknown): boolean {
  if (error instanceof AiConfigError) return true;
  if (error instanceof OpenAI.AuthenticationError || error instanceof OpenAI.PermissionDeniedError) return true;
  const status = (error as { status?: unknown } | null)?.status;
  return status === 401;
}

/** Turns provider errors into a message safe to show a user. */
export function describeAiError(error: unknown): string {
  if (isAiAuthError(error)) return AI_KEY_ERROR_MESSAGE;
  return error instanceof Error ? error.message : String(error);
}
