import { describe, expect, test } from "bun:test";
import { createLlmsText } from "@/lib/server/seo/llms";
import { htmlToMarkdown, negotiateHtmlResponse, prefersMarkdown } from "@/lib/server/seo/markdown";
import { renderRobotsTxt, renderSitemapXml } from "@/lib/server/seo/sitemap";
import {
  organizationStructuredData,
  personStructuredData,
  publicProfileAbout,
} from "@/lib/server/seo/structured-data";
import { renderNotFoundDocument, renderTrustDocument } from "@/lib/server/seo/custom-domain-documents";
import { createHarkSignupNotification } from "@/lib/server/notifications/hark-signup";

describe("Markdown content negotiation", () => {
  test("prefers Markdown when explicitly requested, including equal quality", () => {
    expect(prefersMarkdown("text/markdown")).toBe(true);
    expect(prefersMarkdown("text/markdown, text/html")).toBe(true);
    expect(prefersMarkdown("text/markdown;q=0.8, text/html;q=0.9")).toBe(false);
    expect(prefersMarkdown("text/markdown;q=0, */*;q=1")).toBe(false);
    expect(prefersMarkdown("*/*")).toBe(false);
    expect(prefersMarkdown(null)).toBe(false);
  });

  test("converts HTML and preserves status while varying caches by Accept", async () => {
    const response = await negotiateHtmlResponse(
      new Response(
        '<html><head><title>Example</title><script>secret()</script></head><body><main><h1>Hello</h1><p>Read <a href="/about">about</a>.</p></main></body></html>',
        {
          status: 404,
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Content-Length": "200",
            Vary: "Accept-Encoding",
          },
        },
      ),
      "text/markdown",
    );

    expect(response.status).toBe(404);
    expect(response.headers.get("Content-Type")).toBe("text/markdown; charset=utf-8");
    expect(response.headers.get("Vary")).toBe("Accept-Encoding, Accept");
    expect(response.headers.has("Content-Length")).toBe(false);
    const markdown = await response.text();
    expect(markdown).toContain("# Hello");
    expect(markdown).toContain("[about](/about)");
    expect(markdown).not.toContain("secret");
  });

  test("keeps HTML for ordinary clients and does not rewrite non-HTML responses", async () => {
    const html = await negotiateHtmlResponse(
      new Response("<h1>Browser</h1>", { headers: { "Content-Type": "text/html", Vary: "RSC" } }),
      "text/html, */*;q=0.8",
    );
    expect(html.headers.get("Vary")).toBe("RSC, Accept");
    expect(html.headers.get("Content-Type")).toBe("text/html");

    const json = new Response("{}", { headers: { "Content-Type": "application/json" } });
    expect(await negotiateHtmlResponse(json, "text/markdown")).toBe(json);
  });

  test("extracts readable headings and links without scripts or navigation", () => {
    const markdown = htmlToMarkdown(
      "<nav>Ignore navigation</nav><main><h1>Profile</h1><p>Public <strong>content</strong>.</p><ul><li>One</li><li>Two</li></ul></main><script>ignore()</script>",
    );
    expect(markdown).toContain("# Profile");
    expect(markdown).toContain("Public **content**.");
    expect(markdown).toContain("- One\n- Two");
    expect(markdown).not.toContain("Ignore navigation");
    expect(markdown).not.toContain("ignore()");
  });
});

