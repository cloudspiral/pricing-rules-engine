export type PricingStrategy = "optimal" | "greedy" | "stack-all";

export interface CatalogItem {
  id: string;
  name: string;
  priceCents: number;
  cat: string;
}

export interface CartItem {
  itemId: string;
  qty: number;
}

export interface PromotionParamsMap {
  buyXGetY: { itemId: string; buy: number; get: number };
  bundlePrice: { itemIds: string[]; priceCents: number };
  percentOffItems: { cat?: string; itemId?: string; pct: number };
  volumeTier: { itemId: string; minQty: number; pct: number };
  percentOverThreshold: { thresholdCents: number; pct: number };
  fixedOffOverThreshold: { thresholdCents: number; amountCents: number };
  giftWithPurchase: { thresholdCents: number; itemId: string };
  freeShipping: { thresholdCents?: number };
}

export type PromotionKind = keyof PromotionParamsMap;

interface PromotionBase {
  id: string;
  name: string;
  group?: string;
  priority?: number;
  memberOnly?: boolean;
  code?: string;
  custom?: boolean;
}

export type Promotion = {
  [Kind in PromotionKind]: PromotionBase & {
    type: Kind;
    params: PromotionParamsMap[Kind];
  };
}[PromotionKind];

export interface LineDiscount {
  name: string;
  amountCents: number;
}

export interface PricedLine extends CatalogItem {
  itemId: string;
  qty: number;
  unitCents: number;
  baseCents: number;
  discCents: number;
  discounts: LineDiscount[];
}

export interface AppliedPromotion {
  id: string;
  name: string;
  kind: string;
  amountCents: number;
  explain: string;
}

export interface SkippedPromotion {
  id: string;
  name: string;
  reason: string;
}

export interface OrderDiscount {
  name: string;
  amountCents: number;
}

export interface PricingResult {
  lines: PricedLine[];
  baseCents: number;
  itemDiscCents: number;
  subAfterItemsCents: number;
  orderDiscounts: OrderDiscount[];
  orderDiscCents: number;
  shipDiscCents: number;
  totalCents: number;
  savingsCents: number;
  applied: AppliedPromotion[];
  skipped: SkippedPromotion[];
  combosTried: number;
  note: string | null;
  ms: number;
  shippingCents: number;
  member: boolean;
  strategy: PricingStrategy;
}

export interface PriceCartInput {
  cart: readonly CartItem[];
  member?: boolean;
  shippingCents?: number;
  activeIds?: readonly string[] | null;
  promos?: readonly Promotion[];
  catalog?: readonly CatalogItem[];
  strategy?: PricingStrategy;
  comboCap?: number;
}

interface EngineState {
  lines: PricedLine[];
  member: boolean;
  shippingCents: number;
  orderDisc: number;
  shipDisc: number;
  orderDiscounts: OrderDiscount[];
}

interface ApplySuccess {
  ok: true;
  amountCents: number;
  explain: string;
  appliedTo?: "lines";
}

interface ApplyFailure {
  ok: false;
  reason: string;
}

type ApplyResult = ApplySuccess | ApplyFailure;

interface PromotionTypeDefinition<Kind extends PromotionKind> {
  label: string;
  phase: 0 | 1 | 2;
  apply: (
    state: EngineState,
    params: PromotionParamsMap[Kind],
    promotion: Extract<Promotion, { type: Kind }>,
  ) => ApplyResult;
}

type PromotionTypeRegistry = {
  [Kind in PromotionKind]: PromotionTypeDefinition<Kind>;
};

interface EvaluationResult {
  lines: PricedLine[];
  baseCents: number;
  itemDiscCents: number;
  subAfterItemsCents: number;
  orderDiscounts: OrderDiscount[];
  orderDiscCents: number;
  shipDiscCents: number;
  totalCents: number;
  savingsCents: number;
  applied: AppliedPromotion[];
  inapplicable: Array<{ promo: Promotion; reason: string }>;
}

export interface InvariantTest {
  name: string;
  fn: () => string;
}

