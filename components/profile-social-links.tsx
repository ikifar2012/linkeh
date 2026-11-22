import type { CSSProperties } from "react";
import { borderRadiusFor } from "@/lib/profile/theme";
import type { ProfileBlock } from "@/lib/profile/schema";
import { SocialIcon, socialPlatformNames } from "@/components/social-icon";
import { TrackedLink } from "@/components/public-profile-analytics";

type SocialBlock = Extract<ProfileBlock, { type: "socials" }>;

export function ProfileSocialLinks({
  blocks,
  username,
  analyticsEnabled,
  preview,
}: {
  blocks: SocialBlock[];
  username: string;
  analyticsEnabled: boolean;
  preview: boolean;
}) {
  const visible = blocks.filter(
    (block) => block.enabled && block.data.items.some((item) => item.url),
  );
  if (!visible.length) return null;
  return (
    <div className="mb-7 space-y-3">
      {visible.map((block, blockIndex) => {
        const style: CSSProperties = {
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
                const icon = <SocialIcon platform={item.platform} />;
                return preview ? (
                  <span
                    key={index}
                    className={className}
                    style={style}
                    aria-label={label}
                    title={label}
                  >
                    {icon}
                  </span>
                ) : analyticsEnabled ? (
                  <TrackedLink
                    key={index}
                    username={username}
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
                    key={index}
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
              })}
          </nav>
        );
      })}
    </div>
  );
}