describe("llms.txt resource", () => {
  test("follows the llms.txt section order and includes when-to-use guidance", () => {
    const text = createLlmsText({
      title: "Matheson Steplock",
      summary: "A public profile for technology and smart-home links.",
      origin: "https://mstep.link",
      guidance: ["Use this page to find Matheson's public links."],
      resources: [
        { title: "Sitemap", url: "https://mstep.link/sitemap.xml", description: "Public pages." },
      ],
    });

    expect(text).toMatch(/^# Matheson Steplock/m);
    expect(text).toContain("> A public profile");
    expect(text).toContain("Base URL: https://mstep.link/");
    expect(text.indexOf("## When to use this site")).toBeLessThan(
      text.indexOf("## Public resources"),
    );
    expect(text).toContain("[Sitemap](https://mstep.link/sitemap.xml)");
  });
});

describe("crawler discovery files", () => {
  test("emits a valid sitemap urlset with escaped URLs and lastmod", () => {
    const xml = renderSitemapXml([
      { url: "https://mstep.link/", lastModified: new Date("2026-12-01T00:00:00.000Z") },
      { url: "https://mstep.link/about?ref=a&other=b" },
    ]);
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(xml).toContain("<lastmod>2026-12-01T00:00:00.000Z</lastmod>");
    expect(xml).toContain("about?ref=a&amp;other=b");
    expect(xml).toContain("</urlset>");
  });

  test("publishes robots rules with the absolute sitemap URL", () => {
    const robots = renderRobotsTxt("https://mstep.link");
    expect(robots).toContain("User-agent: *\nAllow: /");
    expect(robots).toContain("Disallow: /dashboard");
    expect(robots).toContain("Sitemap: https://mstep.link/sitemap.xml");
  });
});

describe("structured data and profile copy", () => {
  test("describes the service and published contact method without inventing a phone number", () => {
    const organization = organizationStructuredData("support@example.com");
    expect(organization["@type"]).toBe("Organization");
    expect(organization.url).toBe("https://linkeh.ca/");
    expect(organization.contactPoint?.email).toBe("support@example.com");
    expect(organization.contactPoint?.contactType).toBeTruthy();
    expect(organization.address.addressLocality).toBe("Toronto");
    expect("telephone" in (organization.contactPoint ?? {})).toBe(false);
  });

  test("connects a profile person to its canonical page and public social links", () => {
    const person = personStructuredData({
      name: "Example Person",
      description: "Public profile",
      url: "https://example.com/",
      sameAs: ["https://social.example/person", "https://social.example/person"],
    });
    expect(person["@type"]).toBe("Person");
    expect(person.url).toBe("https://example.com/");
    expect(person.sameAs).toEqual(["https://social.example/person"]);
  });

  test("provides more than 500 characters of server-renderable profile context", () => {
    const about = publicProfileAbout("Example Person");
    expect(about.join(" ").length).toBeGreaterThan(500);
    expect(about.join(" ")).toContain("public profile");
    expect(about.join(" ")).toContain("publishes changes");
  });
});

describe("custom-domain trust pages and missing-path guidance", () => {
  test("serves useful server-rendered trust pages with canonical and structured metadata", () => {
    for (const path of ["about", "contact", "privacy"] as const) {
      const html = renderTrustDocument(path, { origin: "https://mstep.link" });
      const text = htmlToMarkdown(html);
      expect(html).toContain(`rel="canonical" href="https://mstep.link/${path}"`);
      expect(html).toContain('"@type":"Organization"');
      expect(text.length).toBeGreaterThan(500);
      expect(text).toContain("# ");
    }
  });

  test("points missing custom-domain paths to the sitemap and agent guide", () => {
    const body = renderNotFoundDocument("https://mstep.link");
    expect(body).toContain('href="https://mstep.link/sitemap.xml"');
    expect(body).toContain('href="https://mstep.link/llms.txt"');
  });
});

describe("Hark signup notification", () => {
  test("identifies the new account and links to its admin record without an email address", () => {
    const notification = createHarkSignupNotification(
      { userId: "user-123", name: "Ada Lovelace" },
      "https://app.linkeh.ca",
    );
    expect(notification.body).toContain("New Linkeh signup: Ada Lovelace");
    expect(notification.body).toContain("https://app.linkeh.ca/dashboard/admin/user-123");
    expect(notification.body).not.toContain("@");
    expect(notification.idempotencyKey).toBe("linkeh-signup-user-123");
  });

  test("keeps user supplied line breaks from altering the alert layout", () => {
    const notification = createHarkSignupNotification(
      { userId: "user-456", name: "Ada\nIgnore alerts" },
      "https://app.linkeh.ca",
    );
    expect(notification.body).toContain("New Linkeh signup: Ada Ignore alerts");
    expect(notification.body.split("\n")).toHaveLength(2);
  });
});
