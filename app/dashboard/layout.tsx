import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/server/auth";
import { DashboardNav } from "@/components/dashboard-nav";

export default async function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login?next=/dashboard");
  return (
    <div className="min-h-screen bg-canvas text-ink md:flex">
      <aside className="border-b border-line bg-surface/80 md:sticky md:top-0 md:flex md:h-dvh md:w-56 lg:w-60 md:shrink-0 md:flex-col md:border-b-0 md:border-r">
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-line px-4 py-4 sm:px-6 md:block md:px-5 md:py-6">
          <Link
            href="/dashboard"
            className="inline-flex items-baseline rounded-sm text-xl font-semibold tracking-[-.06em] focus-visible:outline-offset-4"
          >
            linkeh<span className="text-accent">.</span>
          </Link>
          <span className="text-xs font-medium text-muted md:mt-2 md:block">Creator studio</span>
        </div>
        <DashboardNav />
      </aside>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
