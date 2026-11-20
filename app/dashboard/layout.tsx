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
      <aside className="border-b border-line bg-surface/80 md:sticky md:top-0 md:flex md:h-screen md:w-64 md:shrink-0 md:flex-col md:border-b-0 md:border-r">
        <div className="flex items-center justify-between px-4 py-4 sm:px-5 md:block md:px-6 md:pb-6 md:pt-7">
          <Link
            href="/dashboard"
            className="inline-flex items-baseline rounded-sm text-xl font-semibold tracking-[-.06em] focus-visible:outline-offset-4"
          >
            linkeh<span className="text-accent">.</span>
          </Link>
          <span className="rounded-full border border-line px-3 py-1.5 text-xs font-medium text-muted md:mt-4 md:inline-flex">
            Creator studio
          </span>
        </div>
        <DashboardNav />
      </aside>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
