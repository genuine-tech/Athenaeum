import { createClient } from "@supabase/supabase-js";
import { auditCatalog } from "./inventory-audit.mjs";
import { checkSchedule, jobOptions } from "./inventory-job.mjs";
import { receipt, publish, publishLatest } from "./inventory-receipt.mjs";

const started = new Date().toISOString();
const manual = process.argv[2] === "--manual";
const timed = !manual && process.argv[2]?.startsWith("--interval=");
const minutes = timed ? Number(process.argv[2].slice("--interval=".length)) : undefined;
const args = process.argv.slice(manual || timed ? 3 : 2);

async function run() {
  try {
    const options = jobOptions(process.env, args);
    const db = createClient(options.database, options.key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    if (options.mode === "audit") return await auditCatalog(db);
    // The read-only audit and installer do not need the CSV parser or import engine.
    const { createCycle } = await import("./inventory-cycle.mjs");
    const stop = new AbortController();
    process.once("SIGTERM", () => stop.abort());
    process.once("SIGINT", () => stop.abort());
    return await createCycle(db, options, stop.signal)();
  } catch (error) {
    const known = /^(invalid_catalog|database_unavailable|missing_database|checkpoint_required|invalid_admin|choose_one_source|invalid_feed_token|invalid_interval|invalid_limit|invalid_checkpoint)$/;
    return { state: "failed", reason: known.test(error.message) ? error.message : "job_error" };
  }
}

if (timed && (!Number.isInteger(minutes) || minutes < 5 || minutes > 1440)) {
  console.error("invalid_schedule_interval");
  process.exitCode = 2;
} else if (args[0] === "--check") {
  try {
    const options = jobOptions(process.env, args.slice(1));
    await checkSchedule(options);
    console.log("Schedule configuration ready");
  } catch (error) {
    const reason = /^(invalid_[a-z_]+|checkpoint_[a-z_]+|choose_one_source|missing_database|unresolved_delivery)$/.test(error.message)
      ? error.message : "configuration_error";
    console.error(reason);
    process.exitCode = 2;
  }
} else if (args.length !== 1 || !["audit", "preview", "apply"].includes(args[0])) {
  console.error("Expected audit, preview or apply");
  process.exitCode = 2;
} else {
  const result = receipt(args[0], await run(), started);
  if (timed) result.intervalMinutes = minutes;
  console.log(JSON.stringify(result));
  if (!result.ok) process.exitCode = 1;
  try {
    if (!manual) await publishLatest(".inventory-schedule", result, process.env.NEXT_PUBLIC_SUPABASE_URL);
    await publish(manual ? ".inventory-schedule/manual" : ".inventory-schedule", result);
  } catch {
    console.error("receipt_unavailable");
    process.exitCode = 2;
  }
}
