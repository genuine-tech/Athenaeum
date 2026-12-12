import { lstat, open, readFile, rename, unlink } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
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

// Same-directory replacement leaves the last verified delivery intact if
// writing the new state fails or the process stops before rename.
export async function saveCheckpoint(path, value) {
  const temp = path + "." + randomUUID() + ".tmp";
  let handle;
  try {
    handle = await open(temp, "wx", 0o600);
    try {
      await handle.writeFile(serialize(value));
      await handle.sync();
    } finally {
      await handle.close();
    }
    await rename(temp, path);
  } catch {
    if (handle) await unlink(temp).catch(() => {});
    throw new Error("checkpoint_write_failed");
  }
}

// Hold the lock across load, RPCs and publication. Never steal a lock based
// on age alone, because a slow writer may still be in a database transaction.
export async function withWriter(path, run) {
  const lock = path + ".lock";
  const owner = await open(lock, "wx", 0o600).catch(error => {
    throw new Error(error.code === "EEXIST" ? "checkpoint_busy" : "checkpoint_unavailable");
  });
  try {
    return await run();
  } finally {
    try {
      await owner.close();
      await unlink(lock);
    } catch {
      throw new Error("checkpoint_unlock_failed");
    }
  }
}

// A committed database transaction and a local rename cannot be atomic.
// Keep the proposed membership separately until the outcome is confirmed.
export async function openDelivery(path, scope) {
  const intent = path + ".pending";
  const previous = await loadCheckpoint(path, scope);
  const pending = await loadCheckpoint(intent, scope);
  if (previous && pending && omissions(previous, pending)) throw new Error("checkpoint_invalid");
  let staged = !!pending;
  return {
    scope, previous, pending,
    async prepare(next) {
      await saveCheckpoint(intent, next);
      staged = true;
    },
    async reject() {
      // A definite refusal only clears this attempt. An older, ambiguous
      // transaction may still need to be reconciled on the next cycle.
      if (pending) await saveCheckpoint(intent, pending);
      else await unlink(intent).catch(() => { throw new Error("checkpoint_write_failed"); });
    },
    async confirm(next) {
      if (previous?.members.length !== next.members.length) await saveCheckpoint(path, next);
      if (staged) await unlink(intent).catch(() => { throw new Error("checkpoint_write_failed"); });
    },
  };
}
