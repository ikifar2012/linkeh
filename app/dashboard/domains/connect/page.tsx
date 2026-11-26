import Link from "next/link";
import ArrowLeft from "lucide-react/icons/arrow-left";
import { listCustomDomains } from "../actions";
import DomainManager from "../domain-manager";

export default async function ConnectDomainPage() {
  const initial = await listCustomDomains({ includeProviderDetails: true });
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 lg:py-10">
      <Link
        href="/dashboard/domains"
        className="inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground hover:text-ink"
      >
        <ArrowLeft size={16} aria-hidden="true" /> Back to domains
      </Link>
      <DomainManager key={initial.ok ? initial.profileId : "none"} initial={initial} setup />
    </main>
  );
}
