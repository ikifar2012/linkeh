import SignupForm from "./form";
import { recoveryConfigured } from "@/lib/server/recovery/recovery-service";
import { privacyDetails } from "@/lib/server/privacy";
import { validateUsername } from "@/lib/username";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/server/auth";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ username?: string | string[] }>;
}) {
  const { username } = await searchParams;
  const candidate = validateUsername(typeof username === "string" ? username : "");
  const session = await auth.api.getSession({ headers: await headers() });
  if (session)
    redirect(
      candidate.ok
        ? `/dashboard/profile?username=${encodeURIComponent(candidate.username)}`
        : "/dashboard/profile",
    );
  return (
    <SignupForm
      username={candidate.ok ? candidate.username : ""}
      privacyAvailable={Boolean(privacyDetails())}
      recoveryAvailable={recoveryConfigured()}
    />
  );
}
