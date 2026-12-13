import { listCustomDomains } from "./actions";
import { env } from "cloudflare:workers";
import { loadProfile } from "../profile/actions";
import { LinkehAddress } from "./linkeh-address";
import DomainManager from "./domain-manager";

export default async function DomainsPage() {
  const [initial, profile] = await Promise.all([listCustomDomains(), loadProfile()]);
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Domains</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Manage the addresses visitors use to reach your page.
        </p>
      </header>
      <div className="mt-5 grid gap-4 xl:grid-cols-2">
        {profile?.username && initial.ok && (
          <LinkehAddress
            key={`address-${initial.profileId}`}
            profileId={initial.profileId}
            username={profile.username}
            publishedUsername={profile.publishedUsername}
            revision={profile.revision}
            baseDomain={env.BASE_DOMAIN}
            origin={env.APP_URL}
            active={initial.profileActive}
          />
        )}
        <DomainManager key={initial.ok ? initial.profileId : "none"} initial={initial} />
      </div>
    </main>
  );
}
