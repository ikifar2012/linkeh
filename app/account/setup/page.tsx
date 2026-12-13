import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/server/auth";
import { accountName } from "@/lib/server/account/name";
import { safeRecoveryReturn } from "@/lib/server/recovery/requirement";
import { NameForm } from "./name-form";

export const metadata = { title: "Your name · Linkeh", robots: { index: false, follow: false } };
export default async function AccountSetup({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  const destination = safeRecoveryReturn(typeof next === "string" ? next : null);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) redirect(`/login?next=${encodeURIComponent(destination)}`);
  const name = await accountName(session.user.id);
  if (name?.firstName?.trim() && name.lastName?.trim()) redirect(destination);
  return (
    <main className="mx-auto flex min-h-[100svh] max-w-xl items-center px-4 py-6 sm:px-5 sm:py-12">
      <div className="min-w-0 w-full">
        <p className="text-sm text-muted-foreground">Account setup</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">What’s your name?</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Add your first and last name to your account. Your page can have a different display name.
        </p>
        <section className="mt-6 rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <NameForm
            firstName={name?.firstName ?? ""}
            lastName={name?.lastName ?? ""}
            destination={destination}
          />
        </section>
      </div>
    </main>
  );
}
