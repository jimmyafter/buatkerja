/** True when every word of the search matches somewhere in the row (names, numbers, titles, amounts, statuses...). */
export function matchesSearch(row: unknown, q: string | undefined): boolean {
  const words = (q ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const text = JSON.stringify(row).toLowerCase().replace(/_/g, " ");
  return words.every((w) => text.includes(w));
}

export function filterRows<T>(rows: T[], q: string | undefined): T[] {
  return rows.filter((r) => matchesSearch(r, q));
}
