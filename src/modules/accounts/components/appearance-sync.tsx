"use client";

import { useEffect } from "react";
import type { Appearance } from "@/theme/appearance";
import { onAppearanceChosen, setAppearance } from "@/theme/use-appearance";
import { saveAppearance } from "../actions";

/** Uses the account's theme on this device, and saves new choices to the account. */
export function AppearanceSync({ saved }: { saved: Appearance | null }) {
  useEffect(() => {
    if (saved) setAppearance(saved, { chosen: false });
    // Only when the app opens. Later choices on this device are newer than `saved`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const stop = onAppearanceChosen((appearance) => {
      clearTimeout(timer);
      // Dragging in the color picker sends many changes; only the last one matters.
      timer = setTimeout(() => void saveAppearance(appearance), 500);
    });
    return stop;
  }, []);

  return null;
}
