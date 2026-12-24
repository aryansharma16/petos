import { getAuth } from "@/server/auth";

/**
 * The only Better Auth endpoints the app uses. Everything else it offers (changing emails,
 * deleting accounts and so on) would skip our own checks and audit log, so it stays closed.
 */
const OPEN = new Set(["sign-in/email", "sign-up/email", "sign-out"]);

export async function POST(request: Request, { params }: RouteContext<"/api/auth/[...all]">) {
  if (!OPEN.has((await params).all.join("/"))) return new Response(null, { status: 404 });
  try {
    return await (await getAuth()).handler(request);
  } catch (error) {
    console.error("Auth request failed:", error instanceof Error ? error.message : "unknown error");
    return Response.json({ message: "The service is unavailable. Please try again soon." }, { status: 503 });
  }
}
