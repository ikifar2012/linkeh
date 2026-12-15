import { env } from "cloudflare:workers";
import { isSafeAssetKey } from "@/lib/server/assets/asset-keys";

export const runtime = "edge";

export async function GET(request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const { key: segments } = await params;
  const key = segments.join("/");
  if (!isSafeAssetKey(key)) return new Response("Not found", { status: 404 });
  // Revalidate expired browser entries against R2 without downloading the image again.
  const etag = request.headers.get("if-none-match");
  const object = etag
    ? await env.MEDIA.get(key, { onlyIf: new Headers({ "if-none-match": etag }) })
    : await env.MEDIA.get(key);
  if (!object) return new Response("Not found", { status: 404 });
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("cache-control", "public, max-age=3600");
  headers.set("x-content-type-options", "nosniff");
  headers.set("content-security-policy", "default-src 'none'; sandbox");
  if (!("body" in object) || !(object.body instanceof ReadableStream))
    return new Response(null, { status: 304, headers });
  return new Response(object.body, { headers });
}
