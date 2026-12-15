import { postPath, socialPost } from "./social-post";
import { z } from "zod";
import { webLinkSchema } from "./url";
import { socialPlatformForLink } from "./link-icons";
import { SOCIAL_PLATFORMS } from "./social-platforms";

// Draft and published JSON share one D1 row. Leave room below D1's 2 MB row limit.
export const MAX_PROFILE_BYTES = 900_000;
export const PROFILE_SIZE_ERROR =
  "This page is too large to save. Shorten or remove some content and try again.";

/** Portable, versioned content format. This module has no React or storage dependencies. */
const safeUrl = webLinkSchema;
const safeImageRef = z
  .string()
  .trim()
  .min(1)
  .max(2048)
  .refine((value) => {
    if (/^\/api\/media\/profiles\/[0-9a-f-]{36}\.(?:jpg|png|webp|avif|gif)$/i.test(value))
      return true;
    try {
      return new URL(value).protocol === "https:";
    } catch {
      return false;
    }
  }, "Use an HTTPS image URL or a Linkeh media path");

const glassSettings = z
  .object({
    tint: z.number().min(0).max(1),
    blur: z.number().min(0).max(10),
    refraction: z.number().min(0).max(1),
    swell: z.boolean(),
    tintColor: z
      .string()
      .regex(/^#[\da-fA-F]{6}$/)
      .optional(),
    light: z.number().min(0).max(2).optional(),
    rim: z.number().min(0).max(2).optional(),
    reflection: z.number().min(0).max(2).optional(),
    saturation: z.number().min(0).max(2).optional(),
    shadow: z.number().min(0).max(2).optional(),
  })
  .strict();

const buttonFinish = z.enum(["glass", "solid", "soft", "outline", "raised"]);
const buttonColor = z.string().regex(/^#[0-9a-f]{6}$/i);
const buttonLayout = z
  .object({
    background: buttonColor.optional(),
    foreground: buttonColor.optional(),
    accent: buttonColor.optional(),
    alignment: z.enum(["left", "center", "right"]).optional(),
    finish: buttonFinish.optional(),
    width: z.number().int().min(360).max(800).optional(),
    height: z.number().int().min(48).max(96).optional(),
    gap: z.number().int().min(6).max(32).optional(),
    fontSize: z.number().int().min(14).max(22).optional(),
    icons: z.boolean().optional(),
    arrows: z.boolean().optional(),
  })
  .strict();

const linkStyle = z
  .object({
    ...buttonLayout.pick({ height: true, fontSize: true, icons: true, arrows: true }).shape,
    background: z.string().max(32).optional(),
    foreground: z.string().max(32).optional(),
    accent: z.string().max(32).optional(),
    radius: z.enum(["none", "small", "medium", "large", "pill"]).optional(),
    alignment: z.enum(["left", "center", "right"]).optional(),
    finish: buttonFinish.optional(),
    glass: glassSettings.optional(),
  })
  .strict();

const blockBase = {
  id: z
    .string()
    .min(1)
    .max(80)
    .regex(/^[a-zA-Z0-9_-]+$/),
  enabled: z.boolean().default(true),
  style: linkStyle.default({}),
};

export const unlockPostSchema = safeUrl
  .refine((url) => Boolean(socialPost(url)), "Use the full URL of an X, Instagram or TikTok post.")
  .transform((value) => postPath(value) ?? value);
export const promoCodeSchema = z.string().trim().min(1).max(100);

const linkBlock = z
  .object({
    ...blockBase,
    type: z.literal("link"),
    data: z
      .object({
        title: z.string().trim().min(1).max(120),
        url: safeUrl,
        description: z.string().max(240).optional(),
        unlockPost: unlockPostSchema.optional(),
        promoCode: promoCodeSchema.optional(),
        groupId: z.string().min(1).max(80).optional(),
      })
      .strict(),
  })
  .strict();

const headingBlock = z
  .object({
    ...blockBase,
    type: z.literal("heading"),
    data: z
      .object({
        text: z.string().trim().min(1).max(120),
        level: z.union([z.literal(2), z.literal(3)]).default(2),
        groupId: z.string().min(1).max(80).optional(),
      })
      .strict(),
  })
  .strict();

const textBlock = z
  .object({
    ...blockBase,
    type: z.literal("text"),
    data: z.object({ text: z.string().trim().min(1).max(2000) }).strict(),
  })
  .strict();

const socialItem = z
  .object({
    platform: z.enum(SOCIAL_PLATFORMS),
    url: safeUrl,
    label: z.string().trim().max(40).optional(),
  })
  .strict();

const socialsBlock = z
  .object({
    ...blockBase,
    type: z.literal("socials"),
    data: z.object({ items: z.array(socialItem).min(1).max(20) }).strict(),
  })
  .strict();

const imageBlock = z
  .object({
    ...blockBase,
    type: z.literal("image"),
    data: z
      .object({
        src: safeImageRef,
        alt: z.string().max(240),
        caption: z.string().max(240).optional(),
        href: safeUrl.optional(),
      })
      .strict(),
  })
  .strict();

export const profileBlockSchema = z.discriminatedUnion("type", [
  linkBlock,
  headingBlock,
  textBlock,
  socialsBlock,
  imageBlock,
]);

const color = z.string().regex(/^#[\da-fA-F]{6}$/);
export const profileDocumentV1Schema = z
  .object({
    schemaVersion: z.literal(1),
    profile: z
      .object({
        displayName: z.string().trim().min(1).max(80),
        bio: z.string().max(500).default(""),
        avatar: safeImageRef.nullable().default(null),
        avatarPosition: z
          .object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100) })
          .strict()
          .optional(),
        avatarZoom: z.number().min(1).max(3).optional(),
        favicon: safeImageRef.nullable().optional(),
      })
      .strict(),
    theme: z
      .object({
        background: color.default("#FFFFFF"),
        foreground: color.default("#111111"),
        accent: color.default("#2563EB"),
        font: z
          .enum([
            "system",
            "serif",
            "mono",
            "inter",
            "dm-sans",
            "space-grotesk",
            "lora",
            "playfair-display",
          ])
          .or(z.string().regex(/^google:[\p{L}\p{N} .-]{1,100}$/u))
          .default("system"),
        buttons: buttonLayout.optional(),
        buttonStyle: z.enum(["square", "rounded", "pill"]).default("rounded"),
        glass: glassSettings.optional(),
        ambient: z
          .object({
            opacity: z.number().min(0).max(1).optional(),
            blur: z.number().min(0).max(200).optional(),
            tint: z.number().min(0).max(1).optional(),
            color: color.optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .default({
        background: "#FFFFFF",
        foreground: "#111111",
        accent: "#2563EB",
        font: "system",
        buttonStyle: "rounded",
      }),
    mainLinkStyle: linkStyle.optional(),
    linkGroups: z
      .array(
        z
          .object({
            id: z.string().min(1).max(80),
            name: z.string().trim().min(1).max(40),
            style: linkStyle.optional(),
          })
          .strict(),
      )
      .max(12)
      .optional(),
    blocks: z.array(profileBlockSchema),
  })
  .strict()
  .superRefine((doc, context) => {
    const groupIds = new Set<string>();
    for (const [index, group] of (doc.linkGroups ?? []).entries()) {
      if (groupIds.has(group.id))
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["linkGroups", index, "id"],
          message: "Group IDs must be unique",
        });
      groupIds.add(group.id);
    }
    const ids = new Set<string>();
    for (const [index, block] of doc.blocks.entries()) {
      if (block.type === "link" && block.data.unlockPost && block.data.promoCode)
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["blocks", index, "data", "unlockPost"],
          message: "Choose either a post or a promo code.",
        });
      if (ids.has(block.id))
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["blocks", index, "id"],
          message: "Block IDs must be unique",
        });
      ids.add(block.id);
      if (
        (block.type === "link" || block.type === "heading") &&
        block.data.groupId &&
        !groupIds.has(block.data.groupId)
      )
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["blocks", index, "data", "groupId"],
          message: "Link group does not exist",
        });
    }
  });

