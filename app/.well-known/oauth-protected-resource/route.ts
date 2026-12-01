import {
  protectedResourceMetadata,
  resourceMetadataPreflight,
} from "@/lib/server/agents/resource-metadata";

export const GET = protectedResourceMetadata;
export const OPTIONS = resourceMetadataPreflight;
