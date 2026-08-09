import {
  priceCart,
  type CatalogItem,
  type PricingResult,
  type Promotion,
} from "./pricing-engine";

export interface DealSuggestion {
  item: CatalogItem;
  savingsCents: number;
  trigger: string | null;
  alreadyInCart: boolean;
}

export interface DealFinderInput {
  catalog: readonly CatalogItem[];
  quantities: Readonly<Record<string, number>>;
  member: boolean;
  shippingCents: number;
  activeIds: readonly string[];
  promos: readonly Promotion[];
  current: PricingResult;
}

export function findDealSuggestions({
  catalog,
  quantities,
  member,
  shippingCents,
  activeIds,
  promos,
  current,
}: DealFinderInput): DealSuggestion[] {
  if (!current.lines.length || current.strategy !== "optimal") return [];
  const previousApplications = new Map(
    current.applied.map((application) => [application.id, application.amountCents]),
  );
  const suggestions: DealSuggestion[] = [];

  for (const item of catalog) {
    const cart = catalog
      .map((candidate) => ({
        itemId: candidate.id,
        qty: (quantities[candidate.id] || 0) + (candidate.id === item.id ? 1 : 0),
      }))
      .filter(({ qty }) => qty > 0);
    const next = priceCart({
      cart,
      member,
      shippingCents,
      activeIds,
      promos,
      strategy: "optimal",
    });
    const savingsCents = current.totalCents - next.totalCents;
    if (savingsCents < 0) continue;
    let trigger: string | null = null;
    let triggerScore = -1;
    for (const application of next.applied) {
      const increase = application.amountCents - (previousApplications.get(application.id) || 0);
      const score = (previousApplications.has(application.id) ? 0 : 1_000_000_000) + increase;
      if (increase > 0 && score > triggerScore) {
        trigger = application.name;
        triggerScore = score;
      }
    }
    if (savingsCents === 0 && !trigger) continue;
    suggestions.push({
      item,
      savingsCents,
      trigger,
      alreadyInCart: (quantities[item.id] || 0) > 0,
    });
  }

  return suggestions
    .sort((a, b) => b.savingsCents - a.savingsCents || a.item.name.localeCompare(b.item.name))
    .slice(0, 2);
}
