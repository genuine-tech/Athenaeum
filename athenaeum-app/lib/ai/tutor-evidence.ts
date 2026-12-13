export type Passage = { resourceId: string; resourceTitle: string; content: string };
export type Evidence = { resourceId: string; quote: string };

const normalize = (s: string) => s.replace(/\s+/gu, " ").trim();

export function groundedAnswer(raw: unknown, passages: Passage[]) {
  const parts = (raw as { parts?: unknown } | null)?.parts;
  if (!Array.isArray(parts) || parts.length > 8) throw Error("Invalid Tutor response");
  const evidence: Evidence[] = [];
  const ids = new Set<string>();
  const paragraphs = parts.map(part => {
    const { text, source, quote } = part ?? {};
    if (typeof text !== "string" || !text.trim() || text.length > 2000 ||
        /\[\s*source\s*:/i.test(text) || !Number.isInteger(source) ||
        typeof quote !== "string") throw Error("Invalid Tutor claim");
    const passage = passages[source - 1];
    const excerpt = normalize(quote);
    if (!passage || excerpt.length < 12 || excerpt.length > 600 ||
        !normalize(passage.content).includes(excerpt)) throw Error("Unverified Tutor citation");
    ids.add(passage.resourceId);
    evidence.push({ resourceId: passage.resourceId, quote: excerpt });
    return text.trim() + " [Source: " + passage.resourceId + "]";
  });
  return {
    answer: paragraphs.join("\n\n") || "I couldn't find support for that question in the selected materials. Try another subject or a more specific question.",
    citedResourceIds: [...ids],
    evidence,
  };
}
