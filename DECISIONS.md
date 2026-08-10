# Pricing Engine Decisions

This document records the rules that define a valid Goods & Sundry price. The UI is a demonstration client; `priceCart` in `lib/pricing-engine.ts` is the source of truth.

## Money and input normalization

- All money is represented as integer cents. Percentage discounts round to the nearest cent at the point where each promotion applies.
- Cart quantities are floored to whole numbers. Unknown items, zero quantities, and negative quantities do not create priced lines.
- Shipping is never negative and an empty cart has no shipping charge.
- Promotion IDs are configuration keys and must be unique across the supplied promotion set. Duplicate IDs throw `PricingConfigurationError` before the cart is evaluated; silently applying, dropping, or merging duplicate definitions would make the result ambiguous.
- Discounts are clamped to their remaining line, order, or shipping amount, so no component or final total can become negative.

## Promotion model and extensibility

A promotion is typed data: shared metadata plus a discriminated `type` and type-specific `params`. `PROMO_TYPES` registers the label, pricing phase, and application behavior for each kind. The included catalog demonstrates quantity deals, bundle prices, item percentages, volume tiers, order percentages, fixed order discounts, gifts, and shipping discounts.

Adding another instance of an existing kind only adds promotion data. Adding a genuinely new kind is intentionally contained: extend `PromotionParamsMap`, register its evaluator in `PROMO_TYPES`, add the exhaustive dispatcher case, and add builder fields only if the admin UI should create that kind interactively. The rest of combination search, explanations, receipts, and invariant infrastructure remains unchanged.

## Applicability, phases, and stacking

- Only active promotions participate. Coupon entry controls whether coupon-gated promotions are active; membership is an independent applicability gate.
- Active promotions without a `group` are mandatory and may stack with one another.
- Promotions sharing a `group` are mutually exclusive: a rule-constrained strategy may choose zero or one member of each group.
- Application order is deterministic: item-level phase first, then order-level phase, then shipping; ties use ascending priority and then promotion ID.
- Order thresholds inspect the subtotal after item-level discounts. This is deliberate and makes threshold behavior repeatable across all strategies.

## Pricing strategies

- **Stack all baseline** is a hypothetical comparison. It applies every active promotion and deliberately ignores exclusivity groups. It is the initial demo mode so the impact of having no stacking rules is visible; it is not presented as a valid rule-constrained checkout total.
- **Priority** enforces exclusivity by taking the first applicable promotion in each group under deterministic priority ordering. It is fast and predictable, but it does not promise the lowest total.
- **Best combo** enforces exclusivity and selects the allowed combination with the lowest shopper total. Ties prefer fewer applied promotions and then the lexicographically earlier applied-ID sequence, making repeated runs identical.

## Exact-search boundary and fallback

Best-combination search compiles the cart into indexed numeric state, explores group choices with reversible mutations, and builds the itemized explanation only for the winner. This avoids allocating and repricing a full receipt for every candidate.

The default exact-search boundary is 131,072 theoretical combinations. The required 200-line, 24-promotion fixture has 65,536 combinations and must be solved exactly within 50 ms. Above the configured `comboCap`, the engine deliberately falls back to Priority and puts an explicit explanation in `PricingResult.note`; it never silently labels that fallback as an exact optimum.

## Explainability and verification

Every successful promotion reports its amount and a shopper-readable explanation. Active promotions that do not apply report a reason, including failed gates, thresholds, missing items, and exclusivity losses. The receipt itemizes line, order, and shipping discounts and reconciles them to savings and the final total.

The invariant suite exercises non-negative totals, exact accounting, duplicate prevention, input-order independence, repeatability, brute-force optimality on small fixtures, and exact large-cart performance. The UI exposes the same suite for demonstration, while Vitest runs it as part of the repository verification gate.
