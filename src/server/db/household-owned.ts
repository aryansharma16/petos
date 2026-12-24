import "server-only";
import { Schema, Types, type Aggregate, type Query } from "mongoose";

const QUERIES = [
  "find", "findOne", "findOneAndUpdate", "findOneAndReplace", "findOneAndDelete",
  "updateOne", "updateMany", "replaceOne", "deleteOne", "deleteMany",
  "countDocuments", "distinct",
] as const;

/** Only one exact household counts. An operator such as `$ne` or `$in` could match others. */
function namesOneHousehold(filter: Record<string, unknown> | undefined) {
  const id = filter?.householdId;
  return id instanceof Types.ObjectId || (typeof id === "string" && Types.ObjectId.isValid(id));
}

function refuse(model: string, operation: string): never {
  throw new Error(`${model}.${operation} needs a householdId, or data could leak between households.`);
}

/**
 * Add to the schema of everything a household owns. It adds `householdId` and refuses any query
 * without one. The rare lookup that must span households says so with
 * `.setOptions({ acrossHouseholds: true })`.
 */
export function householdOwned(schema: Schema) {
  schema.add({ householdId: { type: Schema.Types.ObjectId, required: true, immutable: true } });

  schema.pre([...QUERIES], { query: true, document: false }, function (this: Query<unknown, unknown>) {
    if (this.getOptions().acrossHouseholds || namesOneHousehold(this.getFilter())) return;
    refuse(this.model.modelName, (this as unknown as { op: string }).op);
  });
  schema.pre("aggregate", function (this: Aggregate<unknown>) {
    const [first] = this.pipeline() as { $match?: Record<string, unknown> }[];
    // Aggregations don't convert text to ObjectIds, so text would silently match nothing.
    if (!(first?.$match?.householdId instanceof Types.ObjectId)) refuse("Model", "aggregate");
  });
  // These take no filter that can be checked here.
  schema.pre("estimatedDocumentCount", () => refuse("Model", "estimatedDocumentCount"));
  schema.pre("bulkWrite", () => refuse("Model", "bulkWrite"));
}
