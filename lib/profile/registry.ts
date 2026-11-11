import type { ProfileBlockType } from "./schema";

/** UI-neutral metadata shared by the dashboard editor and public renderer. */
export const blockRegistry: Record<ProfileBlockType, { label: string; description: string }> = {
  link: { label: "Link", description: "A button that opens a website." },
  heading: { label: "Heading", description: "A short title to organize your page." },
  text: { label: "Text", description: "A paragraph of supporting text." },
  socials: { label: "Social links", description: "A collection of social profiles." },
  image: { label: "Image", description: "An image with optional caption and link." },
};

export const supportedFutureBlockTypes = [
  "video",
  "music",
  "embed",
  "countdown",
  "product",
  "widget",
] as const;
