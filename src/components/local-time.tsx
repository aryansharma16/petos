"use client";

import { useSyncExternalStore } from "react";

const noSubscription = () => () => {};

/** Shows a time in the reader's own timezone, which the server doesn't know. */
export function LocalTime({ iso, dateOnly = false }: { iso: string; dateOnly?: boolean }) {
  const inBrowser = useSyncExternalStore(noSubscription, () => true, () => false);
  const format = new Intl.DateTimeFormat(inBrowser ? undefined : "en", {
    dateStyle: "medium",
    ...(dateOnly ? {} : { timeStyle: "short" }),
    ...(inBrowser ? {} : { timeZone: "UTC" }),
  });
  return <time dateTime={iso}>{format.format(new Date(iso))}</time>;
}
