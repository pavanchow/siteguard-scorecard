# SiteGuard v1.5.2 · Safer Saves and Imports

[Open SiteGuard](https://pavanchow.github.io/siteguard-scorecard/) · [Testing dashboard](https://pavanchow.github.io/siteguard-scorecard/testing/#v1.5.2) · [Test source](https://github.com/pavanchow/siteguard-scorecard/tree/v1.5.2/frontend/tests)

## What changed

- Website Health detects a changed, deleted or expired saved plan. The open edits remain available. Choose a retention period and save a separate copy to keep both.
- Reopening a saved plan keeps its absolute expiry. Choose a new duration to renew it.
- Sending tasks to an existing Review Board opens a preview. Existing work is unchecked by default. Merge selected rows, replace the review or cancel.
- Sentinel previews portfolio imports. Add services with new IDs while preserving existing incidents, skip duplicate IDs or explicitly replace the portfolio. Start a new portfolio or replace the example before adding real services.

## Recorded browser results

| Environment | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Chrome 159.0.8154.113 | 169 | 0 | 0 |
| Playwright Firefox 162.0.1 | 169 | 0 | 0 |
| Desktop Safari 27.4 | 169 | 0 | 0 |
| Pixel 7 emulation in desktop Chrome 159.0.8154.113 | 169 | 0 | 0 |

The four final runs recorded 676 executions of 169 distinct cases. 138 Review Board cases · 22 Website Health cases · 9 Sentinel cases. New checks cover expiry, stale saves, task merging and portfolio imports.

The CSV aligns cases and durations across environments. The four text logs retain the browser version, case names, timings and runner totals. Only final runs appear in these totals. Supplemental checks are reported separately. Local paths, ports, personal data and raw browser traces are excluded.

## Scope and limits

The matrix used a local production build on macOS 27.4 with Node 24.22.0 and npm 11.19.1. It ran before adding its own results to the dashboard. The dashboard then received a separate Chrome check. The build manifest covers the standalone release build including the results.

No physical phone, iOS Safari, screen reader or printer was tested. Desktop Safari uses WebDriver, keyboard activation, simulated input, in-memory files, a test frame and print CSS. Pixel 7 emulation runs in desktop Chrome. The checks use fictional data. They do not exercise a live scanner or Worker, measure scanner accuracy or certify security.

## Reproduce

Use the v1.5.2 source on macOS with Chrome installed and Safari Remote Automation enabled. Run the commands sequentially from the repository root.

```sh
npm ci --workspace frontend
node node_modules/playwright-core/cli.js install firefox
npm run test:matrix --workspace frontend
npm run test:firefox --workspace frontend
npm run test:safari --workspace frontend
npm run test:mobile-emulated --workspace frontend
node scripts/verify-reports.mjs v1.5.2
npm run --silent reproduce
```

To check downloaded release assets, put all files listed in SHA256SUMS beside it and run `shasum -a 256 -c SHA256SUMS`. Browser versions and timings can vary.
