import { createCycle } from "./inventory-cycle.mjs";
import { createClient } from "@supabase/supabase-js";
import { configuration } from "./inventory-config.mjs";
import { watchInventory } from "./inventory-watch.mjs";

function report(event) {
  console.log(JSON.stringify({ at: new Date().toISOString(), ...event }));
}

async function main() {
  const options = configuration(process.env, process.argv.slice(2));
  const { database, key } = options;
  const db = createClient(database, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const stop = new AbortController();
  process.once("SIGINT", () => stop.abort());
  process.once("SIGTERM", () => stop.abort());

  const run = createCycle(db, options, stop.signal);
  const ok = await watchInventory({ ...options, run, report, signal: stop.signal });
  if (!ok) process.exitCode = 1;
}

main().catch(error => {
  const reason = /^(invalid_checkpoint|invalid_initialization|invalid_arguments|missing_database|invalid_admin|choose_one_source|invalid_feed_token|invalid_interval|invalid_limit)$/.test(error.message)
    ? error.message : "worker_error";
  report({ state: "failed", reason });
  process.exitCode = 1;
});
