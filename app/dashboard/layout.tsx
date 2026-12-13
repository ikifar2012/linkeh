import { BrandMark } from "@/components/brand-mark";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/server/admin/authorization";
import { auth } from "@/lib/server/auth";
import { accountName } from "@/lib/server/account/name";
import { getSelectedProfile, listOwnedProfiles } from "@/lib/server/profile/selection";
import { recoverySetupRequired, safeRecoveryReturn } from "@/lib/server/recovery/requirement";
import { selectPage } from "./pages/actions";
import { DashboardCommands, CommandTrigger } from "@/components/dashboard-commands";
import { DashboardNav } from "@/components/dashboard-nav";
import { DashboardMobileSidebar } from "@/components/dashboard-mobile-sidebar";
import { Button } from "@/components/ui/button";
import { PageSwitcher } from "@/components/page-switcher";

export default async function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) redirect("/login?next=/dashboard");
  const requested = safeRecoveryReturn(requestHeaders.get("x-linkeh-request-path"));
  const name = await accountName(session.user.id);
  if (!name?.firstName?.trim() || !name.lastName?.trim())
    redirect(`/account/setup?next=${encodeURIComponent(requested)}`);
  const pathname = new URL(requested, "https://linkeh.invalid").pathname;
  const accountAccess =
    pathname === "/dashboard/agents" ||
    pathname.startsWith("/dashboard/agents/") ||
    pathname === "/dashboard/settings" ||
    pathname.startsWith("/dashboard/settings/") ||
    pathname === "/dashboard/domains" ||
    pathname.startsWith("/dashboard/domains/");
  if (!accountAccess && (await recoverySetupRequired(session.user.id)))
    redirect(`/recovery/setup?next=${encodeURIComponent(requested)}`);
  const [pages, selected] = await Promise.all([
    listOwnedProfiles(session.user.id),
    getSelectedProfile(session.user.id),
  ]);
  return (
    <DashboardCommands admin={isAdmin(session.user.id)}>
      <div className="min-h-dvh bg-canvas text-ink md:flex">
        <aside className="hidden border-b border-line bg-surface md:sticky md:top-0 md:flex md:h-dvh md:w-56 md:shrink-0 md:flex-col md:border-b-0 md:border-r lg:w-60">
          <div className="flex shrink-0 items-center justify-between gap-4 border-b border-line px-4 py-4 sm:px-6 md:block md:px-5 md:py-4">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-sm text-xl font-semibold tracking-[-.06em] focus-visible:outline-offset-4"
            >
              <BrandMark />
              <span>
                linkeh<span className="text-accent">.</span>
              </span>
            </Link>
            <span className="text-xs font-medium text-muted-foreground md:mt-2 md:block">
              Creator studio
            </span>
          </div>
          <div className="border-b border-line p-3">
            {pages.length > 0 && (
              <PageSwitcher
                key={selected?.id}
                pages={pages}
                selectedId={selected?.id ?? ""}
                action={selectPage}
              />
            )}
            <Button
              render={<Link href="/dashboard/pages/new" />}
              nativeButton={false}
              variant="ghost"
              className="mt-1 w-full !justify-start !px-3"
            >
              + Create another page
            </Button>
          </div>
          <CommandTrigger />
          <DashboardNav admin={isAdmin(session.user.id)} />
        </aside>
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-line bg-canvas/95 px-3 backdrop-blur md:hidden">
            <DashboardMobileSidebar
              admin={isAdmin(session.user.id)}
              pages={pages}
              selectedId={selected?.id ?? ""}
              selectPage={selectPage}
            />
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-sm text-lg font-semibold tracking-[-.06em] focus-visible:outline-offset-4"
            >
              <BrandMark />
              <span>
                linkeh<span className="text-accent">.</span>
              </span>
            </Link>
            <CommandTrigger compact />
          </header>
          {children}
        </div>
      </div>
    </DashboardCommands>
  );
}
