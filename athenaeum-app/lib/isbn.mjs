// @ts-check
/** @param {string} value */
function compact(value) {
  return value.replace(/[\s\u2010-\u2015-]/g, "").toUpperCase();
}

// Store a single 13-digit key per edition. Match older catalogue records by
// the equivalent 10-digit key too, including a possible X check character.
/** @param {string} value */
export function editionNumbers(value) {
  const code = compact(value);
  const short = /^\d{9}[\dX]$/.test(code);
  if (!short && !/^97[89]\d{10}$/.test(code)) return null;

  const base = short ? "978" + code.slice(0, 9) : code.slice(0, 12);
  const check = [...base].reduce((total, n, i) => total + Number(n) * (i % 2 ? 3 : 1), 0);
  const isbn = base + ((10 - check % 10) % 10);
  /** @type {string | null} */
  let isbn10 = null;
  if (base.startsWith("978")) {
    const digits = base.slice(3);
    const sum = [...digits].reduce((total, n, i) => total + Number(n) * (10 - i), 0);
    const last = (11 - sum % 11) % 11;
    isbn10 = digits + (last === 10 ? "X" : String(last));
  }
  if (code !== (short ? isbn10 : isbn)) return null;
  return { isbn, isbn10 };
}

/**
 * Search both forms of a complete ISBN. Partial queries still match the
 * physical label, but an incorrect check digit is never used for conversion.
 * @param {string | null} stored
 * @param {string} query
 */
export function matchesIsbn(stored, query) {
  if (!stored) return false;
  const digits = compact(query.replace(/^isbn(?:-1[03])?\s*:?\s*/i, ""));
  if (!/^\d+X?$/.test(digits)) return false;
  if (compact(stored).includes(digits)) return true;
  const alternate = editionNumbers(digits);
  return alternate !== null && alternate.isbn === editionNumbers(stored)?.isbn;
}
