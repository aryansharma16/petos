import "server-only";
import type { ClientSession } from "mongoose";
import { addDays, dateIn } from "@/lib/dates";
import { namesOfUsers } from "@/modules/accounts/service";
import { listGroups, listPets, requireGroup, requirePet } from "@/modules/pets/service";
import { parseSubject } from "@/modules/reminders/schema";
import { hasPermission, moduleAccessIn, type HouseholdContext } from "@/server/access/household";
import { ActionError } from "@/server/action-error";
import { ActivityModel, type Activity } from "./models";
import type { ActivityType, SaveActivityInput } from "./schema";

const GONE = "This activity was deleted, or you can no longer see it.";
/** The page shows this many days. */
export const ACTIVITY_DAYS = 30;

const subjectOf = (doc: Pick<Activity, "petId" | "groupId">) => (doc.petId ? `pet:${doc.petId}` : `group:${doc.groupId}`);

async function subjects(context: HouseholdContext) {
  const groupsOpen = moduleAccessIn(context, "groups") === "open";
  const [pets, groups] = await Promise.all([listPets(context), groupsOpen ? listGroups(context) : []]);
  return [
    ...pets.map((pet) => ({ key: `pet:${pet.id}`, name: pet.name, active: pet.status === "ACTIVE" })),
    ...groups.map((group) => ({ key: `group:${group.id}`, name: group.name, active: group.status === "ACTIVE" })),
  ];
}

export type ActivityItem = {
  id: string; subject: string; subjectName: string; type: ActivityType; date: string; time: string;
  minutes: number | null; distanceM: number | null; notes: string; loggedBy: string;
  /** Whether this person may change or delete it: their own, or with permission to edit pets. */
  canChange: boolean;
};

/** The last 30 days of activities for pets and groups this person sees, newest first. */
export async function loadActivities(context: HouseholdContext) {
  const today = dateIn(new Date(), context.household.timezone);
  const all = await subjects(context);
  const names = new Map(all.map((subject) => [subject.key, subject.name]));
  const petIds = all.filter((s) => s.key.startsWith("pet:")).map((s) => s.key.slice(4));
  const groupIds = all.filter((s) => s.key.startsWith("group:")).map((s) => s.key.slice(6));
  const activities = await ActivityModel.find({
    householdId: context.household.id,
    date: { $gte: addDays(today, -ACTIVITY_DAYS) },
    $or: [{ petId: { $in: petIds } }, { groupId: { $in: groupIds } }],
  })
    .sort({ date: -1, time: -1, _id: -1 })
    .lean<Activity[]>();
  const people = await namesOfUsers(activities.map((activity) => activity.loggedBy));
  const editor = hasPermission(context, "pets.edit");
  const items: ActivityItem[] = activities.map((activity) => ({
    id: String(activity._id), subject: subjectOf(activity), subjectName: names.get(subjectOf(activity)) ?? "",
    type: activity.type, date: activity.date, time: activity.time, minutes: activity.minutes, distanceM: activity.distanceM,
    notes: activity.notes, loggedBy: people.get(String(activity.loggedBy)) ?? "Someone",
    canChange: editor || String(activity.loggedBy) === context.user.id,
  }));

  // The last 7 days, per pet or group: how many activities and how long.
  const weekStart = addDays(today, -6);
  const week = all
    .filter((subject) => subject.active)
    .map((subject) => {
      const recent = items.filter((item) => item.subject === subject.key && item.date >= weekStart);
      return { subject: subject.key, name: subject.name, count: recent.length, minutes: recent.reduce((sum, item) => sum + (item.minutes ?? 0), 0) };
    });

  return {
    today,
    items,
    week,
    subjects: all.filter((subject) => subject.active).map(({ key, name }) => ({ value: key, label: name })),
  };
}

export type ActivityData = Awaited<ReturnType<typeof loadActivities>>;

export async function saveActivity(context: HouseholdContext, input: SaveActivityInput) {
  const { user, household } = context;
  const { petId, groupId } = parseSubject(input.subject);
  if (petId) await requirePet(context, petId);
  if (groupId) await requireGroup(context, groupId);
  if (input.date > dateIn(new Date(), household.timezone)) throw new ActionError("The date can't be in the future.");
  const fields = {
    petId, groupId, type: input.type, date: input.date, time: input.time,
    minutes: input.minutes ? Number(input.minutes) : null,
    distanceM: input.distance && input.type === "WALK" ? Math.round(Number(input.distance) * 1000) : null,
    notes: input.notes,
  };
  if (input.id) {
    await requireChange(context, input.id);
    await ActivityModel.updateOne({ householdId: household.id, _id: input.id }, { $set: fields });
    return { id: input.id };
  }
  const activity = await ActivityModel.create({ ...fields, householdId: household.id, loggedBy: user.id });
  return { id: String(activity._id) };
}

/** Only the person who logged it, or someone who edits pets, may change it; and only for pets they see. */
async function requireChange(context: HouseholdContext, id: string) {
  const activity = await ActivityModel.findOne({ householdId: context.household.id, _id: id }).lean<Activity>();
  if (!activity) throw new ActionError(GONE);
  try {
    if (activity.petId) await requirePet(context, String(activity.petId));
    if (activity.groupId) await requireGroup(context, String(activity.groupId));
  } catch {
    throw new ActionError(GONE);
  }
  if (String(activity.loggedBy) !== context.user.id && !hasPermission(context, "pets.edit")) {
    throw new ActionError("Only the person who logged it can change it.");
  }
}

export async function deleteActivity(context: HouseholdContext, id: string) {
  await requireChange(context, id);
  await ActivityModel.deleteOne({ householdId: context.household.id, _id: id });
}

/** Used when a household is deleted. */
export async function deleteAllIn(householdId: string, session: ClientSession) {
  await ActivityModel.deleteMany({ householdId }, { session });
}
