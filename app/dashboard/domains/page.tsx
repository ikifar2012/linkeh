import { listCustomDomains } from "./actions";
import { env } from "cloudflare:workers";
import { loadProfile } from "../profile/actions";
import { LinkehAddress } from "./linkeh-address";
import Link from "next/link";
import DomainManager from "./domain-manager";

export default async function DomainsPage() {
  const [initial, profile] = await Promise.all([listCustomDomains(), loadProfile()]);
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <p className="text-sm text-muted-foreground">Creator studio</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-[-.04em]">Domains</h1>
      <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
        Manage your Linkeh address and connect a domain you own.
      </p>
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
      {initial.ok && !initial.canAdd && (
        <p className="mt-6 text-sm">
          Custom domains require a subscription.{" "}
          <Link className="underline" href="/dashboard/billing">
            View billing
          </Link>
        </p>
      )}
      <DomainManager key={initial.ok ? initial.profileId : "none"} initial={initial} />
    </main>
  );
}
