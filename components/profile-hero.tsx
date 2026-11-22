import type { ProfileDocument } from "@/lib/profile/schema";
import { MotionProfileItem } from "@/components/motion-profile-link";

/** Shared by the public page and editor previews. */
export function ProfileHero({
  profile,
  theme,
  compact = false,
  preview = false,
}: {
  profile: ProfileDocument["profile"];
  theme: ProfileDocument["theme"];
  compact?: boolean;
  preview?: boolean;
}) {
  const Heading = compact || preview ? "p" : "h1";
  return (
    <header
      data-image={Boolean(profile.avatar)}
      data-compact={compact || undefined}
      className="profile-hero relative isolate mx-auto flex w-[calc(100%_-_2rem)] max-w-2xl flex-col justify-end overflow-hidden rounded-t-[2rem]"
    >
      {profile.avatar && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 overflow-hidden [mask-image:linear-gradient(to_bottom,black_35%,rgba(0,0,0,0.8)_55%,transparent_100%)]"
        >
          <img
            src={profile.avatar}
            alt=""
            className="profile-hero-image-soft absolute inset-0 size-full object-cover object-[center_20%]"
          />
          <img
            src={profile.avatar}
            alt=""
            fetchPriority={compact ? undefined : "high"}
            className="profile-hero-image-sharp absolute inset-0 size-full object-cover object-[center_20%]"
          />
          <div className="absolute inset-0 backdrop-blur-[3px] [mask-image:linear-gradient(to_bottom,transparent_42%,black_78%)]" />
          <div className="absolute inset-0 backdrop-blur-[12px] [mask-image:linear-gradient(to_bottom,transparent_58%,black_92%)]" />
          <div className="absolute inset-0 backdrop-blur-[24px] [mask-image:linear-gradient(to_bottom,transparent_72%,black_100%)]" />
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(to bottom, transparent 22%, color-mix(in srgb, ${theme.background} 50%, transparent) 58%, ${theme.background} 94%)`,
            }}
          />
        </div>
      )}
      <div
        style={{
          textShadow: `0 2px 12px color-mix(in srgb, ${theme.background} 80%, transparent)`,
        }}
        className="profile-hero-copy relative mx-auto w-full max-w-xl text-center [overflow-wrap:anywhere]"
      >
        <MotionProfileItem delay={0.3}>
          <Heading className="profile-hero-name font-bold leading-[1.12] tracking-[-.04em]">
            {profile.displayName || (compact || preview ? "Your name" : "")}
          </Heading>
        </MotionProfileItem>
        {profile.bio && (
          <MotionProfileItem delay={0.42}>
            <p className="profile-hero-bio mx-auto mt-4 max-w-md whitespace-pre-wrap font-medium leading-[1.7]">
              {profile.bio}
            </p>
          </MotionProfileItem>
        )}
      </div>
    </header>
  );
}
