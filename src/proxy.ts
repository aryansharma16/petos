import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC = new Set(["/login", "/register", "/forgot-password"]);
/** Invitations, and the found pages opened from a pet's QR code, which strangers must reach. */
const isPublic = (pathname: string) => PUBLIC.has(pathname) || pathname.startsWith("/invite/") || pathname.startsWith("/found/");

/**
 * Sends visitors without a session cookie to the login page. This is only a convenience:
 * it doesn't check the cookie, so pages and actions must still call requireUser() or userAction().
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (isPublic(pathname) || getSessionCookie(request)) return NextResponse.next();
  const login = new URL("/login", request.url);
  if (pathname !== "/") login.searchParams.set("next", pathname + search);
  return NextResponse.redirect(login);
}

export const config = {
  // Everything except APIs, Next.js files and files with an extension.
  matcher: ["/((?!api/|_next/|.*\\.[a-z0-9]+$).*)"],
};
