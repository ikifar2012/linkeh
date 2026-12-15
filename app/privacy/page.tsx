import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { privacyDetails } from "@/lib/server/privacy";
import { publicOrigin } from "@/lib/server/seo/origin";

export async function generateMetadata() {
  return {
    title: "Privacy · Linkeh",
    description: "How Linkeh handles information.",
    alternates: { canonical: new URL("/privacy", publicOrigin((await headers()).get("host"))) },
  };
}
export const dynamic = "force-dynamic";
export default function PrivacyPage() {
  const privacy = privacyDetails();
  if (!privacy) notFound();
  return (
    <main className="mx-auto max-w-3xl px-5 pt-5 pb-12 [overflow-wrap:anywhere] sm:px-8 sm:py-12">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center rounded-md text-sm text-muted-foreground transition-colors hover:text-ink"
      >
        ← Back to Linkeh
      </Link>
      <h1 className="mt-5 text-balance text-3xl font-semibold tracking-[-.04em] sm:mt-8 sm:text-4xl">
        Privacy at Linkeh
      </h1>
      <p className="mt-4 text-sm text-muted-foreground">Last updated December 14, 2026</p>
      <div className="mt-8 space-y-8 divide-y divide-line [&>section:not(:first-child)]:pt-8 text-pretty text-base leading-7 text-muted-foreground">
        <section>
          <h2 className="text-lg font-semibold text-ink">Who we are</h2>
          <p className="mt-2">
            Linkeh is operated by {privacy.operator}. For privacy questions, access or correction
            requests, or help deleting information, contact{" "}
            <a
              className="text-ink underline decoration-ink/40 underline-offset-4 hover:decoration-ink"
              href={`mailto:${privacy.email}`}
            >
              {privacy.email}
            </a>
            .
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-ink">Information we use</h2>
          <p className="mt-2">
            We store account and session information needed to provide the service, including
            passkey public credentials, session IP addresses and browser information. Your passkey’s
            private key stays with your authenticator. We require a verified recovery email and use
            Nightmail to send verification and recovery messages. During signup, we temporarily
            store your name, email, passkey label and a keyed hash of your verification code to
            confirm your email before registration.
          </p>
          <p className="mt-2">
            We store the pages, links, uploaded images, custom domains, short links and other
            information you choose to add. Published pages and images are public; anyone may view,
            copy or share them. Please avoid publishing information you do not want to make public.
          </p>
          <p className="mt-2">
            Some creators ask you to paste a social post link to unlock a destination. Linkeh checks
            the post address and up to one recognized share parameter, which may identify the person
            who shared the post. Other parameters and fragments are removed before sending. We may
            request a short link from Instagram or TikTok to identify the post. We don’t read your
            clipboard in the background or save pasted links in analytics.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-ink">Analytics and cookies</h2>
          <p className="mt-2">
            When a creator has analytics enabled, Linkeh records page views and link clicks and may
            record the referring domain. Short-link redirects record daily click counts and
            referring domains. These analytics do not store visitor IP addresses, full referrer
            paths, or visitor fingerprints. Social-link clicks include an identifier derived from
            the creator’s link, not from the visitor. Counts can include repeat visits and link
            previews. Creators can turn collection off and clear their page’s analytics in account
            settings.
          </p>
          <p className="mt-2">
            Linkeh uses essential cookies for sign-in, security, selecting a page, and account
            recovery. To prevent abuse, Linkeh temporarily stores keyed hashes of visitor IP
            addresses for security rate limits. Service providers may receive technical request
            information such as IP addresses to operate and protect the service.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-ink">Service providers and sharing</h2>
          <p className="mt-2">
            We use Cloudflare for hosting, storage, security and domain services, and Nightmail for
            recovery email delivery. Hark receives a new account’s name and internal account
            identifier for operator signup notifications; the recovery email address is not sent to
            Hark. Stripe processes subscription payments and receives your verified recovery email
            and billing information. Stripe retains customer and transaction records under its own
            retention practices; free trial grants are recorded with their dates and the
            administrator who granted or revoked them. A customer record may be reused if you return
            and verify the same email after deleting your account. When you import a Linktree page,
            we retrieve the page you request. Linkeh may request a website’s favicon through
            DuckDuckGo and, if unavailable, Google. Linkeh sends the website’s hostname without the
            link’s path or query parameters. When a Google Font is first used, Linkeh retrieves and
            caches its files from Google; visitors load those files from Linkeh. Providers process
            information to deliver these services and may handle it outside your jurisdiction.
          </p>
          <p className="mt-2">
            Your published content is shared with visitors. We may also disclose information when
            required by law or to protect the service and its users.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-ink">Retention and deletion</h2>
          <p className="mt-2">
            Profile analytics older than 90 days are pruned when later analytics events are
            processed for that page; if no later event arrives, older records may remain until
            cleared or the account is deleted. Short-link click summaries remain until you clear
            analytics or delete the account. Session and security records have their own operational
            lifetimes. Provider logs, email delivery records and backups may have separate retention
            periods.
          </p>
          <p className="mt-2">
            In account settings you can download a JSON export, clear page analytics, or delete your
            account. Disconnect custom domains before deletion. Deletion removes the account’s
            pages, passkeys, stored analytics and owned uploaded images from Linkeh’s primary
            storage. Browser caches, copies made by visitors, provider records and backups may
            persist separately; contact us for assistance.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-ink">Your choices and questions</h2>
          <p className="mt-2">
            You can edit your page, change your recovery email and manage analytics, download your
            data, or request deletion in settings. Contact us to ask about information we hold,
            correct it, or raise a privacy concern. We may need to verify your identity before
            responding. We may update this notice as the service changes.
          </p>
        </section>
      </div>
    </main>
  );
}
