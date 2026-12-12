import { validateInventoryCsv } from "../lib/inventory-csv.ts";
import { omissions, snapshot } from "./inventory-checkpoint.mjs";
import { inventoryTotals } from "../lib/inventory.ts";

// Recompute the plan every cycle, including for unchanged files. Database
// changes or a lost commit response can invalidate a local file checksum.
export async function synchronize({ read, rpc, apply = false, maxAdd = 20, history, checkpoint }) {
  const text = await read();
  const { inputs, issues } = validateInventoryCsv(text);
  const blocked = problems => ({ state: "blocked", issues: problems });
  if (issues.length) return blocked(issues);
  const plan = await rpc(inputs, null);
  if (plan.state === "issues") return blocked(plan.issues);
  if (plan.state === "forbidden") return { state: "forbidden" };
  if (plan.state !== "review" || plan.entries?.length !== inputs.length ||
      !/^[a-f0-9]{64}$/.test(plan.revision) ||
      plan.entries.some((item, i) => item.accession !== inputs[i].accession ||
        !["skip", "add", "create"].includes(item.action))) throw new Error("invalid_plan");
  const totals = inventoryTotals(plan.entries);
  const accessions = inputs.map(row => row.accession);
  const next = checkpoint && snapshot(checkpoint.scope, accessions);
  if (checkpoint?.pending) {
    const missing = omissions(checkpoint.pending, next);
    if (missing) return { state: "unresolved_delivery", missingFromPending: missing };
  }
  const absent = checkpoint?.previous && omissions(checkpoint.previous, next);
  if (absent) return { state: "incomplete", ...totals, absentSincePrevious: absent };

  const accepted = async state => {
    if (apply && checkpoint) await checkpoint.confirm(next);
    const missing = checkpoint ? absent ?? undefined : history?.(accessions);
    return { state, ...totals, ...(missing !== undefined && { absentSincePrevious: missing }) };
  };
  if (!totals.copies) {
    // A current plan can still advance the baseline after a lost RPC reply.
    if (apply && checkpoint && text !== await read()) return { state: "source_changed" };
    return accepted("current");
  }
  if (!apply) return { state: "preview", ...totals };
  if (!Number.isInteger(maxAdd) || maxAdd < 1 || maxAdd > 200 || totals.copies > maxAdd)
    return { state: "limit", ...totals };

  // Only write the exact file we planned. The database checks the revision
  // again under a transaction lock before inserting any copies.
  if (text !== await read()) return { state: "source_changed" };
  if (checkpoint) await checkpoint.prepare(next);
  const result = await rpc(inputs, plan.revision);
  if (checkpoint && ["issues", "changed", "forbidden"].includes(result.state)) {
    await checkpoint.reject();
  }
  if (result.state === "issues") return blocked(result.issues);
  if (["changed", "forbidden"].includes(result.state)) return { state: result.state };
  if (result.state !== "applied" || result.added !== totals.copies)
    throw new Error("unconfirmed_write");
  return accepted("applied");
}

// Compare only consecutive verified snapshots of this feed. A missing row is
// a signal for the operator, never permission to withdraw a circulating copy.
export function deliveryHistory() {
  let previous;
  return accessions => {
    const next = new Set(accessions);
    const missing = previous?.filter(value => !next.has(value)).length;
    previous = accessions;
    return missing;
  };
}
