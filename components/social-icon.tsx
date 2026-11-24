import { socialBrandPaths } from "@/components/social-brand-paths";
import { socialPlatformNames } from "@/lib/profile/social-platforms";
export { socialPlatformNames };

export function SocialIcon({ platform, label }: { platform: string; label?: string }) {
  // Older imports may store a platform as a custom website with its name as the label.
  const legacyLabel = label?.trim().toLowerCase();
  const legacyPlatform =
    legacyLabel &&
    Object.entries(socialPlatformNames).find(
      ([key, name]) => key !== "other" && name.toLowerCase() === legacyLabel,
    )?.[0];
  const icon = platform === "other" && legacyPlatform ? legacyPlatform : platform;
  const path = socialBrandPaths[icon];

  return (
    <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true">
      {path ? (
        <path fill="currentColor" d={path} />
      ) : (
        <g
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3a18 18 0 0 1 0 18 18 18 0 0 1 0-18" />
        </g>
      )}
    </svg>
  );
}
