export type Question = {
  question: string;
  options: string[];
  correct: string;
  explanation?: string;
};
export type Card = { front: string; back: string };
export type Aid =
  | { kind: "summary"; text: string }
  | { kind: "quiz"; questions: Question[] }
  | { kind: "flashcards"; cards: Card[] };
export type Kind = Aid["kind"];

function nonempty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function readQuestion(value: unknown): Question | null {
  if (!value || typeof value !== "object") return null;
  const { question, options, correctIndex, correct, explanation } = value as Record<string, unknown>;
  if (!nonempty(question) || !Array.isArray(options) || options.length < 2 ||
      options.length > 26 || !options.every(nonempty)) return null;

  const labels = options.map((option, index) => {
    const letter = String.fromCharCode(65 + index);
    const prefix = new RegExp("^" + letter + "[.)]\\s+", "i");
    return option.trim().replace(prefix, "").trim();
  });
  if (!labels.every(nonempty) || new Set(labels).size !== labels.length) return null;

  const answer = nonempty(correct) ? correct.trim() : "";
  const index = typeof correctIndex === "number" ? correctIndex
    : /^[a-z]$/i.test(answer) ? answer.toUpperCase().charCodeAt(0) - 65
    : options.findIndex((option, i) => answer === option.trim() || answer === labels[i]);
  if (!Number.isInteger(index) || index < 0 || index >= labels.length) return null;
  return {
    question: question.trim(),
    options: labels,
    correct: String.fromCharCode(65 + index),
    explanation: nonempty(explanation) ? explanation.trim() : undefined,
  };
}

export function readAid(kind: Kind, value: unknown): Aid | null {
  if (typeof value === "string" && /^[\[{]/.test(value.trim())) {
    try {
      value = JSON.parse(value);
    } catch {
      if (kind !== "summary" || /^\s*\{\s*"/.test(value as string)) return null;
    }
  }
  const obj = value && typeof value === "object" ? value as Record<string, unknown> : {};
  if (kind === "summary") {
    const text = typeof value === "string" ? value : obj.summary;
    if (nonempty(text)) return { kind, text: text.trim() };
    if (!nonempty(obj.tldr)) return null;
    const lines = [obj.tldr];
    for (const [heading, items] of [["Key formulas", obj.keyFormulas], ["Exam tips", obj.examTips]] as const) {
      if (Array.isArray(items) && items.some(nonempty))
        lines.push("## " + heading, ...items.filter(nonempty).map(item => "- " + item));
    }
    return { kind, text: lines.join("\n") };
  }
  const entries = Array.isArray(value) ? value : kind === "quiz" ? obj.questions : obj.cards;
  if (!Array.isArray(entries) || !entries.length) return null;
  if (kind === "quiz") {
    const questions = entries.map(readQuestion);
    return questions.every(q => q !== null) ? { kind, questions } : null;
  }
  if (!entries.every(card => nonempty(card?.front) && nonempty(card?.back))) return null;
  return { kind, cards: entries.map(({ front, back }) => ({ front: front.trim(), back: back.trim() })) };
}

// Keep older and instructor-authored decks readable. Apply the generation
// contract only to new model output, before it can enter the shared cache.
export function validGeneratedAid(kind: Kind, value: unknown) {
  const aid = readAid(kind, value);
  if (!aid) return false;
  const distinct = (items: string[]) =>
    new Set(items.map(item => item.trim().toLowerCase().replace(/\s+/g, " "))).size === items.length;
  switch (aid.kind) {
    case "summary":
      return aid.text.split(/\s+/).length <= 500;
    case "quiz":
      return aid.questions.length >= 5 && aid.questions.length <= 8 &&
        distinct(aid.questions.map(q => q.question)) &&
        aid.questions.every(q => q.options.length === 4 && nonempty(q.explanation));
    case "flashcards":
      return aid.cards.length >= 8 && aid.cards.length <= 12 &&
        distinct(aid.cards.map(card => card.front));
  }
}
