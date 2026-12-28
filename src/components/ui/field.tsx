"use client";

import { Eye, EyeOff } from "lucide-react";
import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/cn";

type Labels = { label: string; error?: string; hint?: string };

/** Text is 16px on phones, because iOS zooms in on anything smaller. */
const controlClass =
  "h-11 w-full rounded-md border border-outline bg-card px-3 text-base aria-invalid:border-destructive md:text-body-md";

function Labelled({ id, label, error, hint, children }: Labels & { id: string; children: ReactNode }) {
  const note = error ?? hint;
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-label-lg">
        {label}
      </label>
      {children}
      {note && (
        <p id={`${id}-note`} className={cn("text-body-sm", error ? "text-destructive" : "text-muted-foreground")}>
          {note}
        </p>
      )}
    </div>
  );
}

const describe = (id: string, { error, hint }: Labels) => ({
  id,
  "aria-invalid": Boolean(error),
  "aria-describedby": (error ?? hint) ? `${id}-note` : undefined,
});

/** A labelled input. */
export function Field({ label, error, hint, type = "text", className, ...props }: ComponentProps<"input"> & Labels) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const isPassword = type === "password";
  const labels = { label, error, hint };

  return (
    <Labelled id={id} {...labels}>
      <div className="relative">
        <input
          {...describe(id, labels)}
          type={isPassword && shown ? "text" : type}
          className={cn(controlClass, isPassword && "pr-12", className)}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            aria-label={shown ? "Hide password" : "Show password"}
            onClick={() => setShown(!shown)}
            className="absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
          >
            {shown ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
          </button>
        )}
      </div>
    </Labelled>
  );
}

/** A labelled dropdown. Pass `<option>` elements as children. */
export function SelectField({ label, error, hint, className, ...props }: ComponentProps<"select"> & Labels) {
  const id = useId();
  const labels = { label, error, hint };
  return (
    <Labelled id={id} {...labels}>
      <select {...describe(id, labels)} className={cn(controlClass, "cursor-pointer", className)} {...props} />
    </Labelled>
  );
}
