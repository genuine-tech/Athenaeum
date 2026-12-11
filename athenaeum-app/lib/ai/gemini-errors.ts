import { GoogleGenerativeAIFetchError } from "@google/generative-ai";

type Failure = "missing key" | "key rejected" | "model unavailable" | "quota limited" | "request unavailable" | "invalid response";

export class GeminiOperationError extends Error {
  constructor(readonly failure: Failure, readonly retryable = false) {
    super(`Gemini ${failure}.`);
    this.name = "GeminiOperationError";
  }
}

function classifyError(error: unknown) {
  if (error instanceof GeminiOperationError) return error;
  if (error instanceof GoogleGenerativeAIFetchError) {
    if (error.status === 401 || error.status === 403 ||
        error.errorDetails?.some((detail) => detail.reason === "API_KEY_INVALID")) {
      return new GeminiOperationError("key rejected");
    }
    if (error.status === 404) return new GeminiOperationError("model unavailable");
    if (error.status === 429) return new GeminiOperationError("quota limited", true);
    if ([408, 500, 502, 503, 504].includes(error.status ?? 0))
      return new GeminiOperationError("request unavailable", true);
  }
  if (error instanceof Error && ["AbortError", "TimeoutError"].includes(error.name))
    return new GeminiOperationError("request unavailable", true);
  return new GeminiOperationError("invalid response");
}

export async function retryGemini<T>(operation: () => Promise<T>) {
  try {
    return await operation();
  } catch (error) {
    const failure = classifyError(error);
    if (!failure.retryable) throw failure;
  }

  await new Promise((resolve) => setTimeout(resolve, 750));
  try {
    return await operation();
  } catch (error) {
    throw classifyError(error);
  }
}
