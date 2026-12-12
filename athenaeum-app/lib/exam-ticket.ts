// Shared by the import tool and the server. No identity or path comes from a URL.
export const ticketBucket = "exam-tickets";
export const ticketLimit = 4 * 1024 * 1024;

export function ticketPath(account: string) {
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(account)) {
    throw Error("Expected a Supabase user UUID.");
  }
  return account + "/current.pdf";
}

export function validTicketDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const day = new Date(value + "T00:00:00Z");
  return Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === value;
}

export function campusDate(now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(now);
}

export function checkTicketPdf(bytes: Uint8Array) {
  if (!bytes.length || bytes.length > ticketLimit) return false;
  const decoder = new TextDecoder();
  return decoder.decode(bytes.subarray(0, 5)) === "%PDF-" &&
    decoder.decode(bytes.subarray(-1024)).trimEnd().endsWith("%%EOF");
}

export type TicketStatus =
  | { state: "empty" | "expired" }
  | { state: "ready"; bytes: number; expiry: string; revision: string };

export function ticketStatus(file: {
  size?: number;
  contentType?: string;
  metadata?: Record<string, unknown>;
}, today = campusDate()): TicketStatus {
  const { expiry, revision, digest } = file.metadata ?? {};
  if (!validTicketDate(expiry) || typeof revision !== "string" || !/^[a-f0-9-]{36}$/.test(revision) ||
      typeof digest !== "string" || !/^[a-f0-9]{64}$/.test(digest) ||
      file.contentType !== "application/pdf" || !file.size ||
      !Number.isSafeInteger(file.size) || file.size < 1 || file.size > ticketLimit) {
    throw Error("Incomplete exam ticket record.");
  }
  if (expiry < today) return { state: "expired" };
  return { state: "ready", bytes: file.size, expiry, revision };
}
