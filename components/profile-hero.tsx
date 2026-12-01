import type { ProfileDocument } from "@/lib/profile/schema";
import { MotionProfileItem } from "@/components/motion-profile-link";

export function ProfileHero({
  profile,
  compact = false,
  preview = false,
}: {
  profile: ProfileDocument["profile"];
  theme: ProfileDocument["theme"];
  compact?: boolean;
  preview?: boolean;
}) {
  const Heading = compact || preview ? "p" : "h1";
  const imagePosition = `${profile.avatarPosition?.x ?? 50}% ${profile.avatarPosition?.y ?? 20}%`;
  return (
    <header className="profile-identity" data-compact={compact || undefined}>
      {profile.avatar && (
        <div className="profile-portrait" aria-hidden="true">
          <img
            src={profile.avatar}
            alt=""
            fetchPriority={compact ? undefined : "high"}
            style={{
              objectPosition: imagePosition,
              scale: profile.avatarZoom ?? 1,
              transformOrigin: imagePosition,
            }}
          />
        </div>
      )}
      <MotionProfileItem delay={100}>
        <Heading className="profile-identity-name">
          {profile.displayName || (compact || preview ? "Your name" : "")}
        </Heading>
      </MotionProfileItem>
      {profile.bio && (
        <MotionProfileItem delay={320}>
          <p className="profile-identity-bio">{profile.bio}</p>
        </MotionProfileItem>
      )}
    </header>
  );
}