export interface InvariantResult {
  name: string;
  pass: boolean;
  detail: string;
  ms: number;
}

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const sum = <Item>(items: readonly Item[], value: (item: Item) => number) =>
  items.reduce((total, item) => total + value(item), 0);
const clamp = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(high, value));
const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const now = () =>
  typeof performance === "undefined" ? Date.now() : performance.now();

export const CATALOG: readonly CatalogItem[] = [
  { id: "tee", name: "Cotton Tee", priceCents: 2400, cat: "apparel" },
  { id: "hoodie", name: "Heavy Hoodie", priceCents: 6800, cat: "apparel" },
  { id: "cap", name: "Wool Cap", priceCents: 3200, cat: "apparel" },
  { id: "socks", name: "Crew Socks", priceCents: 700, cat: "apparel" },
  { id: "mug", name: "Enamel Mug", priceCents: 1800, cat: "home" },
  { id: "candle", name: "Cedar Candle", priceCents: 2600, cat: "home" },
  { id: "poster", name: "Riso Poster", priceCents: 4000, cat: "home" },
  { id: "matches", name: "Long Matches", priceCents: 400, cat: "home" },
  { id: "sticker", name: "Sticker Pack", priceCents: 500, cat: "home" },
  { id: "tote", name: "Canvas Tote", priceCents: 900, cat: "home" },
];

export const PROMOS: readonly Promotion[] = [
  { id: "b2g1-tee", name: "Buy 2 Get 1 Free — Cotton Tee", type: "buyXGetY", params: { itemId: "tee", buy: 2, get: 1 }, group: "apparel", priority: 10 },
  { id: "bundle-tc", name: "Tee + Cap bundle for $45", type: "bundlePrice", params: { itemIds: ["tee", "cap"], priceCents: 4500 }, group: "apparel", priority: 15 },
  { id: "apparel20", name: "20% off all apparel", type: "percentOffItems", params: { cat: "apparel", pct: 20 }, group: "apparel", priority: 20 },
  { id: "mug-volume", name: "4+ Enamel Mugs: 15% off", type: "volumeTier", params: { itemId: "mug", minQty: 4, pct: 15 }, priority: 22 },
  { id: "member-home10", name: "Members: 10% off home goods", type: "percentOffItems", params: { cat: "home", pct: 10 }, memberOnly: true, priority: 25 },
  { id: "order10", name: "10% off orders over $100", type: "percentOverThreshold", params: { thresholdCents: 10000, pct: 10 }, group: "order", priority: 30 },
  { id: "c-vip20", name: "VIP20 — 20% off orders over $50", type: "percentOverThreshold", params: { thresholdCents: 5000, pct: 20 }, group: "order", memberOnly: true, code: "VIP20", priority: 35 },
  { id: "flat15", name: "$15 off orders over $75", type: "fixedOffOverThreshold", params: { thresholdCents: 7500, amountCents: 1500 }, group: "order", priority: 40 },
  { id: "c-welcome10", name: "WELCOME10 — $10 off any order", type: "fixedOffOverThreshold", params: { thresholdCents: 0, amountCents: 1000 }, code: "WELCOME10", priority: 45 },
  { id: "gift-candle", name: "Free Cedar Candle on orders over $120", type: "giftWithPurchase", params: { thresholdCents: 12000, itemId: "candle" }, priority: 42 },
  { id: "member-ship", name: "Free shipping for members", type: "freeShipping", params: {}, memberOnly: true, priority: 50 },
  { id: "ship60", name: "Free shipping over $60", type: "freeShipping", params: { thresholdCents: 6000 }, priority: 60 },
];

