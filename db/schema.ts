import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

/** Account and content metadata live in relational columns; profile content stays versioned JSON. */
export const users = sqliteTable(
  "user",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    firstName: text("first_name"),
    lastName: text("last_name"),
    email: text("email").notNull(),
    emailVerified: integer("email_verified", { mode: "boolean" }).notNull().default(false),
    image: text("image"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [uniqueIndex("user_email_unique").on(table.email)],
);

export const sessions = sqliteTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    token: text("token").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("session_token_unique").on(table.token),
    index("session_user_idx").on(table.userId),
  ],
);

export const accounts = sqliteTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: integer("access_token_expires_at", { mode: "timestamp_ms" }),
    refreshTokenExpiresAt: integer("refresh_token_expires_at", { mode: "timestamp_ms" }),
    scope: text("scope"),
    password: text("password"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("account_user_idx").on(table.userId)],
);

export const verifications = sqliteTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);

export const rateLimits = sqliteTable(
  "rate_limit",
  {
    id: text("id").primaryKey(),
    key: text("key").notNull(),
    count: integer("count").notNull().default(0),
    lastRequest: integer("last_request").notNull(),
  },
  (table) => [
    uniqueIndex("rate_limit_key_unique").on(table.key),
    index("rate_limit_last_request_idx").on(table.lastRequest),
  ],
);

export const passkeys = sqliteTable(
  "passkey",
  {
    id: text("id").primaryKey(),
    name: text("name"),
    publicKey: text("public_key").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    credentialID: text("credential_id").notNull(),
    counter: integer("counter").notNull(),
    deviceType: text("device_type").notNull(),
    backedUp: integer("backed_up", { mode: "boolean" }).notNull(),
    transports: text("transports"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }),
    aaguid: text("aaguid"),
  },
  (table) => [
    uniqueIndex("passkey_credential_id_unique").on(table.credentialID),
    index("passkey_user_id_idx").on(table.userId),
  ],
);

export const profiles = sqliteTable(
  "profiles",
  {
    id: text("id").primaryKey(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    username: text("username").notNull(),
    status: text("status", { enum: ["active", "suspended"] })
      .notNull()
      .default("active"),
    analyticsPrunedAt: integer("analytics_pruned_at").notNull().default(0),
    analyticsEnabled: integer("analytics_enabled", { mode: "boolean" }).notNull().default(true),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("profiles_username_unique").on(table.username),
    index("profiles_owner_idx").on(table.ownerId),
  ],
);

/** `draft_json` is the editable canonical document; publish copies a validated snapshot atomically. */
export const profileDocuments = sqliteTable("profile_documents", {
  profileId: text("profile_id")
    .primaryKey()
    .references(() => profiles.id, { onDelete: "cascade" }),
  draftJson: text("draft_json").notNull(),
  draftUsername: text("draft_username"),
  draftRevision: integer("draft_revision").notNull().default(1),
  publishedJson: text("published_json"),
  publishedRevision: integer("published_revision"),
  publishedAt: integer("published_at"),
  updatedAt: integer("updated_at").notNull(),
});

export const customDomains = sqliteTable(
  "custom_domains",
  {
    id: text("id").primaryKey(),
    profileId: text("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    hostname: text("hostname").notNull(),
    verifiedAt: integer("verified_at"),
    status: text("status", { enum: ["pending", "active", "disabled"] })
      .notNull()
      .default("pending"),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    uniqueIndex("custom_domains_hostname_unique").on(table.hostname),
    uniqueIndex("custom_domains_profile_unique").on(table.profileId),
  ],
);

export const analyticsEvents = sqliteTable(
  "analytics_events",
  {
    id: text("id").primaryKey(),
    profileId: text("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["view", "click"] }).notNull(),
    blockId: text("block_id"),
    socialTarget: text("social_target"),
    socialLabel: text("social_label"),
    referrerHost: text("referrer_host"),
    occurredAt: integer("occurred_at").notNull(),
  },
  (table) => [index("analytics_profile_time_idx").on(table.profileId, table.occurredAt)],
);

export const assetUploadLimits = sqliteTable("asset_upload_limits", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  windowStart: integer("window_start").notNull(),
  uploadCount: integer("upload_count").notNull().default(0),
});

export type Profile = typeof profiles.$inferSelect;
export type NewProfile = typeof profiles.$inferInsert;

export const shortLinks = sqliteTable(
  "short_links",
  {
    id: text("id").primaryKey(),
    profileId: text("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    destination: text("destination").notNull(),
    title: text("title").notNull(),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("short_links_profile_slug_unique").on(table.profileId, table.slug),
    index("short_links_profile_idx").on(table.profileId),
  ],
);

export const shortLinkClicks = sqliteTable(
  "short_link_clicks",
  {
    shortLinkId: text("short_link_id")
      .notNull()
      .references(() => shortLinks.id, { onDelete: "cascade" }),
    day: text("day").notNull(),
    referrerHost: text("referrer_host").notNull().default(""),
    clicks: integer("clicks").notNull().default(0),
  },
  (table) => [
    uniqueIndex("short_link_clicks_bucket_unique").on(
      table.shortLinkId,
      table.day,
      table.referrerHost,
    ),
  ],
);

/** Recovery addresses are separate from Better Auth's passkey-only identity email. */
export const recoveryEmails = sqliteTable(
  "recovery_emails",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    verifiedAt: integer("verified_at").notNull(),
  },
  (table) => [uniqueIndex("recovery_emails_email_unique").on(table.email)],
);

export const recoveryEmailChallenges = sqliteTable("recovery_email_challenges", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  codeHash: text("code_hash").notNull(),
  expiresAt: integer("expires_at").notNull(),
  attempts: integer("attempts").notNull().default(0),
});

export const recoveryTokens = sqliteTable(
  "recovery_tokens",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    expiresAt: integer("expires_at").notNull(),
  },
  (table) => [index("recovery_tokens_expires_idx").on(table.expiresAt)],
);

