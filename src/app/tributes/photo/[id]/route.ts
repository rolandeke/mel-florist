import { readTributePhoto } from "@/features/tributes/service";

/** Serves a tribute photograph uploaded in the dashboard (see features/tributes/service). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const bytes = await readTributePhoto((await params).id);
  if (!bytes) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "image/webp",
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": "public, max-age=300, stale-while-revalidate=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
