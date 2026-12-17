import { findAuthorisedOrder } from "@/features/orders/services/access";
import { imageResponse, readPrivateImage } from "@/lib/uploads";

export const dynamic = "force-dynamic";

/** The finished-bouquet photograph, for the device that placed the order, its signed-in owner, or staff. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ reference: string }> },
) {
  const found = await findAuthorisedOrder((await params).reference);
  return imageResponse(
    found?.order.completedPhoto ? await readPrivateImage(found.order.completedPhoto) : null,
  );
}
