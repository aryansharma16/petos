import { Search } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

/** A plain GET form, so searching works before the page's scripts load. */
export function SearchForm({ query, placeholder, children }: { query: string; placeholder: string; children?: ReactNode }) {
  return (
    <form role="search" className="flex flex-wrap items-end gap-2">
      <label className="grid min-w-0 flex-1 basis-60 gap-1.5">
        <span className="text-label-lg">Search</span>
        <input
          type="search"
          name="q"
          defaultValue={query}
          placeholder={placeholder}
          className="h-11 w-full rounded-md border border-outline bg-card px-3 text-base md:text-body-md"
        />
      </label>
      {children}
      <Button type="submit" variant="outline" className="h-11 pointer-coarse:h-11">
        <Search aria-hidden />
        Search
      </Button>
    </form>
  );
}

/** Older and newer pages, keeping the other search settings. */
export function Pager({ page, hasMore, params }: { page: number; hasMore: boolean; params: Record<string, string> }) {
  if (page === 0 && !hasMore) return null;
  const href = (to: number) => `?${new URLSearchParams({ ...params, page: String(to) })}`;
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-2">
      {page > 0 ? (
        <Button asChild variant="outline"><a href={href(page - 1)}>Previous</a></Button>
      ) : <span />}
      <span className="text-body-sm text-muted-foreground">Page {page + 1}</span>
      {hasMore ? (
        <Button asChild variant="outline"><a href={href(page + 1)}>Next</a></Button>
      ) : <span />}
    </nav>
  );
}

export function pageNumber(value: string | string[] | undefined) {
  const page = Number(typeof value === "string" ? value : 0);
  return Number.isInteger(page) && page >= 0 && page < 10_000 ? page : 0;
}

export function text(value: string | string[] | undefined) {
  return typeof value === "string" ? value.trim().slice(0, 100) : "";
}
