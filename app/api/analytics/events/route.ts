import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { z } from "zod";
import { env } from "cloudflare:workers";
import { profileDocuments, profiles } from "@/db/schema";
import { migrateProfileDocument } from "@/lib/profile/schema";
import { validateUsername } from "@/lib/username";
import { findSocialTarget } from "@/lib/profile/social-analytics";
import { socialPlatformNames } from "@/lib/profile/social-platforms";

const requestSchema = z
  .object({
    username: z.string().min(3).max(30),
    kind: z.enum(["view", "click"]),
    blockId: z.string().min(1).max(80).optional(),
    socialKey: z
      .string()
      .regex(/^[0-9a-f]{64}$/)
      .optional(),
    referrerOrigin: z.string().max(512).optional(),
  })
  .strict();

function normalizeReferrerHost(
  origin: string | undefined,
  requestUrl: string,
  baseDomain: string,
): string | null {
  if (!origin) return null;
  try {
    const referrer = new URL(origin);
    if (referrer.protocol !== "https:" && referrer.protocol !== "http:") return null;
    if (referrer.username || referrer.password) return null;
    const host = referrer.hostname.toLowerCase().replace(/\.$/, "");
    const pageHost = new URL(requestUrl).hostname.toLowerCase().replace(/\.$/, "");
    const base = baseDomain
      .trim()
      .toLowerCase()
      .replace(/^\.+|\.+$/g, "");
    if (
      !host ||
      host === pageHost ||
      host === "localhost" ||
      host.endsWith(".localhost") ||
      (base && (host === base || host.endsWith(`.${base}`)))
    )
      return null;
    return host.length <= 253 ? host : null;
  } catch {
    return null;
  }
}

/** Privacy-preserving event ingestion: no client IP, user agent, or fingerprint is saved. */
export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))
    return NextResponse.json({ error: "Expected a JSON event." }, { status: 415 });
  if (Number(request.headers.get("content-length") ?? 0) > 4096)
    return NextResponse.json({ error: "Event payload is too large." }, { status: 413 });
  if (!request.body) return NextResponse.json({ error: "Invalid event." }, { status: 400 });
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let byteLength = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      byteLength += value.byteLength;
      if (byteLength > 4096) {
        await reader.cancel();
        return NextResponse.json({ error: "Event payload is too large." }, { status: 413 });
      }
      chunks.push(value);
    }
  } catch {
    await reader.cancel();
    return NextResponse.json({ error: "Could not read event." }, { status: 400 });
  }
  const bytes = new Uint8Array(byteLength);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  let payload: unknown;
  try {
    payload = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return NextResponse.json({ error: "Invalid event." }, { status: 400 });
  }
  const body = requestSchema.safeParse(payload);
  if (!body.success) return NextResponse.json({ error: "Invalid event." }, { status: 400 });
  const username = validateUsername(body.data.username);
  if (!username.ok) return NextResponse.json({ error: "Profile not found." }, { status: 404 });
  const db = drizzle(env.DB);
  const [row] = await db
    .select({ profile: profiles, document: profileDocuments })
    .from(profiles)
    .innerJoin(profileDocuments, eq(profileDocuments.profileId, profiles.id))
    .where(and(eq(profiles.username, username.username), eq(profiles.status, "active")))
    .limit(1);
  if (!row?.document.publishedJson)
    return NextResponse.json({ error: "Profile not found." }, { status: 404 });
  if (!row.profile.analyticsEnabled)
    return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
  let published;
  try {
    published = migrateProfileDocument(JSON.parse(row.document.publishedJson));
  } catch {
    return NextResponse.json({ error: "Profile not found." }, { status: 404 });
  }
  let socialTarget: string | null = null;
  let socialLabel: string | null = null;
  if (body.data.kind === "click") {
    const block = published.blocks.find((item) => item.id === body.data.blockId && item.enabled);
    if (
      !block ||
      !(
        block.type === "link" ||
        block.type === "socials" ||
        (block.type === "image" && block.data.href)
      )
    )
      return NextResponse.json({ error: "Link not found." }, { status: 404 });
    if (body.data.socialKey) {
      if (block.type !== "socials")
        return NextResponse.json({ error: "Link not found." }, { status: 404 });
      const match = await findSocialTarget(block.data.items, body.data.socialKey);
      if (!match) return NextResponse.json({ error: "Link not found." }, { status: 404 });
      socialTarget = body.data.socialKey;
      socialLabel = match.label || socialPlatformNames[match.platform] || "Social link";
    }
  } else if (body.data.socialKey) {
    return NextResponse.json({ error: "Invalid event." }, { status: 400 });
  }
  const now = Date.now();
  const pruneBefore = now - 90 * 24 * 60 * 60 * 1000;
  const pruneClaim = await env.DB.prepare(
    `UPDATE profiles SET analytics_pruned_at = ?
     WHERE id = ? AND analytics_pruned_at < ? RETURNING id`,
  )
    .bind(now, row.profile.id, now - 24 * 60 * 60 * 1000)
    .run();
  if (pruneClaim.meta.changes > 0) {
    await env.DB.prepare("DELETE FROM analytics_events WHERE profile_id = ? AND occurred_at < ?")
      .bind(row.profile.id, pruneBefore)
      .run();
  }
  const windowStart = now - 60_000;
  const referrerHost =
    body.data.kind === "view"
      ? normalizeReferrerHost(
          body.data.referrerOrigin,
          request.url,
          (env as unknown as CloudflareEnv).BASE_DOMAIN,
        )
      : null;
  const result = await env.DB.prepare(
    `
    INSERT INTO analytics_events (id, profile_id, kind, block_id, occurred_at, referrer_host, social_target, social_label)
    SELECT ?, ?, ?, ?, ?, ?, ?, ?
    WHERE (SELECT COUNT(*) FROM analytics_events WHERE profile_id = ? AND occurred_at >= ?) < 300
      AND EXISTS (SELECT 1 FROM profiles WHERE id = ? AND analytics_enabled = 1)
  `,
  )
    .bind(
      crypto.randomUUID(),
      row.profile.id,
      body.data.kind,
      body.data.kind === "click" ? body.data.blockId : null,
      now,
      referrerHost,
      socialTarget,
      socialLabel,
      row.profile.id,
      windowStart,
      row.profile.id,
    )
    .run();
  if (result.meta.changes === 0)
    return NextResponse.json(
      { error: "Analytics event limit reached." },
      { status: 429, headers: { "retry-after": "60", "cache-control": "no-store" } },
    );
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
}
