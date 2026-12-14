import { redirect } from "next/navigation";
import { env } from "cloudflare:workers";
import ProfileEditor from "./editor";
import Onboarding from "./onboarding";
import { loadProfile } from "./actions";
import { validateUsername } from "@/lib/username";
import DraftRecovery from "./recovery";
import { listCustomDomains } from "../domains/actions";

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ username?: string | string[] }>;
}) {
  const [initial, customDomain, { username }] = await Promise.all([
    loadProfile(),
    activeCustomDomain(),
    searchParams,
  ]);
  if (!initial) redirect("/login?next=/dashboard/profile");
  const suggestedUsername = typeof username === "string" ? username : "";
  const candidate = validateUsername(suggestedUsername);
  if (initial.draftRecovery)
    return (
      <DraftRecovery
        profileId={initial.profileId!}
        recovery={initial.draftRecovery}
        revision={initial.revision}
      />
    );
  if (!initial.username)
    return (
      <Onboarding
        initial={initial}
        baseDomain={env.BASE_DOMAIN}
        suggestedUsername={candidate.ok ? candidate.username : suggestedUsername.slice(0, 30)}
      />
    );
  return (
    <ProfileEditor
      key={initial.profileId}
      baseDomain={env.BASE_DOMAIN}
      customDomain={customDomain}
      initial={{
        ...initial,
        username:
          initial.username || (candidate.ok ? candidate.username : suggestedUsername.slice(0, 30)),
      }}
    />
  );
}

async function activeCustomDomain() {
  const result = await listCustomDomains();
  if (!result.ok || !result.canAdd || !result.profileActive) return null;
  return (
    result.domains.find((domain) => domain.status === "active" && domain.verified)?.hostname ?? null
  );
}
