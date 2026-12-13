import { catalogue } from "./catalogue.mjs";
import { normalize } from "./prepare.mjs";

export function resourceRow(item, subjects, fileUrl) {
  const matches = subjects.filter(s => s.code === item.code);
  if (matches.length !== 1) throw Error("Expected exactly one subject " + item.code);
  const previous = item.year === "2019-2020";
  return {
    id: item.id, subject_id: matches[0].id, uploader_id: null,
    title: "[Demo] " + item.title, academic_year: item.year, resource_type: item.type,
    status: "processing", file_url: fileUrl, file_type: "application/pdf",
    ai_summary: item.type === "syllabus" ? item.pages[0].map(([heading]) => heading).join(" · ")
      : item.type === "question_paper" ? "Practice questions with a separate answer key. " + item.pages[0][0][1]
      : item.pages[0][0][1],
    ai_tags: ["Demo", item.code, item.type, ...(previous ? ["Older syllabus"] : [])],
    freshness_score: previous ? 0.25 : 1,
    supersedes_resource_id: item.key === "OS202-syllabus"
      ? catalogue.find(row => row.key === "OS202-previous").id : null,
  };
}

// Existing user content and moderation decisions are never overwritten.
export function planImport(items, subjects, url, existing, chunks, aids) {
  return items.map(item => {
    const row = resourceRow(item, subjects, url(item.path));
    const current = existing.find(record => record.id === item.id);
    if (current && (!["ready", "processing"].includes(current.status) ||
        ["title", "uploader_id", "file_url", "subject_id", "resource_type", "academic_year"]
          .some(key => current[key] !== row[key]))) throw Error("Resource conflict: " + item.key);
    const passages = chunks.filter(chunk => chunk.resource_id === item.id);
    const [passage] = passages;
    if (passages.length > 1 || (passage && (passage.id !== item.id ||
        passage.chunk_index !== 0 || passage.content !== item.text)))
      throw Error("Passage conflict: " + item.key);
    if (passage) normalize(typeof passage.embedding === "string" ? JSON.parse(passage.embedding) : passage.embedding);
    return {
      item, row, insert: !current, publish: current?.status !== "ready",
      embed: !passage, cards: item.cards.length > 0 && !aids.some(a => a.resource_id === item.id && a.aid_type === "flashcards"),
    };
  });
}
