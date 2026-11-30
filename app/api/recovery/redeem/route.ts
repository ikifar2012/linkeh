import { env } from "cloudflare:workers";
import { RECOVERY_COOKIE } from "@/lib/server/recovery/recovery-config";
import { recoveryTokenUser } from "@/lib/server/recovery/recovery-tokens";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const appUrl = (env as unknown as CloudflareEnv).APP_URL;
  if (
    origin !== new URL(appUrl).origin ||
    !request.headers.get("content-type")?.toLowerCase().startsWith("application/json")
  )
    return new Response(null, { status: 403 });
  let token: unknown;
  try {
    if (!request.body) return new Response(null, { status: 400 });
    const reader = request.body.getReader();
    const parts: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 256) {
        await reader.cancel();
        return new Response(null, { status: 400 });
      }
      parts.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const part of parts) {
      bytes.set(part, offset);
      offset += part.length;
    }
    token = JSON.parse(new TextDecoder().decode(bytes)).token;
  } catch {
    return new Response(null, { status: 400 });
  }
  if (typeof token !== "string" || !(await recoveryTokenUser(token)))
    return new Response(null, { status: 400, headers: { "Cache-Control": "no-store" } });
  const secure = new URL(appUrl).protocol === "https:" ? "; Secure" : "";
  return new Response(null, {
    status: 204,
    headers: {
      "Cache-Control": "no-store",
      "Set-Cookie": `${RECOVERY_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=900${secure}`,
    },
  });
}
