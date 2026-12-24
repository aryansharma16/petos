import "server-only";
import mongoose, { type ClientSession } from "mongoose";
import { getEnv } from "@/server/env";

/** Survives hot reloads in development and is reused between requests in production. */
const cache = globalThis as typeof globalThis & { petosDb?: Promise<typeof mongoose> };

/** The one database connection for the whole app. Await it before any query. */
export function connectDb() {
  if (!cache.petosDb) {
    const { MONGODB_URI, MONGODB_DB } = getEnv();
    cache.petosDb = mongoose
      .connect(MONGODB_URI, {
        dbName: MONGODB_DB,
        // Each serverless instance has its own pool, and free Atlas allows 500 connections in total.
        maxPoolSize: 5,
        serverSelectionTimeoutMS: 8000,
        bufferCommands: false,
      })
      .catch((error: unknown) => {
        cache.petosDb = undefined; // Let the next request try again.
        throw error;
      });
  }
  return cache.petosDb;
}

/** All of `work` is saved, or none of it. It can run more than once, so it must only touch the database. */
export async function inTransaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
  const { connection } = await connectDb();
  const session = await connection.startSession();
  try {
    return await session.withTransaction(() => work(session));
  } finally {
    await session.endSession();
  }
}
