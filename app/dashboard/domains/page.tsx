import { listCustomDomains } from "./actions";
import { env } from "cloudflare:workers";
import { loadProfile } from "../profile/actions";
import { LinkehAddress } from "./linkeh-address";
import DomainManager from "./domain-manager";

export default async function DomainsPage() {
  const [initial, profile] = await Promise.all([
    listCustomDomains({ includeProviderDetails: true }),
    loadProfile(),
  ]);
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <header className="border-b border-line pb-6">
        <p className="text-sm text-muted-foreground">Creator studio</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-[-.04em]">Domains</h1>
        <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
          Manage your Linkeh address and connect a domain you own.
        </p>
      </header>
      {profile?.username && initial.ok && (
        <LinkehAddress
          key={initial.profileId}
          profileId={initial.profileId}
          username={profile.username}
          publishedUsername={profile.publishedUsername}
          revision={profile.revision}
          baseDomain={env.BASE_DOMAIN}
        />
      )}
      <DomainManager key={initial.ok ? initial.profileId : "none"} initial={initial} />
    </main>
  );
}
