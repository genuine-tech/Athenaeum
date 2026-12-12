import { feedScope, openDelivery, withWriter } from "./inventory-checkpoint.mjs";
import { readExport, fetchExport } from "./inventory-source.mjs";
import { synchronize, deliveryHistory } from "./inventory-sync.mjs";

export function createCycle(db, options, signal) {
  const { actor, file, url, token, apply, maxAdd } = options;
  async function rpc(rows, revision) {
    if (signal.aborted) throw new Error("stopped");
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
    const delivery = await openDelivery(checkpointPath, scope);
    const { previous } = delivery;
    if (initialize && previous) return { state: "checkpoint_exists" };
    if (!previous && apply && !initialize) return { state: "checkpoint_missing" };
    const result = await execute(delivery);
    return { ...result, baselineCopies: previous?.members.length ?? 0 };
  }

  return async function run() {
    try {
      if (!checkpointPath) return await execute();
      return await (apply ? withWriter(checkpointPath, guardedCycle) : guardedCycle());
    } catch (error) {
      // Never log raw filesystem, network or database errors. They can contain credentials.
      const safe = /^(checkpoint_(busy|unavailable|invalid|mismatch|write_failed|unlock_failed)|feed_http_\d{3}|invalid_feed_url|unexpected_feed_format|empty_source|source_too_large|expected_csv_path|expected_regular_file|source_changed|invalid_encoding|invalid_plan|database_unavailable|unconfirmed_write|stopped)$/;
      return { state: "failed", reason: safe.test(error.message) ? error.message : "source_unavailable" };
    }
  };
}
