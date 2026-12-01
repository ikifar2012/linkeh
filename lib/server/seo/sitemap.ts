export type SitemapEntry = { url: string; lastModified?: Date };

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function renderSitemapXml(entries: SitemapEntry[]) {
  const urls = entries
    .map(
      ({ url, lastModified }) =>
        `  <url><loc>${escapeXml(url)}</loc>${lastModified ? `<lastmod>${lastModified.toISOString()}</lastmod>` : ""}</url>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function renderRobotsTxt(origin: string) {
  return [
    "User-agent: *",
    "Allow: /",
    "Disallow: /account",
    "Disallow: /api",
    "Disallow: /dashboard",
    "Disallow: /login",
    "Disallow: /recovery",
    "Disallow: /signup",
    `Sitemap: ${new URL("/sitemap.xml", origin).href}`,
    "",
  ].join("\n");
}
