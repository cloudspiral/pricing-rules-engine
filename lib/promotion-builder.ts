import type {
  CatalogItem,
  Promotion,
  PromotionKind,
} from "./pricing-engine";

export interface PromotionBuilderState {
  type: PromotionKind;
  itemId: string;
  itemB: string;
  target: string;
  buy: string;
  get: string;
  pct: string;
  threshold: string;
  amount: string;
  bundlePrice: string;
  minQty: string;
  group: string;
  memberOnly: boolean;
}

export const INITIAL_BUILDER: PromotionBuilderState = {
  type: "fixedOffOverThreshold",
  itemId: "tee",
  itemB: "cap",
  target: "cat:home",
  buy: "2",
  get: "1",
  pct: "15",
  threshold: "150",
  amount: "25",
  bundlePrice: "45",
  minQty: "4",
  group: "order",
  memberOnly: false,
};

const positiveNumber = (value: string) => Math.max(0, Number.parseFloat(value) || 0);

export function buildCustomPromotion(
  state: PromotionBuilderState,
  catalog: readonly CatalogItem[],
  nextId: number,
): Promotion {
  const item = catalog.find((candidate) => candidate.id === state.itemId) || catalog[0];
  const fallbackItem = catalog.find((candidate) => candidate.id !== item.id) || item;
  const secondItem = catalog.find((candidate) => candidate.id === state.itemB && candidate.id !== item.id) || fallbackItem;
  const [targetType, targetValue] = (state.target || "cat:home").split(":");
  const targetItem = catalog.find((candidate) => candidate.id === targetValue) || item;
  const pct = Math.min(100, Math.max(1, Math.round(positiveNumber(state.pct)) || 1));
  const buy = Math.max(1, Math.round(positiveNumber(state.buy)) || 1);
  const get = Math.max(1, Math.round(positiveNumber(state.get)) || 1);
  const thresholdCents = Math.round(positiveNumber(state.threshold) * 100);
  const amountCents = Math.round(positiveNumber(state.amount) * 100);
  const minQty = Math.max(2, Math.round(positiveNumber(state.minQty)) || 2);
  const bundleCents = Math.round(positiveNumber(state.bundlePrice) * 100);
  const base = {
    id: `custom-${nextId}`,
    group: state.group || undefined,
    memberOnly: state.memberOnly,
    priority: 100 + nextId,
    custom: true,
  };
  const memberSuffix = state.memberOnly ? " (members)" : "";

  switch (state.type) {
    case "buyXGetY":
      return { ...base, type: state.type, name: `Buy ${buy} Get ${get} Free — ${item.name}${memberSuffix}`, params: { itemId: item.id, buy, get } };
    case "bundlePrice":
      return { ...base, type: state.type, name: `${item.name} + ${secondItem.name} bundle for $${(bundleCents / 100).toFixed(0)}${memberSuffix}`, params: { itemIds: [item.id, secondItem.id], priceCents: bundleCents } };
    case "volumeTier":
      return { ...base, type: state.type, name: `${minQty}+ ${item.name}: ${pct}% off${memberSuffix}`, params: { itemId: item.id, minQty, pct } };
    case "giftWithPurchase":
      return { ...base, type: state.type, name: `Free ${item.name} on orders over $${(thresholdCents / 100).toFixed(0)}${memberSuffix}`, params: { thresholdCents, itemId: item.id } };
    case "percentOffItems":
      return {
        ...base,
        type: state.type,
        name: `${pct}% off ${targetType === "cat" ? `all ${targetValue}` : targetItem.name}${memberSuffix}`,
        params: targetType === "cat" ? { cat: targetValue, pct } : { itemId: targetItem.id, pct },
      };
    case "percentOverThreshold":
      return { ...base, type: state.type, name: `${pct}% off orders over $${(thresholdCents / 100).toFixed(0)}${memberSuffix}`, params: { thresholdCents, pct } };
    case "fixedOffOverThreshold":
      return { ...base, type: state.type, name: `$${(amountCents / 100).toFixed(0)} off orders over $${(thresholdCents / 100).toFixed(0)}${memberSuffix}`, params: { thresholdCents, amountCents } };
    case "freeShipping":
      return {
        ...base,
        type: state.type,
        name: `${thresholdCents ? `Free shipping over $${(thresholdCents / 100).toFixed(0)}` : "Free shipping, always"}${memberSuffix}`,
        params: thresholdCents ? { thresholdCents } : {},
      };
  }
}
