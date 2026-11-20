import type { ProfileDocument } from "@/lib/profile/schema";

/** Shared by the public page and editor previews. */
export function ProfileHero({
  profile,
  theme,
  compact = false,
}: {
  profile: ProfileDocument["profile"];
  theme: ProfileDocument["theme"];
  compact?: boolean;
}) {
  return (
    <header
      className={`relative isolate flex flex-col justify-end overflow-hidden ${compact ? "min-h-[250px]" : "min-h-[clamp(380px,54svh,680px)]"}`}
    >
      {profile.avatar ? (
        <img
          src={profile.avatar}
          alt=""
          fetchPriority={compact ? undefined : "high"}
          className={`absolute inset-0 size-full object-cover object-center ${compact ? "" : "md:object-contain"}`}
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background: `radial-gradient(ellipse at 50% 28%, ${theme.accent}55, transparent 58%), ${theme.background}`,
          }}
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[72%] backdrop-blur-[2px] [mask-image:linear-gradient(to_bottom,transparent_8%,black_75%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[54%] backdrop-blur-md [mask-image:linear-gradient(to_bottom,transparent_4%,black_78%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%] backdrop-blur-xl [mask-image:linear-gradient(to_bottom,transparent,black_75%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: `linear-gradient(to bottom, transparent 36%, color-mix(in srgb, ${theme.background} 16%, transparent) 62%, ${theme.background} 100%)`,
        }}
      />
      <div
        className={`relative w-full px-5 pt-24 text-center [overflow-wrap:anywhere] ${compact ? "pb-5" : "pb-8"}`}
        style={{
          background: `linear-gradient(to bottom, transparent, ${theme.background} 85px)`,
        }}
      >
        <div className="mx-auto max-w-md">
          {compact ? (
            <p className="text-xl font-semibold tracking-tight">
              {profile.displayName || "Your name"}
            </p>
          ) : (
            <h1 className="text-3xl font-semibold tracking-tight">{profile.displayName}</h1>
          )}
          {profile.bio && (
            <p className={`mt-2 whitespace-pre-wrap opacity-80 ${compact ? "text-xs" : "text-sm"}`}>
              {profile.bio}
            </p>
          )}
        </div>
      </div>
    </header>
  );
}
