import { describe, expect, it } from "vitest";
import { nle } from "@/lib/money";
import {
  PolicyError,
  buildPaymentOptions,
  calculateDeposit,
  resolveLinePercent,
  validatePaymentAmount,
  validatePolicy,
} from "@/features/deposits/domain/calculate";
import { DEMO_POLICY, type PaymentPolicyConfig } from "@/features/deposits/domain/types";

const policy = (over: Partial<PaymentPolicyConfig> = {}): PaymentPolicyConfig => ({
  ...DEMO_POLICY,
  ...over,
});
const line = (amount: number, extra: object = {}) => ({
  key: "l",
  label: "Line",
  amount,
  ...extra,
});

describe("required example (spec §20.3)", () => {
  const input = {
    lines: [{ key: "pa", label: "Pure Affection Classic + Chocolates + card", amount: nle(700) }],
    deliveryFee: nle(50),
    sameDay: false,
    policy: policy(),
  };
  const result = calculateDeposit(input);

  it("calculates the minimum initial payment", () => {
    expect(result.merchandiseTotal).toBe(nle(700));
    expect(result.total).toBe(nle(750));
    expect(result.merchandiseDeposit).toBe(nle(350));
    expect(result.deliveryDueNow).toBe(nle(50));
    expect(result.minimumDue).toBe(nle(400));
    expect(result.outstanding).toBe(nle(750));
    expect(result.total - result.minimumDue).toBe(nle(350));
    expect(result.headlinePercent).toBe(50);
  });

  const ctx = {
    minimum: result.remainingRequired,
    outstanding: result.outstanding,
    policy: policy(),
  };

  it("accepts full payment", () => {
    expect(validatePaymentAmount(nle(750), ctx)).toEqual({
      ok: true,
      amount: nle(750),
      remainingAfter: 0,
    });
  });
  it("accepts NLe 500 leaving NLe 250", () => {
    expect(validatePaymentAmount(nle(500), ctx)).toEqual({
      ok: true,
      amount: nle(500),
      remainingAfter: nle(250),
    });
  });
  it("rejects NLe 399 with a clear message", () => {
    const r = validatePaymentAmount(nle(399), ctx);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.code).toBe("below_minimum");
      expect(r.message).toContain("NLe 400");
    }
  });
  it("offers full, deposit and custom choices", () => {
    const { options, customRange } = buildPaymentOptions(result, policy());
    expect(options).toEqual([
      { choice: "full", amount: nle(750), remainingAfter: 0, label: "Pay in full" },
      { choice: "minimum", amount: nle(400), remainingAfter: nle(350), label: "Pay a 50% deposit" },
    ]);
    expect(customRange).toEqual({ min: nle(400), max: nle(750) });
  });
});

describe("required example, line by line (spec §20.3)", () => {
  // Pure Affection Classic NLe 550 + Chocolates NLe 150 + greeting card NLe 0, delivery NLe 50.
  const result = calculateDeposit({
    lines: [
      { key: "bouquet", label: "Pure Affection (Classic)", amount: nle(550) },
      { key: "chocolates", label: "Chocolates", amount: nle(150) },
      { key: "card", label: "Greeting card", amount: 0 },
    ],
    deliveryFee: nle(50),
    sameDay: false,
    policy: policy(),
  });
  const ctx = {
    minimum: result.remainingRequired,
    outstanding: result.outstanding,
    policy: policy(),
  };

  it("reproduces every figure in the specification", () => {
    expect(result).toEqual({
      lines: [
        {
          key: "bouquet",
          label: "Pure Affection (Classic)",
          amount: nle(550),
          percent: 50,
          rule: "default",
          requiredDeposit: nle(275),
        },
        {
          key: "chocolates",
          label: "Chocolates",
          amount: nle(150),
          percent: 50,
          rule: "default",
          requiredDeposit: nle(75),
        },
        {
          key: "card",
          label: "Greeting card",
          amount: 0,
          percent: 50,
          rule: "default",
          requiredDeposit: 0,
        },
      ],
      merchandiseTotal: nle(700),
      merchandiseDeposit: nle(350),
      deliveryFee: nle(50),
      deliveryDueNow: nle(50),
      floorApplied: false,
      total: nle(750),
      minimumDue: nle(400),
      previouslyPaid: 0,
      remainingRequired: nle(400),
      outstanding: nle(750),
      headlinePercent: 50,
    });
  });

  it("leaves NLe 350 outstanding after the minimum payment", () => {
    expect(validatePaymentAmount(nle(400), ctx)).toEqual({
      ok: true,
      amount: nle(400),
      remainingAfter: nle(350),
    });
  });

  it("leaves nothing outstanding after full payment of NLe 750", () => {
    expect(validatePaymentAmount(nle(750), ctx)).toEqual({
      ok: true,
      amount: nle(750),
      remainingAfter: 0,
    });
  });

  it("leaves NLe 250 outstanding after a chosen payment of NLe 500", () => {
    expect(validatePaymentAmount(nle(500), ctx)).toEqual({
      ok: true,
      amount: nle(500),
      remainingAfter: nle(250),
    });
  });

  it("rejects NLe 399 and names the NLe 400 minimum", () => {
    expect(validatePaymentAmount(nle(399), ctx)).toEqual({
      ok: false,
      code: "below_minimum",
      message: "A minimum payment of NLe 400 is required to secure this order.",
    });
  });

  it("rejects one minor unit below the minimum and one above the total", () => {
    expect(validatePaymentAmount(nle(400) - 1, ctx)).toMatchObject({ code: "below_minimum" });
    expect(validatePaymentAmount(nle(750) + 1, ctx)).toMatchObject({ code: "above_total" });
  });
});

