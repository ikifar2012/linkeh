import { env } from "cloudflare:workers";
import { SubmitButton } from "@/components/ui/submit-button";
import Link from "next/link";
import { createPage } from "../actions";

import { Input } from "@/components/ui/input";

export default async function NewPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <main className="mx-auto max-w-xl px-4 py-8 sm:px-6 sm:py-12">
      <Link
        href="/dashboard"
        className="inline-flex min-h-11 items-center text-sm text-muted-foreground hover:text-ink"
      >
        ← Back to dashboard
      </Link>
      <h1 className="mt-6 text-3xl font-semibold tracking-tight">Create another page</h1>
      <p className="mt-3 text-muted-foreground">
        Choose a unique address for your new page. You can edit its content and appearance
        separately.
      </p>
      <form
        action={createPage}
        className="mt-6 grid gap-3 rounded-2xl border border-line bg-surface p-5 sm:p-6"
      >
        <label htmlFor="username" className="block text-sm font-medium">
          Page address
        </label>
        <div className="short-link-ending flex min-w-0 items-center gap-1 rounded-lg border border-line bg-canvas pr-3">
          <Input
            id="username"
            name="username"
            required
            minLength={3}
            maxLength={30}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-describedby="username-help"
            aria-invalid={Boolean(error)}
            placeholder="yourname"
            className="flex-1"
          />
          <span className="text-sm text-muted-foreground">.{env.BASE_DOMAIN}</span>
        </div>
        <p id="username-help" className="text-xs leading-5 text-muted-foreground">
          Use 3–30 letters, numbers or hyphens. Start and end with a letter or number.
        </p>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <SubmitButton pendingLabel="Creating page…" type="submit" className="mt-2">
          Create page
        </SubmitButton>
      </form>
    </main>
  );
}
