import { geminiHttpError, GeminiOperationError, retryGemini } from "./gemini-errors";

const embeddingModel = "gemini-embedding-001";
const dimensions = 768;

export async function embedText(text: string, signal?: AbortSignal) {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) throw new GeminiOperationError("missing key");
  if (!text.trim()) throw new Error("Embedding input is empty.");

  return retryGemini(async () => {
    const timeout = AbortSignal.timeout(10_000);
    let response: Response;
    try {
      response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${embeddingModel}:embedContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({ content: { parts: [{ text }] }, outputDimensionality: dimensions }),
        redirect: "error",
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
    } catch {
      signal?.throwIfAborted();
      throw new GeminiOperationError("request unavailable", true);
    }
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const details = payload?.error?.details;
      const invalidKey = Array.isArray(details) && details.some((detail) => detail?.reason === "API_KEY_INVALID");
      throw geminiHttpError(response.status, invalidKey);
    }
    const values: unknown = payload?.embedding?.values;
    if (!Array.isArray(values) || values.length !== dimensions ||
        !values.every((value) => typeof value === "number" && Number.isFinite(value))) {
      throw new GeminiOperationError("invalid response");
    }
    const magnitude = Math.hypot(...values);
    if (!Number.isFinite(magnitude) || magnitude === 0)
      throw new GeminiOperationError("invalid response");
    return values.map((value) => value / magnitude);
  }, signal);
}
