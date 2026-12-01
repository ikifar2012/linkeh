import LoginForm from "./form";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/server/auth";
import { validateUsername } from "@/lib/username";

function safeReturnPath(value: string | string[] | undefined): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//"))
    return "/dashboard";
  try {
    const url = new URL(value, "https://linkeh.invalid");
    if (
      url.origin !== "https://linkeh.invalid" ||
      !(url.pathname === "/dashboard" || url.pathname.startsWith("/dashboard/"))
    )
      return "/dashboard";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/dashboard";
  }
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const { next } = params;
  const returnPath = safeReturnPath(next);
  const session = await auth.api.getSession({ headers: await headers() });
  const prompts = (Array.isArray(params.prompt) ? params.prompt : [params.prompt ?? ""]).flatMap(
    (value) => value.split(" "),
  );
  const requiresReauthentication =
    typeof params.sig === "string" &&
    (prompts.includes("login") || prompts.includes("create") || params.max_age !== undefined);
  if (session && !requiresReauthentication) {
    // A signed query means an MCP client is waiting; resume its authorization.
    if (typeof params.sig === "string") {
      const resume = new URLSearchParams();
      for (const [key, value] of Object.entries(params))
        for (const item of Array.isArray(value) ? value : value === undefined ? [] : [value])
          resume.append(key, item);
      redirect(`/api/auth/oauth2/authorize?${resume}`);
    }
    redirect(returnPath);
  }
  const destination = new URL(returnPath, "https://linkeh.invalid");
  const candidate = validateUsername(
    destination.pathname === "/dashboard/profile"
      ? (destination.searchParams.get("username") ?? "")
      : "",
  );
  return (
    <LoginForm returnPath={returnPath} suggestedUsername={candidate.ok ? candidate.username : ""} />
  );
}
