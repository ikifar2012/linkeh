import { editTarget, type EditProfileItem } from "./profile-edit-target";
import type { CSSProperties } from "react";
import { ProfileLinkGroups, ProfileGroupedLink } from "@/components/profile-link-groups";
import ArrowUpRight from "lucide-react/icons/arrow-up-right";
import {
  borderRadiusFor,
  fontFamilyFor,
  hasLightBackground,
  profileGlassStyle,
  resolveLinkStyle,
  groupLinkStyle,
} from "@/lib/profile/theme";
import { ProfileLinkGlass } from "@/components/profile-link-glass";
import { LinkIcon } from "@/components/link-icon";
import { PostUnlockLink } from "@/components/post-unlock-link";
import { socialPost } from "@/lib/profile/social-post";
import { PromoCodeLink } from "@/components/promo-code-link";
import { ProfileHero } from "@/components/profile-hero";
import { ProfileSocialLinks } from "@/components/profile-social-links";
import { ProfileScrollBar, ProfileScrollProvider } from "@/components/profile-scroll";
import { MotionProfileItem, ProfileEntranceOverlay } from "@/components/motion-profile-link";
import type { PublishedProfile } from "@/lib/server/profile/view";
import { TrackedLink, ViewTracker } from "@/components/public-profile-analytics";
import { personStructuredData, publicProfileAbout } from "@/lib/server/seo/structured-data";

