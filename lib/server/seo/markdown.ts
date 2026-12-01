import { parseDocument } from "htmlparser2";

type HtmlNode = {
  type: string;
  name?: string;
  data?: string;
  attribs?: Record<string, string>;
  children?: HtmlNode[];
};

const omittedElements = new Set([
  "head",
  "script",
  "style",
  "noscript",
  "nav",
  "svg",
  "iframe",
  "template",
]);

function compactInline(value: string) {
  return value.replace(/[\t\r\n ]+/g, " ").trim();
}

function renderChildren(node: HtmlNode): string {
  return (node.children ?? []).map(renderNode).join("");
}

function renderList(node: HtmlNode, ordered: boolean): string {
  const items = (node.children ?? []).filter((child) => child.name === "li");
  return items
    .map((item, index) => {
      const body = compactInline(renderChildren(item));
      const prefix = ordered ? `${index + 1}. ` : "- ";
      return body ? `${prefix}${body}` : "";
    })
    .filter(Boolean)
    .join("\n")
    .concat("\n\n");
}

function renderNode(node: HtmlNode): string {
  if (node.type === "text") return node.data ?? "";
  if (node.type !== "tag" && node.type !== "script" && node.type !== "style")
    return renderChildren(node);

  const tag = node.name?.toLowerCase() ?? "";
  if (omittedElements.has(tag)) return "";
  if (tag === "br") return "\n";
  if (tag === "hr") return "\n---\n\n";
  if (tag === "img") {
    const alt = compactInline(node.attribs?.alt ?? "");
    const src = node.attribs?.src?.trim();
    return alt && src ? `![${alt}](${src})` : "";
  }
  if (tag === "ul") return renderList(node, false);
  if (tag === "ol") return renderList(node, true);
  if (/^h[1-6]$/.test(tag)) {
    const level = Number(tag.slice(1));
    const content = compactInline(renderChildren(node));
    return content ? `${"#".repeat(level)} ${content}\n\n` : "";
  }
  if (tag === "p") {
    const content = compactInline(renderChildren(node));
    return content ? `${content}\n\n` : "";
  }
  if (tag === "a") {
    const label = compactInline(renderChildren(node));
    const href = node.attribs?.href?.trim();
    const markdownHref = href?.replace(/[()\\]/g, "\\$&");
    return label && href && !/^(?:javascript|data):/i.test(href)
      ? `[${label}](${markdownHref})`
      : label;
  }
  if (tag === "strong" || tag === "b") return `**${compactInline(renderChildren(node))}**`;
  if (tag === "em" || tag === "i") return `*${compactInline(renderChildren(node))}*`;
  if (tag === "code") return `\`${compactInline(renderChildren(node)).replace(/`/g, "\\`")}\``;
  if (tag === "pre") {
    const code = renderChildren(node).trim();
    return code ? `\n\`\`\`\n${code}\n\`\`\`\n\n` : "";
  }
  if (tag === "blockquote") {
    const content = compactInline(renderChildren(node));
    return content
      ? `${content
          .split("\n")
          .map((line) => `> ${line}`)
          .join("\n")}\n\n`
      : "";
  }
  if (tag === "li") return compactInline(renderChildren(node));
  if (
    ["main", "article", "section", "header", "footer", "div", "figure", "figcaption"].includes(tag)
  )
    return `${renderChildren(node)}\n`;
  return renderChildren(node);
}

export function htmlToMarkdown(html: string) {
  const document = parseDocument(html, { decodeEntities: true }) as unknown as HtmlNode;
  return renderChildren(document)
    .replace(/[\t ]+\n/g, "\n")
    .replace(/\n[\t ]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

type AcceptedType = { type: string; subtype: string; quality: number; specificity: number };

function parseAccept(value: string | null): AcceptedType[] {
  if (!value) return [];
  return value.split(",").flatMap((part) => {
    const [mediaType, ...parameters] = part.trim().toLowerCase().split(";");
    const [type, subtype] = (mediaType ?? "").trim().split("/");
    if (!type || !subtype) return [];
    let quality = 1;
    for (const parameter of parameters) {
      const match = /^\s*q\s*=\s*(0(?:\.\d{0,3})?|1(?:\.0{0,3})?)\s*$/i.exec(parameter);
      if (/^\s*q\s*=/i.test(parameter)) {
        if (!match) quality = 0;
        else quality = Number(match[1]);
      }
    }
    return [
      {
        type,
        subtype,
        quality,
        specificity: type === "*" ? 0 : subtype === "*" ? 1 : 2,
      },
    ];
  });
}

function qualityFor(candidate: string, accepted: AcceptedType[]) {
  const [type, subtype] = candidate.split("/");
  const matches = accepted.filter(
    (entry) =>
      (entry.type === "*" || entry.type === type) &&
      (entry.subtype === "*" || entry.subtype === subtype),
  );
  if (!matches.length) return 0;
  const specificity = Math.max(...matches.map((entry) => entry.specificity));
  return Math.max(
    ...matches.filter((entry) => entry.specificity === specificity).map((entry) => entry.quality),
  );
}

export function prefersMarkdown(accept: string | null) {
  const accepted = parseAccept(accept);
  const explicitlyRequestedMarkdown = accepted.some(
    (entry) => entry.type === "text" && entry.subtype === "markdown",
  );
  if (!explicitlyRequestedMarkdown) return false;
  const markdownQuality = qualityFor("text/markdown", accepted);
  return markdownQuality > 0 && markdownQuality >= qualityFor("text/html", accepted);
}

function addVary(headers: Headers, name: string) {
  const existing = headers.get("Vary");
  if (existing?.trim() === "*") return;
  const fields = (existing ?? "")
    .split(",")
    .map((field) => field.trim())
    .filter(Boolean);
  if (!fields.some((field) => field.toLowerCase() === name.toLowerCase())) fields.push(name);
  headers.set("Vary", fields.join(", "));
}

/** Add cache-safe Accept variation and return Markdown for HTML responses when requested. */
export async function negotiateHtmlResponse(response: Response, accept: string | null) {
  const contentType = response.headers.get("Content-Type")?.split(";", 1)[0].trim().toLowerCase();
  if (contentType !== "text/html") return response;

  const headers = new Headers(response.headers);
  addVary(headers, "Accept");
  if (!prefersMarkdown(accept))
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });

  const markdown = htmlToMarkdown(await response.text());
  headers.set("Content-Type", "text/markdown; charset=utf-8");
  for (const name of [
    "Content-Length",
    "Content-Encoding",
    "Content-MD5",
    "ETag",
    "Accept-Ranges",
    "Link",
  ])
    headers.delete(name);
  return new Response(markdown, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
