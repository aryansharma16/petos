/** Remembers which household to open first on this device. A preference only: access is always checked. */
export const LAST_HOUSEHOLD_COOKIE = "petos-household";

/** Suspended households can't be opened, so they are never picked. */
export function pickHousehold<T extends { id: string; suspended?: boolean }>(households: T[], lastUsedId: string | undefined) {
  const open = households.filter((household) => !household.suspended);
  return open.find(({ id }) => id === lastUsedId) ?? open.at(0);
}
