import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { verifyOAuthQueryParams } from "@better-auth/oauth-provider";
import { auth } from "@/lib/server/auth";
import ConsentForm from "./form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Authorize access", robots: { index: false } };

const SCOPE_LABELS: Record<string, string> = {
  "linkeh:manage": "Add and remove links on your link page, and create short links",
  openid: "Confirm who you are",
  offline_access: "Stay connected until you revoke access",
};

export default async function ConsentPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params))
    for (const item of Array.isArray(value) ? value : value === undefined ? [] : [value])
      query.append(key, item);
  const context = await auth.$context;
  if (!(await verifyOAuthQueryParams(query.toString(), context.secret))) notFound();

  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) redirect(`/login?${query}`);

  const clientId = query.get("client_id") ?? "";
  const client = await auth.api
    .getOAuthClientPublic({ query: { client_id: clientId }, headers: requestHeaders })
    .catch(() => null);
  if (!client) notFound();

  let host = "an app";
  try {
    host = new URL(query.get("redirect_uri") ?? client.redirect_uris?.[0] ?? "").host || host;
  } catch {
    // The client name alone is shown when the redirect URI is unparsable.
  }
  const scopes = (query.get("scope") ?? "").split(" ").filter(Boolean);

  return (
    <ConsentForm
      clientName={client.client_name || host}
      host={host}
      permissions={scopes.map((scope) => SCOPE_LABELS[scope] ?? scope)}
    />
  );
}
