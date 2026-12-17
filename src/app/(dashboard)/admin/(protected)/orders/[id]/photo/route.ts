import { readFile } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db/client";
import { UPLOAD_ROOT } from "@/features/admin/ops-queries";
import { can, isStaffRole } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

const notFound = () => new Response("Not found", { status: 404 });

/**
 * Serves the completed-arrangement photograph to signed-in staff only. The
 * file lives outside `public/`; its stored key is checked against a strict
 * pattern so a database value can never point somewhere else on disk.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session || !isStaffRole(session.role) || !can(session.role, "orders.view"))
    return notFound();
  const { id } = await params;
  const db = await getDb();
  const [order] = await db
    .select({ key: s.orders.completedPhoto })
    .from(s.orders)
    .where(eq(s.orders.id, id))
    .limit(1);
  if (!order?.key || !/^completed\/[0-9a-f-]{36}\.webp$/.test(order.key)) return notFound();
  try {
    const bytes = await readFile(path.join(UPLOAD_ROOT, order.key));
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "image/webp",
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return notFound();
  }
}
