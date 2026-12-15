import { env } from "cloudflare:workers";
import { z } from "zod";
import { validateUsername } from "@/lib/username";
import { sharedPost, shortPostPlatform, socialPost } from "@/lib/profile/social-post";
import { profileForHost } from "@/lib/server/profile/view";
import { readJsonBody } from "@/lib/server/read-json-body";
import { allowAnalyticsClient } from "@/lib/server/analytics/events";

const payload = z
  .object({
    username: z.string().min(1).max(30),
    blockId: z.string().min(1).max(80),
    post: z.string().max(2048),
  })
  .strict();

function reply(status: number, href?: string) {
  return Response.json({ href }, { status, headers: { "Cache-Control": "private, no-store" } });
}

// Resolve only recognized short paths. Never follow an arbitrary Location or
// forward the visitor's credentials, cookies or share tracking parameters.
async function resolvePost(path: string, platform: string) {
  const signal = AbortSignal.timeout(4500);
  let url = new URL(path);
  for (let hop = 0; hop < 2 && shortPostPlatform(url) === platform; hop++) {
    const response = await fetch(url.origin + url.pathname, { redirect: "manual", signal });
    void response.body?.cancel().catch(() => {});
    const location = response.headers.get("location");
    if (response.status < 300 || response.status >= 400 || !location) return null;
    url = new URL(location, url);
    const post = socialPost(url.href);
    if (post) return post;
  }
  return null;
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  if (request.headers.get("origin") !== url.origin) return reply(403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return reply(415);
  const body = await readJsonBody(request).catch(() => null);
  if (!body?.ok) return reply(400);
  const parsed = payload.safeParse(body.value);
  if (!parsed.success) return reply(400);
  const normalized = validateUsername(parsed.data.username);
  if (!normalized.ok) return reply(400);
  const { username } = normalized;
  const { blockId, post } = parsed.data;
  const pasted = sharedPost(post);
  if (!pasted) return reply(400);
  if (!pasted.share) return reply(412);
  const { path } = pasted;
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  if (!(await allowAnalyticsClient(ip, username, Date.now(), "unlock"))) return reply(429);
  const profile = await profileForHost(
    username,
    url.host,
    (env as unknown as CloudflareEnv).BASE_DOMAIN,
  );
  const block = profile?.document.blocks.find((item) => item.id === blockId && item.enabled);
  if (block?.type !== "link" || !block.data.unlockPost) return reply(404);
  const expected = socialPost(block.data.unlockPost);
  if (!expected) return reply(404);
  let actual = socialPost(path);
  if (!actual && shortPostPlatform(new URL(path)) === expected.platform) {
    actual = await resolvePost(path, expected.platform).catch(() => null);
    if (!actual) return reply(422);
  }
  if (!actual || actual.platform !== expected.platform || actual.id !== expected.id)
    return reply(400);
  return reply(200, block.data.url);
}
