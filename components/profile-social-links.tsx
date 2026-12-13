import { editTarget, type EditProfileItem } from "./profile-edit-target";
import type { CSSProperties } from "react";
import { borderRadiusFor, profileGlassStyle, resolveGlassSettings } from "@/lib/profile/theme";
import type { ProfileBlock, ProfileDocument } from "@/lib/profile/schema";
import { SocialIcon, socialPlatformNames } from "@/components/social-icon";
import { TrackedLink } from "@/components/public-profile-analytics";
import { MotionProfileItem } from "@/components/motion-profile-link";

type SocialBlock = Extract<ProfileBlock, { type: "socials" }>;

export function ProfileSocialLinks({
  blocks,
  username,
  analyticsEnabled,
  preview,
  theme,
  onEdit,
}: {
  blocks: SocialBlock[];
  username: string;
  analyticsEnabled: boolean;
  preview: boolean;
  theme: ProfileDocument["theme"];
  onEdit?: EditProfileItem;
}) {
  const visible = blocks.filter(
    (block) => block.enabled && block.data.items.some((item) => item.url),
  );
  if (!visible.length) return null;
  let itemIndex = 0;
  return (
    <div className="mb-7 space-y-3">
      {visible.map((block, blockIndex) => {
        const glass = resolveGlassSettings(theme, block.style.glass);
        const style: CSSProperties = {
          ...profileGlassStyle(glass),
          backgroundColor: block.style.background,
          color: block.style.foreground,
          borderColor: block.style.accent,
          borderRadius: block.style.radius ? borderRadiusFor(block.style.radius) : undefined,
        };
        return (
          <nav
            key={block.id}
            aria-label={
              visible.length > 1 ? `Social profiles ${blockIndex + 1}` : "Social profiles"
            }
            className="flex flex-wrap gap-2.5"
            style={{
              justifyContent:
                block.style.alignment === "left"
                  ? "flex-start"
                  : block.style.alignment === "right"
                    ? "flex-end"
                    : "center",
            }}
          >
            {block.data.items
              .filter((item) => item.url)
              .map((item, index) => {
                const label = item.label || socialPlatformNames[item.platform];
                const className =
                  "profile-social public-profile-social inline-flex size-11 items-center justify-center rounded-full";
                const icon = <SocialIcon platform={item.platform} label={item.label} />;
                const delay = 520 + itemIndex++ * 100;
                const content = preview ? (
                  <span
                    className={className}
                    style={style}
                    aria-label={label}
                    {...editTarget(
                      onEdit,
                      label,
                      block.id,
                      `items.${block.data.items.indexOf(item)}.url`,
                    )}
                    title={label}
                  >
                    {icon}
                  </span>
                ) : analyticsEnabled ? (
                  <TrackedLink
                    username={username}
                    socialTarget={{ platform: item.platform, url: item.url }}
                    blockId={block.id}
                    href={item.url}
                    target="_blank"
                    className={className}
                    style={style}
                    ariaLabel={label}
                  >
                    {icon}
                  </TrackedLink>
                ) : (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={className}
                    style={style}
                    aria-label={label}
                    title={label}
                  >
                    {icon}
                  </a>
                );
                return (
                  <MotionProfileItem key={index} delay={delay}>
                    {content}
                  </MotionProfileItem>
                );
              })}
          </nav>
        );
      })}
    </div>
  );
}
