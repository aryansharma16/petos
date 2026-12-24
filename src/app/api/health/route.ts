import { connection } from "next/server";
import { connectDb } from "@/server/db/connection";

/** Says only whether the database answers; details go to the server log. */
export async function GET() {
  await connection();
  try {
    const { connection: db } = await connectDb();
    await db.db!.command({ ping: 1 });
    return Response.json({ database: "ok" });
  } catch (error) {
    console.error("Database check failed:", error instanceof Error ? error.message : "unknown error");
    return Response.json({ database: "unavailable" }, { status: 503 });
  }
}
