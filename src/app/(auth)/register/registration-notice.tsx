import { connection } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { Notice } from "@/components/ui/notice";
import { getConfig } from "@/server/access/config";

/** Explains the registration switch up front. The real check happens when the account is created. */
export async function RegistrationNotice() {
  await connection(); // Read the setting at request time, never while building.
  const config = await getConfig().catch((error: unknown) => {
    unstable_rethrow(error);
    return null; // The form still appears if the database is down.
  });
  if (config?.registration === "INVITE_ONLY") {
    return <Notice tone="warning">New accounts need an invitation. Use the email address your invitation was sent to.</Notice>;
  }
  if (config?.registration === "CLOSED") {
    return <Notice tone="warning">New accounts can&apos;t be created right now.</Notice>;
  }
  return null;
}
