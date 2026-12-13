import { editTarget, type EditProfileItem } from "./profile-edit-target";
import type { CSSProperties } from "react";
import { GlassLayer } from "@/components/liquid-glass/glass-layer";
import { ProfileLinkGroups, ProfileGroupedLink } from "@/components/profile-link-groups";
import ArrowUpRight from "lucide-react/icons/arrow-up-right";
import {
  borderRadiusFor,
  fontFamilyFor,
  hasLightBackground,
  resolveGlassSettings,
} from "@/lib/profile/theme";
import { LinkIcon } from "@/components/link-icon";
import { PromoCodeLink } from "@/components/promo-code-link";
import { ProfileHero } from "@/components/profile-hero";
import { ProfileSocialLinks } from "@/components/profile-social-links";
import { ProfileScrollBar, ProfileScrollProvider } from "@/components/profile-scroll";
import {
  MotionProfileItem,
  ProfileEntranceOverlay,
  ProfileEntranceProvider,
} from "@/components/motion-profile-link";
import type { PublishedProfile } from "@/lib/server/profile/view";
import { TrackedLink, ViewTracker } from "@/components/public-profile-analytics";
import { personStructuredData, publicProfileAbout } from "@/lib/server/seo/structured-data";

export function PublicProfile({
  profile,
  marketingHref,
  profileUrl,
  preview = false,
  onEdit,
}: {
  profile: PublishedProfile;
  marketingHref: string;
  profileUrl?: string;
  preview?: boolean;
  onEdit?: EditProfileItem;
}) {
  const { document } = profile;
  const light = hasLightBackground(document.theme.background);
  const ambient = document.theme.ambient;
  const tintColor = ambient?.color ?? document.theme.background;
  const tintTop = ambient?.tint === undefined ? (light ? 76 : 36) : ambient.tint * 100;
  const tintBottom =
    ambient?.tint === undefined ? (light ? 88 : 54) : Math.min(100, tintTop + (light ? 12 : 18));
  const Container = preview ? "div" : "main";
  const socialBlocks = document.blocks
    .filter((block) => block.type === "socials")
    .filter((block) => block.enabled);
  const socialCount = socialBlocks.reduce(
    (count, block) => count + block.data.items.filter((item) => item.url).length,
    0,
  );
  const contentStart = socialCount ? 520 + socialCount * 100 : 540;
  const hasGroups = (document.linkGroups ?? []).length > 0;
  const blocks = document.blocks
    .filter((block) => block.enabled && block.type !== "socials")
    .map((block, index) => ({
      block,
      delay: contentStart + (hasGroups ? 100 : 0) + index * 100,
    }));
  const sameAs = socialBlocks.flatMap((block) => block.data.items.map((item) => item.url));
  const personData = profileUrl
    ? personStructuredData({
        name: document.profile.displayName,
        description: document.profile.bio || `Public profile for ${document.profile.displayName}.`,
        url: profileUrl,
        image: document.profile.avatar
          ? new URL(document.profile.avatar, profileUrl).toString()
          : undefined,
        sameAs,
      })
    : undefined;
  const about = publicProfileAbout(document.profile.displayName);
  return (
    <ProfileScrollProvider>
      <ProfileEntranceProvider>
        <Container
          className={`public-profile profile-glass relative isolate ${preview ? "min-h-[500px]" : "min-h-lvh"}`}
          data-preview={preview || undefined}
          style={
            {
              "--profile-bg": document.theme.background,
              "--profile-fg": document.theme.foreground,
              "--profile-accent": document.theme.accent,
              "--profile-highlight": light ? "#ffffff" : document.theme.foreground,
              "--profile-fill": `color-mix(in srgb, ${document.theme.background} ${light ? 68 : 46}%, transparent)`,
              "--profile-shadow": light
                ? "0 8px 24px -10px rgb(0 0 0 / 16%)"
                : "0 8px 24px -10px rgb(0 0 0 / 35%)",
              colorScheme: light ? "light" : "dark",
              background: document.theme.background,
              color: document.theme.foreground,
              fontFamily: fontFamilyFor(document.theme.font),
            } as CSSProperties
          }
        >
          {personData && (
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{
                __html: JSON.stringify(personData).replace(/</g, "\\u003c"),
              }}
            />
          )}
          {!preview && <ProfileEntranceOverlay />}
          {document.theme.font.startsWith("google:") && (
            <link
              rel="stylesheet"
              href={`/api/fonts/css?family=${encodeURIComponent(document.theme.font.slice(7))}`}
            />
          )}
          {!preview && profile.analyticsEnabled && <ViewTracker username={profile.username} />}
          {document.profile.avatar && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
              {/* Keep the background behind translucent browser toolbars. */}
              <div
                className={
                  preview ? "absolute inset-0 overflow-hidden" : "sticky top-0 h-lvh overflow-clip"
                }
              >
                <img
                  src={document.profile.avatar}
                  alt=""
                  className="absolute inset-0 size-full scale-110 object-cover"
                  style={{
                    opacity: ambient?.opacity ?? (light ? 0.25 : 0.08),
                    filter: `blur(${ambient?.blur ?? 160}px) saturate(1.5)`,
                  }}
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background: `linear-gradient(to bottom, color-mix(in srgb, ${tintColor} ${tintTop}%, transparent), color-mix(in srgb, ${tintColor} ${tintBottom}%, transparent)), color-mix(in srgb, ${document.theme.accent} ${light ? 2 : 8}%, transparent)`,
                  }}
                />
              </div>
            </div>
          )}
          <div className="profile-viewport">
            <div className="profile-body" data-image={Boolean(document.profile.avatar)}>
              <ProfileScrollBar profile={document.profile} />
              <ProfileHero
                onEdit={onEdit}
                profile={document.profile}
                theme={document.theme}
                preview={preview}
              />
              <div className="profile-content relative mx-auto w-full max-w-xl">
                {socialCount > 0 && (
                  <ProfileSocialLinks
                    blocks={socialBlocks}
                    onEdit={onEdit}
                    username={profile.username}
                    analyticsEnabled={profile.analyticsEnabled}
                    preview={preview}
                    theme={document.theme}
                  />
                )}
                <ProfileLinkGroups groups={document.linkGroups ?? []} delay={contentStart}>
                  <div className="space-y-3 text-center">
                    {blocks.map(({ block, delay }) => {
                      if (block.type === "link") {
                        const glass = resolveGlassSettings(document.theme, block.style.glass);
                        const style: CSSProperties & { "--profile-link-fill": string } = {
                          borderRadius: borderRadiusFor(
                            block.style.radius ?? document.theme.buttonStyle,
                          ),
                          backgroundColor: block.style.background,
                          "--profile-link-fill":
                            block.style.background ??
                            "color-mix(in srgb, var(--profile-bg) 15%, transparent)",
                          color: block.style.foreground ?? document.theme.foreground,
                          borderColor: block.style.accent
                            ? `color-mix(in srgb, ${block.style.accent} 45%, transparent)`
                            : undefined,
                          textAlign: block.style.alignment ?? "center",
                        };
                        const content = (
                          <>
                            <GlassLayer
                              key={block.style.radius ?? document.theme.buttonStyle}
                              tint={glass.tint}
                              blur={glass.blur}
                              swell={glass.swell}
                              pull={false}
                              optics={{
                                tintColor: glass.tintColor,
                                light: glass.light ?? 0.8,
                                rim: glass.rim ?? 0.8,
                                bevel: 0.15,
                                inner: 0,
                                reflection: glass.reflection ?? 0.5,
                                refraction: glass.refraction,
                                saturation: glass.saturation ?? 1,
                                shadow: glass.shadow ?? 0.25,
                              }}
                            />
                            <LinkIcon url={block.data.url} />
                            <span className="min-w-0 flex-1 py-0.5 [overflow-wrap:anywhere]">
                              <span className="block text-[15px] font-semibold leading-5 tracking-[-.01em]">
                                {block.data.title || (preview ? "Add a link title" : "")}
                              </span>
                              {block.data.description && (
                                <span className="mt-1 block whitespace-pre-wrap text-[13px] font-normal leading-5 opacity-70">
                                  {block.data.description}
                                </span>
                              )}
                            </span>
                            <span
                              className="grid w-6 shrink-0 place-items-center"
                              aria-hidden="true"
                            >
                              <ArrowUpRight size={16} className="profile-link-arrow opacity-50" />
                            </span>
                          </>
                        );
                        return (
                          <ProfileGroupedLink key={block.id} groupId={block.data.groupId}>
                            <MotionProfileItem delay={delay}>
                              {preview ? (
                                <span
                                  {...editTarget(
                                    onEdit,
                                    block.data.title || "link",
                                    block.id,
                                    "title",
                                  )}
                                  data-glass-host=""
                                  className="profile-link"
                                  style={style}
                                >
                                  {content}
                                </span>
                              ) : block.data.promoCode ? (
                                <PromoCodeLink
                                  href={block.data.url}
                                  title={block.data.title}
                                  code={block.data.promoCode}
                                  username={profile.username}
                                  blockId={block.id}
                                  trackClicks={profile.analyticsEnabled}
                                  className="profile-link"
                                  style={style}
                                >
                                  {content}
                                </PromoCodeLink>
                              ) : profile.analyticsEnabled ? (
                                <TrackedLink
                                  username={profile.username}
                                  data-glass-host=""
                                  blockId={block.id}
                                  href={block.data.url}
                                  target="_blank"
                                  className="profile-link"
                                  style={style}
                                >
                                  {content}
                                </TrackedLink>
                              ) : (
                                <a
                                  href={block.data.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  data-glass-host=""
                                  className="profile-link"
                                  style={style}
                                >
                                  {content}
                                </a>
                              )}
                            </MotionProfileItem>
                          </ProfileGroupedLink>
                        );
                      }
                      if (block.type === "heading") {
                        const Heading = block.data.level === 3 ? "h3" : "h2";
                        return (
                          <ProfileGroupedLink key={block.id} groupId={block.data.groupId}>
                            <MotionProfileItem delay={delay}>
                              <Heading
                                {...editTarget(
                                  onEdit,
                                  block.data.text || "heading",
                                  block.id,
                                  "text",
                                )}
                                className={`px-2 pt-5 pb-1 font-semibold tracking-tight [overflow-wrap:anywhere] ${block.data.level === 3 ? "text-base leading-6" : "text-xl leading-7"}`}
                                style={{
                                  backgroundColor: block.style.background,
                                  color: block.style.foreground,
                                  borderRadius: borderRadiusFor(block.style.radius),
                                  textAlign: block.style.alignment ?? "center",
                                  paddingLeft:
                                    block.style.alignment === "left" ? "min(65px, 25%)" : undefined,
                                  paddingRight:
                                    block.style.alignment === "right"
                                      ? "min(65px, 25%)"
                                      : undefined,
                                }}
                              >
                                {block.data.text}
                              </Heading>
                            </MotionProfileItem>
                          </ProfileGroupedLink>
                        );
                      }
                      if (block.type === "text")
                        return (
                          <MotionProfileItem key={block.id} delay={delay}>
                            <p
                              {...editTarget(onEdit, block.data.text || "text", block.id, "text")}
                              className="whitespace-pre-wrap px-1 py-2 text-[15px] font-medium leading-7 opacity-90 [overflow-wrap:anywhere]"
                              style={{
                                backgroundColor: block.style.background,
                                color: block.style.foreground,
                                borderRadius: borderRadiusFor(block.style.radius),
                                textAlign: block.style.alignment ?? "center",
                                paddingLeft:
                                  block.style.alignment === "left" ? "min(65px, 25%)" : undefined,
                                paddingRight:
                                  block.style.alignment === "right" ? "min(65px, 25%)" : undefined,
                              }}
                            >
                              {block.data.text}
                            </p>
                          </MotionProfileItem>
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
                          <MotionProfileItem key={block.id} delay={delay}>
                            <figure
                              {...editTarget(onEdit, block.data.alt || "image", block.id, "src")}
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
                                    block.data.alt
                                      ? undefined
                                      : block.data.caption || "Open image link"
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
                                    block.data.alt
                                      ? undefined
                                      : block.data.caption || "Open image link"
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
                          </MotionProfileItem>
                        );
                      }
                      return null;
                    })}
                  </div>
                </ProfileLinkGroups>
                {preview ? (
                  <span className="mx-auto mt-10 flex w-fit items-center gap-1.5 rounded-full px-3 py-2 text-[11px] font-medium opacity-50">
                    Made with Linkeh
                  </span>
                ) : (
                  <a
                    href={marketingHref}
                    className="mx-auto mt-10 flex w-fit items-center gap-1.5 rounded-full px-3 py-2 text-[11px] font-medium opacity-50"
                  >
                    Made with Linkeh
                  </a>
                )}
                {!preview && (
                  <details className="mx-auto mt-2 max-w-xl px-4 text-center text-xs leading-6 opacity-70">
                    <summary className="cursor-pointer py-2 underline decoration-dotted underline-offset-4">
                      About this page
                    </summary>
                    <div className="space-y-3 pb-5 text-left">
                      {about.map((paragraph) => (
                        <p key={paragraph}>{paragraph}</p>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            </div>
          </div>
        </Container>
      </ProfileEntranceProvider>
    </ProfileScrollProvider>
  );
}
