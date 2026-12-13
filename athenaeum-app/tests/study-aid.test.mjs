import assert from "node:assert/strict";
import test from "node:test";
import { readAid, validGeneratedAid } from "../lib/study-aid.ts";

const questions = Array.from({ length: 5 }, (_, i) => ({
  question: "Compute " + i + " multiplied by zero.",
  options: ["0", "1", "2", "3"], correct: "A", explanation: "Any number times zero is zero.",
}));

test("new quizzes require distinct questions with four options, an answer and explanation", () => {
  assert.ok(validGeneratedAid("quiz", { questions }));
  assert.ok(!validGeneratedAid("quiz", { questions: questions.slice(1) }));
  for (const change of [
    { question: questions[1].question.toUpperCase() }, { explanation: " " }, { correct: "E" },
    { options: ["0", "1", "2"] }, { options: ["A. 0", "0", "2", "3"] },
  ]) {
    const changed = [{ ...questions[0], ...change }, ...questions.slice(1)];
    assert.equal(validGeneratedAid("quiz", { questions: changed }), false);
  }
});

test("legacy answer indices and short curated decks remain readable", () => {
  const parsed = readAid("quiz", [{ ...questions[0], correct: undefined, correctIndex: 0 }]);
  assert.equal(parsed.questions[0].correct, "A");
  const cards = Array.from({ length: 8 }, (_, i) => ({ front: "Q" + i, back: "Answer" }));
  assert.ok(readAid("flashcards", { cards: cards.slice(0, 2) }));
  assert.equal(validGeneratedAid("flashcards", { cards: cards.slice(0, 2) }), false);
  assert.ok(validGeneratedAid("flashcards", { cards }));
  assert.equal(validGeneratedAid("flashcards", { cards: [...cards, cards[0]] }), false);
});

test("summaries reject blank or oversized model output", () => {
  assert.ok(validGeneratedAid("summary", { summary: "A useful definition." }));
  for (const summary of [" ", "word ".repeat(501)])
    assert.equal(validGeneratedAid("summary", { summary }), false);
});
