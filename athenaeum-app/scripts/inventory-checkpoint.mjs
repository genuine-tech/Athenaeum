import { lstat, readFile } from "node:fs/promises";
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

export function serialize(value) {
  const data = JSON.stringify(value);
  return JSON.stringify({ data, checksum: digest(data) }) + "\n";
}

export async function loadCheckpoint(path, scope) {
  let info;
  try {
    info = await lstat(path);
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw new Error("checkpoint_unavailable");
  }
  if (!info.isFile() || info.size > 16384) throw new Error("checkpoint_invalid");
  const raw = await readFile(path, "utf8").catch(() => { throw new Error("checkpoint_unavailable"); });
  let value;
  try {
    const { data, checksum } = JSON.parse(raw);
    if (typeof data !== "string" || digest(data) !== checksum) throw new Error();
    value = JSON.parse(data);
    const members = value.members;
    if (value.version !== 1 || !Array.isArray(members) || !members.length || members.length > 200 ||
        members.some(id => typeof id !== "string" || !/^[a-f0-9]{64}$/.test(id)) ||
        new Set(members).size !== members.length) throw new Error();
  } catch {
    throw new Error("checkpoint_invalid");
  }
  if (value.scope !== scope) throw new Error("checkpoint_mismatch");
  return value;
}
