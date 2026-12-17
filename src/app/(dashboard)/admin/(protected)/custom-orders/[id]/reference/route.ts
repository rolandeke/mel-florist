import { eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db/client";
import { can } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";
import { imageResponse, readPrivateImage } from "@/lib/uploads";

export const dynamic = "force-dynamic";

/** A customer's reference photograph, for staff who manage custom requests only. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session || !can(session.role, "requests.manage")) return imageResponse(null);
  const db = await getDb();
  const [row] = await db
    .select({ key: s.customRequests.referenceImage })
    .from(s.customRequests)
    .where(eq(s.customRequests.id, (await params).id))
    .limit(1);
  return imageResponse(row?.key ? await readPrivateImage(row.key) : null);
}
