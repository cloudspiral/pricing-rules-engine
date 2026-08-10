# Deployment Guide

## Deployment target

The application is configured for OpenAI Sites and runs as a Cloudflare Worker through Vinext.

- Public site: [goods-sundry-pricing-engine.bridgingthings.chatgpt.site](https://goods-sundry-pricing-engine.bridgingthings.chatgpt.site)
- Sites project ID: `appgprj_6a79108bba1c8191bac79ebffbecd623`
- Configuration source: `.openai/hosting.json`
- Runtime entry: `worker/index.ts`

Reuse the existing Sites project ID for every release. Creating a second project would split version history and produce a different public URL.

GitLab publication and Sites deployment are separate actions. Pushing a commit updates the submission repository, but it does not automatically create or deploy a new Sites version.

## Prerequisites

- Node.js 22.13 or newer
- npm
- Access to the source repository
- A Codex environment authorized for the existing Sites project
- A clean, reviewed commit containing the intended release

No runtime secrets, D1 database, or R2 bucket are currently required. The Sites configuration explicitly sets `d1` and `r2` to `null`.

## Local development

Install exactly the locked dependencies and start the development server:

```bash
npm ci
npm run dev
```

Open the local URL printed by Vinext. The initial page should load the staged cart in Stack all baseline mode.

## Pre-release validation

Run the complete gate from the repository root:

```bash
npm ci
npm run verify
```

`npm run verify` must pass ESLint, TypeScript, all Vitest engine and UI tests, the adversarial invariant suite, the exact benchmark, and the production build.

Review the release diff and confirm that the source commit is the exact commit intended for deployment:

```bash
git status --short --branch
git rev-parse HEAD
git diff HEAD^ --stat
```

Do not include local requirement files, credentials, logs, or unrelated work in the release commit.

## Production artifact

Create the production build with:

```bash
npm run build
```

The build must produce the Worker server entry, static assets, and copied Sites metadata under `dist`. `build/sites-vite-plugin.ts` is responsible for including `.openai/hosting.json` in the artifact.

Do not substitute a raw `wrangler deploy` command for the Sites release workflow. Sites owns the project/version association, source metadata, and public URL.

## Publish a Sites release

Use the Sites hosting workflow available in an authorized Codex session:

1. Read `.openai/hosting.json` and reuse its `project_id`.
2. Obtain a short-lived source-repository credential when Sites requests one.
3. Push the exact release commit to the source repository.
4. Confirm the remote branch head matches the local release SHA.
5. Package the repository with the Sites packaging helper.
6. Save a new Sites version with the exact source commit SHA and packaged archive.
7. Deploy that saved version to the existing project.
8. Poll until the deployment reports a terminal success state.
9. Open the public URL and verify Stack all, Priority, and Best combo in the rendered application.

Deploying a new public version changes external state and should be done only with explicit release authorization. Record the Sites version number, source SHA, deployment status, and validation date in the submission handoff.

## Browser smoke test

After deployment, verify at minimum:

- The header, catalog, cart, strategy controls, receipt, deal finder, and admin panel render.
- Stack all is initially selected and displays the hypothetical-baseline warning.
- Grouped promotions are identified as ignoring exclusivity in Stack all.
- Priority removes the baseline warning and produces the expected deterministic result.
- Best combo removes the warning, performs exact evaluation, and has no fallback note for the included configuration.
- The “Why this price” panel explains applied and skipped promotions.
- The browser console has no runtime errors or hydration warnings.

For the staged cart used by the current implementation, the expected totals are:

| Mode | Expected total |
| --- | ---: |
| Stack all baseline | $138.72 |
| Priority | $188.28 |
| Best combo | $178.92 |

## Rollback

Sites keeps saved project versions. To roll back:

1. Identify the most recent known-good saved version and its source SHA.
2. Deploy that existing version to the same Sites project.
3. Wait for a successful terminal deployment status.
4. Repeat the browser smoke test.
5. Record the rollback version, SHA, reason, and result.

A source-code revert is optional for immediate recovery but should follow if the failed commit remains at the branch head.

## Current deployment snapshot

As inspected on August 9, 2026, the public project was active on Sites version 2, sourced from commit `ac9509f713499b9b873a9cffe5b7308a42534dcd`. That snapshot predates the completed requirements implementation at commit `99521f77616539c527abce7405fc315e2250a664`.

This is a time-specific record, not a permanent deployment claim. Reinspect the Sites project and record the new version and SHA after any subsequent release.

## Troubleshooting

- **Build fails:** confirm the Node version, run `npm ci`, and run the failing `lint`, `typecheck`, `test`, or `build` script independently.
- **Remote SHA differs:** stop the release. Confirm the intended branch and push before saving a Sites version.
- **Public page still shows old behavior:** compare the active Sites version SHA with the repository head; a GitLab push alone is not a deployment.
- **Best combo reports a fallback:** inspect the number of theoretical group choices and the supplied `comboCap`. The default exact bound is 131,072.
- **Hydration or console warnings appear:** treat the release as failed until the rendered client and server output agree.
