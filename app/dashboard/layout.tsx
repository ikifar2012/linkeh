import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/server/auth";
import { loadBillingState } from "./billing/actions";
import { DashboardNav } from "@/components/dashboard-nav";

export default async function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login?next=/dashboard");
  const billing = await loadBillingState();
  return (
    <div className="min-h-screen bg-canvas text-ink md:flex">
      <aside className="border-b border-line bg-surface md:sticky md:top-0 md:flex md:h-screen md:w-64 md:flex-col md:border-b-0 md:border-r">
        <div className="flex items-center justify-between px-5 py-5 md:block md:px-6">
          <Link href="/" className="text-xl font-semibold tracking-[-.06em]">
            linkeh
          </Link>
          <span className="text-xs text-muted md:mt-2 md:block">Creator studio</span>
        </div>
        <DashboardNav />
        <div className="hidden border-t border-line p-4 md:block">
          <div className="mt-4 rounded-2xl bg-surface-raised p-4">
            <p className="text-xs font-medium">
              {billing?.plan === "pro" ? "Linkeh Pro" : "Free plan"}
            </p>
            <p className="mt-1 text-xs text-muted">
              {billing?.plan === "pro"
                ? "Your creator tools are unlocked."
                : "Everything you need to get started."}
            </p>
          </div>
        </div>
      </aside>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
