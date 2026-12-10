import { resourceFormats } from "@/lib/resource-formats";

const labels = new Intl.Collator("en-IN", {
  sensitivity: "base",
  numeric: true,
});
const percentages = new Intl.NumberFormat("en-IN", {
  style: "percent",
  maximumFractionDigits: 1,
});
type KnownFormat = (typeof resourceFormats)[number][0];

interface FormatEntry {
  key: string;
  browseType?: KnownFormat;
  color: KnownFormat | "unknown" | "unclassified";
  label: string;
  count: number;
}

export function formatShare(count: number, total: number) {
  const share = count / total;
  if (share > 0 && share < 0.001) return "<0.1%";
  if (count < total && share > 0.999) return ">99.9%";
  return percentages.format(share);
}

export function formatBreakdown(
  readyResources: number,
  distribution: Record<string, number>,
) {
  const entries: FormatEntry[] = Object.entries(distribution)
    .filter(([format, count]) => format.trim() && count > 0)
    .map(([format, count]) => {
      const known = resourceFormats.find(([type]) => type === format);
      const label = format.trim().replace(/[_-]+/g, " ").trim() || format;
      return {
        key: `format:${format}`,
        browseType: known?.[0],
        color: known?.[0] ?? "unknown",
        label: known?.[1] ?? label.charAt(0).toUpperCase() + label.slice(1),
        count,
      };
    });

  const recorded = entries.reduce((sum, entry) => sum + entry.count, 0);
  if (recorded > readyResources) return null;

  if (recorded < readyResources) {
    entries.push({
      key: "unclassified",
      browseType: undefined,
      color: "unclassified",
      label: "Unclassified",
      count: readyResources - recorded,
    });
  }

  return entries.sort(
    (a, b) => b.count - a.count || labels.compare(a.label, b.label),
  );
}
