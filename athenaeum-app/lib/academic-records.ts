const dateLabel = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

export function recordDate(value: string | null | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value)
    return null;

  const day = dateLabel.format(date);
  const year = value.slice(0, 4);
  return { day, year, full: `${day} ${year}` };
}

export function readTimeRange(value: string | null | undefined) {
  const match =
    /^([01]?\d|2[0-3]):([0-5]\d)\s*[-\u2013\u2014]\s*([01]?\d|2[0-3]):([0-5]\d)$/.exec(
      value?.trim() ?? "",
    );
  if (!match) return null;

  const [, startHour, startMinute, endHour, endMinute] = match;
  return {
    start: `${startHour.padStart(2, "0")}:${startMinute}`,
    end: `${endHour.padStart(2, "0")}:${endMinute}`,
  };
}
