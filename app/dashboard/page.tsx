import Link from "next/link";
import { env } from "cloudflare:workers";
import { headers } from "next/headers";
import ArrowUpRight from "lucide-react/icons/arrow-up-right";
import Eye from "lucide-react/icons/eye";
import { MousePointer2, Plus } from "lucide-react";
import { loadAnalytics } from "./analytics/actions";
import { listCustomDomains } from "./domains/actions";
import { loadProfile } from "./profile/actions";
import { CopyLink } from "@/components/copy-link";
import type { ProfileBlock } from "@/lib/profile/schema";

export default async function DashboardPage() {
  const [profile, analytics, domains] = await Promise.all([
    loadProfile(),
    loadAnalytics(),
    listCustomDomains(),
  ]);
  const username = profile?.publishedUsername ?? profile?.username ?? "";
  const displayName = profile?.document.profile.displayName || "Your page";
  const baseDomain = env.BASE_DOMAIN.toLowerCase();
  const host = (await headers()).get("host") ?? "";
  const localPort = /:(\d+)$/.exec(host)?.[1];
  const linkehHref = username
    ? baseDomain === "localhost"
      ? `http://${username}.localhost${localPort ? `:${localPort}` : ""}`
      : `https://${username}.${baseDomain}`
    : null;
  const activeDomain =
    profile?.published && domains.ok && domains.profileActive
      ? domains.domains.find((domain) => domain.status === "active" && domain.verified)
      : undefined;
  const profileHref = activeDomain ? `https://${activeDomain.hostname}` : linkehHref;
  const pageUnavailable = Boolean(profile?.published && domains.ok && !domains.profileActive);
  const pageLive = Boolean(profile?.published && !pageUnavailable);
  const status = pageUnavailable
    ? "Unavailable"
    : pageLive
      ? profile?.hasUnpublishedChanges
        ? "Changes ready to publish"
        : "Published"
      : username
        ? "Draft"
        : "Not set up";
  const nextStep = pageUnavailable
    ? {
        title: "Your saved page is paused.",
        body: "Reactivate your profile to make it visible again.",
        action: "Review profile",
      }
    : pageLive && profile?.hasUnpublishedChanges
      ? {
          title: "Your updates are ready.",
          body: "Publish your saved changes to update the page visitors see.",
          action: "Publish changes",
        }
      : pageLive
        ? {
            title: "Your page is out there.",
            body: "Add a link or refresh your details whenever there is something new to share.",
            action: "Add to your page",
          }
        : {
            title: "Start with the essentials.",
            body: "Choose your address, add a little about yourself, and publish when you are ready.",
            action: username ? "Finish your page" : "Set up your page",
          };

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-5">
        <div>
          <p className="text-sm text-muted">Creator studio</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-.04em]">Your page, at a glance.</h1>
        </div>
        <Link
          href="/dashboard/profile"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-contrast transition-colors hover:bg-accent-hover"
        >
          Edit page <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </header>

      <section className="grid overflow-hidden rounded-[1.75rem] bg-ink text-canvas shadow-sm lg:grid-cols-[1.1fr_0.9fr]">
        <div className="flex min-h-[300px] flex-col items-start justify-between gap-10 p-6 sm:p-9">
          <div>
            <div className="flex items-center gap-2 text-sm text-canvas/65">
              <span
                className={`size-2 rounded-full ${pageUnavailable ? "bg-danger" : pageLive ? "bg-success" : "bg-canvas/40"}`}
              />
              {status}
            </div>
            <h2 className="mt-7 max-w-xl text-3xl font-semibold leading-tight tracking-[-.05em] sm:text-4xl">
              {nextStep.title}
            </h2>
            <p className="mt-3 max-w-md text-sm leading-6 text-canvas/70">{nextStep.body}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/dashboard/profile"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-contrast transition-colors hover:bg-accent-hover"
            >
              {nextStep.action} <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
            {pageLive && profileHref && (
              <>
                <Link
                  href={profileHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-canvas/20 px-4 text-sm font-medium text-canvas hover:bg-canvas/10"
                >
                  View page <ArrowUpRight size={15} aria-hidden="true" />
                </Link>
                <CopyLink url={profileHref} compact />
              </>
            )}
          </div>
        </div>

        <div className="relative flex min-h-[260px] items-center justify-center overflow-hidden bg-accent px-6 py-8 sm:px-9">
          <div
            aria-hidden="true"
            className="absolute -right-20 -top-20 size-72 rounded-full border border-white/20"
          />
          <div
            aria-hidden="true"
            className="absolute -right-8 -top-8 size-48 rounded-full border border-white/20"
          />
          <div className="relative w-full max-w-sm rounded-2xl border border-ink/10 bg-surface p-5 text-ink shadow-xl shadow-ink/10">
            <div className="flex items-center gap-3">
              {profile?.document.profile.avatar ? (
                <img
                  src={profile.document.profile.avatar}
                  alt=""
                  className="size-12 rounded-full object-cover"
                />
              ) : (
                <span className="grid size-12 place-items-center rounded-full bg-surface-raised text-lg font-semibold">
                  {displayName.slice(0, 1)}
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate font-semibold tracking-tight">{displayName}</p>
                <p className="truncate text-sm text-muted">
                  {username ? `@${username}` : "Choose your address"}
                </p>
              </div>
            </div>
            {profile?.document.profile.bio ? (
              <p className="mt-4 line-clamp-2 text-sm leading-5 text-muted">
                {profile.document.profile.bio}
              </p>
            ) : (
              <p className="mt-4 text-sm text-muted">A little space for everything you are.</p>
            )}
            <div className="mt-5 space-y-2">
              {profile?.document.blocks
                .filter(
                  (block): block is Extract<ProfileBlock, { type: "link" }> =>
                    block.enabled && block.type === "link",
                )
                .slice(0, 2)
                .map((block) => (
                  <div
                    key={block.id}
                    className="truncate rounded-lg border border-line px-3 py-2 text-center text-xs font-medium"
                  >
                    {block.data.title}
                  </div>
                ))}
              {(!profile ||
                profile.document.blocks.every(
                  (block) => !block.enabled || block.type !== "link",
                )) && (
                <div className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-line px-3 py-3 text-xs text-muted">
                  <Plus size={14} aria-hidden="true" /> Your links will appear here
                </div>
              )}
            </div>
            <p className="mt-4 text-center text-[10px] font-medium tracking-[.16em] text-muted">
              LINKEH
            </p>
          </div>
        </div>
      </section>

      <section aria-label="Recent activity" className="mt-5 grid gap-4 sm:grid-cols-2">
        <article className="flex items-center justify-between gap-4 rounded-xl border border-line bg-surface p-5 sm:p-6">
          <div>
            <p className="text-sm text-muted">
              Page views <span className="text-muted/70">/ last 30 days</span>
            </p>
            <p className="mt-2 text-3xl font-semibold tracking-[-.04em]">
              {analytics?.views30d.toLocaleString("en-US") ?? "0"}
            </p>
          </div>
          <span className="grid size-11 place-items-center rounded-xl bg-accent/10 text-accent">
            <Eye size={19} aria-hidden="true" />
          </span>
        </article>
        <article className="flex items-center justify-between gap-4 rounded-xl border border-line bg-surface p-5 sm:p-6">
          <div>
            <p className="text-sm text-muted">
              Link clicks <span className="text-muted/70">/ last 30 days</span>
            </p>
            <p className="mt-2 text-3xl font-semibold tracking-[-.04em]">
              {analytics?.clicks30d.toLocaleString("en-US") ?? "0"}
            </p>
          </div>
          <span className="grid size-11 place-items-center rounded-xl bg-accent/10 text-accent">
            <MousePointer2 size={19} aria-hidden="true" />
          </span>
        </article>
      </section>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-surface px-5 py-4">
        <div>
          <p className="font-medium">Keep your page moving</p>
          <p className="mt-1 text-sm text-muted">
            See which links bring people back and where they come from.
          </p>
        </div>
        <Link
          href="/dashboard/analytics"
          className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-accent hover:text-accent-hover"
        >
          Open analytics <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      </div>

      {activeDomain && linkehHref && (
        <p className="mt-5 text-xs leading-5 text-muted">
          Your Linkeh address still works:{" "}
          <a
            href={linkehHref}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-4"
          >
            {linkehHref.replace(/^https?:\/\//, "")}
          </a>
        </p>
      )}
    </main>
  );
}
