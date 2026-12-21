import { readInstagramImage } from "@/features/instagram/service";

/** Serves the shop's copy of an Instagram post image (see features/instagram/service). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const bytes = await readInstagramImage((await params).id);
  if (!bytes) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "image/webp",
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
