import { eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db/client";
import { can, isStaffRole } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";
import { imageResponse, readPrivateImage } from "@/lib/uploads";

export const dynamic = "force-dynamic";

/** Serves the completed-arrangement photograph to signed-in staff only. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session || !isStaffRole(session.role) || !can(session.role, "orders.view"))
    return new Response("Not found", { status: 404 });
  const { id } = await params;
  const db = await getDb();
  const [order] = await db
    .select({ key: s.orders.completedPhoto })
    .from(s.orders)
    .where(eq(s.orders.id, id))
    .limit(1);
  return imageResponse(order?.key ? await readPrivateImage(order.key) : null);
}
