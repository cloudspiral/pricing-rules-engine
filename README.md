The reqs WERE read, actually :)

# Goods & Sundry Pricing Engine

An interactive checkout and promotion-rules engine built to make every pricing decision deterministic, extensible, safe, and explainable. The storefront demonstrates eight promotion kinds, exclusivity groups, coupon and membership gates, three pricing strategies, exact best-combination search, a live deal builder, and an adversarial invariant suite.

## Submission deliverables

- [`TECHNICAL_DOCUMENTATION.md`](./TECHNICAL_DOCUMENTATION.md) — architecture, public interfaces, pricing semantics, optimizer design, extension points, and constraints
- [`DEPLOYMENT_GUIDE.md`](./DEPLOYMENT_GUIDE.md) — local setup, validation, Sites release procedure, smoke tests, rollback, and current deployment snapshot
- [`TEST_RESULTS.md`](./TEST_RESULTS.md) — full verification, invariant and benchmark evidence, and rendered-browser results
- [`AI_USAGE_LOG.md`](./AI_USAGE_LOG.md) — AI contribution disclosure, human decisions, and verification safeguards
- [`DECISIONS.md`](./DECISIONS.md) — high level, architecture, monetary, ordering, exclusivity, optimization, and safety decisions

## Run locally

Node.js 22.13 or newer is required.

```bash
npm install
npm run dev
```

Open the local URL printed by the development server. The staged cart is populated so the differences among promotion strategies are immediately visible.

## Pricing strategies

- **Stack all baseline** applies every active promotion and intentionally ignores exclusivity. It is a hypothetical comparison showing what happens without stacking rules, not a valid rule-constrained checkout total.
- **Priority** permits at most one promotion per exclusivity group and selects the first applicable option by priority and promotion ID.
- **Best combo** permits at most one promotion per group and deterministically selects the allowed combination with the lowest total.

Active ungrouped promotions always apply when eligible. Item promotions run before order promotions, and order promotions run before shipping promotions. Order thresholds use the subtotal after item discounts. The receipt's “Why this price” panel explains every applied promotion and why other active promotions were skipped.

## Architecture

- `lib/pricing-engine.ts` owns promotion types, deterministic evaluation, validation, exact combination search, itemized results, and invariants.
- `lib/promotion-builder.ts` normalizes admin form input into valid typed promotion data.
- `lib/deal-finder.ts` reprices one-item cart alternatives to surface explainable deal opportunities.
- `app/page.tsx` is the interactive demonstration client; it does not duplicate pricing rules.

Money is represented as integer cents and discounts are clamped to the remaining line, order, or shipping amount. Duplicate promotion IDs fail before evaluation with `PricingConfigurationError`, preventing a definition from being applied twice.

## Extending promotions

To add another promotion using an existing kind, add a data object to `PROMOS` or create it through the engine admin. No pricing control flow changes are needed.

To introduce a new kind:

1. Add its parameter shape to `PromotionParamsMap`.
2. Register its phase, label, and evaluator in `PROMO_TYPES`.
3. Add the exhaustive dispatcher case.
4. Add admin-builder fields only if business users should create that kind in the demo UI.

Combination search, receipts, skipped reasons, and the invariant harness consume the shared registry and result types.

## Exact-search guarantee

Best-combination search uses indexed numeric state and reversible mutations, then creates the rich receipt only for the winning combination. The default `comboCap` is 131,072 theoretical combinations. The included benchmark solves a 200-line cart against 24 promotions—65,536 allowed combinations—exactly within a 50 ms budget.

Configurations above `comboCap` fall back deterministically to Priority and expose that decision in `PricingResult.note`; the fallback is never silently represented as an optimum. Callers can provide a different `comboCap` when they control the workload and latency budget.

## Validate

```bash
npm run verify
```

This runs ESLint, TypeScript, the unit and interaction tests, the adversarial invariant suite, the exact performance benchmark, and a production build. See [`DECISIONS.md`](./DECISIONS.md) for the complete pricing contract and tradeoffs, and [`TEST_RESULTS.md`](./TEST_RESULTS.md) for the recorded validation evidence.

The original design handoff is preserved under the ignored `work/design-handoff` directory.
