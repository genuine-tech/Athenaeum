import { SchemaType, type ResponseSchema } from "@google/generative-ai";
import { resourceFormats } from "@/lib/resource-formats";

type ResourceFormat = (typeof resourceFormats)[number][0];

export interface ClassificationResult {
  subject_guess: string;
  resource_type: ResourceFormat;
  academic_year_guess: string | null;
  tags: string[];
  summary: string;
  search_excerpt: string;
  confidence: number;
  is_academic_content: boolean;
}

export const classificationSchema: ResponseSchema = {
  type: SchemaType.OBJECT,
  properties: {
    subject_guess: { type: SchemaType.STRING },
    resource_type: {
      type: SchemaType.STRING,
      format: "enum",
      enum: resourceFormats.map(([key]) => key),
    },
    academic_year_guess: { type: SchemaType.STRING, nullable: true },
    tags: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    summary: { type: SchemaType.STRING },
    search_excerpt: { type: SchemaType.STRING },
    confidence: { type: SchemaType.NUMBER },
    is_academic_content: { type: SchemaType.BOOLEAN },
  },
  required: ["subject_guess", "resource_type", "academic_year_guess", "tags", "summary", "search_excerpt", "confidence", "is_academic_content"],
};

export function readClassification(response: string): ClassificationResult {
  const json: unknown = JSON.parse(response.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, "$1"));
  if (!json || typeof json !== "object" || Array.isArray(json))
    throw new Error("Gemini returned an invalid classification.");

  const value = json as Record<string, unknown>;
  const resourceType = resourceFormats.find(([type]) => type === value.resource_type)?.[0];
  if (!resourceType ||
      typeof value.subject_guess !== "string" || !value.subject_guess.trim() ||
      typeof value.summary !== "string" || !value.summary.trim() ||
      typeof value.search_excerpt !== "string" ||
      typeof value.confidence !== "number" || !Number.isFinite(value.confidence) ||
      value.confidence < 0 || value.confidence > 1 ||
      typeof value.is_academic_content !== "boolean" ||
      (value.academic_year_guess !== null && typeof value.academic_year_guess !== "string") ||
      !Array.isArray(value.tags) || !value.tags.every((tag) => typeof tag === "string")) {
    throw new Error("Gemini returned an invalid classification.");
  }

  const tags = value.tags.map((tag: string) => tag.trim()).filter(Boolean);
  return {
    subject_guess: value.subject_guess.trim(),
    resource_type: resourceType,
    academic_year_guess: value.academic_year_guess?.trim() || null,
    tags: [...new Set(tags)].slice(0, 12),
    summary: value.summary.trim(),
    search_excerpt: value.search_excerpt.trim().slice(0, 3_000),
    confidence: value.confidence,
    is_academic_content: value.is_academic_content,
  };
}
