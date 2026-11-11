import { listCustomDomains } from "./actions";
import DomainManager from "./domain-manager";

export default async function DomainsPage() {
  const initial = await listCustomDomains();
  return (
    <main className="mx-auto max-w-4xl p-6 sm:p-10">
      <p className="text-sm text-muted">CREATOR STUDIO / DOMAINS</p>
      <h1 className="mt-2 text-3xl font-medium tracking-[-.06em]">Your link, your address.</h1>
      <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
        A custom domain helps people find you at an address you own.
      </p>
      <DomainManager initial={initial} />
    </main>
  );
}
