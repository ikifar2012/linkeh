import { exportAccountData } from "@/lib/server/db/account-export";
import { headers } from "next/headers";
import { auth } from "@/lib/server/auth";

export const dynamic = "force-dynamic";
export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user)
    return new Response("Sign in to export your data.", {
      status: 401,
      headers: { "Cache-Control": "no-store" },
    });
  return Response.json(await exportAccountData(session.user.id), {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Disposition": 'attachment; filename="linkeh-data.json"',
      "X-Content-Type-Options": "nosniff",
    },
  });
}
