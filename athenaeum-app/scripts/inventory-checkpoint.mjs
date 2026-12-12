import { createHash } from "node:crypto";
import { resolve } from "node:path";

function digest(value) {
  return createHash("sha256").update(value).digest("hex");
}

// Keep the feed URL (including query parameters), database address and
// raw accession identifiers out of state files and event logs.
export function feedScope({ database, file, url }) {
  return digest(JSON.stringify([database, file ? resolve(file) : url]));
}

export function snapshot(scope, accessions) {
  const members = accessions.map(value => digest(scope + ":" + value)).sort();
  return { version: 1, scope, members };
}

export function omissions(previous, next) {
  const seen = new Set(next.members);
  return previous.members.filter(member => !seen.has(member)).length;
}
