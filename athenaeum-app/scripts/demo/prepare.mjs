import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { setTimeout as wait } from "node:timers/promises";

export function renderFiles(items) {
  const script = fileURLToPath(new URL("./render.py", import.meta.url));
  const run = spawnSync(process.env.PYTHON || "python", [script], {
    input: JSON.stringify(items), encoding: "utf8", timeout: 30000, maxBuffer: 4 * 1024 * 1024,
  });
  if (run.status !== 0) throw Error("PDF rendering failed. Use Python 3 with ReportLab.");
  const files = JSON.parse(run.stdout);
  return new Map(items.map(item => {
    const bytes = Buffer.from(files[item.key], "base64");
    if (bytes.subarray(0, 5).toString() !== "%PDF-" || !bytes.toString("ascii").trimEnd().endsWith("%%EOF"))
      throw Error("Invalid PDF for " + item.key);
    return [item.id, bytes];
  }));
}

export function normalize(values) {
  if (!Array.isArray(values) || values.length !== 768 || !values.every(Number.isFinite))
    throw Error("Invalid Gemini vector");
  const norm = Math.hypot(...values);
  if (!Number.isFinite(norm) || !norm) throw Error("Invalid Gemini magnitude");
  return values.map(x => x / norm);
}

// Validate all embeddings before publishing the first file. No dummy vectors.
export async function prepareVectors(items, key, request = fetch) {
  if (!key && items.length) throw Error("GEMINI_API_KEY required for new documents");
  const model = "models/gemini-embedding-001";
  const vectors = new Map();
  for (let start = 0; start < items.length; start += 6) {
    const batch = items.slice(start, start + 6);
    const requests = batch.map(item => ({
      model, content: { parts: [{ text: item.text }] }, outputDimensionality: 768,
    }));
    for (let attempt = 0; ; attempt++) {
      const result = await request("https://generativelanguage.googleapis.com/v1beta/" + model + ":batchEmbedContents", {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(45000),
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({ requests }),
      });
      if (!result.ok) {
        if (attempt < 2 && (result.status === 429 || result.status >= 500)) {
          await wait(15000 * (attempt + 1));
          continue;
        }
        throw Error("Gemini embedding batch failed with HTTP " + result.status);
      }
      const { embeddings } = await result.json();
      if (!Array.isArray(embeddings) || embeddings.length !== batch.length) throw Error("Incomplete embedding batch");
      batch.forEach((item, i) => vectors.set(item.id, normalize(embeddings[i].values)));
      break;
    }
  }
  return vectors;
}
