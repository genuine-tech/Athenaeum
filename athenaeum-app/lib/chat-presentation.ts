export const messageLimit = 4000;

type CitationData = {
  cited_resource_ids?: unknown;
  source_titles?: Record<string, unknown>;
  evidence?: unknown;
};

export function buildSources(data: CitationData) {
  const ids = Array.isArray(data.cited_resource_ids)
    ? data.cited_resource_ids.filter((id): id is string => typeof id === "string" && !!id.trim())
    : [];
  const evidence = Array.isArray(data.evidence) ? data.evidence : [];
  return [...new Set(ids)].map((id, index) => {
    const title = data.source_titles?.[id];
    const quotes = evidence
      .filter(item => item?.resourceId === id && typeof item.quote === "string" && item.quote.trim())
      .map((item): string => item.quote.trim());
    return {
      id,
      title: typeof title === "string" && title.trim() ? title.trim() : "Library resource " + (index + 1),
      quotes: [...new Set(quotes)],
    };
  });
}

export function answerWithReferences(
  text: string,
  sources: { id: string; title: string }[],
  origin: string,
  related = false,
) {
  if (!sources.length) return text;
  const numbered = text.replace(/\[Source:\s*([^\]]+)\]/gi, (marker, id: string) => {
    const index = sources.findIndex(source => source.id === id.trim());
    return index < 0 ? marker : "[" + (index + 1) + "]";
  });
  const links = sources.map(({ id, title }, i) => {
    const label = title.replace(/[\[\]\\]/g, "").replace(/\s+/g, " ").trim();
    return (i + 1) + ". [" + label + "](" + origin + "/resources/" + encodeURIComponent(id) + ")";
  });
  return [numbered, related ? "Related reading" : "Sources", links.join("\n")].join("\n\n");
}
