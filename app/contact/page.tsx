import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { privacyDetails } from "@/lib/server/privacy";
import { publicOrigin } from "@/lib/server/seo/origin";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Contact Linkeh",
    description: "Contact Linkeh about privacy, account access, billing, or custom domains.",
    alternates: { canonical: new URL("/contact", publicOrigin((await headers()).get("host"))) },
  };
}

export default function ContactPage() {
  const privacy = privacyDetails();
  return (
    <main className="mx-auto max-w-3xl px-5 pt-5 pb-12 [overflow-wrap:anywhere] sm:px-8 sm:py-12">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center rounded-md text-sm text-muted-foreground transition-colors hover:text-ink"
      >
        ← Back home
      </Link>
      <h1 className="mt-5 text-balance text-3xl font-semibold tracking-[-.04em] sm:mt-8 sm:text-4xl">
        Contact Linkeh
      </h1>
      <div className="mt-6 space-y-5 text-pretty text-base leading-7 text-muted-foreground">
        <p>
          For questions about Linkeh, privacy requests, account access, billing, or a custom domain,
          email the service operator. Include the page address or account email that helps identify
          the issue, and describe what you were trying to do. Do not send a passkey, password,
          recovery code, payment-card number, or other authentication secret by email.
        </p>
        {privacy ? (
          <p>
            <a
              className="text-ink underline decoration-ink/40 underline-offset-4 hover:decoration-ink"
              href={`mailto:${privacy.email}`}
            >
              {privacy.email}
            </a>
          </p>
        ) : (
          <p>The contact address is temporarily unavailable. Please check again later.</p>
        )}
        <p>
          For privacy questions, access or correction requests, or help deleting information, see
          the{" "}
          <Link
            className="text-ink underline decoration-ink/40 underline-offset-4 hover:decoration-ink"
            href="/privacy"
          >
            privacy notice
          </Link>
          . Account owners can manage published pages, recovery email, analytics, and custom domains
          from their Linkeh dashboard. Public pages can be viewed without signing in.
        </p>
        <p>
          Linkeh is operated by Matheson Steplock in Toronto, Ontario. There is no public phone
          support line; email is the published contact method. The service does not promise a
          response time, so include enough detail for the operator to understand the request while
          keeping private credentials out of the message.
        </p>
      </div>
    </main>
  );
}
