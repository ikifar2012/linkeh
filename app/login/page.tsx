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
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  const returnPath = safeReturnPath(next);
  const session = await auth.api.getSession({ headers: await headers() });
  if (session) redirect(returnPath);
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
