import { getReport, getReportOrderRows, resolveRange } from "@/features/admin/settings-queries";
import { outstanding } from "@/features/orders/services/core";
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  type OrderStatus,
  type PaymentStatus,
} from "@/features/orders/domain/types";
import { AuthError, requirePermission } from "@/lib/auth/session";
import { MINOR_PER_MAJOR } from "@/lib/money";

export const dynamic = "force-dynamic";

/** Minor units → "1200.50" using integer arithmetic only. */
function amount(minor: number): string {
  const sign = minor < 0 ? "-" : "";
  const abs = Math.abs(minor);
  return `${sign}${Math.trunc(abs / MINOR_PER_MAJOR)}.${String(abs % MINOR_PER_MAJOR).padStart(2, "0")}`;
}

/** Quotes a cell and neutralises spreadsheet formulas. */
function cell(value: string | number): string {
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text) && typeof value !== "number") text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
const line = (...cells: (string | number)[]) => cells.map(cell).join(",");

export async function GET(request: Request): Promise<Response> {
  try {
    await requirePermission("reports.view");
  } catch (err) {
    if (err instanceof AuthError)
      return new Response(err.message, { status: err.code === "unauthenticated" ? 401 : 403 });
    throw err;
  }
  const url = new URL(request.url);
  const range = resolveRange(
    url.searchParams.get("from") ?? undefined,
    url.searchParams.get("to") ?? undefined,
  );
  const [report, rows] = await Promise.all([getReport(range), getReportOrderRows(range)]);

  const out: string[] = [
    line("Report", "Orders and collections"),
    line("From", range.from),
    line("To", range.to),
    line("Currency", "SLE"),
    "",
    line("Summary", "Amount"),
    line("Orders placed (count)", report.orders.orders),
    line("Order value placed (not money received)", amount(report.orders.value)),
    line("Payments received", amount(report.received.amount)),
    line("Refunds", amount(report.refunded.amount)),
    line("Net collections", amount(report.net)),
    line("Outstanding balances on orders placed in period", amount(report.orders.outstanding)),
    line("Collected: demonstration payments (simulated)", amount(report.providers.mock)),
    line("Collected: Monime", amount(report.providers.monime)),
    line("Collected: recorded offline", amount(report.providers.offline)),
    "",
    line(
      "Order reference",
      "Placed (UTC)",
      "Order status",
      "Payment status",
      "Fulfilment",
      "Fulfilment date",
      "Subtotal",
      "Discount",
      "Delivery fee",
      "Order total",
      "Minimum initial payment",
      "Paid",
      "Refunded",
      "Outstanding",
    ),
    ...rows.map((r) =>
      line(
        r.reference,
        r.createdAt.toISOString().slice(0, 16).replace("T", " "),
        ORDER_STATUS_LABELS[r.status as OrderStatus] ?? r.status,
        PAYMENT_STATUS_LABELS[r.paymentStatus as PaymentStatus] ?? r.paymentStatus,
        r.fulfilment,
        r.fulfilmentDate,
        amount(r.subtotal),
        amount(r.discount),
        amount(r.deliveryFee),
        amount(r.total),
        amount(r.minimumDue),
        amount(r.amountPaid),
        amount(r.amountRefunded),
        amount(outstanding(r)),
      ),
    ),
  ];

  return new Response(`﻿${out.join("\r\n")}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="mels-florist-report-${range.from}-to-${range.to}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
