import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { householdPath } from "@/components/layout/navigation";
import { LAST_HOUSEHOLD_COOKIE, pickHousehold } from "@/modules/households/last-household";
import { listHouseholds } from "@/modules/households/service";
import { requireUser } from "@/server/auth/session";

export default function Home() {
  return (
    <Suspense>
      <OpenHousehold />
    </Suspense>
  );
}

async function OpenHousehold() {
  const user = await requireUser();
  const lastUsedId = (await cookies()).get(LAST_HOUSEHOLD_COOKIE)?.value;
  const household = pickHousehold(await listHouseholds(user), lastUsedId);
  redirect(household ? householdPath(household.id, "overview") : "/onboarding");
  return null;
}
