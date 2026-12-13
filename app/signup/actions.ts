"use server";
import { env } from "cloudflare:workers";
import { cookies, headers } from "next/headers";
import { auth } from "@/lib/server/auth";
import { recoveryConfigured } from "@/lib/server/recovery/recovery-config";
import {
  SIGNUP_COOKIE,
  signupCookieOptions,
  signupDetails,
  sendSignupCode,
  verifySignupCode,
} from "@/lib/server/account/signup";

async function signupRequest() {
  const request = await headers();
  if (
    !recoveryConfigured() ||
    request.get("origin") !== new URL(env.APP_URL).origin ||
    (await auth.api.getSession({ headers: request }))
  )
    return null;
  return request;
}

export async function beginSignup(input: unknown) {
  const request = await signupRequest();
  if (!request) return { error: "Return to Linkeh and refresh before signing up." } as const;
  const details = signupDetails.safeParse(input);
  if (!details.success)
    return { error: "Enter your first and last name, a valid email and a passkey name." } as const;
  const secret = await sendSignupCode(details.data, request.get("cf-connecting-ip") ?? "unknown");
  if (!secret) return { error: "Too many requests. Wait before asking for another code." } as const;
  (await cookies()).set(SIGNUP_COOKIE, secret, { ...signupCookieOptions, maxAge: 900 });
  return { ok: true } as const;
}

export async function confirmSignup(code: string) {
  if (!(await signupRequest()) || typeof code !== "string")
    return { error: "Refresh this page and try again." } as const;
  const jar = await cookies();
  const result = await verifySignupCode(jar.get(SIGNUP_COOKIE)?.value ?? "", code.trim());
  if (!result)
    return {
      error:
        "Check your code or request a new one. Codes expire after 15 minutes or five attempts.",
    } as const;
  if (result.existing)
    return {
      error: "This email already has an account. Sign in or recover your passkey.",
    } as const;
  jar.set(SIGNUP_COOKIE, result.ticket, { ...signupCookieOptions, maxAge: 600 });
  return { details: result.details, id: result.id } as const;
}
