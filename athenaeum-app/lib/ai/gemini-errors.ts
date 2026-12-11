import { GoogleGenerativeAIFetchError } from "@google/generative-ai";
import { setTimeout as delay } from "node:timers/promises";

type Failure = "missing key" | "key rejected" | "model unavailable" | "quota limited" | "request unavailable" | "invalid response";

export class GeminiOperationError extends Error {
  constructor(readonly failure: Failure, readonly retryable = false) {
    super(`Gemini ${failure}.`);
    this.name = "GeminiOperationError";
  }
}

export function geminiHttpError(status: number, invalidKey = false) {
  if (invalidKey || status === 401 || status === 403)
    return new GeminiOperationError("key rejected");
  if (status === 404) return new GeminiOperationError("model unavailable");
  if (status === 429) return new GeminiOperationError("quota limited", true);
  if ([408, 500, 502, 503, 504].includes(status))
    return new GeminiOperationError("request unavailable", true);
  return new GeminiOperationError("invalid response");
}

function classifyError(error: unknown) {
  if (error instanceof GeminiOperationError) return error;
  if (error instanceof GoogleGenerativeAIFetchError) {
    return geminiHttpError(
      error.status ?? 0,
      error.errorDetails?.some((detail) => detail.reason === "API_KEY_INVALID"),
    );
  }
  if (error instanceof Error && ["AbortError", "TimeoutError"].includes(error.name))
    return new GeminiOperationError("request unavailable", true);
  return new GeminiOperationError("invalid response");
}

export async function retryGemini<T>(operation: () => Promise<T>, signal?: AbortSignal) {
  signal?.throwIfAborted();
  try {
    return await operation();
  } catch (error) {
    signal?.throwIfAborted();
    const failure = classifyError(error);
    if (!failure.retryable) throw failure;
  }

  await delay(750, undefined, { signal });
  try {
    return await operation();
  } catch (error) {
    signal?.throwIfAborted();
    throw classifyError(error);
  }
}
