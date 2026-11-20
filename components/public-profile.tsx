import { borderRadiusFor, fontFamilyFor } from "@/lib/profile/theme";
import { siteLabelFor } from "@/lib/profile/url";
import { ProfileHero } from "@/components/profile-hero";
import { SiteMark } from "@/components/site-mark";
import type { PublishedProfile } from "@/lib/server/public-profile";
import { TrackedLink, ViewTracker } from "@/components/public-profile-analytics";

export function PublicProfile({
  profile,
  marketingHref,
  preview = false,
}: {
  profile: PublishedProfile;
  marketingHref: string;
  preview?: boolean;
}) {
  const { document } = profile;
  const Container = preview ? "div" : "main";
  return (
    <Container
      className={`public-profile ${preview ? "min-h-[500px]" : "min-h-screen"}`}
      style={{
        background: document.theme.background,
        color: document.theme.foreground,
        fontFamily: fontFamilyFor(document.theme.font),
      }}
    >
      {!preview && profile.analyticsEnabled && <ViewTracker username={profile.username} />}
      <ProfileHero profile={document.profile} theme={document.theme} />
      <div className="mx-auto max-w-md px-5 pb-12">
        <div className="mt-8 space-y-3 text-left">
          {document.blocks
            .filter((block) => block.enabled)
            .map((block) => {
              if (block.type === "link") {
                const siteLabel = siteLabelFor(block.data.url);
                const style = {
                  display: "block",
                  borderRadius: borderRadiusFor(block.style.radius ?? document.theme.buttonStyle),
                  backgroundColor:
                    block.style.background ??
                    `color-mix(in srgb, ${document.theme.foreground} 8%, transparent)`,
                  color: block.style.foreground ?? document.theme.foreground,
                };
                const content = (
                  <span
                    className="relative block border px-5 py-4 text-center text-sm font-medium shadow-sm transition motion-safe:hover:-translate-y-0.5 [overflow-wrap:anywhere]"
                    style={{
                      borderRadius: borderRadiusFor(
                        block.style.radius ?? document.theme.buttonStyle,
                      ),
                      borderColor: block.style.accent ?? document.theme.accent,
                      textAlign: block.style.alignment ?? "center",
                    }}
                  >
                    <span
                      className="flex items-center gap-2"
                      style={{ justifyContent: block.style.alignment ?? "center" }}
                    >
                      {siteLabel && (
                        <SiteMark
                          label={siteLabel}
                          accent={block.style.accent ?? document.theme.accent}
                        />
                      )}
                      <span className="min-w-0 [overflow-wrap:anywhere]">
                        {block.data.title || (preview ? "Add a link title" : "")}
                      </span>
                    </span>
                    {block.data.description && (
                      <span className="mt-1 block whitespace-pre-wrap text-xs font-normal leading-5 opacity-75">
                        {block.data.description}
                      </span>
                    )}
                  </span>
                );
                return preview ? (
                  <span key={block.id} style={style}>
                    {content}
                  </span>
                ) : profile.analyticsEnabled ? (
                  <TrackedLink
                    key={block.id}
                    username={profile.username}
                    blockId={block.id}
                    href={block.data.url}
                    style={style}
                  >
                    {content}
                  </TrackedLink>
                ) : (
                  <a key={block.id} href={block.data.url} style={style}>
                    {content}
                  </a>
                );
              }
              if (block.type === "heading")
                return block.data.level === 3 ? (
                  <h3
                    key={block.id}
                    className="px-1 pt-5 text-lg font-semibold [overflow-wrap:anywhere]"
                    style={{
                      backgroundColor: block.style.background,
                      color: block.style.foreground,
                      borderRadius: borderRadiusFor(block.style.radius),
                      textAlign: block.style.alignment,
                    }}
                  >
                    {block.data.text}
                  </h3>
                ) : (
                  <h2
                    key={block.id}
                    className="px-1 pt-5 text-lg font-semibold [overflow-wrap:anywhere]"
                    style={{
                      backgroundColor: block.style.background,
                      color: block.style.foreground,
                      borderRadius: borderRadiusFor(block.style.radius),
                      textAlign: block.style.alignment,
                    }}
                  >
                    {block.data.text}
                  </h2>
                );
              if (block.type === "text")
                return (
                  <p
                    key={block.id}
                    className="whitespace-pre-wrap px-1 py-2 text-sm leading-6 opacity-80 [overflow-wrap:anywhere]"
                    style={{
                      backgroundColor: block.style.background,
                      color: block.style.foreground,
                      borderRadius: borderRadiusFor(block.style.radius),
                      textAlign: block.style.alignment,
                    }}
                  >
                    {block.data.text}
                  </p>
                );
              if (block.type === "image") {
                const image = block.data.src ? (
                  <img
                    src={block.data.src}
                    alt={block.data.alt}
                    loading="lazy"
                    className="max-h-80 w-full object-cover"
                  />
                ) : preview ? (
                  <div className="grid min-h-32 place-items-center text-sm opacity-50">
                    Add an image
                  </div>
                ) : null;
                return (
                  <figure
                    key={block.id}
                    className="overflow-hidden"
                    style={{
                      borderRadius: borderRadiusFor(
                        block.style.radius ?? document.theme.buttonStyle,
                      ),
                      backgroundColor: block.style.background,
                      color: block.style.foreground,
                    }}
                  >
                    {block.data.href && !preview && profile.analyticsEnabled ? (
                      <TrackedLink
                        username={profile.username}
                        blockId={block.id}
                        href={block.data.href}
                        target="_blank"
                        ariaLabel={
                          block.data.alt ? undefined : block.data.caption || "Open image link"
                        }
                      >
                        {image}
                      </TrackedLink>
                    ) : block.data.href && !preview ? (
                      <a
                        href={block.data.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={
                          block.data.alt ? undefined : block.data.caption || "Open image link"
                        }
                      >
                        {image}
                      </a>
                    ) : (
                      image
                    )}
                    {block.data.caption && (
                      <figcaption
                        className="px-1 py-2 text-center text-xs opacity-70"
                        style={{ textAlign: block.style.alignment }}
                      >
                        {block.data.caption}
                      </figcaption>
                    )}
                  </figure>
                );
              }
              return (
                <nav
                  key={block.id}
                  aria-label="Social links"
                  className="flex flex-wrap justify-center gap-2"
                  style={{
                    backgroundColor: block.style.background,
                    color: block.style.foreground,
                    borderRadius: borderRadiusFor(block.style.radius),
                    justifyContent:
                      block.style.alignment === "left"
                        ? "flex-start"
                        : block.style.alignment === "right"
                          ? "flex-end"
                          : "center",
                  }}
                >
                  {block.data.items.map((item, index) => {
                    const className =
                      "public-profile-social max-w-full rounded-full border px-4 py-2 text-sm [overflow-wrap:anywhere]";
                    const style = { borderColor: block.style.accent ?? document.theme.accent };
                    return preview ? (
                      <span key={index} className={className} style={style}>
                        {item.label || item.platform}
                      </span>
                    ) : profile.analyticsEnabled ? (
                      <TrackedLink
                        key={index}
                        username={profile.username}
                        blockId={block.id}
                        href={item.url}
                        target="_blank"
                        className={className}
                        style={style}
                      >
                        {item.label || item.platform}
                      </TrackedLink>
                    ) : (
                      <a
                        key={index}
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={className}
                        style={style}
                      >
                        {item.label || item.platform}
                      </a>
                    );
                  })}
                </nav>
              );
            })}
        </div>
        {preview ? (
          <span className="mt-10 inline-block text-[10px] font-medium tracking-[.2em] opacity-50">
            MADE WITH LINKEH
          </span>
        ) : (
          <a
            href={marketingHref}
            className="mt-10 inline-block text-[10px] font-medium tracking-[.2em] opacity-50"
          >
            MADE WITH LINKEH
          </a>
        )}
      </div>
    </Container>
  );
}
