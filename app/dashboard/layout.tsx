import { BrandMark } from "@/components/brand-mark";
import Link from "next/link";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/server/admin/authorization";
import { auth } from "@/lib/server/auth";
import { accountName } from "@/lib/server/account/name";
import { SELECTED_PROFILE_COOKIE, listOwnedProfiles } from "@/lib/server/profile/selection";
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
  const pathname = new URL(requested, "https://linkeh.invalid").pathname;
  const accountAccess =
    pathname === "/dashboard/agents" ||
    pathname.startsWith("/dashboard/agents/") ||
    pathname === "/dashboard/settings" ||
    pathname.startsWith("/dashboard/settings/") ||
    pathname === "/dashboard/domains" ||
    pathname.startsWith("/dashboard/domains/");
  const [name, needsRecovery, owned, cookieStore] = await Promise.all([
    accountName(session.user.id),
    accountAccess ? false : recoverySetupRequired(session.user.id),
    listOwnedProfiles(session.user.id),
    cookies(),
  ]);
  if (!name?.firstName?.trim() || !name.lastName?.trim())
    redirect(`/account/setup?next=${encodeURIComponent(requested)}`);
  if (needsRecovery) redirect(`/recovery/setup?next=${encodeURIComponent(requested)}`);
  const pages = owned.map(({ id, username }) => ({ id, username }));
  const selectedId = cookieStore.get(SELECTED_PROFILE_COOKIE)?.value;
  const selected = pages.find((page) => page.id === selectedId) ?? pages[0];
  return (
    <DashboardCommands admin={isAdmin(session.user.id)}>
      <div className="studio-shell min-h-dvh bg-canvas text-ink md:flex">
        <aside className="hidden border-b border-line bg-surface md:sticky md:top-0 md:flex md:h-dvh md:w-60 md:shrink-0 md:flex-col md:border-b-0 md:border-r lg:w-64">
          <div className="flex shrink-0 items-center justify-between gap-2 px-5 pt-5 pb-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-sm text-xl font-semibold tracking-[-.06em] focus-visible:outline-offset-4"
            >
              <BrandMark />
              <span>
                linkeh<span className="text-accent">.</span>
              </span>
            </Link>
            <span className="rounded-md bg-surface-raised px-2 py-1 text-xs font-medium text-muted-foreground">
              Studio
            </span>
          </div>
          <div className="flex items-center gap-1.5 px-3 pt-2 [&>form]:min-w-0 [&>form]:flex-1">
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
              variant="secondary"
              aria-label="Create another page"
              title="Create another page"
              className={pages.length ? "size-11 !px-0 !text-xl" : "w-full"}
            >
              {pages.length ? "+" : "Create a page"}
            </Button>
          </div>
          <CommandTrigger />
          <div className="mx-4 mt-4 border-b border-line" />
          <DashboardNav admin={isAdmin(session.user.id)} />
        </aside>
        <div className="studio-workspace min-w-0 flex-1">
          <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-line bg-canvas/95 px-3 backdrop-blur md:hidden">
            <DashboardMobileSidebar
              admin={isAdmin(session.user.id)}
              pages={pages}
              selectedId={selected?.id ?? ""}
              selectPage={selectPage}
            />
            <Link
              href="/dashboard"
              className="inline-flex min-w-0 items-center gap-2 rounded-sm text-lg font-semibold tracking-[-.06em] focus-visible:outline-offset-4"
            >
              <BrandMark />
              <span className="truncate text-sm tracking-tight">
                {selected ? `@${selected.username}` : "Linkeh"}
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
