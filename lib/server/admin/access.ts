import { env } from "cloudflare:workers";

export function adminUserIds() {
  return (
    (env as unknown as CloudflareEnv).ADMIN_USER_IDS?.split(",")
      .map((id) => id.trim())
      .filter(Boolean) ?? []
  );
}

export function isAdmin(userId: string) {
  return adminUserIds().includes(userId);
}
