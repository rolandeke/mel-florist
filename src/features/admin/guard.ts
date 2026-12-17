import "server-only";
import { ZodError } from "zod";
import { OutOfStockError } from "@/features/inventory/service";
import { TransitionError } from "@/features/orders/domain/state-machine";
import { OrderError } from "@/features/orders/services/core";
import { PaymentError } from "@/features/payments/services/payments";
import { PolicyError } from "@/features/deposits/domain/calculate";
import type { Permission } from "@/lib/auth/permissions";
import { AuthError, requirePermission, type Session } from "@/lib/auth/session";

export type ActionState = { ok: boolean; message: string } | null;

/**
 * Wraps an admin server action: checks the permission on the server, runs the
 * work, and turns expected business errors into a message for the form.
 * Unexpected errors are rethrown (and logged by Next) rather than shown.
 */
export async function guarded(
  permission: Permission,
  work: (session: Session) => Promise<string | void>,
): Promise<NonNullable<ActionState>> {
  try {
    const session = await requirePermission(permission);
    const message = await work(session);
    return { ok: true, message: message ?? "Saved." };
  } catch (err) {
    if (
      err instanceof AuthError ||
      err instanceof PaymentError ||
      err instanceof OrderError ||
      err instanceof TransitionError ||
      err instanceof PolicyError ||
      err instanceof OutOfStockError
    ) {
      return { ok: false, message: err.message };
    }
    if (err instanceof ZodError)
      return { ok: false, message: err.issues[0]?.message ?? "Please check the form." };
    if (err instanceof Error && err.name === "UserError")
      return { ok: false, message: err.message };
    throw err;
  }
}

/** Throw from inside `guarded` to show a validation message to the user. */
export class UserError extends Error {
  override name = "UserError";
}
