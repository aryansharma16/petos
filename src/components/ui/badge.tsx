import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

const badgeVariants = cva(
  "inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-label-md whitespace-nowrap",
  {
    variants: {
      tone: {
        neutral: "bg-muted text-muted-foreground",
        primary: "bg-primary-tint text-primary-tint-foreground",
        secondary: "bg-secondary-container text-secondary-container-foreground",
        tertiary: "bg-tertiary-container text-tertiary-container-foreground",
        success: "bg-success-container text-success-container-foreground",
        warning: "bg-warning-container text-warning-container-foreground",
        info: "bg-info-container text-info-container-foreground",
        beta: "bg-beta-container text-beta-container-foreground",
        destructive: "bg-destructive-container text-destructive-container-foreground",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export function Badge({
  className,
  tone,
  ...props
}: ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
