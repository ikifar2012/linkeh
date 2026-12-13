import { editTarget, type EditProfileItem } from "./profile-edit-target";
import type { ProfileDocument } from "@/lib/profile/schema";
import { MotionProfileItem } from "@/components/motion-profile-link";
import { ProfileScrollFrost } from "@/components/profile-scroll";

/** Shared by the public page and editor previews. */
export function ProfileHero({
  profile,
  theme,
  onEdit,
  compact = false,
  preview = false,
}: {
  profile: ProfileDocument["profile"];
  theme: ProfileDocument["theme"];
  onEdit?: EditProfileItem;
  compact?: boolean;
  preview?: boolean;
}) {
  const Heading = compact || preview ? "p" : "h1";
  const imagePosition = `${profile.avatarPosition?.x ?? 50}% ${profile.avatarPosition?.y ?? 20}%`;
  return (
    <header
      {...editTarget(onEdit, "profile details")}
      data-image={Boolean(profile.avatar)}
      data-compact={compact || undefined}
      className="profile-hero relative isolate mx-auto flex w-[calc(100%_-_2rem)] max-w-2xl flex-col justify-end overflow-hidden rounded-t-[2rem]"
    >
      {profile.avatar && (
        <div
          aria-hidden="true"
          className="profile-hero-art pointer-events-none absolute inset-x-0 top-0 -z-10 overflow-hidden [mask-image:linear-gradient(to_bottom,black_60%,rgba(0,0,0,0.8)_78%,transparent_100%)]"
        >
          <div className="profile-hero-image-frame absolute inset-0">
            <img
              src={profile.avatar}
              alt=""
              fetchPriority={compact ? undefined : "high"}
              className="absolute inset-0 size-full object-cover object-[center_20%]"
              style={{
                objectPosition: imagePosition,
                scale: profile.avatarZoom ?? 1,
                transformOrigin: imagePosition,
              }}
            />
            <div className="profile-hero-edge-blur profile-hero-edge-blur-soft absolute inset-0" />
            <div className="profile-hero-edge-blur profile-hero-edge-blur-strong absolute inset-0" />
            <div className="absolute inset-0 backdrop-blur-[3px] [mask-image:linear-gradient(to_bottom,transparent_62%,black_88%)]" />
            <div className="absolute inset-0 backdrop-blur-[12px] [mask-image:linear-gradient(to_bottom,transparent_76%,black_100%)]" />
            <div
              className="absolute inset-0"
              style={{
                background: `linear-gradient(to bottom, transparent 55%, color-mix(in srgb, ${theme.background} 50%, transparent) 80%, ${theme.background} 100%)`,
              }}
            />
            {!compact && <ProfileScrollFrost />}
          </div>
        </div>
      )}
      <div
        style={{
          textShadow: `0 2px 12px color-mix(in srgb, ${theme.background} 80%, transparent)`,
        }}
        className="profile-hero-copy relative mx-auto w-full max-w-xl text-center [overflow-wrap:anywhere]"
      >
        <MotionProfileItem delay={100}>
          <Heading className="profile-hero-name font-bold leading-[1.12] tracking-[-.04em]">
            {profile.displayName || (compact || preview ? "Your name" : "")}
          </Heading>
        </MotionProfileItem>
        {profile.bio && (
          <MotionProfileItem delay={320}>
            <p className="profile-hero-bio mx-auto mt-4 max-w-md whitespace-pre-wrap font-medium leading-[1.7]">
              {profile.bio}
            </p>
          </MotionProfileItem>
        )}
      </div>
    </header>
  );
}
