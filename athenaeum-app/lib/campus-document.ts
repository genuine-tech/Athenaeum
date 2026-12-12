// Shared by the import tool and the server. No identity or path comes from a URL.
export const documents = {
  "hall-ticket": { bucket: "exam-tickets", filename: "hall-ticket.pdf" },
  "fee-statement": { bucket: "fee-statements", filename: "fee-statement.pdf" },
} as const;

export type DocumentKind = keyof typeof documents;

export function documentKind(value: unknown): DocumentKind {
  if (value === "hall-ticket" || value === "fee-statement") return value;
  throw Error("Unsupported campus document.");
}

export const documentLimit = 4 * 1024 * 1024;

export function isDocumentId(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(value);
}

export function documentPath(account: string) {
  if (!isDocumentId(account)) {
    throw Error("Expected a Supabase user UUID.");
  }
  return account + "/current.pdf";
}

export function validDocumentDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const day = new Date(value + "T00:00:00Z");
  return Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === value;
}

export function campusDate(now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(now);
}

export function checkDocumentPdf(bytes: Uint8Array) {
  if (!bytes.length || bytes.length > documentLimit) return false;
  const decoder = new TextDecoder();
  return decoder.decode(bytes.subarray(0, 5)) === "%PDF-" &&
    decoder.decode(bytes.subarray(-1024)).trimEnd().endsWith("%%EOF");
}

export type DocumentStatus =
  | { state: "empty" | "expired" }
  | { state: "ready"; bytes: number; expiry: string; revision: string };

export function documentStatus(file: {
  size?: number;
  contentType?: string;
  metadata?: Record<string, unknown>;
}, today = campusDate()): DocumentStatus {
  const { expiry, revision, digest } = file.metadata ?? {};
  if (!validDocumentDate(expiry) || !isDocumentId(revision) ||
      typeof digest !== "string" || !/^[a-f0-9]{64}$/.test(digest) ||
      file.contentType !== "application/pdf" || !file.size ||
      !Number.isSafeInteger(file.size) || file.size < 1 || file.size > documentLimit) {
    throw Error("Incomplete document record.");
  }
  if (expiry < today) return { state: "expired" };
  return { state: "ready", bytes: file.size, expiry, revision };
}
