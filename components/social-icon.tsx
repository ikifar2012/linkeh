export const socialPlatformNames: Record<string, string> = {
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
  twitter: "Twitter",
  x: "X",
  facebook: "Facebook",
  linkedin: "LinkedIn",
  github: "GitHub",
  twitch: "Twitch",
  spotify: "Spotify",
  other: "Website",
};

export function SocialIcon({ platform }: { platform: string }) {
  const paths: Record<string, React.ReactNode> = {
    instagram: (
      <>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r=".8" fill="currentColor" stroke="none" />
      </>
    ),
    youtube: (
      <>
        <rect x="2" y="5" width="20" height="14" rx="4" />
        <path d="m10 9 5 3-5 3Z" fill="currentColor" stroke="none" />
      </>
    ),
    x: <path d="m4 3 16 18M20 3 4 21M4 3h5l11 18h-5Z" />,
    twitter: (
      <path d="M22 5a8 8 0 0 1-2 1 4 4 0 0 0-7 3v1A11 11 0 0 1 3 5s-4 9 5 13a12 12 0 0 1-7 2c9 5 20 0 20-12V7Z" />
    ),
    facebook: <path d="M14 22V13h3l.5-4H14V7c0-1 .5-2 2-2h2V1h-3c-4 0-6 2-6 6v2H6v4h3v9" />,
    linkedin: (
      <>
        <path d="M4 9v12M10 21V9h4v2c2-4 7-2 7 2v8M14 12v9" />
        <circle cx="4" cy="4" r="1.5" fill="currentColor" stroke="none" />
      </>
    ),
    github: (
      <>
        <path d="M9 21v-3c-4 1-4-2-6-3M15 21v-4c0-1-.5-2-1-2 5-.5 7-3 7-6 0-2-1-3-2-4 0-1 0-2-.5-3-2 0-3 1-4 2a13 13 0 0 0-5 0C8 3 7 2 5 2c-.5 1-.5 2-.5 3C3 6 3 7 3 9c0 3 2 5.5 7 6-.5 0-1 1-1 2" />
      </>
    ),
    tiktok: (
      <>
        <path d="M14 3v13a4 4 0 1 1-4-4M14 3c0 4 3 6 6 6" />
      </>
    ),
    twitch: (
      <>
        <path d="M4 3h17v12l-5 5h-4l-3 3v-3H4Z" />
        <path d="M10 7v6M16 7v6" />
      </>
    ),
    spotify: (
      <>
        <circle cx="12" cy="12" r="10" />
        <path d="M6 9c4-2 8-2 12 0M7 12c3-1.5 7-1.5 10 0M8 15c3-1 5-1 8 0" />
      </>
    ),
  };
  return (
    <svg
      viewBox="0 0 24 24"
      width="21"
      height="21"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[platform] ?? (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3a18 18 0 0 1 0 18 18 18 0 0 1 0-18" />
        </>
      )}
    </svg>
  );
}
