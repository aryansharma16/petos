import "server-only";
import mongoose, { type Model, type Schema } from "mongoose";

/** Hot reloads run model files again; Mongoose refuses to define a model twice. */
export function defineModel<T>(name: string, schema: Schema<T>, collection: string): Model<T> {
  return (mongoose.models[name] as Model<T>) ?? mongoose.model<T>(name, schema, collection);
}
