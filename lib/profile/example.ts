import { z } from "zod";
import { profileDocumentV1Schema, type ProfileDocument } from "./schema";

export const profileExample = {
  schemaVersion: 1,
  profile: {
    displayName: "Alex Chen",
    bio: "Designer and photographer",
    avatar: "https://example.com/avatar.jpg",
    avatarPosition: { x: 50, y: 20 },
    avatarZoom: 1,
    favicon: "https://example.com/favicon.png",
  },
  theme: {
    background: "#FFFFFF",
    foreground: "#111111",
    accent: "#2563EB",
    font: "system",
    buttonStyle: "rounded",
  },
  blocks: [
    {
      id: "socials_1",
      type: "socials",
      enabled: true,
      style: {},
      data: {
        items: [{ platform: "instagram", url: "https://instagram.com/example", label: "Photos" }],
      },
    },
    {
      id: "heading_1",
      type: "heading",
      enabled: true,
      style: {},
      data: { text: "My work", level: 2 },
    },
    {
      id: "link_1",
      type: "link",
      enabled: true,
      style: { radius: "large", alignment: "center" },
      data: {
        title: "Portfolio",
        url: "https://example.com",
        description: "Selected projects",
      },
    },
    {
      id: "text_1",
      type: "text",
      enabled: true,
      style: {},
      data: { text: "Thanks for visiting." },
    },
    {
      id: "image_1",
      type: "image",
      enabled: true,
      style: {},
      data: {
        src: "https://example.com/photo.jpg",
        alt: "A mountain landscape",
        caption: "Recent work",
        href: "https://example.com/photos",
      },
    },
  ],
} satisfies ProfileDocument;

const schema = z.toJSONSchema(profileDocumentV1Schema, { io: "input" });

export const profileGenerationPrompt = `Create a Linkeh profile as a JSON file using my details. Ask me for the content and links you need. Return only the profile document in the file, not the schema or this prompt.

Follow the JSON Schema and example below. The example contains placeholder data, not my profile; replace or omit it. Block IDs must be unique. Required text must not be blank after trimming. Links must be full HTTP or HTTPS URLs without embedded credentials. External image URLs must use HTTPS; existing Linkeh media paths are also allowed. Keep the document under 900,000 UTF-8 bytes.

JSON Schema:
${JSON.stringify(schema, null, 2)}

Example profile:
${JSON.stringify(profileExample, null, 2)}`;
