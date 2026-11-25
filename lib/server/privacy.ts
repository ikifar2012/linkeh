import { env } from "cloudflare:workers";

/** A public policy needs an identified operator and a working contact address. */
export function privacyDetails() {
  const config = env as unknown as CloudflareEnv;
  const operator = config.PRIVACY_OPERATOR_NAME?.trim() ?? "";
  const email = config.PRIVACY_CONTACT_EMAIL?.trim() ?? "";
  if (
    !operator ||
    operator.length > 120 ||
    !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) ||
    email.length > 254
  )
    return null;
  return { operator, email };
}