/** Better Auth API keys let AI agents manage a user's pages through the agent API; the plugin stores only a hash. */
export const apikeys = sqliteTable(
  "apikey",
  {
    id: text("id").primaryKey(),
    configId: text("config_id").notNull().default("default"),
    name: text("name"),
    start: text("start"),
    referenceId: text("reference_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    prefix: text("prefix"),
    key: text("key").notNull(),
    refillInterval: integer("refill_interval"),
    refillAmount: integer("refill_amount"),
    lastRefillAt: integer("last_refill_at", { mode: "timestamp_ms" }),
    enabled: integer("enabled", { mode: "boolean" }).default(true),
    rateLimitEnabled: integer("rate_limit_enabled", { mode: "boolean" }).default(true),
    rateLimitTimeWindow: integer("rate_limit_time_window"),
    rateLimitMax: integer("rate_limit_max"),
    requestCount: integer("request_count").default(0),
    remaining: integer("remaining"),
    lastRequest: integer("last_request", { mode: "timestamp_ms" }),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
    permissions: text("permissions"),
    metadata: text("metadata"),
  },
  (table) => [
    index("apikey_config_id_idx").on(table.configId),
    index("apikey_reference_id_idx").on(table.referenceId),
    index("apikey_key_idx").on(table.key),
  ],
);

/** Keeps account deletion retryable while external assets are being removed. */
export const accountDeletions = sqliteTable("account_deletions", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  requestedAt: integer("requested_at").notNull(),
});

/** In-flight uploads prevent final account deletion until their R2 writes finish. */
export const assetUploadLeases = sqliteTable(
  "asset_upload_leases",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    startedAt: integer("started_at").notNull(),
  },
  (table) => [index("asset_upload_leases_user_idx").on(table.userId)],
);

export const billingAccounts = sqliteTable("billing_accounts", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  stripeCustomerId: text("stripe_customer_id").notNull().unique(),
  status: text("status").notNull().default("inactive"),
  updatedAt: integer("updated_at").notNull(),
});

/** One durable checkout attempt per account prevents concurrent subscriptions. */
export const billingOrders = sqliteTable(
  "billing_orders",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    priceId: text("price_id").notNull(),
    interval: text("interval", { enum: ["month", "year"] }).notNull(),
    state: text("state", { enum: ["creating", "open", "complete", "expired"] }).notNull(),
    stripeCustomerId: text("stripe_customer_id"),
    stripeSessionId: text("stripe_session_id").unique(),
    stripeSubscriptionId: text("stripe_subscription_id"),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("billing_orders_pending_user_unique")
      .on(table.userId)
      .where(sql`${table.state} in ('creating', 'open')`),
    index("billing_orders_user_idx").on(table.userId),
  ],
);

export const trialGrants = sqliteTable(
  "trial_grants",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    grantedBy: text("granted_by").references(() => users.id, { onDelete: "set null" }),
    grantedAt: integer("granted_at").notNull(),
    expiresAt: integer("expires_at").notNull(),
    revokedAt: integer("revoked_at"),
    revokedBy: text("revoked_by").references(() => users.id, { onDelete: "set null" }),
  },
  (table) => [index("trial_grants_user_expiry_idx").on(table.userId, table.expiresAt)],
);
