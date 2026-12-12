type Audit = {
  mode: "audit";
  state: "verified" | "drift";
  expected: number;
  missing: number;
  changed: number;
  stock: number;
  available: number;
};
type Delivery = {
  mode: "preview" | "apply";
  state: "current" | "preview" | "applied";
  copies: number;
  skipped: number;
};
type Problem = {
  mode: "audit" | "preview" | "apply";
  state: "incomplete" | "blocked" | "forbidden" | "limit" | "failed" | "unresolved_delivery";
};
export type InventoryStatus = (Audit | Delivery | Problem) & { finished: string };

function count(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

// Never return raw messages, file data or arbitrary keys from a local receipt.
export function inventoryStatus(input: unknown, now = Date.now()): InventoryStatus | null {
  if (!input || typeof input !== "object") return null;
  const row = input as Record<string, unknown>;
  const { mode, state, finished, ok } = row;
  if (mode !== "audit" && mode !== "preview" && mode !== "apply") return null;
  if (typeof finished !== "string" || !Number.isFinite(Date.parse(finished)) ||
      new Date(finished).toISOString() !== finished || Date.parse(finished) > now) return null;

  if (mode === "audit" && (state === "verified" || state === "drift")) {
    const { expected, missing, changed, stock, available } = row;
    if (!count(expected) || !expected || !count(missing) || !count(changed) ||
        !count(stock) || !count(available) || available > stock || missing + changed > expected ||
        ok !== (state === "verified") || ok !== (missing + changed === 0)) return null;
    return { mode, state, finished, expected, missing, changed, stock, available };
  }
  if (mode !== "audit" && (state === "current" ||
      (state === "preview" && mode === "preview") || (state === "applied" && mode === "apply"))) {
    const { copies, skipped } = row;
    if (!count(copies) || !count(skipped) || ok !== true ||
        (copies === 0) !== (state === "current") || (!skipped && !copies) || copies + skipped > 200) return null;
    return { mode, state, finished, copies, skipped };
  }
  if (ok !== false || typeof state !== "string") return null;
  if (mode !== "audit" && (state === "blocked" || state === "forbidden" || state === "incomplete" ||
      state === "limit" || state === "unresolved_delivery")) return { mode, state, finished };
  return { mode, state: "failed", finished };
}

const problem = {
  blocked: "Check the source file for invalid rows.",
  forbidden: "The sync account no longer has inventory access.",
  incomplete: "Copies are missing from the export. Restore the complete file.",
  unresolved_delivery: "Replay the last complete export to confirm the previous write.",
  limit: "This batch exceeds the automatic import limit.",
  failed: "Review the job on the scheduler host before retrying.",
};

export function statusSummary(result: InventoryStatus) {
  if ("expected" in result) {
    const { expected, missing, changed, stock, available } = result;
    const title = result.state === "verified"
      ? `${expected} of ${expected} digital ${expected === 1 ? "title" : "titles"} matched`
      : `${missing} missing · ${changed} changed`;
    return { title, note: stock ? `Read-only audit · ${available} of ${stock} print ${stock === 1 ? "copy" : "copies"} available` : "Read-only audit · No print copies registered",
      warning: result.state === "drift" };
  }
  if ("copies" in result) {
    const { copies, skipped, state } = result;
    const amount = (n: number) => n + (n === 1 ? " copy" : " copies");
    const title = state === "current" ? amount(skipped) + " already registered"
      : amount(copies) + (state === "applied" ? " added" : " ready to add");
    const note = result.mode === "preview" ? "Preview only · No changes made"
      : state === "current" ? "Scheduled import · No changes needed" : "Scheduled import · " + skipped + " unchanged";
    return { title, note, warning: false };
  }
  const mode = { audit: "Audit", preview: "Preview", apply: "Import" }[result.mode];
  return { title: mode + " needs review", note: problem[result.state], warning: true };
}
