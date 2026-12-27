# SiteGuard v1.5.4 · Project Reliability

[Open SiteGuard](https://pavanchow.github.io/siteguard-scorecard/) · [Testing dashboard](https://pavanchow.github.io/siteguard-scorecard/testing/#v1.5.4) · [Test source](https://github.com/pavanchow/siteguard-scorecard/tree/v1.5.4/frontend/tests)

## What changed

- Projects remembers when the latest verification cycle started. Expiring a report removes its contents without reactivating earlier decisions. Older backups cannot reconstruct dates already removed before this update.
- Unrecorded evidence stays with its project and task in the current tab across scheduling changes, switches and refreshes from another tab. Record a decision before leaving. Drafts are excluded from storage, backups and client reports.
- The queue and overdue reminders use the same assignment. A newer selected report supplies its owner and due date together, including cleared values. A newer follow-up review takes precedence over the report.

## Recorded browser results

| Environment | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Chrome 159.0.8154.113 | 194 | 0 | 0 |
| Playwright Firefox 162.0.1 | 194 | 0 | 0 |
| Desktop Safari 27.4 | 194 | 0 | 0 |
| Pixel 7 emulation in desktop Chrome 159.0.8154.113 | 194 | 0 | 0 |

The four final runs recorded 776 executions of 194 distinct cases. 138 Review Board cases · 22 Website Health cases · 9 Sentinel cases · 25 Projects cases. Ten new regressions cover expiry, drafts and assignment changes.

The CSV aligns cases and durations across environments. The four text logs retain the browser version, case names, timings and runner totals. Only final runs appear in these totals. Supplemental checks are reported separately. Local paths, ports, personal data and raw browser traces are excluded.

## Scope and limits

The matrix used a local production build on macOS 27.4 with Node 24.22.0 and npm 11.19.1. Six regression checks failed on the v1.5.3 baseline in Chrome. The recorded matrix covers the corrected production build before adding its results to the dashboard. The dashboard then received a separate Chrome check. The build manifest covers the standalone release build including the results.

No physical phone, iOS Safari, screen reader or printer was tested. Desktop Safari uses WebDriver, keyboard activation, simulated input, in-memory files, a test frame and print CSS. Pixel 7 emulation runs in desktop Chrome. The checks use fictional data. They do not exercise a live scanner or Worker, measure scanner accuracy or certify security.

## Reproduce

Use the v1.5.4 source on macOS with Chrome installed and Safari Remote Automation enabled. Run the commands sequentially from the repository root.

```sh
npm ci --workspace frontend
node node_modules/playwright-core/cli.js install firefox
npm run test:matrix --workspace frontend
npm run test:firefox --workspace frontend
npm run test:safari --workspace frontend
npm run test:mobile-emulated --workspace frontend
node scripts/verify-reports.mjs v1.5.4
npm run --silent reproduce
```

To check downloaded release assets, put all files listed in SHA256SUMS beside it and run `shasum -a 256 -c SHA256SUMS`. Browser versions and timings can vary.
