import { setTimeout as sleep } from "node:timers/promises";

export async function watchInventory({ run, report, seconds, watch, signal, wait = sleep }) {
  let failures = 0;
  while (!signal.aborted) {
    const result = await run();
    const success = ["preview", "current", "applied"].includes(result.state);
    failures = success ? 0 : failures + 1;
    const stop = !watch || result.state === "forbidden" || signal.aborted;
    const delay = seconds * 1000 * 2 ** Math.min(3, Math.max(0, failures - 1));
    report({ ...result, nextSeconds: stop ? null : delay / 1000 });
    if (stop) return success;
    try {
      await wait(delay, undefined, { signal });
    } catch (error) {
      if (!signal.aborted) throw error;
    }
  }
  return true;
}