describe("deposit percentages", () => {
  it("uses a configurable 30% deposit", () => {
    const r = calculateDeposit({
      lines: [line(nle(1000))],
      deliveryFee: 0,
      sameDay: false,
      policy: policy({ defaultDepositPercent: 30 }),
    });
    expect(r.minimumDue).toBe(nle(300));
  });

  it("treats 100% as mandatory full payment", () => {
    const p = policy({ defaultDepositPercent: 100 });
    const r = calculateDeposit({
      lines: [line(nle(550))],
      deliveryFee: nle(50),
      sameDay: false,
      policy: p,
    });
    expect(r.minimumDue).toBe(nle(600));
    const { options, customRange } = buildPaymentOptions(r, p);
    expect(options).toHaveLength(1);
    expect(options[0]?.choice).toBe("full");
    expect(customRange).toBeNull();
  });

  it("applies 70% to custom bouquets", () => {
    const r = calculateDeposit({
      lines: [line(nle(1000), { isCustom: true })],
      deliveryFee: 0,
      sameDay: false,
      policy: policy(),
    });
    expect(r.lines[0]).toMatchObject({
      percent: 70,
      rule: "custom_bouquet",
      requiredDeposit: nle(700),
    });
  });

  it("applies 100% to same-day orders, including the delivery fee", () => {
    const r = calculateDeposit({
      lines: [line(nle(550))],
      deliveryFee: nle(50),
      sameDay: true,
      policy: policy({ deliveryFeeUpfront: false }),
    });
    expect(r.lines[0]?.rule).toBe("same_day");
    expect(r.minimumDue).toBe(nle(600));
  });

  it("applies product- and category-specific rules when higher than the default", () => {
    expect(resolveLinePercent(line(1, { productDepositPercent: 80 }), false, policy())).toEqual({
      percent: 80,
      rule: "product",
    });
    expect(resolveLinePercent(line(1, { categoryDepositPercent: 60 }), false, policy())).toEqual({
      percent: 60,
      rule: "category",
    });
  });

  it("never lets a lower specific rule reduce the default (highest wins)", () => {
    expect(resolveLinePercent(line(1, { productDepositPercent: 30 }), false, policy())).toEqual({
      percent: 50,
      rule: "default",
    });
    // invalid specific values are ignored
    expect(resolveLinePercent(line(1, { productDepositPercent: 0 }), false, policy()).rule).toBe(
      "default",
    );
    expect(resolveLinePercent(line(1, { categoryDepositPercent: 150 }), false, policy()).rule).toBe(
      "default",
    );
  });

  it("handles mixed policies line by line", () => {
    const r = calculateDeposit({
      lines: [
        { key: "a", label: "Standard", amount: nle(400) },
        { key: "b", label: "Custom", amount: nle(1000), isCustom: true },
        { key: "c", label: "Product rule", amount: nle(200), productDepositPercent: 100 },
      ],
      deliveryFee: nle(50),
      sameDay: false,
      policy: policy(),
    });
    expect(r.lines.map((l) => l.requiredDeposit)).toEqual([nle(200), nle(700), nle(200)]);
    expect(r.minimumDue).toBe(nle(1150));
    expect(r.headlinePercent).toBe(100);
  });
});

