# Technical Documentation

## System purpose

Goods & Sundry is an interactive promotion-rules engine and checkout demonstration. It evaluates a cart against configurable promotions, produces an itemized and explainable receipt, and lets a user compare three pricing strategies. The application is deterministic: the same catalog, cart, promotion configuration, shopper state, and strategy produce the same pricing result.

The project is a client-side demonstration. Promotion and cart state are kept in memory; there is no database, authentication system, payment processor, or external checkout API.

## Technology stack

- React 19 and TypeScript for the application and pricing engine
- Vinext and Vite for the application framework and build pipeline
- Cloudflare Workers for the production runtime
- OpenAI Sites for project packaging and deployment
- Vitest and Testing Library for engine and UI tests
- ESLint and TypeScript for static validation

Node.js 22.13 or newer is required.

## Architecture

The application follows a one-way pricing flow:

1. `app/page.tsx` holds the demonstration cart, active-promotion selection, member state, and selected strategy.
2. The UI calls `priceCart` from `lib/pricing-engine.ts` with those inputs.
3. The engine rejects duplicate promotion IDs, normalizes cart lines, and filters active promotions.
4. The selected strategy determines which grouped promotions may be evaluated.
5. Promotions run in deterministic phase, priority, and ID order.
6. The engine returns a `PricingResult` containing totals, line discounts, order discounts, shipping discounts, applied promotions, skipped reasons, timing, and an optional fallback note.
7. The UI renders the result without reimplementing pricing logic.

Supporting modules have narrow responsibilities:

- `lib/promotion-builder.ts` converts admin-form input into typed promotion instances.
- `lib/deal-finder.ts` reprices one-item cart alternatives to find explainable deal opportunities.
- `worker/index.ts` is the Cloudflare Worker entry point. It handles the image-optimization route and delegates application traffic to the Vinext app-router entry.
- `build/sites-vite-plugin.ts` copies Sites metadata into the production artifact.

## Domain model and public API

`CatalogItem` defines a sellable item. `CartItem` identifies an item and quantity. `Promotion` is a discriminated union whose `type` selects one entry from `PromotionParamsMap`.

The registry contains eight promotion kinds:

| Promotion kind | Phase | Behavior |
| --- | ---: | --- |
| `buyXGetY` | Item | Discounts free units after a qualifying quantity is purchased. |
| `bundlePrice` | Item | Prices one or more complete item sets at a fixed bundle price. |
| `percentOffItems` | Item | Applies a percentage to a matching item or category. |
| `volumeTier` | Item | Applies a percentage after an item reaches a quantity threshold. |
| `percentOverThreshold` | Order | Applies a percentage after the post-item-discount subtotal reaches a threshold. |
| `fixedOffOverThreshold` | Order | Applies a fixed order discount after the post-item-discount subtotal reaches a threshold. |
| `giftWithPurchase` | Order | Makes one qualifying cart item free after the subtotal threshold is reached. |
| `freeShipping` | Shipping | Removes shipping, optionally after a subtotal threshold. |

The stable pricing interface is:

```ts
priceCart(input: PriceCartInput): PricingResult
```

Important `PriceCartInput` fields are the cart, shopper membership, shipping amount, optional active IDs, promotion definitions, catalog, strategy, and `comboCap`. The default strategy is `optimal`, while the demonstration UI initially selects `stack-all` to show the no-rules comparison baseline.

`PricingResult.note` is `null` during normal evaluation. If an optimal request exceeds its configured exact-search bound, the engine falls back to Priority and records that decision in `note`.

Duplicate promotion IDs are configuration errors. `priceCart` throws the exported `PricingConfigurationError` before evaluation with:

- `code: "DUPLICATE_PROMOTION_ID"`
- `promotionId`: the duplicated identifier

## Promotion semantics

### Active and gated promotions

If `activeIds` is `null`, every configured promotion is active. Otherwise, only listed IDs are active. Active does not necessarily mean applied: membership gates, coupon codes represented by activation, cart contents, thresholds, and already-consumed discount room can make an active promotion ineligible.

