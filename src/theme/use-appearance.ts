"use client";

import { useSyncExternalStore } from "react";
import {
  CUSTOM_STYLE_ID,
  CUSTOM_THEME,
  DEFAULT_APPEARANCE,
  parseAppearance,
  serializeAppearance,
  STORAGE_KEY,
  type Appearance,
} from "./appearance";
import { themeCss } from "./css";
import { generatePalettes } from "./generate";

const listeners = new Set<() => void>();
let current: Appearance | undefined;

function read(): Appearance {
  if (!current) {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
    } catch {
      // Storage can be blocked; the choice then lasts until the page is closed.
    }
    current = parseAppearance(raw);
  }
  return current;
}

export function applyAppearance({ mode, theme, seeds }: Appearance = read()) {
  const html = document.documentElement;
  const dark =
    mode === "dark" ||
    (mode === "system" && matchMedia("(prefers-color-scheme: dark)").matches);

  if (theme === CUSTOM_THEME) {
    let style = document.getElementById(CUSTOM_STYLE_ID);
    if (!style) {
      style = document.createElement("style");
      style.id = CUSTOM_STYLE_ID;
      document.head.appendChild(style);
    }
    style.textContent = themeCss(CUSTOM_THEME, generatePalettes(seeds));
  }
  html.classList.toggle("dark", dark);
  html.setAttribute("data-theme", theme);
}

const chosenListeners = new Set<(appearance: Appearance) => void>();

/** Called when the person picks something, not when a saved choice is loaded. */
export function onAppearanceChosen(listener: (appearance: Appearance) => void) {
  chosenListeners.add(listener);
  return () => void chosenListeners.delete(listener);
}

export function setAppearance(change: Partial<Appearance>, { chosen = true } = {}) {
  current = { ...read(), ...change };
  try {
    localStorage.setItem(STORAGE_KEY, serializeAppearance(current));
  } catch {
    // See read().
  }
  applyAppearance(current);
  listeners.forEach((notify) => notify());
  if (chosen) for (const listener of chosenListeners) listener(current);
}

/** Keeps the page in step with the device setting and with other open tabs. */
export function watchAppearance() {
  const media = matchMedia("(prefers-color-scheme: dark)");
  const onMedia = () => applyAppearance();
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    current = undefined;
    applyAppearance();
    listeners.forEach((notify) => notify());
  };
  media.addEventListener("change", onMedia);
  window.addEventListener("storage", onStorage);
  return () => {
    media.removeEventListener("change", onMedia);
    window.removeEventListener("storage", onStorage);
  };
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

export function useAppearance() {
  return useSyncExternalStore(subscribe, read, () => DEFAULT_APPEARANCE);
}
