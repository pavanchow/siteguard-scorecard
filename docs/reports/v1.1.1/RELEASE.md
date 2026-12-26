# SiteGuard Scorecard v1.1.1

[Open SiteGuard](https://pavanchow.github.io/siteguard-scorecard/) · [Testing dashboard](https://pavanchow.github.io/siteguard-scorecard/testing/#v1.1.1) · [Test cases](https://github.com/pavanchow/siteguard-scorecard/tree/v1.1.1/frontend/tests)

## Fixes

- Independently created reviews using the same starter now compare consistently. Older files keep their original IDs. For comparisons with those files, use **Start next release** or reuse their exported template.
- Starter topics follow the selected language in the review, queue, comparison and Markdown export. Custom labels stay intact.
- An out-of-range due year preserves the previous date. SiteGuard checks that a snapshot can be read before saving it.
- Deleting the active snapshot restores the unsaved warning, including when another tab deletes it while history is closed.
- Replacing a draft with a different local review disconnects the previous team workspace.

## Recorded results

| Environment | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Chrome 159.0.8154.113 | 138 | 0 | 0 |
| Playwright Firefox 162.0.1 | 138 | 0 | 0 |
| Desktop Safari 27.4 | 138 | 0 | 0 |
| Pixel 7 emulation in desktop Chrome 159.0.8154.113 | 138 | 0 | 0 |

The 552 executions cover 138 distinct cases. Two new cases compare independent starter reviews and check French labels in the review, comparison, follow-up queue and Markdown. The CSV aligns names, outcomes and durations across all four runs. The source archives include 26 Web Platform Tests adaptations and their license under frontend/tests/wpt.

These sanitized logs document the fixes in [07c554d](https://github.com/pavanchow/siteguard-scorecard/commit/07c554d80439dba5ee65a283a9a13ad4843dd86d), tested on macOS 27.4 using Node 24.22.0 and npm 11.19.1. The root package still reported 1.1.0 during those runs. The release adds the version bump, documentation, report, dashboard totals and dashboard regression checks. The static build manifest covers the release with the new dashboard. The final dev checks run before promotion.

The full validation log includes ten fictional local sites, cross-tab history, workspace and accessibility checks, ten local security regressions, Worker type checking and 18 mocked Worker tests. The separate Chrome and security logs are excerpts of that run. Coverage is limited to selected review logic and Worker code. The audit result reflects the registry at test time. Local paths, ephemeral ports, terminal formatting and trailing whitespace were removed.

## Limitations

No physical Android or iOS device, iOS Safari, screen reader or physical printer was tested. Safari uses WebDriver keyboard activation, DOM input, in-memory files, export blobs, a test frame and print CSS. Mouse hit testing, native file dialogs and saved PDF output are outside that matrix. Firefox uses the Playwright build. Automated accessibility checks cover selected views and do not constitute certification.

No third-party website was scanned. These results do not measure scanner accuracy or false positives and cannot guarantee security.

## Reproduce

Check out v1.1.1 and run these commands sequentially from the repository root with Chrome installed. Safari requires macOS with Remote Automation enabled.

```sh
npm ci
npm test
node node_modules/playwright-core/cli.js install firefox
npm run test:firefox --workspace frontend
npm run test:mobile-emulated --workspace frontend
npm run test:safari --workspace frontend
npm run coverage
npm audit
node scripts/verify-reports.mjs
npm run --silent reproduce > build-hashes.txt
diff -u docs/reports/v1.1.1/build-hashes.txt build-hashes.txt
```

The reproduction command compares two static builds with the same toolchain and default settings. Other platforms, toolchains or customized deployments may produce different hashes. Container images and source archive metadata are outside the comparison.

Download all release attachments together and run `shasum -a 256 -c SHA256SUMS` in that directory. Checksums verify file integrity without independently attesting to test execution.
