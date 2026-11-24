import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { defaultProfileDocument } from "@/lib/profile/schema";
import { PublicProfile } from "./public-profile";

describe("public profile rendering", () => {
  it("reveals headings and content in order, including without JavaScript", () => {
    const document = {
      ...defaultProfileDocument,
      profile: { ...defaultProfileDocument.profile, displayName: "A name", bio: "A bio" },
      blocks: [
        {
          id: "heading",
          enabled: true,
          type: "heading" as const,
          style: {},
          data: { text: "Work", level: 2 as const },
        },
        {
          id: "link",
          enabled: true,
          type: "link" as const,
          style: {},
          data: { title: "Portfolio", url: "https://example.com" },
        },
        { id: "text", enabled: true, type: "text" as const, style: {}, data: { text: "More" } },
      ],
    };
    const html = renderToStaticMarkup(
      <PublicProfile
        profile={{ username: "name", document, publishedAt: null, analyticsEnabled: false }}
        marketingHref="/"
      />,
    );

    assert.ok(html.includes('--profile-enter-delay:100ms"><h1'));
    assert.ok(html.includes('--profile-enter-delay:320ms"><p'));
    assert.ok(html.includes('--profile-enter-delay:540ms"><h2'));
    assert.ok(html.includes('--profile-enter-delay:670ms"><a href="https://example.com"'));
    assert.ok(html.includes('--profile-enter-delay:780ms"><p'));
    assert.ok(html.includes("Portfolio"));
    assert.doesNotMatch(html, /Link groups/);
    assert.doesNotMatch(html, /class="motion-profile-item" style="[^"]*opacity/);
  });

  it("renders image profiles and keeps long lists bounded in public and preview modes", () => {
    const document = {
      ...defaultProfileDocument,
      profile: {
        ...defaultProfileDocument.profile,
        displayName: "A name",
        avatar: "https://example.com/avatar.png",
      },
      blocks: Array.from({ length: 12 }, (_, index) => ({
        id: `link-${index}`,
        enabled: true,
        type: "link" as const,
        style: {},
        data: { title: `Link ${index}`, url: "https://example.com" },
      })),
    };
    const profile = { username: "name", document, publishedAt: null, analyticsEnabled: false };
    const publicHtml = renderToStaticMarkup(<PublicProfile profile={profile} marketingHref="/" />);
    const previewHtml = renderToStaticMarkup(
      <PublicProfile profile={profile} marketingHref="/" preview />,
    );

    assert.ok(publicHtml.includes("Link 11"));
    assert.ok(publicHtml.includes("profile-hero-frost"));
    assert.ok(publicHtml.includes("--profile-enter-delay:990ms"));
    assert.doesNotMatch(publicHtml, /--profile-enter-delay:\d{4,}ms/);
    assert.ok(previewHtml.includes('data-preview="true"'));
    assert.ok(previewHtml.includes("Link 11"));
    assert.doesNotMatch(previewHtml, /href="https:\/\/example\.com"/);
  });

  it("staggers social icons individually before the profile blocks", () => {
    const document = {
      ...defaultProfileDocument,
      profile: { ...defaultProfileDocument.profile, displayName: "A name" },
      blocks: [
        {
          id: "socials",
          enabled: true,
          type: "socials" as const,
          style: {},
          data: {
            items: [
              { platform: "github" as const, url: "https://github.com/example" },
              { platform: "youtube" as const, url: "https://youtube.com/example" },
            ],
          },
        },
        {
          id: "link",
          enabled: true,
          type: "link" as const,
          style: {},
          data: { title: "Portfolio", url: "https://example.com" },
        },
      ],
    };
    const html = renderToStaticMarkup(
      <PublicProfile
        profile={{ username: "name", document, publishedAt: null, analyticsEnabled: false }}
        marketingHref="/"
      />,
    );
    assert.ok(html.includes('--profile-enter-delay:520ms"><a'));
    assert.ok(html.includes('--profile-enter-delay:590ms"><a'));
    assert.ok(html.includes('--profile-enter-delay:740ms"><a href="https://example.com"'));
  });
});

describe("link groups", () => {
  it("shows Main links initially and hides links in other groups", () => {
    const document = {
      ...defaultProfileDocument,
      linkGroups: [
        { id: "work", name: "Work" },
        { id: "fun", name: "Fun" },
      ],
      blocks: [
        {
          id: "always",
          enabled: true,
          type: "link" as const,
          style: {},
          data: { title: "Always", url: "https://example.com" },
        },
        {
          id: "work-link",
          enabled: true,
          type: "link" as const,
          style: {},
          data: { title: "Work link", url: "https://example.com", groupId: "work" },
        },
        {
          id: "fun-link",
          enabled: true,
          type: "link" as const,
          style: {},
          data: { title: "Fun link", url: "https://example.com", groupId: "fun" },
        },
      ],
    };
    const html = renderToStaticMarkup(
      <PublicProfile
        profile={{ username: "name", document, publishedAt: null, analyticsEnabled: false }}
        marketingHref="/"
      />,
    );
    assert.match(html, /Link groups/);
    assert.match(html, /Always/);
    assert.doesNotMatch(html, /Work link/);
    assert.doesNotMatch(html, /Fun link/);
  });
});
