interface CloudflareEnv extends Cloudflare.Env {
  BETTER_AUTH_SECRET: string;
  MEDIA_BASE_URL?: string;
  DOMAIN_CONNECT_PRIVATE_KEY?: string;
  DOMAIN_CONNECT_KEY_HOST?: string;
  CLOUDFLARE_API_TOKEN?: string;
  CLOUDFLARE_ZONE_ID?: string;
  CLOUDFLARE_CNAME_TARGET?: string;
}
