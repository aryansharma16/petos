import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Notice({ tone, children }: { tone: "error" | "success" | "warning"; children: ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-md px-3 py-2.5 text-body-sm",
        tone === "error" && "bg-destructive-container text-destructive-container-foreground",
        tone === "success" && "bg-success-container text-success-container-foreground",
        tone === "warning" && "bg-warning-container text-warning-container-foreground",
      )}
    >
      {children}
    </p>
  );
}
