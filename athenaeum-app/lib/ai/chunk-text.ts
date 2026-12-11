export function chunkText(text: string, chunkSize = 1000, overlap = 200) {
  const chunks: string[] = [];
  if (!Number.isSafeInteger(chunkSize) || chunkSize < 1) return chunks;

  const shared = Number.isFinite(overlap)
    ? Math.min(chunkSize - 1, Math.max(0, Math.trunc(overlap)))
    : 0;
  let start = 0;

  while (start < text.length) {
    let end = Math.min(start + chunkSize, text.length);
    if (end < text.length) {
      const window = text.slice(start, end);
      const boundary = Math.max(window.lastIndexOf(". "), window.lastIndexOf("\n"));
      if (boundary > chunkSize * 0.5) end = start + boundary + 1;
    }

    const chunk = text.slice(start, end).trim();
    if (chunk.length > 50) chunks.push(chunk);
    if (end === text.length) break;

    start = Math.max(start + 1, end - shared);
  }

  return chunks;
}
