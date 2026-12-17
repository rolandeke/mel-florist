import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { schema as s } from "@/db/client";
import { nle } from "@/lib/money";
import { installTestDatabase } from "./helpers/db";

const { db } = installTestDatabase();

describe("demonstration seed", () => {
  it("contains order MF-1024 exactly as the specification describes it", async () => {
    const [order] = await db().select().from(s.orders).where(eq(s.orders.reference, "MF-1024"));
    expect(order).toBeDefined();
    expect(order!.total).toBe(nle(700));
    expect(order!.amountPaid).toBe(nle(350));
    expect(order!.amountRefunded).toBe(0);
    expect(order!.status).toBe("PREPARING");
    expect(order!.paymentStatus).toBe("DEPOSIT_PAID");
  });
});