Active ungrouped promotions are mandatory and are attempted whenever their phase is reached. An exclusivity group permits zero or one selected promotion in Priority and Best combo modes.

### Evaluation order

Promotions are ordered by:

1. Phase: item, then order, then shipping
2. Numeric priority, with lower values first
3. Promotion ID, lexicographically

Order thresholds are evaluated from the subtotal after item-level discounts. Every discount is clamped to the remaining eligible line, order, or shipping amount, so totals and individual components cannot become negative.

All monetary values use integer cents. Percentage results are rounded once at the point where the discount is calculated.

## Pricing strategies

### Stack all baseline (`stack-all`)

This mode applies every active promotion and intentionally ignores exclusivity groups. It is a hypothetical comparison that answers, “What would happen without stacking rules?” It is not a valid rule-constrained checkout outcome.

### Priority (`greedy`)

This mode enforces exclusivity. It examines grouped promotions in priority and ID order and selects the first applicable promotion in each group. Its result is deterministic and fast, but it does not promise the lowest possible total.

### Best combo (`optimal`)

This mode enforces exclusivity and searches all allowed group choices for the lowest shopper total. A group contributes its available promotions plus a “select none” choice. Ties are resolved by:

1. Lowest total
2. Fewest applied promotions
3. Lexicographically smallest joined list of applied promotion IDs

The default `comboCap` is 131,072 theoretical combinations. Configurations above that value use the explicit Priority fallback rather than running an unbounded interactive search.

## Exact optimizer

The optimal path compiles cart lines into indexed item and category lookups. Search uses integer-cent numeric state, reusable buffers, and reversible mutation logs. Each recursive choice mutates only the necessary values and rolls them back after visiting that branch; it does not clone a rich receipt for every candidate.

The search calculates totals and deterministic tie-break keys. After it identifies the winning promotion set, the rich evaluator runs once to generate line itemization, applied explanations, skipped reasons, and the final `PricingResult`.

This design guarantees exact evaluation for the supported search space while keeping the included 65,536-combination benchmark within its 50 ms pricing budget on the validated environment.

## User interface

The checkout UI includes:

- Strategy controls with shared descriptions
- An initial Stack all baseline warning and ignored-exclusivity labels
- An itemized receipt and “Why this price” explanations
- Member and promotion activation controls
- A promotion-admin panel backed by the shared registry
- A deal finder that uses the same pricing engine
- A visible invariant-test panel

Switching from Stack all to Priority or Best combo removes the baseline warning and restores rule-constrained exclusivity messaging.

## Extending the engine

To add another promotion instance of an existing kind, add a typed object to `PROMOS` or create one through the admin builder. No evaluator control flow needs to change.

To add a new promotion kind:

1. Add its parameter type to `PromotionParamsMap`.
2. Register its label, phase, and rich evaluator in `PROMO_TYPES`.
3. Add the exhaustive dispatcher case.
4. Implement equivalent fast-search behavior if the promotion participates in Best combo.
5. Add admin fields if the kind should be creatable from the demo UI.
6. Add focused evaluator, optimizer-differential, invariant, and UI tests.

## Safety and verification

The implementation protects these invariants:

- No negative line, order, shipping, or final total
- Exact integer-cent addition
- No promotion applied more than once
- Duplicate promotion definitions rejected before pricing
- Input-order independence
- Repeatable byte-equivalent pricing output, excluding measured runtime
- Fast optimizer agreement with brute-force rich evaluation
- Explicit, deterministic fallback above the exact-search bound

See [`DECISIONS.md`](./DECISIONS.md) for design rationale and [`TEST_RESULTS.md`](./TEST_RESULTS.md) for the recorded validation evidence.

## Current constraints

- State resets when the browser session reloads.
- The demo does not persist promotion configurations.
- Coupon activation is demonstrated in application state rather than validated by a backend.
- There is no inventory, tax, currency-conversion, payment, or fulfillment integration.
- Sites storage bindings are intentionally absent: both D1 and R2 are `null` in `.openai/hosting.json`.
