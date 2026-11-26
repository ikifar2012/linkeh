import { and, eq, notExists, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { accountDeletions, assetUploadLeases, users } from "@/db/schema";
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { env } from "cloudflare:workers";
import { auth } from "@/lib/server/auth";
import { recoverySetupRequired } from "@/lib/server/recovery-requirement";
import {
  reserveUploadAllowance,
  storeProfileImage,
  UploadRateLimitError,
} from "@/lib/server/assets";

export const runtime = "edge";

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user)
    return NextResponse.json({ error: "Sign in to upload images." }, { status: 401 });
  const userId = session.user.id;
  if (await recoverySetupRequired(userId))
    return NextResponse.json(
      { error: "Verify your recovery email before uploading images." },
      { status: 403 },
    );
  const leaseId = crypto.randomUUID();
  const db = drizzle(env.DB);
  const [lease] = await db
    .insert(assetUploadLeases)
    .select(
      db
        .select({
          id: sql<string>`${leaseId}`.as("id"),
          userId: users.id,
          startedAt: sql<number>`${Date.now()}`.as("startedAt"),
        })
        .from(users)
        .where(
          and(
            eq(users.id, userId),
            notExists(
              db
                .select({ userId: accountDeletions.userId })
                .from(accountDeletions)
                .where(eq(accountDeletions.userId, userId)),
            ),
          ),
        ),
    )
    .returning({ id: assetUploadLeases.id });
  if (!lease)
    return NextResponse.json(
      { error: "Uploads are unavailable while account deletion is in progress." },
      { status: 409 },
    );
  try {
    return await processUpload(request, userId);
  } finally {
    await db.delete(assetUploadLeases).where(eq(assetUploadLeases.id, leaseId));
  }
}

async function processUpload(request: Request, userId: string) {
  try {
    // Consume the per-account quota before reading or parsing attacker-controlled
    // multipart data, then cap the actual streamed body (Content-Length is optional).
    await reserveUploadAllowance(userId);
  } catch (error) {
    if (error instanceof UploadRateLimitError)
      return NextResponse.json(
        { error: error.message },
        { status: 429, headers: { "retry-after": String(error.retryAfterSeconds) } },
      );
    return NextResponse.json({ error: "Could not reserve upload capacity." }, { status: 503 });
  }

  const maxBodyBytes = 5 * 1024 * 1024 + 64 * 1024;
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > maxBodyBytes)
    return NextResponse.json({ error: "Images must be 5 MB or smaller." }, { status: 413 });
  if (!request.body)
    return NextResponse.json({ error: "Upload must use multipart form data." }, { status: 400 });

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBodyBytes) {
        await reader.cancel();
        return NextResponse.json({ error: "Images must be 5 MB or smaller." }, { status: 413 });
      }
      chunks.push(value);
    }
  } catch {
    await reader.cancel();
    return NextResponse.json({ error: "Could not read upload." }, { status: 400 });
  }
  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }

  let form: FormData;
  try {
    const headers = new Headers(request.headers);
    headers.delete("content-length");
    form = await new Request(request.url, {
      method: "POST",
      headers,
      body,
    }).formData();
  } catch {
    return NextResponse.json({ error: "Upload must use multipart form data." }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File))
    return NextResponse.json({ error: "Select an image to upload." }, { status: 400 });
  try {
    return NextResponse.json(await storeProfileImage(file, userId), { status: 201 });
  } catch (error) {
    if (error instanceof UploadRateLimitError)
      return NextResponse.json(
        { error: error.message },
        { status: 429, headers: { "retry-after": String(error.retryAfterSeconds) } },
      );
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not upload image." },
      { status: 400 },
    );
  }
}
