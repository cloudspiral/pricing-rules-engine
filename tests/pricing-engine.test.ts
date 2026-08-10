import { describe, expect, it } from "vitest";
import { findDealSuggestions } from "../lib/deal-finder";
import {
  buildCustomPromotion,
  INITIAL_BUILDER,
} from "../lib/promotion-builder";
import {
  CATALOG,
  makeTests,
  PROMOS,
  priceCart,
  PricingConfigurationError,
  type PricingStrategy,
} from "../lib/pricing-engine";

const stagedQuantities: Record<string, number> = {
  tee: 3,
  hoodie: 1,
  cap: 1,
  mug: 4,
};
const stagedCart = CATALOG
  .filter((item) => stagedQuantities[item.id])
  .map((item) => ({ itemId: item.id, qty: stagedQuantities[item.id] }));
const activeWithoutCoupons = PROMOS
  .filter((promotion) => !promotion.code)
  .map((promotion) => promotion.id);

describe("pricing engine invariants", () => {
  for (const invariant of makeTests()) {
    it(invariant.name, () => {
      expect(invariant.fn()).toBeTruthy();
    });
  }
});

describe("staged checkout totals", () => {
  const cases: Array<[PricingStrategy, number]> = [
    ["stack-all", 13_872],
    ["greedy", 18_828],
    ["optimal", 17_892],
  ];

  it.each(cases)("prices %s mode at %i cents", (strategy, totalCents) => {
    const result = priceCart({
      cart: stagedCart,
      activeIds: activeWithoutCoupons,
      strategy,
    });
    expect(result.totalCents).toBe(totalCents);
  });

  it("uses a newly built $25-off promotion in the optimal combination", () => {
    const custom = buildCustomPromotion(INITIAL_BUILDER, CATALOG, 1);
    const promos = [...PROMOS, custom];
    const result = priceCart({
      cart: stagedCart,
      promos,
      activeIds: [...activeWithoutCoupons, custom.id],
      strategy: "optimal",
    });
    expect(custom.name).toBe("$25 off orders over $150");
    expect(result.totalCents).toBe(17_380);
    expect(result.applied.map(({ id }) => id)).toContain(custom.id);
  });
});

describe("pricing edge cases", () => {
  it("charges no shipping for an empty or invalid cart", () => {
    expect(priceCart({ cart: [] }).totalCents).toBe(0);
    expect(priceCart({ cart: [{ itemId: "missing", qty: 3 }] }).shippingCents).toBe(0);
    expect(priceCart({ cart: [{ itemId: "tee", qty: -10 }] }).lines).toHaveLength(0);
  });

  it("requires both an entered code and membership for VIP20", () => {
    const cart = [{ itemId: "tee", qty: 3 }];
    const guest = priceCart({ cart, member: false, activeIds: ["c-vip20"] });
    const member = priceCart({ cart, member: true, activeIds: ["c-vip20"] });
    expect(guest.applied.map(({ id }) => id)).not.toContain("c-vip20");
    expect(member.applied.map(({ id }) => id)).toContain("c-vip20");
  });

  it("falls back deterministically when the combination cap is exceeded", () => {
    const result = priceCart({
      cart: stagedCart,
      activeIds: activeWithoutCoupons,
      strategy: "optimal",
      comboCap: 1,
    });
    expect(result.combosTried).toBe(1);
    expect(result.note).toMatch(/fell back to priority order/i);
    expect(result.totalCents).toBe(18_828);
  });

  it("uses applied promotion ids to break equal-total optimal ties", () => {
    const catalog = [{ id: "item", name: "Item", priceCents: 10_000, cat: "test" }];
    const promos = [
      { id: "z-fixed", name: "$10 off", type: "fixedOffOverThreshold" as const, params: { thresholdCents: 0, amountCents: 1_000 }, group: "order", priority: 10 },
      { id: "a-percent", name: "10% off", type: "percentOverThreshold" as const, params: { thresholdCents: 0, pct: 10 }, group: "order", priority: 10 },
    ];
    const result = priceCart({
      cart: [{ itemId: "item", qty: 1 }],
      catalog,
      promos,
      activeIds: promos.map(({ id }) => id),
      shippingCents: 0,
      strategy: "optimal",
    });
    expect(result.totalCents).toBe(9_000);
    expect(result.applied.map(({ id }) => id)).toEqual(["a-percent"]);
  });

  it("rejects duplicate promotion ids before evaluating the cart", () => {
    const duplicate = PROMOS[0];
    let caught: unknown;
    try {
      priceCart({
        cart: stagedCart,
        promos: [duplicate, duplicate],
        activeIds: [duplicate.id],
      });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(PricingConfigurationError);
    expect(caught).toMatchObject({
      code: "DUPLICATE_PROMOTION_ID",
      promotionId: duplicate.id,
    });
  });

  it("finds the staged free-candle opportunity", () => {
    const custom = buildCustomPromotion(INITIAL_BUILDER, CATALOG, 1);
    const promos = [...PROMOS, custom];
    const activeIds = [...activeWithoutCoupons, custom.id];
    const current = priceCart({
      cart: stagedCart,
      activeIds,
      promos,
      strategy: "optimal",
    });
    const suggestions = findDealSuggestions({
      catalog: CATALOG,
      quantities: stagedQuantities,
      member: false,
      shippingCents: 800,
      activeIds,
      promos,
      current,
    });
    expect(suggestions[0]).toMatchObject({
      item: { id: "candle" },
      savingsCents: 0,
      alreadyInCart: false,
    });
    expect(suggestions[0].trigger).toMatch(/Free Cedar Candle/);
  });

  it("normalizes builder input into a valid discriminated promotion", () => {
    const custom = buildCustomPromotion({
      ...INITIAL_BUILDER,
      type: "buyXGetY",
      buy: "0",
      get: "0",
      memberOnly: true,
    }, CATALOG, 8);
    expect(custom).toMatchObject({
      id: "custom-8",
      type: "buyXGetY",
      memberOnly: true,
      priority: 108,
      params: { itemId: "tee", buy: 1, get: 1 },
    });
  });
});
