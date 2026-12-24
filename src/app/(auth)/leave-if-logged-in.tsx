import { redirect, unstable_rethrow } from "next/navigation";
import { getCurrentUser } from "@/server/auth/session";

/** Checks the real session, not just the cookie, so an expired one can't cause a redirect loop. */
export async function LeaveIfLoggedIn() {
  // The forms must still appear if the database is down; submitting then explains the problem.
  const user = await getCurrentUser().catch((error: unknown) => {
    unstable_rethrow(error); // Next.js uses errors for its own control flow.
    return null;
  });
  if (user) redirect("/");
  return null;
}
