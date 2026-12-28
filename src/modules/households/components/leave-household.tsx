"use client";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { leaveTo } from "@/modules/accounts/client";
import { leaveHousehold } from "../actions";

export function LeaveHousehold({ householdId, name }: { householdId: string; name: string }) {
  return (
    <ConfirmDialog
      trigger={<Button variant="outline" className="justify-self-start">Leave household</Button>}
      title={`Leave ${name}?`}
      description="You lose access at once. Everything you added stays."
      confirmLabel="Leave"
      action={() => leaveHousehold(householdId, {})}
      onDone={() => leaveTo("/")}
    />
  );
}
