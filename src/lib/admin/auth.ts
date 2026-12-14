import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { createLimiter } from "@/lib/submissions/rateLimit";

/**
 * One password, set as ADMIN_PASSWORD in .env.local or in the host's settings. Signing in sets a
 * cookie that lasts 30 days. It's signed with a key made from the password, so changing the
 * password signs everyone out.
 */

const COOKIE = "pratnakosha-admin";
const SESSION_DAYS = 30;
/** Wrong passwords from one address, per hour. */
const allowAttempt = createLimiter(10);

function password(): string {
  return process.env.ADMIN_PASSWORD ?? "";
}

/** Whether a password has been set. Without one, nobody can sign in. */
export function adminConfigured(): boolean {
  return password().length > 0;
}

function signature(expires: string): string {
  const key = createHash("sha256").update(`pratnakosha-admin\0${password()}`).digest();
  return createHmac("sha256", key).update(expires).digest("base64url");
}

/** Compares by hash, so the time taken says nothing about how much of a guess was right. */
function same(a: string, b: string): boolean {
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(a), hash(b));
}

export async function isAdmin(): Promise<boolean> {
  if (!adminConfigured()) return false;
  const value = (await cookies()).get(COOKIE)?.value ?? "";
  const [expires, signed] = value.split(".");
  if (!expires || !signed || Number(expires) < Date.now()) return false;
  return same(signed, signature(expires));
}

export type SignInResult = "signed_in" | "wrong_password" | "rate_limited" | "not_configured";

export async function signIn(attempt: string): Promise<SignInResult> {
  if (!adminConfigured()) return "not_configured";
  const list = await headers();
  const address = list.get("x-forwarded-for")?.split(",")[0]?.trim() || list.get("x-real-ip") || "local";
  if (!allowAttempt(address)) return "rate_limited";
  if (!same(attempt, password())) return "wrong_password";

  const expires = String(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  (await cookies()).set(COOKIE, `${expires}.${signature(expires)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
  return "signed_in";
}

export async function signOut(): Promise<void> {
  (await cookies()).delete(COOKIE);
}
