import { LinkFilter } from "./link-filter";
import { SubmitButton } from "@/components/ui/submit-button";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/server/auth";
import { hasPaidAccess } from "@/lib/server/billing/paid-access";
import { PaidFeaturePreview } from "@/components/paid-feature-preview";
import { DashboardNumber } from "@/components/dashboard-number";
import Link from "next/link";
import ArrowUpRight from "lucide-react/icons/arrow-up-right";
import Link2 from "lucide-react/icons/link-2";
import MousePointerClick from "lucide-react/icons/mouse-pointer-click";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CopyLink } from "@/components/copy-link";
import { createShortLink, loadShortLinks, setShortLinkActive, updateShortLink } from "./actions";
import { ShortLinkEnding } from "./short-link-ending";

export default async function ShortLinksPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; created?: string; saved?: string }>;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login?next=/dashboard/shortlinks");
  const hasAccess = await hasPaidAccess(session.user.id);
  if (!hasAccess) {
    const { links } = await loadShortLinks();
    return (
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <h1 className="text-3xl font-semibold tracking-[-.04em]">Short links</h1>
        <PaidFeaturePreview feature="shortlinks" />
        {links.length > 0 && (
          <section className="mt-8" aria-labelledby="existing-links-heading">
            <h2 id="existing-links-heading" className="text-lg font-semibold">
              Your existing links
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Your links are unavailable until access is restored. You can still pause them;
              resuming or editing them requires access.
            </p>
            <ul className="mt-4 space-y-3">
              {links.map((link) => (
                <li
                  key={link.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-4"
                >
                  <div className="min-w-0">
                    <p className="break-words font-medium">{link.title}</p>
                    <p className="mt-1 break-all text-sm text-muted-foreground">
                      /{link.slug} · {link.active ? "Active" : "Paused"}
                    </p>
                  </div>
                  {link.active && (
                    <form action={setShortLinkActive}>
                      <input type="hidden" name="id" value={link.id} />
                      <input type="hidden" name="active" value="false" />
                      <SubmitButton type="submit" variant="secondary">
                        Pause link
                      </SubmitButton>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    );
  }
  const [{ profile, domain, links, stats }, params] = await Promise.all([
    loadShortLinks(),
    searchParams,
  ]);
  const origin = domain ? `https://${domain.hostname}` : null;
  const sources = new Map<string, Array<(typeof stats)[number]>>();
  for (const item of stats) {
    const rows = sources.get(item.id);
    if (rows) rows.push(item);
    else sources.set(item.id, [item]);
  }
  const total = stats.reduce((sum, item) => sum + item.clicks, 0);
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <p className="text-sm text-muted-foreground">Creator studio</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-[-.04em]">Short links</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            Create short links on your custom domain, then see where your clicks come from.
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3">
          <MousePointerClick size={18} className="text-muted-foreground" aria-hidden="true" />
          <div>
            <p className="text-lg font-semibold leading-none">
              <DashboardNumber value={total} />
            </p>
            <p className="mt-1 text-xs text-muted-foreground">clicks in the last 30 days</p>
          </div>
        </div>
      </header>
      {params.error && (
        <p
          role="alert"
          className="mt-5 rounded-lg border border-danger/30 bg-surface p-3 text-sm text-danger"
        >
          {params.error}
        </p>
      )}
      {(params.created || params.saved) && (
        <p role="status" className="mt-5 rounded-lg border border-line bg-surface p-3 text-sm">
          {params.created ? "Your short link is ready to share." : "Short link updated."}
        </p>
      )}
      {profile && !domain && (
        <div className="mt-5 rounded-xl border border-line bg-surface p-5">
          <h2 className="font-semibold">Connect a custom domain</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Short links use your active, verified custom domain. Connect a domain to create and
            share them.
          </p>
          <Link href="/dashboard/domains/connect" className={`${buttonVariants("secondary")} mt-4`}>
            Set up a domain
          </Link>
        </div>
      )}
      {!profile ? (
        <div className="mt-6 rounded-xl border border-line bg-surface p-6">
          <h2 className="font-semibold">Set up your page first</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Your short links belong to a page, so you can manage them together.
          </p>
          <Link className={`${buttonVariants("primary")} mt-4`} href="/dashboard/profile">
            Set up your page
          </Link>
        </div>
      ) : (
        <>
          <section className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(290px,360px)]">
            {domain && profile.status === "active" && (
              <div className="min-w-0 xl:order-2">
                <div className="rounded-xl border border-line bg-surface p-5 sm:p-6">
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-raised">
                      <Link2 size={18} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 [overflow-wrap:anywhere]">
                      <h2 className="font-semibold">Create a short link</h2>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {domain
                          ? `Your links will use ${domain.hostname}.`
                          : "Connect a domain to create links."}
                      </p>
                    </div>
                  </div>
                  <form action={createShortLink} className="mt-5 grid gap-4">
                    <fieldset
                      disabled={profile.status !== "active" || !domain}
                      className="grid min-w-0 gap-4 disabled:opacity-60"
                    >
                      <label className="grid gap-1.5 text-sm font-medium">
                        Destination
                        <Input
                          name="destination"
                          type="url"
                          placeholder="https://example.com/your-link"
                          required
                          maxLength={2048}
                          className="min-h-11 w-full rounded-lg border border-line bg-canvas px-3 text-base"
                        />
                      </label>
                      <label className="grid gap-1.5 text-sm font-medium">
                        Title{" "}
                        <span className="text-xs font-normal text-muted-foreground">
                          Optional, only visible to you
                        </span>
                        <Input
                          name="title"
                          maxLength={100}
                          placeholder="e.g. Latest video"
                          className="min-h-11 w-full rounded-lg border border-line bg-canvas px-3 text-base"
                        />
                      </label>
                      <ShortLinkEnding hostname={domain?.hostname} />
                      <SubmitButton
                        pendingLabel="Creating link…"
                        type="submit"
                        disabled={profile.status !== "active" || !domain}
                      >
                        Create short link
                      </SubmitButton>
                    </fieldset>
                  </form>
                </div>
              </div>
            )}
            <div
              className={`min-w-0 xl:order-1 ${!domain || profile.status !== "active" ? "xl:col-span-2" : ""}`}
            >
              {profile.status !== "active" && (
                <p className="mb-4 rounded-xl border border-line bg-surface p-4 text-sm">
                  This page is paused.{" "}
                  <Link className="text-accent underline" href="/dashboard/profile">
                    Review your page
                  </Link>{" "}
                  before creating links.
                </p>
              )}
              <div className="mb-3 flex items-baseline justify-between gap-3">
                <h2 className="text-lg font-semibold">Your links</h2>
                <span className="text-xs text-muted-foreground">
                  {links.length} {links.length === 1 ? "link" : "links"}
                </span>
              </div>
              {links.length === 0 ? (
                !domain || profile.status !== "active" ? null : (
                  <div className="rounded-xl border border-dashed border-line bg-surface p-8 text-center">
                    <Link2 size={24} className="mx-auto text-muted-foreground" aria-hidden="true" />
                    <h3 className="mt-4 font-medium">Your first short link starts here</h3>
                    <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
                      Add a destination and choose a short ending to create a link you can share
                      anywhere.
                    </p>
                  </div>
                )
              ) : (
                <LinkFilter
                  items={links.map((link) => {
                    const rows = (sources.get(link.id) ?? []).sort((a, b) => b.clicks - a.clicks);
                    const clicks = rows.reduce((sum, item) => sum + item.clicks, 0);
                    const url = origin ? `${origin}/${link.slug}` : null;
                    return {
                      id: link.id,
                      active: link.active,
                      text: [link.title, link.destination, url, link.slug].join(" "),
                      row: (
                        <article
                          key={link.id}
                          className="min-w-0 rounded-xl border border-line bg-surface p-4 sm:p-5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-4">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="break-words font-semibold">{link.title}</h3>
                                <span
                                  className={`rounded-full px-2 py-1 text-xs ${link.active ? "bg-success/10 text-success" : "bg-surface-raised text-muted-foreground"}`}
                                >
                                  {!domain
                                    ? "Domain unavailable"
                                    : link.active && profile.status === "active"
                                      ? "Active"
                                      : "Paused"}
                                </span>
                              </div>
                              {url ? (
                                <a
                                  href={url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="mt-2 inline-flex max-w-full items-center gap-1 break-all text-sm font-medium text-ink hover:underline"
                                >
                                  {url}
                                  <ArrowUpRight size={14} className="shrink-0" aria-hidden="true" />
                                </a>
                              ) : (
                                <p className="mt-2 text-sm text-muted-foreground">/{link.slug}</p>
                              )}
                              <p className="mt-1 break-all text-xs leading-5 text-muted-foreground">
                                {link.destination}
                              </p>
                            </div>
                            {url && <CopyLink url={url} compact />}
                          </div>
                          <Accordion className="mt-4 border-t border-line">
                            <AccordionItem value="details" className="border-b-0">
                              <AccordionTrigger>
                                <span>
                                  <DashboardNumber value={clicks} />{" "}
                                  {clicks === 1 ? "click" : "clicks"}{" "}
                                  <span className="font-normal text-muted-foreground">
                                    in the last 30 days · Manage link
                                  </span>
                                </span>
                              </AccordionTrigger>
                              <AccordionContent>
                                <div className="grid gap-5 border-t border-line pt-4">
                                  <div>
                                    <h4 className="font-medium text-ink">Traffic sources</h4>
                                    {rows.length ? (
                                      <ul className="mt-2 space-y-1">
                                        {rows.slice(0, 5).map((row) => (
                                          <li
                                            key={row.referrer || "direct"}
                                            className="flex justify-between gap-3 text-xs"
                                          >
                                            <span className="min-w-0 break-all">
                                              {row.referrer === "(other)"
                                                ? "Other sources"
                                                : row.referrer || "Direct or private"}
                                            </span>
                                            <span className="shrink-0 tabular-nums">
                                              <DashboardNumber value={row.clicks} />
                                            </span>
                                          </li>
                                        ))}
                                      </ul>
                                    ) : (
                                      <p className="mt-2 text-xs">
                                        No clicks yet. Share your link to start seeing activity.
                                      </p>
                                    )}
                                  </div>
                                  <form action={updateShortLink} className="grid gap-3">
                                    <input type="hidden" name="id" value={link.id} />
                                    <label className="grid gap-1 text-xs">
                                      Title
                                      <Input
                                        name="title"
                                        defaultValue={link.title}
                                        maxLength={100}
                                        className="min-h-11 w-full rounded-lg border border-line bg-canvas px-3 text-base text-ink"
                                      />
                                    </label>
                                    <label className="grid gap-1 text-xs">
                                      Destination
                                      <Input
                                        name="destination"
                                        type="url"
                                        required
                                        maxLength={2048}
                                        defaultValue={link.destination}
                                        className="min-h-11 w-full rounded-lg border border-line bg-canvas px-3 text-base text-ink"
                                      />
                                    </label>
                                    <div>
                                      <SubmitButton variant="secondary" type="submit">
                                        Save changes
                                      </SubmitButton>
                                    </div>
                                  </form>
                                  <form action={setShortLinkActive}>
                                    <input type="hidden" name="id" value={link.id} />
                                    <input
                                      type="hidden"
                                      name="active"
                                      value={String(!link.active)}
                                    />
                                    <SubmitButton variant="ghost" type="submit">
                                      {link.active ? "Pause link" : "Resume link"}
                                    </SubmitButton>
                                  </form>
                                </div>
                              </AccordionContent>
                            </AccordionItem>
                          </Accordion>
                        </article>
                      ),
                    };
                  })}
                />
              )}
              <p className="mt-4 text-xs leading-5 text-muted-foreground">
                Clicks are counted on redirects, including repeat visits and some link previews.
                Sources show only the referring domain; no visitor IP addresses are stored.
              </p>
            </div>
          </section>
        </>
      )}
    </main>
  );
}
