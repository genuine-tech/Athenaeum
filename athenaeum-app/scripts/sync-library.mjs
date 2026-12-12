import { feedScope, loadCheckpoint, saveCheckpoint, withWriter } from "./inventory-checkpoint.mjs";
import { createClient } from "@supabase/supabase-js";
import { configuration } from "./inventory-config.mjs";
import { readExport, fetchExport } from "./inventory-source.mjs";
import { synchronize, deliveryHistory } from "./inventory-sync.mjs";
import { watchInventory } from "./inventory-watch.mjs";

function report(event) {
  console.log(JSON.stringify({ at: new Date().toISOString(), ...event }));
}

async function main() {
  const options = configuration(process.env, process.argv.slice(2));
  const { database, key, actor, file, url, token, apply, maxAdd } = options;
  const db = createClient(database, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const stop = new AbortController();
  process.once("SIGINT", () => stop.abort());
  process.once("SIGTERM", () => stop.abort());

  async function rpc(rows, revision) {
    if (stop.signal.aborted) throw new Error("stopped");
    const { data, error } = await db.rpc("library_inventory", {
      p_actor: actor, p_rows: rows, p_expected: revision,
    }).abortSignal(AbortSignal.timeout(20000));
    if (error || !data) throw new Error(revision ? "unconfirmed_write" : "database_unavailable");
    return data;
  }

  const history = deliveryHistory();
  const { checkpointPath, initialize } = options;
  const execute = checkpoint => synchronize({
    read: () => file ? readExport(file) : fetchExport(url, token),
    rpc, apply, maxAdd, history, checkpoint,
  });

  async function guardedCycle() {
    const scope = feedScope(options);
    const previous = await loadCheckpoint(checkpointPath, scope);
    if (initialize && previous) return { state: "checkpoint_exists" };
    if (!previous && apply && !initialize) return { state: "checkpoint_missing" };
    const result = await execute({
      scope, previous, save: value => saveCheckpoint(checkpointPath, value),
    });
    return { ...result, baselineCopies: previous?.members.length ?? 0 };
  }

  async function run() {
    try {
      if (!checkpointPath) return await execute();
      return await (apply ? withWriter(checkpointPath, guardedCycle) : guardedCycle());
    } catch (error) {
      // Never log raw filesystem, network or database errors. They can contain credentials.
      const safe = /^(checkpoint_(busy|unavailable|invalid|mismatch|write_failed|unlock_failed)|feed_http_\d{3}|invalid_feed_url|unexpected_feed_format|empty_source|source_too_large|expected_csv_path|expected_regular_file|source_changed|invalid_encoding|invalid_plan|database_unavailable|unconfirmed_write|stopped)$/;
      return { state: "failed", reason: safe.test(error.message) ? error.message : "source_unavailable" };
    }
  }
  const ok = await watchInventory({ ...options, run, report, signal: stop.signal });
  if (!ok) process.exitCode = 1;
}

main().catch(error => {
  const reason = /^(invalid_checkpoint|invalid_initialization|invalid_arguments|missing_database|invalid_admin|choose_one_source|invalid_feed_token|invalid_interval|invalid_limit)$/.test(error.message)
    ? error.message : "worker_error";
  report({ state: "failed", reason });
  process.exitCode = 1;
});
