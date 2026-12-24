"use client";

/** Calls Better Auth over HTTP, because its login rate limits only apply there. */
export async function callAuth(path: "sign-in/email" | "sign-up/email" | "sign-out", body: object = {}) {
  try {
    const response = await fetch(`/api/auth/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.ok) return null;
    if (response.status === 429) return "Too many attempts. Please wait a minute and try again.";
    const { message } = (await response.json()) as { message?: string };
    return message ?? "Something went wrong. Please try again.";
  } catch {
    return "Can't reach PetOS. Check your connection and try again.";
  }
}

/** A full page load, so nothing from the previous person stays in memory. */
export function leaveTo(path: string) {
  window.location.assign(path);
}