export const PROMO_TYPES: PromotionTypeRegistry = {
  buyXGetY: {
    label: "Quantity deal",
    phase: 0,
    apply(state, params, promotion) {
      const line = state.lines.find((candidate) => candidate.itemId === params.itemId);
      if (!line) return { ok: false, reason: "Item not in cart" };
      const bundle = params.buy + params.get;
      const free = Math.floor(line.qty / bundle) * params.get;
      if (free <= 0) {
        return { ok: false, reason: `Needs ${bundle}× ${line.name} in cart (have ${line.qty})` };
      }
      const amount = clamp(free * line.unitCents, 0, line.baseCents - line.discCents);
      if (amount <= 0) return { ok: false, reason: "Line already fully discounted" };
      line.discCents += amount;
      line.discounts.push({ name: promotion.name, amountCents: amount });
      return { ok: true, amountCents: amount, explain: `${line.qty}× ${line.name} → ${free} free (buy ${params.buy}, get ${params.get})` };
    },
  },
  bundlePrice: {
    label: "Bundle price",
    phase: 0,
    apply(state, params, promotion) {
      const ids = [...new Set(params.itemIds)];
      const lines = ids.map((id) => state.lines.find((line) => line.itemId === id));
      if (lines.some((line) => !line)) return { ok: false, reason: "Cart is missing part of the bundle" };
      const completeLines = lines.filter((line): line is PricedLine => Boolean(line));
      const bundles = Math.min(...completeLines.map((line) => line.qty));
      const setCents = sum(completeLines, (line) => line.unitCents);
      const savings = (setCents - params.priceCents) * bundles;
      if (savings <= 0) return { ok: false, reason: "Bundle price isn’t cheaper than the items alone" };
      let remaining = savings;
      let amount = 0;
      for (const [index, line] of completeLines.entries()) {
        const room = line.baseCents - line.discCents;
        const proposed = index === completeLines.length - 1
          ? remaining
          : Math.round((savings * line.unitCents) / setCents);
        const share = clamp(proposed, 0, Math.min(room, remaining));
        if (share > 0) {
          line.discCents += share;
          line.discounts.push({ name: promotion.name, amountCents: share });
          amount += share;
          remaining -= share;
        }
      }
      if (amount <= 0) return { ok: false, reason: "Bundle lines already fully discounted" };
      return { ok: true, amountCents: amount, explain: `${bundles}× bundle at ${dollars(params.priceCents)} (items worth ${dollars(setCents)})` };
    },
  },
  percentOffItems: {
    label: "Item % off",
    phase: 0,
    apply(state, params, promotion) {
      const lines = state.lines.filter((line) =>
        params.cat ? line.cat === params.cat : line.itemId === params.itemId,
      );
      let amount = 0;
      const names: string[] = [];
      for (const line of lines) {
        const lineAmount = clamp(
          Math.round(((line.baseCents - line.discCents) * params.pct) / 100),
          0,
          line.baseCents - line.discCents,
        );
        if (lineAmount > 0) {
          line.discCents += lineAmount;
          line.discounts.push({ name: promotion.name, amountCents: lineAmount });
          amount += lineAmount;
          names.push(line.name);
        }
      }
      if (amount <= 0) {
        return { ok: false, reason: params.cat ? `No ${params.cat} items in cart` : "Item not in cart" };
      }
      return { ok: true, amountCents: amount, explain: `${params.pct}% off ${names.join(", ")}` };
    },
  },
  volumeTier: {
    label: "Volume deal",
    phase: 0,
    apply(state, params, promotion) {
      const line = state.lines.find((candidate) => candidate.itemId === params.itemId);
      if (!line) return { ok: false, reason: "Item not in cart" };
      if (line.qty < params.minQty) {
        return { ok: false, reason: `Needs ${params.minQty}× ${line.name} (have ${line.qty})` };
      }
      const amount = clamp(
        Math.round(((line.baseCents - line.discCents) * params.pct) / 100),
        0,
        line.baseCents - line.discCents,
      );
      if (amount <= 0) return { ok: false, reason: "Line already fully discounted" };
      line.discCents += amount;
      line.discounts.push({ name: promotion.name, amountCents: amount });
      return { ok: true, amountCents: amount, explain: `${line.qty}× ${line.name} qualifies → ${params.pct}% off the line` };
    },
  },
  percentOverThreshold: {
    label: "Order % off",
    phase: 1,
    apply(state, params) {
      const subtotal = sum(state.lines, (line) => line.baseCents - line.discCents);
      if (subtotal < params.thresholdCents) {
        return { ok: false, reason: `Order is ${dollars(subtotal)}, needs ${dollars(params.thresholdCents)}` };
      }
      const amount = clamp(
        Math.round(((subtotal - state.orderDisc) * params.pct) / 100),
        0,
        subtotal - state.orderDisc,
      );
      if (amount <= 0) return { ok: false, reason: "Order already fully discounted" };
      return { ok: true, amountCents: amount, explain: `${params.pct}% off your ${dollars(subtotal)} subtotal` };
    },
  },
  fixedOffOverThreshold: {
    label: "Order $ off",
    phase: 1,
    apply(state, params) {
      const subtotal = sum(state.lines, (line) => line.baseCents - line.discCents);
      if (subtotal < params.thresholdCents) {
        return { ok: false, reason: `Order is ${dollars(subtotal)}, needs ${dollars(params.thresholdCents)}` };
      }
      const amount = clamp(params.amountCents, 0, subtotal - state.orderDisc);
      if (amount <= 0) return { ok: false, reason: "Order already fully discounted" };
      return { ok: true, amountCents: amount, explain: `${dollars(params.amountCents)} off your ${dollars(subtotal)} subtotal` };
    },
  },
  giftWithPurchase: {
    label: "Gift with purchase",
    phase: 1,
    apply(state, params, promotion) {
      const subtotal = sum(state.lines, (line) => line.baseCents - line.discCents);
      if (subtotal < params.thresholdCents) {
        return { ok: false, reason: `Order is ${dollars(subtotal)}, needs ${dollars(params.thresholdCents)}` };
      }
      const line = state.lines.find((candidate) => candidate.itemId === params.itemId);
      if (!line) return { ok: false, reason: "Add the gift item to your cart to claim it" };
      const amount = clamp(line.unitCents, 0, line.baseCents - line.discCents);
      if (amount <= 0) return { ok: false, reason: "Gift line already fully discounted" };
      line.discCents += amount;
      line.discounts.push({ name: promotion.name, amountCents: amount });
      return { ok: true, amountCents: amount, appliedTo: "lines", explain: `1 free ${line.name} with your ${dollars(subtotal)} order` };
    },
  },
  freeShipping: {
    label: "Shipping",
    phase: 2,
    apply(state, params) {
      const subtotal = sum(state.lines, (line) => line.baseCents - line.discCents);
      if (params.thresholdCents && subtotal < params.thresholdCents) {
        return { ok: false, reason: `Order is ${dollars(subtotal)}, needs ${dollars(params.thresholdCents)}` };
      }
      const amount = state.shippingCents - state.shipDisc;
      if (amount <= 0) return { ok: false, reason: "Shipping is already free" };
      return { ok: true, amountCents: amount, explain: "Shipping is free" };
    },
  },
};