export type ProfileBlock = z.infer<typeof profileBlockSchema>;
export type ProfileDocument = z.infer<typeof profileDocumentV1Schema>;
export type ProfileBlockType = ProfileBlock["type"];

// Older v1 readers reject the whole document for an unknown platform. Keep the
// stored representation compatible while the editor and API use the named icon.
export function serializeProfileDocument(document: ProfileDocument): string {
  const blocks = document.blocks.map((block) => {
    if (block.type !== "socials") return block;
    const items = block.data.items.map((item) => {
      if (item.platform !== "letterboxd") return item;
      return { ...item, platform: "other", label: item.label || "Letterboxd" };
    });
    return { ...block, data: { items } };
  });
  return JSON.stringify({ ...document, blocks });
}

/** Storage limits apply on writes; older valid documents must remain readable. */
export function profileExceedsWriteLimit(document: ProfileDocument): boolean {
  return (
    new TextEncoder().encode(serializeProfileDocument(document)).byteLength > MAX_PROFILE_BYTES
  );
}

/** Upgrade older documents here before validating them against the current schema. */
const migrations: Record<number, (document: Record<string, unknown>) => Record<string, unknown>> =
  {};

export function migrateProfileDocument(input: unknown): ProfileDocument {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new Error("Profile document must be an object");
  let document = input as Record<string, unknown>;
  let version = typeof document.schemaVersion === "number" ? document.schemaVersion : 0;
  if (!Number.isSafeInteger(version) || version > 1 || version < 0)
    throw new Error(`Unsupported profile schema version: ${version}`);
  while (version < 1) {
    const migrate = migrations[version];
    if (!migrate) throw new Error(`No migration exists for profile schema version ${version}`);
    document = migrate(document);
    const nextVersion = typeof document.schemaVersion === "number" ? document.schemaVersion : NaN;
    if (!Number.isSafeInteger(nextVersion) || nextVersion <= version || nextVersion > 1)
      throw new Error(`Invalid profile migration from schema version ${version}`);
    version = nextVersion;
  }
  const parsed = profileDocumentV1Schema.parse(document);
  // Zod returns a new object, so normalization leaves the caller's input intact.
  for (const block of parsed.blocks) {
    if (block.type !== "socials") continue;
    for (const item of block.data.items) {
      if (item.platform !== "other") continue;
      if (item.label === "Letterboxd" || socialPlatformForLink(item.url) === "letterboxd") {
        item.platform = "letterboxd";
        if (item.label === "Letterboxd") delete item.label;
      }
    }
  }
  return parsed;
}

export function safeMigrateProfileDocument(
  input: unknown,
): { success: true; data: ProfileDocument } | { success: false; error: string } {
  try {
    return { success: true, data: migrateProfileDocument(input) };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof z.ZodError
          ? error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")
          : error instanceof Error
            ? error.message
            : "Invalid profile document.",
    };
  }
}

export const defaultProfileDocument: ProfileDocument = profileDocumentV1Schema.parse({
  schemaVersion: 1,
  profile: { displayName: "Your name", bio: "", avatar: null },
  theme: {
    background: "#000000",
    foreground: "#F5F5F7",
    accent: "#F5F5F7",
    font: "system",
    buttonStyle: "rounded",
  },
  blocks: [],
});
