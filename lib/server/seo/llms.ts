export type LlmsResource = { title: string; url: string; description: string };

export function createLlmsText({
  title,
  summary,
  origin,
  guidance,
  resources,
}: {
  title: string;
  summary: string;
  origin: string;
  guidance: string[];
  resources: LlmsResource[];
}) {
  const base = origin.endsWith("/") ? origin : `${origin}/`;
  return [
    `# ${title}`,
    "",
    `> ${summary}`,
    "",
    `Base URL: ${base}`,
    "",
    "## When to use this site",
    "",
    ...guidance.map((item) => `- ${item}`),
    "",
    "## Public resources",
    "",
    ...resources.map(
      (resource) => `- [${resource.title}](${resource.url}): ${resource.description}`,
    ),
    "",
  ].join("\n");
}
