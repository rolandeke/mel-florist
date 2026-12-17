import index from "@/data/image-index.json";

const available = index as Record<string, { illustrative: boolean }>;

/**
 * Resolves a prepared image path. When the preferred derivative has not been
 * produced (e.g. an illustrative source was never supplied) the fallback is
 * used; an empty string makes the UI render its botanical panel instead.
 */
export function img(preferred: string, fallback = ""): { url: string; illustrative: boolean } {
  const p = `/images/${preferred}.webp`;
  if (available[p]) return { url: p, illustrative: available[p].illustrative };
  const f = fallback ? `/images/${fallback}.webp` : "";
  if (f && available[f]) return { url: f, illustrative: available[f].illustrative };
  return { url: "", illustrative: false };
}
