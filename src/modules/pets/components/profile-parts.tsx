import { ArrowLeft } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";

export function BackLink({ href, children }: { href: Route; children: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1.5 self-start py-1 text-label-lg text-muted-foreground hover:text-foreground pointer-coarse:py-2.5">
      <ArrowLeft className="size-4" aria-hidden />
      {children}
    </Link>
  );
}

/** Label and value pairs; empty values are left out. */
export function Facts({ items }: { items: { label: string; value: string | null | undefined }[] }) {
  const filled = items.filter((item): item is { label: string; value: string } => Boolean(item.value));
  if (filled.length === 0) return <p className="text-body-md text-muted-foreground">No details yet.</p>;
  return (
    <dl className="grid gap-4 sm:grid-cols-2">
      {filled.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="text-label-md text-muted-foreground">{item.label}</dt>
          <dd className="text-title-md break-words">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
