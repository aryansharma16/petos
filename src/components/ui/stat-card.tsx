import type { ReactNode } from "react";
import { Card } from "./card";

/** One headline number with a label and a short note, as in the design's summary rows. */
export function StatCard({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <Card className="flex flex-col justify-between gap-2 p-4 md:p-5">
      <p className="text-label-md text-muted-foreground">{label}</p>
      <p className="font-headline text-display tabular-nums">{value}</p>
      {note && <p className="truncate text-body-sm text-muted-foreground">{note}</p>}
    </Card>
  );
}

/** A card with a title row, an optional action on the right, and content. */
export function SectionCard({ title, detail, action, children, id }: { title: string; detail?: ReactNode; action?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <Card id={id} className="flex min-w-0 flex-col gap-4 p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-title-lg">{title}</h2>
          {detail && <p className="text-body-sm text-muted-foreground">{detail}</p>}
        </div>
        {action}
      </div>
      {children}
    </Card>
  );
}

/** Shown inside a section with nothing in it yet. */
export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="rounded-md bg-muted px-3 py-4 text-center text-body-md text-muted-foreground">{children}</p>;
}
