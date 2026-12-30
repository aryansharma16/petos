import "server-only";
import type { ClientSession } from "mongoose";
import { dateIn } from "@/lib/dates";
import { nextOccurrence } from "@/lib/repeat";
import { namesOfUsers } from "@/modules/accounts/service";
import { HouseholdMemberModel } from "@/modules/households/models";
import { requireGroup, requirePet, visibleGroupIds, visiblePetIds } from "@/modules/pets/service";
import { stillActive, type HouseholdContext } from "@/server/access/household";
import { ActionError } from "@/server/action-error";
import { audit } from "@/server/audit";
import { inTransaction } from "@/server/db/connection";
import { ReminderModel, type Reminder } from "./models";
import { parseSubject, type SaveReminderInput } from "./schema";

const GONE = "This reminder was deleted, or you can no longer see it.";
/** Finished one-off reminders stay listed this long. */
const DONE_SHOWN_DAYS = 7;

const today = ({ household }: HouseholdContext) => dateIn(new Date(), household.timezone);

/**
 * The reminders this person sees: those about pets and groups they see, and household-wide ones.
 * Someone limited to chosen pets sees household-wide reminders only when they are assigned them.
 */
async function visibleFilter(context: HouseholdContext, extra: Record<string, unknown> = {}) {
  const [petIds, groupIds] = await Promise.all([visiblePetIds(context), visibleGroupIds(context)]);
  const general = { petId: null, groupId: null, ...(context.petScope.all ? {} : { assigneeId: context.user.id }) };
  return {
    householdId: context.household.id,
    ...extra,
    $or: [general, { petId: { $in: petIds } }, { groupId: { $in: groupIds } }],
  };
}

export type ReminderItem = {
  id: string;
  title: string;
  notes: string;
  dueOn: string;
  time: string;
  repeat: Reminder["repeat"];
  /** "pet:<id>", "group:<id>" or "", as the form uses it. */
  subject: string;
  assigneeId: string;
  assigneeName: string | null;
  status: Reminder["status"];
  lastDone: { at: string; by: string } | null;
};

export async function listReminders(context: HouseholdContext): Promise<ReminderItem[]> {
  const doneSince = new Date(Date.now() - DONE_SHOWN_DAYS * 24 * 60 * 60 * 1000);
  const reminders = await ReminderModel.find(
    await visibleFilter(context, { $and: [{ $or: [{ status: "OPEN" }, { lastDoneAt: { $gte: doneSince } }] }] }),
  )
    .sort({ dueOn: 1, time: 1 })
    .lean<Reminder[]>();
  const names = await namesOfUsers(reminders.flatMap((reminder) => [reminder.assigneeId, reminder.lastDoneBy].filter(Boolean)));
  return reminders.map((reminder) => ({
    id: String(reminder._id),
    title: reminder.title,
    notes: reminder.notes,
    dueOn: reminder.dueOn,
    time: reminder.time,
    repeat: reminder.repeat,
    subject: reminder.petId ? `pet:${reminder.petId}` : reminder.groupId ? `group:${reminder.groupId}` : "",
    assigneeId: reminder.assigneeId ? String(reminder.assigneeId) : "",
    assigneeName: reminder.assigneeId ? (names.get(String(reminder.assigneeId)) ?? null) : null,
    status: reminder.status,
    lastDone: reminder.lastDoneAt
      ? { at: reminder.lastDoneAt.toISOString(), by: names.get(String(reminder.lastDoneBy)) ?? "Someone" }
      : null,
  }));
}

/** Current members, for choosing who a reminder is for. */
export async function assignableMembers({ household }: HouseholdContext) {
  const members = await HouseholdMemberModel.find({ householdId: household.id, ...stillActive() }).sort({ createdAt: 1 }).lean();
  const names = await namesOfUsers(members.map((member) => member.userId));
  return members.map((member) => ({ userId: String(member.userId), name: names.get(String(member.userId)) ?? "Someone" }));
}

async function checkLinks(context: HouseholdContext, input: SaveReminderInput) {
  const { petId, groupId } = parseSubject(input.subject);
  if (petId) await requirePet(context, petId);
  if (groupId) await requireGroup(context, groupId);
  if (!petId && !groupId && !context.petScope.all) {
    throw new ActionError("You see only some of the pets, so choose one of them for this reminder.");
  }
  if (input.assigneeId) {
    const member = await HouseholdMemberModel.exists({ householdId: context.household.id, userId: input.assigneeId, ...stillActive() });
    if (!member) throw new ActionError("That person is no longer in this household. Choose someone else.");
  }
  return { petId, groupId };
}

export async function saveReminder(context: HouseholdContext, input: SaveReminderInput) {
  const { user, household } = context;
  const links = await checkLinks(context, input);
  const fields = {
    title: input.title,
    notes: input.notes,
    dueOn: input.dueOn,
    anchorOn: input.dueOn,
    time: input.time,
    repeat: input.repeat,
    ...links,
    assigneeId: input.assigneeId || null,
  };
  return inTransaction(async (session) => {
    if (input.id) {
      // Reopens a finished one-off reminder whose date was changed.
      const updated = await ReminderModel.findOneAndUpdate(
        await visibleFilter(context, { _id: input.id }),
        { $set: { ...fields, status: "OPEN" } },
        { session, projection: { _id: 1 } },
      ).lean();
      if (!updated) throw new ActionError(GONE);
      await audit("reminder.updated", user.id, input.id, { householdId: household.id, session });
      return { id: input.id };
    }
    const [reminder] = await ReminderModel.create([{ ...fields, householdId: household.id, createdBy: user.id }], { session });
    await audit("reminder.created", user.id, reminder._id, { householdId: household.id, session });
    return { id: String(reminder._id) };
  });
}

/**
 * Marks the reminder done. A repeating one moves to its next date after today, so finishing a
 * late daily reminder doesn't leave a string of overdue days. `dueOn` is the date the person saw:
 * if someone else finished it first, this one is refused instead of skipping a date.
 */
export async function completeReminder(context: HouseholdContext, id: string, dueOn: string) {
  const reminder = await ReminderModel.findOne(await visibleFilter(context, { _id: id, status: "OPEN" })).lean<Reminder>();
  if (!reminder) throw new ActionError(GONE);
  const after = [reminder.dueOn, today(context)].sort().at(-1)!;
  const next = nextOccurrence(reminder.anchorOn, reminder.repeat, after);
  const done = { lastDoneAt: new Date(), lastDoneBy: context.user.id };
  const { modifiedCount } = await ReminderModel.updateOne(
    { householdId: context.household.id, _id: id, status: "OPEN", dueOn },
    { $set: next ? { ...done, dueOn: next } : { ...done, status: "DONE" } },
  );
  if (!modifiedCount) throw new ActionError("Someone has just finished this reminder. Reload the page to see it.");
  return { nextDueOn: next };
}

export async function deleteReminder(context: HouseholdContext, id: string) {
  const { user, household } = context;
  await inTransaction(async (session) => {
    const reminder = await ReminderModel.findOneAndDelete(await visibleFilter(context, { _id: id }), { session, projection: { title: 1 } }).lean<Pick<Reminder, "title">>();
    if (!reminder) throw new ActionError(GONE);
    await audit("reminder.deleted", user.id, id, { householdId: household.id, session });
  });
}

/** Used when a household is deleted. */
export async function deleteAllIn(householdId: string, session: ClientSession) {
  await ReminderModel.deleteMany({ householdId }, { session });
}

