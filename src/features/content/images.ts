import imageIndex from "@/data/image-index.json";

const INDEX: Record<string, { illustrative: boolean } | undefined> = imageIndex;

/** Returns the path only when the derivative really exists; otherwise null (designed placeholder). */
export function knownImage(src: string | null | undefined): string | null {
  return src && INDEX[src] ? src : null;
}

export function isIllustrativeImage(src: string): boolean {
  return INDEX[src]?.illustrative ?? false;
}