function applyPromotion(state: EngineState, promotion: Promotion): ApplyResult {
  switch (promotion.type) {
    case "buyXGetY": return PROMO_TYPES.buyXGetY.apply(state, promotion.params, promotion);
    case "bundlePrice": return PROMO_TYPES.bundlePrice.apply(state, promotion.params, promotion);
    case "percentOffItems": return PROMO_TYPES.percentOffItems.apply(state, promotion.params, promotion);
    case "volumeTier": return PROMO_TYPES.volumeTier.apply(state, promotion.params, promotion);
    case "percentOverThreshold": return PROMO_TYPES.percentOverThreshold.apply(state, promotion.params, promotion);
    case "fixedOffOverThreshold": return PROMO_TYPES.fixedOffOverThreshold.apply(state, promotion.params, promotion);
    case "giftWithPurchase": return PROMO_TYPES.giftWithPurchase.apply(state, promotion.params, promotion);
    case "freeShipping": return PROMO_TYPES.freeShipping.apply(state, promotion.params, promotion);
  }
}

function buildLines(cart: readonly CartItem[], catalog: readonly CatalogItem[]) {
  const lines: PricedLine[] = [];
  for (const cartItem of cart) {
    const qty = Math.max(0, Math.floor(cartItem.qty || 0));
    if (qty <= 0) continue;
    const item = catalog.find((candidate) => candidate.id === cartItem.itemId);
    if (!item) continue;
    lines.push({
      ...item,
      itemId: item.id,
      qty,
      unitCents: item.priceCents,
      baseCents: item.priceCents * qty,
      discCents: 0,
      discounts: [],
    });
  }
  return lines;
}

