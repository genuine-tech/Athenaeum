export interface PrepTarget {
  company: string;
  role: string;
}

interface PracticeQuestion {
  topic: string;
  question: string;
  hint: string;
}

export interface PrepGuide {
  interviewFocus: string;
  technicalQuestions: PracticeQuestion[];
  behavioralTip: string;
  dosAndDonts: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function hasText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isPracticeQuestion(value: unknown): value is PracticeQuestion {
  return (
    isRecord(value) &&
    hasText(value.topic) &&
    hasText(value.question) &&
    hasText(value.hint)
  );
}

export function readPrepGuide(value: unknown): PrepGuide | null {
  if (!isRecord(value)) return null;
  const { interviewFocus, technicalQuestions, behavioralTip, dosAndDonts } =
    value;

  if (
    !hasText(interviewFocus) ||
    !Array.isArray(technicalQuestions) ||
    technicalQuestions.length === 0 ||
    !technicalQuestions.every(isPracticeQuestion) ||
    !hasText(behavioralTip) ||
    !Array.isArray(dosAndDonts) ||
    !dosAndDonts.every(hasText)
  ) {
    return null;
  }

  return { interviewFocus, technicalQuestions, behavioralTip, dosAndDonts };
}

export function readPrepResponse(value: unknown) {
  if (!isRecord(value)) return null;
  const guide = readPrepGuide(value.prepData);
  return guide ? { guide, isSample: value.source !== "gemini" } : null;
}

export function prepTargetKey(target: PrepTarget) {
  return JSON.stringify([target.company, target.role]);
}
