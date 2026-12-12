import { createHash, randomUUID } from "node:crypto";
import { mkdir, rename, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";

const counts = ["expected", "titles", "stock", "available", "missing", "changed", "copies",
  "editions", "skipped", "baselineCopies", "absentSincePrevious", "missingFromPending"];

export function receipt(mode, event, started) {
  const ok = ["verified", "current", "preview", "applied"].includes(event.state);
  const result = { mode, state: event.state, ok, started, finished: new Date().toISOString() };
  for (const key of counts) {
    if (Number.isSafeInteger(event[key])) result[key] = event[key];
  }
  if (Array.isArray(event.issues)) result.issueCount = event.issues.length;
  if (event.reason) result.reason = event.reason;
  return result;
}

export async function publish(directory, result, filename = result.mode) {
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const target = join(directory, filename + ".json");
  const temp = target + "." + randomUUID();
  try {
    await writeFile(temp, JSON.stringify(result) + "\n", { flag: "wx", mode: 0o600 });
    await rename(temp, target);
  } finally {
    await unlink(temp).catch(() => {});
  }
}

// Only the scheduler publishes this pointer. A later audit must not be
// mistaken for an older apply job after the installed mode changes.
export function publishLatest(directory, result, database) {
  const project = database ? createHash("sha256").update(database).digest("hex") : null;
  return publish(directory, { ...result, project }, "latest");
}
