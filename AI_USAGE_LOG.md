# AI Usage Log

## Disclosure summary

AI tools assisted with visual design, implementation, verification, documentation, and one generated social-preview asset. The project owner made the product decisions, clarified requirements, approved the implementation plan, handled repository credentials, and reviewed the resulting application.

This log is a task-level summary. Exact prompt transcripts and model-version identifiers were not retained, so they are not reconstructed here.

## Tools and contributions

| Tool | Phase | Contribution |
| --- | --- | --- |
| Claude | Design only | Assisted with the visual direction, layout, and styling concept. Claude was not used to implement the pricing engine or verify its behavior. |
| OpenAI Codex / CloudSpiral | Initial implementation | Created the React/Vinext application, pricing-engine foundation, interactive checkout, promotion administration, tests, Sites configuration, and initial documentation. |
| OpenAI Codex / CloudSpiral | Requirement completion | Audited the Project 5 requirements, implemented duplicate-ID validation, clarified strategy semantics in the UI, added the exact allocation-conscious optimizer, expanded differential/invariant/UI tests, and completed architectural decisions and submission documentation. |
| OpenAI Codex / CloudSpiral | Verification and publication | Ran linting, type checking, automated tests, the performance benchmark, the production build, rendered-browser checks, and Git/GitLab publication checks. |
| OpenAI image generation | Asset creation | Generated `public/og.png`, the social-preview/Open Graph card included in the application. |

No other AI tools were disclosed for this project.

## Human decisions and oversight

The project owner:

- Selected Project 5, the promotion rules engine.
- Clarified that Stack all is intentionally a hypothetical no-rules comparison and may ignore exclusivity violations.
- Chose to keep Stack all as the initial mode.
- Reviewed and approved the requirements-completion plan before implementation.
- Supplied the clarification that Claude's contribution was design only.
- Completed the GitLab credential setup needed to publish the repository.
- Requested and reviewed the required submission deliverables.

## Verification safeguards

AI-generated implementation work was checked against the source requirements and the actual repository rather than accepted from description alone. The completed work was validated with:

- ESLint
- TypeScript compilation checks
- 24 automated unit and UI tests
- Deterministic randomized invariant tests
- Differential optimizer-versus-brute-force tests
- The 200-line, 24-promotion exact benchmark
- A production build
- A rendered browser pass across all three strategies
- Local and remote Git commit-SHA comparison

Known boundaries are recorded explicitly: Stack all is not a rule-constrained outcome, exact optimization has a documented combination bound, larger requests report their Priority fallback, and GitLab publication is separate from Sites deployment.

## Authorship note

The repository is an AI-assisted project under human direction. AI outputs were iterated on and tested, and the final submission remains the project owner's responsibility.
