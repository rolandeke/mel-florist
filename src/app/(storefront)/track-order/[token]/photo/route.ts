import { findOrderByToken } from "@/features/orders/services/access";
import { imageResponse, readPrivateImage } from "@/lib/uploads";

export const dynamic = "force-dynamic";

/** The finished-bouquet photograph, for whoever holds the order's private tracking link. */
export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const order = await findOrderByToken((await params).token);
  return imageResponse(order?.completedPhoto ? await readPrivateImage(order.completedPhoto) : null);
}