describe("delivery fee handling", () => {
  it("collects the full fee upfront when configured", () => {
    const r = calculateDeposit({
      lines: [line(nle(600))],
      deliveryFee: nle(80),
      sameDay: false,
      policy: policy(),
    });
    expect(r.deliveryDueNow).toBe(nle(80));
    expect(r.minimumDue).toBe(nle(380));
  });
  it("includes the fee in the deposit base when not upfront", () => {
    const r = calculateDeposit({
      lines: [line(nle(600))],
      deliveryFee: nle(80),
      sameDay: false,
      policy: policy({ deliveryFeeUpfront: false }),
    });
    expect(r.deliveryDueNow).toBe(nle(40));
    expect(r.minimumDue).toBe(nle(340));
  });
});

describe("rounding, floors and caps", () => {
  it("rounds each line's deposit up to the minor unit", () => {
    const r = calculateDeposit({
      lines: [line(33_333), { key: "b", label: "B", amount: 11_111 }],
      deliveryFee: 0,
      sameDay: false,
      policy: policy(),
    });
    expect(r.lines.map((l) => l.requiredDeposit)).toEqual([16_667, 5_556]);
    expect(r.minimumDue).toBe(22_223);
  });

  it("applies the minimum deposit floor", () => {
    const r = calculateDeposit({
      lines: [line(nle(250))],
      deliveryFee: 0,
      sameDay: false,
      policy: policy({ minimumDepositAmount: nle(200) }),
    });
    expect(r.floorApplied).toBe(true);
    expect(r.minimumDue).toBe(nle(200));
  });

  it("never asks for more than the order total", () => {
    const r = calculateDeposit({
      lines: [line(nle(150))],
      deliveryFee: 0,
      sameDay: false,
      policy: policy({ minimumDepositAmount: nle(200) }),
    });
    expect(r.minimumDue).toBe(nle(150));
  });

  it("calculates on amounts after discount", () => {
    // NLe 700 less a NLe 70 discount
    const r = calculateDeposit({
      lines: [line(nle(630))],
      deliveryFee: nle(50),
      sameDay: false,
      policy: policy(),
    });
    expect(r.minimumDue).toBe(nle(365));
  });

  it("handles a zero-value order", () => {
    const p = policy({ minimumDepositAmount: nle(100) });
    const r = calculateDeposit({ lines: [line(0)], deliveryFee: 0, sameDay: false, policy: p });
    expect(r.minimumDue).toBe(0);
    expect(r.outstanding).toBe(0);
    expect(r.floorApplied).toBe(false);
    expect(buildPaymentOptions(r, p).options).toEqual([]);
    expect(validatePaymentAmount(100, { minimum: 0, outstanding: 0, policy: p })).toMatchObject({
      ok: false,
      code: "above_total",
    });
  });

  it("handles an order with no lines", () => {
    const r = calculateDeposit({
      lines: [],
      deliveryFee: nle(50),
      sameDay: false,
      policy: policy(),
    });
    expect(r.minimumDue).toBe(nle(50));
    expect(r.headlinePercent).toBe(50);
  });
});

describe("previously received payments", () => {
  const base = { lines: [line(nle(700))], deliveryFee: nle(50), sameDay: false, policy: policy() };
  it("subtracts verified payments from the amount still required", () => {
    const r = calculateDeposit({ ...base, previouslyPaid: nle(150) });
    expect(r.remainingRequired).toBe(nle(250));
    expect(r.outstanding).toBe(nle(600));
  });
  it("requires nothing more once the minimum is met", () => {
    const r = calculateDeposit({ ...base, previouslyPaid: nle(400) });
    expect(r.remainingRequired).toBe(0);
    expect(r.outstanding).toBe(nle(350));
    const { options, customRange } = buildPaymentOptions(r, policy());
    expect(options).toEqual([
      { choice: "full", amount: nle(350), remainingAfter: 0, label: "Pay in full" },
    ]);
    expect(customRange).toEqual({ min: 0, max: nle(350) });
  });
  it("never goes negative when overpaid", () => {
    const r = calculateDeposit({ ...base, previouslyPaid: nle(900) });
    expect(r.remainingRequired).toBe(0);
    expect(r.outstanding).toBe(0);
  });
});