function evaluateCombo(promotions: readonly Promotion[], context: { lines: PricedLine[]; member: boolean; shippingCents: number }): EvaluationResult {
  const state: EngineState = {
    lines: context.lines.map((line) => ({ ...line, discounts: [] })),
    member: context.member,
    shippingCents: context.shippingCents,
    orderDisc: 0,
    shipDisc: 0,
    orderDiscounts: [],
  };
  const applied: AppliedPromotion[] = [];
  const inapplicable: Array<{ promo: Promotion; reason: string }> = [];
  const ordered = [...promotions].sort((a, b) =>
    PROMO_TYPES[a.type].phase - PROMO_TYPES[b.type].phase
    || (a.priority || 0) - (b.priority || 0)
    || compare(a.id, b.id),
  );
  for (const promotion of ordered) {
    const definition = PROMO_TYPES[promotion.type];
    if (promotion.memberOnly && !state.member) {
      inapplicable.push({ promo: promotion, reason: "Members only" });
      continue;
    }
    const result = applyPromotion(state, promotion);
    if (result.ok && result.amountCents > 0) {
      if (definition.phase === 1 && result.appliedTo !== "lines") {
        state.orderDisc += result.amountCents;
        state.orderDiscounts.push({ name: promotion.name, amountCents: result.amountCents });
      }
      if (definition.phase === 2) state.shipDisc += result.amountCents;
      applied.push({
        id: promotion.id,
        name: promotion.name,
        kind: definition.label,
        amountCents: result.amountCents,
        explain: result.explain,
      });
    } else {
      inapplicable.push({
        promo: promotion,
        reason: result.ok ? "Not applicable" : result.reason,
      });
    }
  }
  const baseCents = sum(state.lines, (line) => line.baseCents);
  const itemDiscCents = sum(state.lines, (line) => Math.min(line.discCents, line.baseCents));
  const subAfterItemsCents = baseCents - itemDiscCents;
  const orderDiscCents = clamp(state.orderDisc, 0, subAfterItemsCents);
  const shipDiscCents = clamp(state.shipDisc, 0, context.shippingCents);
  const totalCents = Math.max(0, subAfterItemsCents - orderDiscCents)
    + Math.max(0, context.shippingCents - shipDiscCents);
  return {
    lines: state.lines,
    baseCents,
    itemDiscCents,
    subAfterItemsCents,
    orderDiscounts: state.orderDiscounts,
    orderDiscCents,
    shipDiscCents,
    totalCents,
    savingsCents: baseCents + context.shippingCents - totalCents,
    applied,
    inapplicable,
  };
}

function isBetterKey(candidate: readonly [number, number, string], current: readonly [number, number, string]) {
  if (candidate[0] !== current[0]) return candidate[0] < current[0];
  if (candidate[1] !== current[1]) return candidate[1] < current[1];
  return candidate[2] < current[2];
}

