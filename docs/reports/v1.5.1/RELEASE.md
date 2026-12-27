# SiteGuard v1.5.1 · Reliability and Privacy

[Open SiteGuard](https://pavanchow.github.io/siteguard-scorecard/) · [Testing dashboard](https://pavanchow.github.io/siteguard-scorecard/testing/#v1.5.1) · [Test source](https://github.com/pavanchow/siteguard-scorecard/tree/v1.5.1/frontend/tests)

## What changed

- Website Health warns before replacing a client summary or branding, even after a local save. Export a PDF to keep those details.
- A comparison disappears when its saved baseline expires or another tab removes it.
- Sample CSV exports identify fictional data in the file and filename.
- The manual sample remains readable without JavaScript.
- Manual workflow tests now open the Review Board directly. Browser runs also uncovered an offline reload failure on the review route and an inaccessible mobile progress label. Both are fixed.

## Recorded browser results

| Environment | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Chrome 159.0.8154.113 | 160 | 0 | 0 |
| Playwright Firefox 162.0.1 | 160 | 0 | 0 |
| Desktop Safari 27.4 | 160 | 0 | 0 |
| Pixel 7 emulation in desktop Chrome 159.0.8154.113 | 160 | 0 | 0 |

The four final runs recorded 640 executions of 160 distinct cases. The 138 Review Board cases include 26 adaptations from Web Platform Tests. The 16 Website Health cases exercise nine small-screen language layouts, protection of unsaved content, export privacy, task transfer and comparison removal. Six Sentinel cases check status filters and incident acknowledgment.

The CSV aligns cases and durations across environments. The four text logs retain the browser version, case names, timings and runner totals. Earlier diagnostic runs exposed the issues above, ambiguous selectors and Safari frame reload problems. Only final runs appear in these totals. Supplemental checks are reported separately. Local paths, ports, personal data and raw browser traces are excluded.

## Scope and limits

The matrix used a local production build on macOS 27.4 with Node 24.22.0 and npm 11.19.1. It ran before adding its own results to the dashboard. The dashboard then received a separate Chrome check. The build manifest covers the standalone release build including the results.

No physical phone, iOS Safari, screen reader or printer was tested. Desktop Safari uses WebDriver, keyboard activation, simulated input, in-memory files, a test frame and print CSS. Pixel 7 emulation runs in desktop Chrome. The checks use fictional data. They do not exercise a live scanner or Worker, measure scanner accuracy or certify security.

## Reproduce

Use the v1.5.1 source on macOS with Chrome installed and Safari Remote Automation enabled. Run the commands sequentially from the repository root.

```sh
npm ci --workspace frontend
node node_modules/playwright-core/cli.js install firefox
npm run test:matrix --workspace frontend
npm run test:firefox --workspace frontend
npm run test:safari --workspace frontend
npm run test:mobile-emulated --workspace frontend
node scripts/verify-reports.mjs v1.5.1
npm run --silent reproduce
```

To check downloaded release assets, put all files listed in SHA256SUMS beside it and run `shasum -a 256 -c SHA256SUMS`. Browser versions and timings can vary.