describe("payment amount validation", () => {
  const ctx = { minimum: nle(400), outstanding: nle(750), policy: policy() };
  it("rejects overpayment", () => {
    expect(validatePaymentAmount(nle(751), ctx)).toMatchObject({ ok: false, code: "above_total" });
  });
  it("rejects invalid values", () => {
    for (const bad of [0, -100, 1.5, Number.NaN, "400", null, undefined]) {
      expect(validatePaymentAmount(bad, ctx)).toMatchObject({ ok: false, code: "invalid" });
    }
  });
  it("rejects custom amounts when disabled", () => {
    const p = policy({ allowCustomAmount: false });
    expect(validatePaymentAmount(nle(500), { ...ctx, policy: p })).toMatchObject({
      ok: false,
      code: "not_allowed",
    });
    expect(validatePaymentAmount(nle(400), { ...ctx, policy: p }).ok).toBe(true);
    expect(validatePaymentAmount(nle(750), { ...ctx, policy: p }).ok).toBe(true);
    expect(
      buildPaymentOptions(
        { remainingRequired: nle(400), outstanding: nle(750), headlinePercent: 50 },
        p,
      ).customRange,
    ).toBeNull();
  });
  it("rejects full payment when disabled, unless full is the minimum", () => {
    const p = policy({ allowFullPayment: false });
    expect(validatePaymentAmount(nle(750), { ...ctx, policy: p })).toMatchObject({
      ok: false,
      code: "not_allowed",
    });
    expect(
      validatePaymentAmount(nle(750), { minimum: nle(750), outstanding: nle(750), policy: p }).ok,
    ).toBe(true);
    const { options } = buildPaymentOptions(
      { remainingRequired: nle(400), outstanding: nle(750), headlinePercent: 50 },
      p,
    );
    expect(options.map((o) => o.choice)).toEqual(["minimum"]);
  });
});

describe("policy validation", () => {
  it("accepts the demo policy", () => {
    expect(validatePolicy(DEMO_POLICY)).toEqual([]);
  });
  it("rejects a zero or out-of-range default deposit", () => {
    expect(validatePolicy(policy({ defaultDepositPercent: 0 }))).toHaveLength(1);
    expect(validatePolicy(policy({ defaultDepositPercent: 101 }))).toHaveLength(1);
    expect(validatePolicy(policy({ defaultDepositPercent: 12.5 }))).toHaveLength(1);
  });
  it("rejects other invalid fields", () => {
    const bad = policy({
      customBouquetDepositPercent: 0,
      sameDayDepositPercent: 200,
      minimumDepositAmount: -1,
      paymentExpiryMinutes: 1,
      balanceDueHoursBefore: -2,
    });
    expect(validatePolicy(bad)).toHaveLength(5);
  });
  it("refuses to calculate with an invalid policy", () => {
    expect(() =>
      calculateDeposit({
        lines: [line(100)],
        deliveryFee: 0,
        sameDay: false,
        policy: policy({ defaultDepositPercent: 0 }),
      }),
    ).toThrow(PolicyError);
  });
});

describe("policy changes after order creation", () => {
  it("a stored snapshot is unaffected by a new policy", () => {
    const original = calculateDeposit({
      lines: [line(nle(700))],
      deliveryFee: 0,
      sameDay: false,
      policy: policy(),
    });
    const snapshot = structuredClone({ config: policy(), minimumDue: original.minimumDue });
    const changed = calculateDeposit({
      lines: [line(nle(700))],
      deliveryFee: 0,
      sameDay: false,
      policy: policy({ defaultDepositPercent: 30 }),
    });
    expect(changed.minimumDue).toBe(nle(210));
    expect(snapshot.minimumDue).toBe(nle(350));
    expect(snapshot.config.defaultDepositPercent).toBe(50);
  });
});
