import { oauthProviderAuthServerMetadata } from "@better-auth/oauth-provider";
import { auth } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

// RFC 8414 discovery for the issuer `<app>/api/auth`.
export const GET = oauthProviderAuthServerMetadata(auth);
