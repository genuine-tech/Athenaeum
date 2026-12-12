export type LibraryBook = {
  id: string;
  title: string;
  authors: string;
  category: string;
  course_code: string | null;
  isbn: string | null;
  call_no: string | null;
  rack: string | null;
  read_url: string | null;
  total: number;
  available: number;
};

export type ShelfItem = {
  id: string;
  book: string;
  accession: string;
  renewed: boolean;
} & ({ pickup: string; due: null } | { pickup: null; due: string });

export type LibrarySnapshot = {
  today: string;
  catalog: LibraryBook[];
  items: ShelfItem[];
  staff: boolean;
  canImport: boolean;
};

export type LibraryAction =
  | { action: "hold" | "renew" | "cancel"; target: string }
  | { action: "checkout" | "return"; target: string; accession: string };

const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

export function parseLibraryAction(input: unknown): LibraryAction | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const { action, target, accession } = input as Record<string, unknown>;
  if (typeof target !== "string" || !uuid.test(target)) return null;
  const count = Object.keys(input).length;
  if (count === 2 && (action === "hold" || action === "renew" || action === "cancel"))
    return { action, target };
  if (count === 3 && (action === "checkout" || action === "return") &&
      typeof accession === "string" && accession.trim() && accession.length <= 80)
    return { action, target, accession: accession.trim() };
  return null;
}

export function readingLink(value: string | null): string | null {
  if (!value || !URL.canParse(value)) return null;
  const url = new URL(value);
  return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
}

export function matchesBook(book: LibraryBook, query: string) {
  const normalized = query.trim().toLowerCase();
  const isbn = book.isbn?.replace(/[\s-]/g, "").toLowerCase();
  const digits = normalized.replace(/[\s-]/g, "");
  if (/^\d+[0-9x]*$/.test(digits) && isbn?.includes(digits)) return true;
  const fields = [book.title, book.authors, book.category, book.course_code,
    book.isbn, book.call_no, book.rack].join(" ").toLowerCase();
  return normalized.split(/\s+/).every(word => fields.includes(word));
}
