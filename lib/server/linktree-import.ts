import {
  normalizeLinktreeAddress,
  parseLinktreePage,
  type LinktreeImport,
} from "@/lib/profile/linktree-import";

export async function fetchLinktreeImport(
  input: string,
): Promise<{ ok: true; data: LinktreeImport } | { ok: false; error: string }> {
  try {
    let address = normalizeLinktreeAddress(input);
    const signal = AbortSignal.timeout(12_000);
    for (let redirects = 0; redirects <= 3; redirects++) {
      const response = await fetch(address, {
        redirect: "manual",
        signal,
        headers: { Accept: "text/html", "User-Agent": "Linkeh-Importer/1.0 (+https://linkeh.ca)" },
      });
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        await response.body?.cancel();
        if (!location || redirects === 3)
          throw new Error("Linktree redirected too many times. Try the final public profile URL.");
        address = normalizeLinktreeAddress(new URL(location, address).href);
        continue;
      }
      if (!response.ok || !response.headers.get("content-type")?.includes("text/html")) {
        await response.body?.cancel();
        throw new Error(
          "Couldn’t read that Linktree. Check the URL and make sure the page is public.",
        );
      }
      if (!response.body) throw new Error("Linktree returned an empty page.");
      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > 2_500_000) {
            await reader.cancel();
            throw new Error("This Linktree page is too large to import.");
          }
          chunks.push(value);
        }
      } finally {
        reader.releaseLock();
      }
      const bytes = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.byteLength;
      }
      return { ok: true, data: parseLinktreePage(new TextDecoder().decode(bytes), address) };
    }
    return { ok: false, error: "Couldn’t read this Linktree profile." };
  } catch (error) {
    if (error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name))
      return { ok: false, error: "Linktree took too long to respond. Try again in a moment." };
    return {
      ok: false,
      error:
        error instanceof Error ? error.message : "Couldn’t import this Linktree. Please try again.",
    };
  }
}