export function priceCart({
  cart,
  member = false,
  shippingCents = 800,
  activeIds = null,
  promos = PROMOS,
  catalog = CATALOG,
  strategy = "optimal",
  comboCap = 2048,
}: PriceCartInput): PricingResult {
  const startedAt = now();
  const lines = buildLines(cart, catalog);
  const context = { lines, member, shippingCents: lines.length ? Math.max(0, shippingCents) : 0 };
  const active = promos
    .filter((promotion) => !activeIds || activeIds.includes(promotion.id))
    .slice()
    .sort((a, b) => compare(a.id, b.id));
  const ungrouped = active.filter((promotion) => !promotion.group);
  const groups: Record<string, Promotion[]> = {};
  for (const promotion of active) {
    if (promotion.group) (groups[promotion.group] ??= []).push(promotion);
  }
  const groupKeys = Object.keys(groups).sort();
  const comboCount = groupKeys.reduce((count, key) => count * (groups[key].length + 1), 1);
  let best: EvaluationResult | null = null;
  let bestKey: [number, number, string] | null = null;
  let chosen: Promotion[] | null = null;
  let combosTried = 0;
  let note: string | null = null;

  const consider = (set: Promotion[]) => {
    combosTried += 1;
    const result = evaluateCombo(set, context);
    const key: [number, number, string] = [
      result.totalCents,
      result.applied.length,
      result.applied.map((application) => application.id).join(","),
    ];
    if (!best || !bestKey || isBetterKey(key, bestKey)) {
      best = result;
      bestKey = key;
      chosen = set;
    }
  };

  if (strategy === "stack-all") {
    consider(active);
  } else if (strategy === "greedy" || comboCount > comboCap) {
    if (strategy !== "greedy") note = "Too many combinations to search — fell back to priority order";
    const set = [...ungrouped];
    const taken: Record<string, boolean> = {};
    const grouped = active
      .filter((promotion) => promotion.group)
      .sort((a, b) => (a.priority || 0) - (b.priority || 0) || compare(a.id, b.id));
    for (const promotion of grouped) {
      const group = promotion.group;
      if (!group || taken[group]) continue;
      const probe = evaluateCombo([...set, promotion], context);
      if (probe.applied.some((application) => application.id === promotion.id)) {
        taken[group] = true;
        set.push(promotion);
      }
    }
    consider(set);
  } else {
    const visit = (index: number, set: Promotion[]) => {
      if (index === groupKeys.length) {
        consider(set);
        return;
      }
      visit(index + 1, set);
      for (const promotion of groups[groupKeys[index]]) {
        visit(index + 1, [...set, promotion]);
      }
    };
    visit(0, ungrouped);
  }

  if (!best || !chosen) throw new Error("Pricing evaluation produced no combination");
  const resolvedBest: EvaluationResult = best;
  const resolvedChosen: Promotion[] = chosen;
  const chosenIds = new Set(resolvedChosen.map((promotion) => promotion.id));
  const inapplicable = new Map(
    resolvedBest.inapplicable.map(({ promo, reason }) => [promo.id, reason]),
  );
  const skipped: SkippedPromotion[] = [];

  for (const promotion of active) {
    if (resolvedBest.applied.some((application) => application.id === promotion.id)) continue;
    if (chosenIds.has(promotion.id)) {
      skipped.push({ id: promotion.id, name: promotion.name, reason: inapplicable.get(promotion.id) || "Not applicable" });
      continue;
    }
    const probeSet = [
      ...resolvedChosen.filter((candidate) =>
        candidate.id !== promotion.id
        && !(promotion.group && candidate.group === promotion.group),
      ),
      promotion,
    ];
    const probe = evaluateCombo(probeSet, context);
    const failure = probe.inapplicable.find(({ promo }) => promo.id === promotion.id);
    if (failure) {
      skipped.push({ id: promotion.id, name: promotion.name, reason: failure.reason });
      continue;
    }
    const winner = resolvedBest.applied.find((application) =>
      (groups[promotion.group || ""] || []).some((candidate) => candidate.id === application.id),
    );
    if (winner) {
      skipped.push({
        id: promotion.id,
        name: promotion.name,
        reason: `Can't combine with “${winner.name}” — ${strategy === "optimal" ? "that choice saves you more" : "it has higher priority"}`,
      });
    } else {
      skipped.push({
        id: promotion.id,
        name: promotion.name,
        reason: strategy === "optimal" ? "The chosen combination saves you more" : "Skipped by priority order",
      });
    }
  }

  return {
    ...resolvedBest,
    skipped,
    combosTried,
    note,
    ms: now() - startedAt,
    shippingCents: context.shippingCents,
    member,
    strategy,
  };
}

