"use client";

import { useParams } from "next/navigation";
import { createContext, use, useEffect, useState, type ReactNode } from "react";
import { LAST_HOUSEHOLD_COOKIE, pickHousehold } from "../last-household";
import type { HouseholdSummary } from "../service";

type Value = { households: HouseholdSummary[]; current: HouseholdSummary | undefined };

const HouseholdContext = createContext<Value>({ households: [], current: undefined });

export const useHouseholds = () => use(HouseholdContext);

function remember(id: string) {
  document.cookie = `${LAST_HOUSEHOLD_COOKIE}=${id}; path=/; max-age=31536000; samesite=lax`;
}

/** The menus follow the household in the URL. Pages without one, like Account, keep the last. */
export function HouseholdProvider({
  households,
  lastUsedId,
  children,
}: {
  households: HouseholdSummary[];
  lastUsedId: string | undefined;
  children: ReactNode;
}) {
  const { householdId } = useParams<{ householdId?: string }>();
  const inUrl = households.find(({ id }) => id === householdId)?.id;
  const [lastId, setLastId] = useState(lastUsedId);
  if (inUrl && inUrl !== lastId) setLastId(inUrl);

  useEffect(() => {
    if (inUrl) remember(inUrl);
  }, [inUrl]);

  return (
    <HouseholdContext value={{ households, current: pickHousehold(households, inUrl ?? lastId) }}>
      {children}
    </HouseholdContext>
  );
}
