"use client";

import { useLayoutEffect } from "react";
import { applyAppearance, watchAppearance } from "./use-appearance";

export function AppearanceWatcher() {
  useLayoutEffect(() => {
    // React's development remount clears attributes on <html>, so set them again.
    applyAppearance();
    return watchAppearance();
  }, []);
  return null;
}
