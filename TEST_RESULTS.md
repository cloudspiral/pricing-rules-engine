# Test Results

## Result summary

The complete validation gate passed for the requirements implementation on August 9, 2026 (America/Chicago). The tested implementation commit was `99521f77616539c527abce7405fc315e2250a664`.

Environment:

- Node.js `v22.23.2`
- npm `10.9.8`
- macOS

## Full validation gate

Command:

```bash
npm run verify
```

| Gate | Result | Evidence |
| --- | --- | --- |
| ESLint | Pass | Application, engine, worker, build helpers, and tests completed without lint errors. |
| TypeScript | Pass | `tsc --noEmit` completed without type errors. |
| Unit and UI tests | Pass | 2 test files, 24 tests. |
| Production build | Pass | Vinext/Vite generated the production Worker and static output. |

## Adversarial invariant suite

The invariant harness was run directly against the pricing engine. Individual suite times below are observed values from the validated machine and are not cross-platform guarantees.

| Invariant | Coverage | Result | Observed time |
| --- | --- | --- | ---: |
| Total never negative | 400 deterministic random carts across all three strategies | Pass | 13.1 ms |
| Money adds exactly | 200 carts using integer-cent reconciliation | Pass | 5.4 ms |
| No promotion applied twice | 200 carts plus malformed duplicate-ID configuration rejection | Pass | 4.0 ms |
| Order-independent | 150 carts with shuffled inputs | Pass | 5.2 ms |
| Repeatable | 100 carts priced twice with byte-equivalent results, excluding runtime measurement | Pass | 4.7 ms |
| Optimizer matches brute force | 40 deterministic random carts across every allowed group choice, including membership gates, thresholds, and tie cases | Pass | 26.4 ms |
| Large exact cart | 200 lines, 24 promotions, and 65,536 theoretical combinations | Pass | 42.3 ms worst pricing run |

The large-cart test also confirmed:

- No optimal-to-Priority fallback note
- The known exact total
- Deterministic output across repeated runs
- Completion inside the required 50 ms pricing budget

The entire large-benchmark test block, including fixture construction and repeated assertions, took 839.3 ms. The 50 ms requirement applies to the measured pricing invocation, not the surrounding test harness.

## Configuration and fallback coverage

Automated tests confirm that:

- Duplicate promotion IDs throw `PricingConfigurationError` before a pricing result is created.
- The error exposes code `DUPLICATE_PROMOTION_ID` and the duplicated `promotionId`.
- Active ungrouped promotions remain mandatory when eligible.
- Exclusivity groups permit zero or one promotion under Priority and Best combo.
- Order thresholds use the subtotal after item-level discounts.
- A deliberately low `comboCap` produces deterministic Priority fallback behavior.
- `PricingResult.note` explicitly reports fallback instead of presenting it as an optimum.

## User-interface coverage

Automated interaction tests confirm:

- Stack all is the initial selection.
- Its warning identifies the total as a hypothetical baseline.
- Grouped deals state that exclusivity is ignored in Stack all.
- Priority and Best combo enforce exclusivity wording.
- Switching away from Stack all removes the baseline warning.

## Rendered browser pass

A rendered local browser pass completed without console errors or hydration warnings.

| Mode | Observed staged-cart total | Result |
| --- | ---: | --- |
| Stack all baseline | $138.72 | Pass |
| Priority | $188.28 | Pass |
| Best combo | $178.92 | Pass |

The pass also checked the strategy descriptions, ignored-exclusivity label, warning transitions, itemized receipt, and pricing explanations.

## Scope and limitations

- Performance values describe the validated machine and Node runtime; functional exactness is asserted independently of timing.
- The benchmark guarantees exact search through the configured default bound of 131,072 theoretical combinations. Larger configurations deliberately fall back to Priority unless a caller supplies a higher cap.
- This validation covers the in-memory demonstration. It does not test payment processing, persistence, tax, inventory, or external services because the application does not implement them.
- The current public Sites deployment is a separately versioned artifact. Repository tests passing do not prove that the newest commit has been deployed; see [`DEPLOYMENT_GUIDE.md`](./DEPLOYMENT_GUIDE.md).
