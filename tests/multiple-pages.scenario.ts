// Runs in a separate process so framework mocks cannot leak into other tests.
// Bun provides this module at runtime.
// @ts-expect-error Bun types are not part of the Worker TypeScript configuration.
import { Database } from "bun:sqlite";
// @ts-expect-error Bun types are not part of the Worker TypeScript configuration.
import { mock } from "bun:test";
import { strict as assert } from "node:assert";
import { readdirSync, readFileSync } from "node:fs";

const sqlite = new Database(":memory:");
sqlite.exec("PRAGMA foreign_keys = ON");
for (const name of readdirSync("migrations")
  .filter((name) => /^\d+.*\.sql$/.test(name))
  .sort()) {
  sqlite.exec(readFileSync(`migrations/${name}`, "utf8"));
}
for (const id of ["owner", "other"]) {
  sqlite.run(
    "INSERT INTO user (id, name, email, email_verified, created_at, updated_at) VALUES (?, ?, ?, 0, 1, 1)",
    [id, id, `${id}@example.test`],
  );
}

// Adapt Bun SQLite to the D1 methods used by Drizzle, including atomic batches.
class Statement {
  params: unknown[] = [];
  constructor(readonly sql: string) {}
  bind(...params: unknown[]) {
    const statement = new Statement(this.sql);
    statement.params = params;
    return statement;
  }
  async raw() {
    return sqlite.query(this.sql).values(...(this.params as never[]));
  }
  async all() {
    return { results: sqlite.query(this.sql).all(...(this.params as never[])) };
  }
  async run() {
    return this.all();
  }
}
const d1 = {
  prepare: (sql: string) => new Statement(sql),
  async batch(statements: Statement[]) {
    sqlite.exec("BEGIN");
    try {
      const results = [];
      for (const statement of statements) results.push(await statement.all());
      sqlite.exec("COMMIT");
      return results;
    } catch (error) {
      sqlite.exec("ROLLBACK");
      throw error;
    }
  },
};
let userId = "owner";
let selected: string | undefined;
class Redirect extends Error {
  constructor(readonly destination: string) {
    super(destination);
  }
}
mock.module("cloudflare:workers", () => ({ env: { DB: d1, BASE_DOMAIN: "localhost" } }));
mock.module("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({
    get: () => (selected ? { value: selected } : undefined),
    set: (_name: string, value: string) => {
      selected = value;
    },
  }),
}));
mock.module("next/cache", () => ({ revalidatePath: () => {} }));
mock.module("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Redirect(url);
  },
}));
mock.module("@/lib/server/auth", () => ({
  auth: { api: { getSession: async () => ({ user: { id: userId } }) } },
}));

const { defaultProfileDocument } = await import("../lib/profile/schema");
const { loadProfile, saveProfile, publishProfile } =
  await import("../app/dashboard/profile/actions");
const { createPage, selectPage } = await import("../app/dashboard/pages/actions");
const { loadAnalytics } = await import("../app/dashboard/analytics/actions");
const { listCustomDomains, addCustomDomain } = await import("../app/dashboard/domains/actions");
const { getPublishedProfile } = await import("../lib/server/public-profile");
const document = (displayName: string) => ({
  ...defaultProfileDocument,
  profile: { ...defaultProfileDocument.profile, displayName },
});
async function redirectTo(action: Promise<unknown>, url: string) {
  await assert.rejects(
    action,
    (error: unknown) => error instanceof Redirect && error.destination === url,
  );
}
function form(key: string, value: string) {
  const data = new FormData();
  data.set(key, value);
  return data;
}

const first = await saveProfile({
  profileId: null,
  username: "personal",
  document: document("Personal"),
  revision: 1,
});
assert(first.ok);
assert((await publishProfile(first.profileId, first.revision)).ok);
await redirectTo(createPage(form("username", "hockey")), "/dashboard/profile");
const second = await loadProfile();
assert(second?.profileId && second.profileId !== first.profileId);
const saved = await saveProfile({
  profileId: second.profileId,
  username: "hockey",
  document: document("Hockey team"),
  revision: second.revision,
});
assert(saved.ok);
assert((await publishProfile(second.profileId, saved.revision)).ok);
assert.equal((await getPublishedProfile("personal"))?.document.profile.displayName, "Personal");
assert.equal((await getPublishedProfile("hockey"))?.document.profile.displayName, "Hockey team");

// A stale editor keeps its original identity after another tab selects the other page.
await redirectTo(selectPage(form("profileId", first.profileId)), "/dashboard");
const staleSave = await saveProfile({
  profileId: second.profileId,
  username: "hockey",
  document: document("Updated team"),
  revision: saved.revision,
});
assert(staleSave.ok);
assert.equal((await loadProfile())?.document.profile.displayName, "Personal");
assert.equal((await getPublishedProfile("hockey"))?.document.profile.displayName, "Hockey team");
assert((await publishProfile(second.profileId, staleSave.revision)).ok);
assert.equal((await getPublishedProfile("hockey"))?.document.profile.displayName, "Updated team");
assert.equal((await getPublishedProfile("personal"))?.document.profile.displayName, "Personal");

sqlite.run(
  "INSERT INTO analytics_events (id, profile_id, kind, occurred_at) VALUES (?, ?, 'view', ?), (?, ?, 'view', ?), (?, ?, 'view', ?)",
  [
    "a",
    first.profileId,
    Date.now(),
    "b",
    second.profileId,
    Date.now(),
    "c",
    second.profileId,
    Date.now(),
  ],
);
assert.equal((await loadAnalytics())?.views30d, 1);
assert((await addCustomDomain("links.personal.example", first.profileId)).ok);
assert((await addCustomDomain("links.hockey.example", second.profileId)).ok);
const firstDomains = await listCustomDomains();
assert(firstDomains.ok && firstDomains.domains[0]?.hostname === "links.personal.example");
await redirectTo(selectPage(form("profileId", second.profileId)), "/dashboard");
assert.equal((await loadAnalytics())?.views30d, 2);
const secondDomains = await listCustomDomains();
assert(secondDomains.ok && secondDomains.domains[0]?.hostname === "links.hockey.example");

// Other accounts cannot select, edit, publish, or attach domains to either page.
userId = "other";
await redirectTo(selectPage(form("profileId", first.profileId)), "/dashboard");
assert.equal(await loadProfile().then((profile) => profile?.profileId), null);
assert(
  !(
    await saveProfile({
      profileId: first.profileId,
      username: "personal",
      document: document("Intruder"),
      revision: first.revision,
    })
  ).ok,
);
assert(!(await publishProfile(first.profileId, first.revision)).ok);
assert(!(await addCustomDomain("intruder.example", second.profileId)).ok);
assert.equal((await getPublishedProfile("personal"))?.document.profile.displayName, "Personal");

userId = "owner";
await redirectTo(
  createPage(form("username", "personal")),
  `/dashboard/pages/new?error=${encodeURIComponent("Could not create the page. That username may already be taken.")}`,
);
assert.equal(
  sqlite.query("SELECT count(*) AS count FROM profiles WHERE owner_id = 'owner'").get()?.count,
  2,
);
console.log("Multiple-page integration scenario passed");
