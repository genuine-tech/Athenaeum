import { SchemaType, type ResponseSchema } from "@google/generative-ai";
import type { Kind } from "@/lib/study-aid";

const text = { type: SchemaType.STRING } as const;
function record(properties: Record<string, ResponseSchema>): ResponseSchema {
  return { type: SchemaType.OBJECT, properties, required: Object.keys(properties) };
}

export const studySchema: Record<Kind, ResponseSchema> = {
  summary: record({ summary: text }),
  quiz: record({
    questions: {
      type: SchemaType.ARRAY, minItems: 5, maxItems: 8,
      items: record({
        question: text,
        options: { type: SchemaType.ARRAY, items: text, minItems: 4, maxItems: 4 },
        correct: { type: SchemaType.STRING, format: "enum", enum: ["A", "B", "C", "D"] },
        explanation: text,
      }),
    },
  }),
  flashcards: record({
    cards: { type: SchemaType.ARRAY, minItems: 8, maxItems: 12, items: record({ front: text, back: text }) },
  }),
};
