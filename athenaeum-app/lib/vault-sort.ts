export const sortOptions = {
  default: "Default order",
  newest: "Newest first",
  votes: "Most upvoted",
  title: "Title A–Z",
};

export type VaultSort = keyof typeof sortOptions;

export function readVaultSort(params: Pick<URLSearchParams, "get">): VaultSort {
  const value = params.get("sort");
  return value && Object.hasOwn(sortOptions, value) ? value as VaultSort : "default";
}

type Item = { title: string; created_at: string; upvotes: number };

const titles = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

function timestamp(value: string) {
  const date = Date.parse(value);
  return Number.isFinite(date) ? date : -Infinity;
}

// Keep server relevance intact unless the reader explicitly reorders the results.
export function orderResults<T extends Item>(items: T[], sort: VaultSort): T[] {
  if (sort === "default") return items;
  return [...items].sort((a, b) => {
    if (sort === "votes") return (b.upvotes ?? 0) - (a.upvotes ?? 0);
    if (sort === "title") return titles.compare(a.title || "", b.title || "");
    return timestamp(b.created_at) - timestamp(a.created_at);
  });
}
