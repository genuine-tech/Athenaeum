// Windows allows four minutes for a job to finish before stopping it.
// Use the server clock, so a reader's timezone or device clock cannot
// change the result. Legacy receipts have no known cadence.
const graceMinutes = 4;
const minute = 60_000;

export type InventoryFreshness = {
  ageMinutes: number;
  intervalMinutes: number | null;
  overdue: boolean;
};

export function inventoryFreshness(finished: string, interval: unknown, now: number): InventoryFreshness {
  const elapsed = now - Date.parse(finished);
  if (!Number.isFinite(elapsed) || elapsed < 0) throw new Error("Invalid receipt time");
  const intervalMinutes = typeof interval === "number" && Number.isInteger(interval) &&
    interval >= 5 && interval <= 1440 ? interval : null;
  return {
    ageMinutes: Math.floor(elapsed / minute),
    intervalMinutes,
    overdue: intervalMinutes !== null && elapsed > (intervalMinutes + graceMinutes) * minute,
  };
}

export function ageLabel(minutes: number) {
  if (minutes === 0) return "Just now";
  if (minutes < 60) return minutes + " min ago";
  if (minutes < 1440) return Math.floor(minutes / 60) + " hr ago";
  const days = Math.floor(minutes / 1440);
  return days + (days === 1 ? " day ago" : " days ago");
}
