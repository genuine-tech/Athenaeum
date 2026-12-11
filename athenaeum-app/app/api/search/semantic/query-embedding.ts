import { createHash } from "node:crypto";
import { embedText } from "@/lib/ai/embedding";

const maxEntries = 48;
const maxAge = 5 * 60 * 1_000;
const cache = new Map<string, { vector: number[]; expiresAt: number }>();

export async function getVaultEmbedding(query: string, signal: AbortSignal) {
  signal.throwIfAborted();
  const key = createHash("sha256").update(query).digest("hex");
  const cached = cache.get(key);
  if (cached) {
    cache.delete(key);
    if (cached.expiresAt > Date.now()) {
      cache.set(key, cached);
      return cached.vector;
    }
  }

  const vector = await embedText(query, signal);
  signal.throwIfAborted();
  cache.set(key, { vector, expiresAt: Date.now() + maxAge });
  if (cache.size > maxEntries) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  return vector;
}