function mulberry32(seed: number) {
  return () => {
    let value = (seed += 0x6d2b79f5);
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeTests(): InvariantTest[] {
  const harness = (seed: number) => {
    const random = mulberry32(seed);
    const strategies: PricingStrategy[] = ["optimal", "greedy", "stack-all"];
    return {
      random,
      randomStrategy: () => strategies[Math.floor(random() * strategies.length)],
      randomCart: () => CATALOG
        .filter(() => random() < 0.7)
        .map((item) => ({ itemId: item.id, qty: 1 + Math.floor(random() * 6) })),
      randomActive: () => PROMOS.filter(() => random() < 0.6).map((promotion) => promotion.id),
      shuffle: <Item>(items: readonly Item[]) => {
        const shuffled = [...items];
        for (let index = shuffled.length - 1; index > 0; index -= 1) {
          const swap = Math.floor(random() * (index + 1));
          [shuffled[index], shuffled[swap]] = [shuffled[swap], shuffled[index]];
        }
        return shuffled;
      },
    };
  };

  return [
    {
      name: "Total is never negative",
      fn() {
        const test = harness(11);
        for (let index = 0; index < 400; index += 1) {
          const result = priceCart({ cart: test.randomCart(), activeIds: test.randomActive(), member: test.random() < 0.5, strategy: test.randomStrategy() });
          if (result.totalCents < 0) throw new Error(`negative total ${result.totalCents}`);
          for (const line of result.lines) {
            if (line.baseCents - line.discCents < 0) throw new Error(`negative line: ${line.name}`);
          }
        }
        return "400 random carts × all 3 modes, every total and line ≥ $0.00";
      },
    },
    {
      name: "Money adds up exactly",
      fn() {
        const test = harness(12);
        for (let index = 0; index < 200; index += 1) {
          const result = priceCart({ cart: test.randomCart(), activeIds: test.randomActive(), member: test.random() < 0.5, strategy: test.randomStrategy() });
          if (result.baseCents + result.shippingCents - result.savingsCents !== result.totalCents) throw new Error("base + shipping − savings ≠ total");
          if (result.itemDiscCents + result.orderDiscCents + result.shipDiscCents !== result.savingsCents) throw new Error("discount parts ≠ savings");
          if (sum(result.applied, (application) => application.amountCents) !== result.savingsCents) throw new Error("sum of applied promos ≠ savings");
        }
        return "200 carts: itemized parts always sum to the total, to the cent";
      },
    },
    {
      name: "No promotion is ever applied twice",
      fn() {
        const test = harness(13);
        for (let index = 0; index < 200; index += 1) {
          const result = priceCart({ cart: test.randomCart(), activeIds: test.randomActive(), member: true, strategy: test.randomStrategy() });
          const ids = result.applied.map((application) => application.id);
          if (new Set(ids).size !== ids.length) throw new Error(`duplicate: ${ids.join(",")}`);
        }
        return "200 carts, every promo at most once";
      },
    },
    {
      name: "Order-independent: shuffled promo lists agree",
      fn() {
        const test = harness(14);
        for (let index = 0; index < 150; index += 1) {
          const cart = test.randomCart();
          const activeIds = test.randomActive();
          const member = test.random() < 0.5;
          const strategy = test.randomStrategy();
          const first = priceCart({ cart, activeIds, member, strategy });
          const second = priceCart({ cart, activeIds, member, strategy, promos: test.shuffle(PROMOS) });
          if (first.totalCents !== second.totalCents) throw new Error(`totals differ: ${first.totalCents} vs ${second.totalCents}`);
          if (first.applied.map(({ id }) => id).sort().join() !== second.applied.map(({ id }) => id).sort().join()) throw new Error("applied sets differ");
        }
        return "150 carts × shuffled inputs, identical results";
      },
    },
    {
      name: "Repeatable: same input, identical output",
      fn() {
        const test = harness(15);
        for (let index = 0; index < 100; index += 1) {
          const input = { cart: test.randomCart(), activeIds: test.randomActive(), member: test.random() < 0.5, strategy: test.randomStrategy() };
          const stable = (result: PricingResult) => JSON.stringify({ ...result, ms: 0 });
          if (stable(priceCart(input)) !== stable(priceCart(input))) throw new Error("two runs differ");
        }
        return "100 carts run twice, byte-identical";
      },
    },
    {
      name: "Optimizer beats every allowed combination (brute force)",
      fn() {
        const test = harness(16);
        const valid = (set: readonly Promotion[]) => {
          const seen = new Set<string>();
          for (const promotion of set) {
            if (!promotion.group) continue;
            if (seen.has(promotion.group)) return false;
            seen.add(promotion.group);
          }
          return true;
        };
        for (let index = 0; index < 40; index += 1) {
          const cart = test.randomCart();
          const member = test.random() < 0.5;
          const result = priceCart({ cart, activeIds: PROMOS.map(({ id }) => id), member });
          const lines = buildLines(cart, CATALOG);
          const context = { lines, member, shippingCents: lines.length ? 800 : 0 };
          for (let mask = 0; mask < 1 << PROMOS.length; mask += 1) {
            const set = PROMOS.filter((_, promoIndex) => mask & (1 << promoIndex));
            if (!valid(set)) continue;
            const alternative = evaluateCombo(set, context);
            if (alternative.totalCents < result.totalCents) {
              throw new Error(`combo [${set.map(({ id }) => id).join(",")}] pays ${dollars(alternative.totalCents)} < engine ${dollars(result.totalCents)}`);
            }
          }
        }
        return `40 carts × all ${1 << PROMOS.length} subsets, engine never beaten`;
      },
    },
    {
      name: "Large cart stays inside the time budget",
      fn() {
        const bigCatalog: CatalogItem[] = Array.from({ length: 200 }, (_, index) => ({ id: `sku${index}`, name: `SKU ${index}`, priceCents: 500 + (index * 37) % 9000, cat: ["apparel", "home", "gear"][index % 3] }));
        const bigCart = bigCatalog.map((item) => ({ itemId: item.id, qty: 1 + item.priceCents % 5 }));
        const bigPromos: Promotion[] = Array.from({ length: 24 }, (_, index) => index % 2
          ? { id: `bp${index}`, name: `Promo ${index}`, type: "percentOffItems", params: { cat: ["apparel", "home", "gear"][index % 3], pct: 5 + index % 10 }, group: `g${index % 8}`, priority: index }
          : { id: `bp${index}`, name: `Promo ${index}`, type: "buyXGetY", params: { itemId: `sku${(index * 7) % 200}`, buy: 2, get: 1 }, group: `g${index % 8}`, priority: index });
        let worst = 0;
        let tried = 0;
        for (let index = 0; index < 20; index += 1) {
          const result = priceCart({ cart: bigCart, catalog: bigCatalog, promos: bigPromos, activeIds: bigPromos.map(({ id }) => id) });
          worst = Math.max(worst, result.ms);
          tried = result.combosTried;
        }
        if (worst > 50) throw new Error(`worst run ${worst.toFixed(1)}ms > 50ms budget`);
        return `200-line cart × 24 promos (${tried} ${tried === 1 ? "combo" : "combos"} searched): worst run ${worst.toFixed(1)}ms`;
      },
    },
  ];
}

export function runTests(): InvariantResult[] {
  return makeTests().map((test) => {
    const startedAt = now();
    try {
      return { name: test.name, pass: true, detail: test.fn() || "ok", ms: Number((now() - startedAt).toFixed(1)) };
    } catch (error) {
      return { name: test.name, pass: false, detail: error instanceof Error ? error.message : String(error), ms: Number((now() - startedAt).toFixed(1)) };
    }
  });
}
