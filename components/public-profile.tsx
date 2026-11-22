import type { CSSProperties } from "react";
import ArrowUpRight from "lucide-react/icons/arrow-up-right";
import { borderRadiusFor, fontFamilyFor, hasLightBackground } from "@/lib/profile/theme";
import { LinkIcon } from "@/components/link-icon";
import { ProfileHero } from "@/components/profile-hero";
import { ProfileSocialLinks } from "@/components/profile-social-links";
import { ProfileScrollBar, ProfileScrollFrost } from "@/components/profile-scroll";
import {
  MotionProfileItem,
  MotionProfileLink,
  MotionProfilePage,
} from "@/components/motion-profile-link";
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
  const light = hasLightBackground(document.theme.background);
  const Container = preview ? "div" : "main";
  return (
    <MotionProfilePage>
      <Container
        className={`public-profile profile-glass relative isolate ${preview ? "min-h-[500px]" : "min-h-screen"}`}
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
        {!preview && profile.analyticsEnabled && <ViewTracker username={profile.username} />}
        {document.profile.avatar && (
          <div
            aria-hidden="true"
            className={`pointer-events-none inset-0 -z-10 overflow-hidden ${preview ? "absolute" : "fixed"}`}
          >
            <img
              src={document.profile.avatar!}
              alt=""
              className="absolute inset-0 size-full scale-110 object-cover blur-[56px] saturate-150 sm:opacity-25 sm:blur-[160px]"
            />
            <div
              className="absolute inset-0"
              style={{
                background: `linear-gradient(to bottom, color-mix(in srgb, ${document.theme.background} ${light ? 76 : 36}%, transparent), color-mix(in srgb, ${document.theme.background} ${light ? 88 : 54}%, transparent)), color-mix(in srgb, ${document.theme.accent} ${light ? 2 : 8}%, transparent)`,
              }}
            />
            <ProfileScrollFrost />
          </div>
        )}
        <div className="profile-viewport">
          <div className="profile-body" data-image={Boolean(document.profile.avatar)}>
            <ProfileScrollBar profile={document.profile} />
            <ProfileHero profile={document.profile} theme={document.theme} preview={preview} />
            <div className="profile-content relative mx-auto w-full max-w-xl">
              {document.blocks.some(
                (block) =>
                  block.type === "socials" &&
                  block.enabled &&
                  block.data.items.some((item) => item.url),
              ) && (
                <MotionProfileItem delay={0.55}>
                  <ProfileSocialLinks
                    blocks={document.blocks.filter((block) => block.type === "socials")}
                    username={profile.username}
                    analyticsEnabled={profile.analyticsEnabled}
                    preview={preview}
                  />
                </MotionProfileItem>
              )}
              <div className="space-y-3.5 text-center">
                {document.blocks
                  .filter((block) => block.enabled && block.type !== "socials")
                  .map((block, index) => {
                    if (block.type === "link") {
                      const style: CSSProperties = {
                        borderRadius: borderRadiusFor(
                          block.style.radius ?? document.theme.buttonStyle,
                        ),
                        backgroundColor: block.style.background,
                        color: block.style.foreground ?? document.theme.foreground,
                        borderColor: block.style.accent
                          ? `color-mix(in srgb, ${block.style.accent} 45%, transparent)`
                          : undefined,
                        textAlign: block.style.alignment ?? "center",
                      };
                      const content = (
                        <>
                          <LinkIcon url={block.data.url} />
                          <span className="min-w-0 flex-1 py-0.5 [overflow-wrap:anywhere]">
                            <span className="block text-base font-semibold tracking-[-.02em]">
                              {block.data.title || (preview ? "Add a link title" : "")}
                            </span>
                            {block.data.description && (
                              <span className="mt-1 block whitespace-pre-wrap text-[13px] font-medium leading-5 opacity-85">
                                {block.data.description}
                              </span>
                            )}
                          </span>
                          <ArrowUpRight
                            size={17}
                            aria-hidden="true"
                            className="profile-link-arrow shrink-0 opacity-50"
                          />
                        </>
                      );
                      return (
                        <MotionProfileLink key={block.id} delay={0.63 + Math.min(index, 8) * 0.055}>
                          {preview ? (
                            <span className="profile-link" style={style}>
                              {content}
                            </span>
                          ) : profile.analyticsEnabled ? (
                            <TrackedLink
                              username={profile.username}
                              blockId={block.id}
                              href={block.data.url}
                              className="profile-link"
                              style={style}
                            >
                              {content}
                            </TrackedLink>
                          ) : (
                            <a href={block.data.url} className="profile-link" style={style}>
                              {content}
                            </a>
                          )}
                        </MotionProfileLink>
                      );
                    }
                    if (block.type === "heading") {
                      const Heading = block.data.level === 3 ? "h3" : "h2";
                      return (
                        <Heading
                          key={block.id}
                          className={`px-2 pt-5 pb-1 font-semibold tracking-tight [overflow-wrap:anywhere] ${block.data.level === 3 ? "text-base leading-6" : "text-xl leading-7"}`}
                          style={{
                            backgroundColor: block.style.background,
                            color: block.style.foreground,
                            borderRadius: borderRadiusFor(block.style.radius),
                            textAlign: block.style.alignment ?? "center",
                          }}
                        >
                          {block.data.text}
                        </Heading>
                      );
                    }
                    if (block.type === "text")
                      return (
                        <p
                          key={block.id}
                          className="whitespace-pre-wrap px-1 py-2 text-[15px] font-medium leading-7 opacity-90 [overflow-wrap:anywhere]"
                          style={{
                            backgroundColor: block.style.background,
                            color: block.style.foreground,
                            borderRadius: borderRadiusFor(block.style.radius),
                            textAlign: block.style.alignment ?? "center",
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
                    return null;
                  })}
              </div>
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
            </div>
          </div>
        </div>
      </Container>
    </MotionProfilePage>
  );
}
