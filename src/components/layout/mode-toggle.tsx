"use client";

import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setAppearance } from "@/theme/use-appearance";

export function ModeToggle() {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Switch between light and dark"
      onClick={() =>
        setAppearance({
          mode: document.documentElement.classList.contains("dark") ? "light" : "dark",
        })
      }
    >
      <Sun className="hidden dark:block" />
      <Moon className="dark:hidden" />
    </Button>
  );
}
