import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { publicOrigin } from "@/lib/server/seo/origin";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "About Linkeh",
    description:
      "Learn about Linkeh, the creator-first profile platform operated by Matheson Steplock.",
    alternates: { canonical: new URL("/about", publicOrigin((await headers()).get("host"))) },
  };
}

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 pt-5 pb-12 [overflow-wrap:anywhere] sm:px-8 sm:py-12">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center rounded-md text-sm text-muted-foreground transition-colors hover:text-ink"
      >
        ← Back home
      </Link>
      <h1 className="mt-5 text-balance text-3xl font-semibold tracking-[-.04em] sm:mt-8 sm:text-4xl">
        About Linkeh
      </h1>
      <div className="mt-6 space-y-5 text-pretty text-base leading-7 text-muted-foreground">
        <p>
          Linkeh is a creator-first profile platform operated by Matheson Steplock in Toronto,
          Ontario. It gives people one public page for the links, short descriptions, images, and
          social profiles they choose to share. A profile can use a Linkeh address or a connected
          custom domain, so visitors have a simple place to find a creator&apos;s public work.
        </p>
        <p>
          Profile owners can arrange their links, choose colours and typography, add written or
          visual sections, and publish changes when they are ready. Drafts stay separate from the
          published page. Visitors can read published pages without creating an account, and each
          link leads to the destination selected by its owner. Linkeh is designed to make a
          creator&apos;s online presence easier to maintain without replacing the sites and services
          where their work already lives.
        </p>
        <p>
          <a href="https://mstep.link/" className="text-ink underline underline-offset-4">
            Matheson&apos;s own public profile
          </a>{" "}
          brings together his technology and smart-home interests, videos, and public social
          accounts. Linkeh is built for similar use cases: a personal landing page, a compact
          portfolio, or a maintained list of public projects and channels. The platform includes
          account and domain settings for page owners, plus a privacy notice describing the data
          used to operate the service.
        </p>
        <p>
          Read the{" "}
          <Link
            className="text-ink underline decoration-ink/40 underline-offset-4 hover:decoration-ink"
            href="/privacy"
          >
            privacy notice
          </Link>{" "}
          or use the{" "}
          <Link
            className="text-ink underline decoration-ink/40 underline-offset-4 hover:decoration-ink"
            href="/contact"
          >
            contact page
          </Link>{" "}
          for questions about the service.
        </p>
      </div>
    </main>
  );
}
