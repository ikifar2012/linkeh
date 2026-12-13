import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/server/auth";
import { recoveryConfigured } from "@/lib/server/recovery/recovery-config";
import { recoverySetupRequired, safeRecoveryReturn } from "@/lib/server/recovery/requirement";
import { RecoveryEmail } from "@/app/dashboard/settings/recovery-email";

export const metadata = {
  title: "Set up recovery · Linkeh",
  robots: { index: false, follow: false },
};
export default async function RecoverySetup({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  const destination = safeRecoveryReturn(typeof next === "string" ? next : null);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) redirect(`/login?next=${encodeURIComponent(destination)}`);
  if (recoveryConfigured() && !(await recoverySetupRequired(session.user.id)))
    redirect(destination);
  return (
    <main className="mx-auto flex min-h-[100svh] max-w-xl items-center px-4 py-6 sm:px-5 sm:py-12">
      <div className="min-w-0 w-full">
        <p className="text-sm text-muted-foreground">Account setup</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Protect your account</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Verify a recovery email before continuing. If you lose your passkey, you can use this
          address to create a replacement. You’ll still sign in with a passkey.
        </p>
        <RecoveryEmail required returnTo={destination} />
        <p className="mt-5 text-sm text-muted-foreground">
          Need to manage your account or sign out?{" "}
          <Link href="/dashboard/settings" className="text-ink underline underline-offset-4">
            Account settings
          </Link>
        </p>
      </div>
    </main>
  );
}
