import { Search } from "lucide-react";

/** A plain GET form: the page reads `?q=` and filters its list on the server. Works without JavaScript. */
export function SearchBox({
  q,
  placeholder,
  keep,
}: {
  q?: string;
  placeholder: string;
  /** Other query parameters to keep when searching, such as the status filter. */
  keep?: Record<string, string | undefined>;
}) {
  return (
    <form role="search" method="get" className="mb-4 flex gap-2">
      {Object.entries(keep ?? {}).map(([k, v]) =>
        v ? <input key={k} type="hidden" name={k} value={v} /> : null,
      )}
      <div className="relative flex-1">
        <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          name="q"
          defaultValue={q ?? ""}
          placeholder={placeholder}
          aria-label="Search"
          className="min-h-11 w-full rounded-md border-2 border-input bg-card pl-10 pr-3 text-base placeholder:text-muted-foreground"
        />
      </div>
      <button type="submit" className="min-h-11 rounded-md bg-primary px-5 font-semibold text-primary-foreground hover:bg-primary/90">Search</button>
      {q ? <a href="?" className="inline-flex min-h-11 items-center px-2 font-semibold underline">Clear</a> : null}
    </form>
  );
}
