import "server-only";
import { Schema } from "mongoose";
import { defineModel } from "./db/model";

type Limit = { _id: string; count: number; resetAt: Date };

const schema = new Schema<Limit>({
  _id: String,
  count: { type: Number, required: true },
  resetAt: { type: Date, required: true, expires: 0 },
});

const LimitModel = defineModel("ActionLimit", schema, "actionlimits");

/**
 * Counts one use of `key` and says whether it is still within `max` per window.
 * Kept in the database because serverless instances don't share memory.
 */
export async function withinLimit(key: string, max: number, windowSeconds: number) {
  const now = new Date();
  const active = { $gt: ["$resetAt", now] };
  const update = () =>
    LimitModel.findOneAndUpdate(
      { _id: key },
      [
        {
          $set: {
            count: { $cond: [active, { $add: ["$count", 1] }, 1] },
            resetAt: { $cond: [active, "$resetAt", new Date(now.getTime() + windowSeconds * 1000)] },
          },
        },
      ],
      { upsert: true, returnDocument: "after", updatePipeline: true },
    ).lean();

  // Two first uses at once can collide on insert; the second attempt then finds the row.
  const limit = await update().catch((error: { code?: number }) => {
    if (error.code === 11000) return update();
    throw error;
  });
  return limit!.count <= max;
}