export function PublicProfile({
  profile,
  marketingHref,
  profileUrl,
  preview = false,
  onEdit,
  activeGroup,
  onGroupChange,
}: {
  profile: PublishedProfile;
  marketingHref: string;
  profileUrl?: string;
  preview?: boolean;
  onEdit?: EditProfileItem;
  activeGroup?: string;
  onGroupChange?: (id: string) => void;
}) {
  const { document } = profile;
  const buttons = document.theme.buttons;
  const light = hasLightBackground(document.theme.background);
  const ambient = document.theme.ambient;
  // Rasterize broad ambient blurs at quarter resolution, preserving the visual radius.
  const blur = ambient?.blur ?? 160;
  const downsample = blur >= 64 ? 4 : 1;
  const tintColor = ambient?.color ?? document.theme.background;
  const tintTop = ambient?.tint === undefined ? (light ? 76 : 36) : ambient.tint * 100;
  const tintBottom =
    ambient?.tint === undefined ? (light ? 88 : 54) : Math.min(100, tintTop + (light ? 12 : 18));
  const ambientWash = `color-mix(in srgb, ${document.theme.accent} ${light ? 2 : 8}%, transparent)`;
  const ambientEnd = `color-mix(in srgb, ${tintColor} ${tintBottom}%, transparent)`;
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
  let nextDelay = contentStart + (hasGroups ? 100 : 0);
  const blocks = document.blocks
    .filter((block) => block.enabled && block.type !== "socials")
    .map((block) => {
      const delay = nextDelay;
      // Other groups use their own switch animation and occupy no entrance slot.
      if (!((block.type === "link" || block.type === "heading") && block.data.groupId)) {
        nextDelay += 100;
      }
      return { block, delay };
    });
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
      <Container
        className={`public-profile profile-glass relative isolate ${preview ? "min-h-[500px]" : "min-h-dvh"}`}
        suppressHydrationWarning
        data-preview={preview || undefined}
        data-ambient={document.profile.avatar ? "" : undefined}
        style={
          {
            "--profile-width": `${buttons?.width ?? 576}px`,
            "--button-height": `${buttons?.height ?? 64}px`,
            "--button-size": `${buttons?.fontSize ?? 15}px`,
            "--block-gap": `${buttons?.gap ?? 12}px`,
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
        {/* Match the document canvas exposed under mobile browser controls.
            Only interpolate a validated hex literal into the stylesheet. */}
        {!preview && /^#[0-9a-f]{6}$/i.test(document.theme.background) && (
          <>
            <meta name="theme-color" content={document.theme.background} />
            <style>{`html:root, html body { background-color: ${document.theme.background}; }`}</style>
          </>
        )}
        {personData && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(personData).replace(/</g, "\\u003c"),
            }}
          />
        )}
        {!preview && (
          <>
            {/* A history traversal can paint before React hydrates. */}
            <script
              dangerouslySetInnerHTML={{
                __html: `if(performance.getEntriesByType("navigation")[0]?.type==="back_forward")document.currentScript?.parentElement?.setAttribute("data-return","")`,
              }}
            />
            <ProfileEntranceOverlay />
          </>
        )}
        {document.theme.font.startsWith("google:") && (
          <link
            rel="stylesheet"
            href={`/api/fonts/css?family=${encodeURIComponent(document.theme.font.slice(7))}`}
          />
        )}
        {!preview && profile.analyticsEnabled && <ViewTracker username={profile.username} />}
        {document.profile.avatar && (
          <div
            aria-hidden="true"
            className="profile-ambient"
            data-glass-skip=""
            style={{
              background: `linear-gradient(${ambientEnd}, ${ambientEnd}), ${ambientWash}`,
            }}
          >
            <div className="profile-ambient-art">
              <img
                src={document.profile.avatar}
                alt=""
                className="absolute left-1/2 top-1/2 object-cover"
                style={{
                  opacity: ambient?.opacity ?? (light ? 0.25 : 0.08),
                  width: `${100 / downsample}%`,
                  height: `${100 / downsample}%`,
                  transform: `translate(-50%, -50%) scale(${1.1 * downsample})`,
                  filter: `blur(${blur / downsample}px) saturate(1.5)`,
                }}
              />
              <div
                className="absolute inset-0"
                style={{
                  background: `linear-gradient(to bottom, color-mix(in srgb, ${tintColor} ${tintTop}%, transparent), ${ambientEnd}), ${ambientWash}`,
                }}
              />
            </div>
          </div>
        )}
        {/* The browser composites the blurred photo. The glass renderer samples
            only the theme base, never the raw photo or other buttons. */}
        <div className="profile-viewport" data-glass-skip="">
          <div className="profile-body" data-image={Boolean(document.profile.avatar)}>
            <ProfileScrollBar profile={document.profile} />
            <ProfileHero
              onEdit={onEdit}
              profile={document.profile}
              theme={document.theme}
              preview={preview}
            />
            <div className="profile-content relative mx-auto w-full">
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
              <ProfileLinkGroups
                activeGroup={activeGroup}
                onGroupChange={onGroupChange}
                groups={document.linkGroups ?? []}
                delay={contentStart}
              >
                <div className="profile-blocks text-center">
                  {blocks.map(({ block, delay }) => {
                    if (block.type === "link") {
                      const link = resolveLinkStyle(
                        document.theme,
                        groupLinkStyle(document, block.data.groupId),
                        block.style,
                      );
                      const { glass, finish } = link;
                      const post = block.data.unlockPost;
                      const platform = post !== undefined ? socialPost(post)?.platform : undefined;
                      const className = `profile-link profile-finish-${finish}`;
                      const style: CSSProperties &
                        Record<"--button-height" | "--button-size", string> = {
                        borderRadius: borderRadiusFor(link.radius ?? document.theme.buttonStyle),
                        ...profileGlassStyle(glass),
                        backgroundColor: link.background,
                        color: link.foreground,
                        "--button-height": `${link.height}px`,
                        "--button-size": `${link.fontSize}px`,
                        borderColor: link.accent
                          ? `color-mix(in srgb, ${link.accent} 45%, transparent)`
                          : undefined,
                        textAlign: link.alignment ?? "center",
                      };
                      const content = (
                        <>
                          {finish === "glass" && (
                            <ProfileLinkGlass
                              key={style.borderRadius}
                              glass={glass}
                              background={link.background}
                              accent={link.accent}
                            />
                          )}
                          {link.icons && <LinkIcon url={post ?? block.data.url} />}
                          <span className="min-w-0 flex-1 py-0.5 [overflow-wrap:anywhere]">
                            <span className="profile-button-title block font-semibold tracking-[-.01em]">
                              {block.data.title || (preview ? "Add a link title" : "")}
                            </span>
                            {post !== undefined && (
                              <span className="mt-1 block text-[13px] font-medium leading-5 opacity-80">
                                {platform
                                  ? "Copy " + platform + " post link to unlock"
                                  : "Copy post link to unlock"}
                              </span>
                            )}
                            {block.data.description && (
                              <span className="mt-1 block whitespace-pre-wrap text-[13px] font-normal leading-5 opacity-70">
                                {block.data.description}
                              </span>
                            )}
                          </span>
                          {link.arrows && (
                            <span
                              className="profile-arrow-cell grid shrink-0 place-items-center"
                              aria-hidden="true"
                            >
                              <ArrowUpRight size={16} className="profile-link-arrow opacity-50" />
                            </span>
                          )}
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
                                className={className}
                                style={style}
                              >
                                {content}
                              </span>
                            ) : post ? (
                              <PostUnlockLink
                                key={post}
                                post={post}
                                username={profile.username}
                                title={block.data.title}
                                blockId={block.id}
                                trackClicks={profile.analyticsEnabled}
                                className={className}
                                style={style}
                              >
                                {content}
                              </PostUnlockLink>
                            ) : block.data.promoCode ? (
                              <PromoCodeLink
                                href={block.data.url}
                                title={block.data.title}
                                code={block.data.promoCode}
                                username={profile.username}
                                blockId={block.id}
                                trackClicks={profile.analyticsEnabled}
                                className={className}
                                style={style}
                              >
                                {content}
                              </PromoCodeLink>
                            ) : profile.analyticsEnabled ? (
                              <TrackedLink
                                username={profile.username}
                                blockId={block.id}
                                href={block.data.url}
                                target="_blank"
                                className={className}
                                style={style}
                              >
                                {content}
                              </TrackedLink>
                            ) : (
                              <a
                                href={block.data.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={className}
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
                                  block.style.alignment === "right" ? "min(65px, 25%)" : undefined,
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
    </ProfileScrollProvider>
  );
}
