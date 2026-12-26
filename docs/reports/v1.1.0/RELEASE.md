# SiteGuard Scorecard v1.1.0

Start with a guided checklist for a store, open-source project or general review. Download a reusable JSON template that keeps topic names and IDs while clearing the release name, owners, notes, dates and statuses. Review custom names before sharing a template.

Local history now charts up to 12 matching snapshots, with text equivalents and filters. The review board adds French and Brazilian Portuguese alongside English and Spanish, a light theme, a skip link and clearer keyboard focus. A download no longer clears the unsaved warning until the user confirms saving or stores a snapshot.

[Open SiteGuard](https://pavanchow.github.io/siteguard-scorecard/) · [Test dashboard](https://pavanchow.github.io/siteguard-scorecard/testing/) · [Source and test cases](https://github.com/pavanchow/siteguard-scorecard/tree/v1.1.0/frontend/tests)

## Test evidence

Local runs used macOS 27.4, Node 24.22.0 and npm 11.19.1. Browser runs exercised the application code in [eb14320](https://github.com/pavanchow/siteguard-scorecard/commit/eb14320a09b1bbf1a8712fe16e89381b2283834c). The release adds the evidence directory, which populates the new dashboard. The static build manifest includes that directory's results. CI checks the final release commit on dev before promotion.

| Environment | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Chrome 159.0.8154.113 | 136 | 0 | 0 |
| Playwright Firefox 162.0.1 | 136 | 0 | 0 |
| Desktop Safari 27.4 | 136 | 0 | 0 |
| Pixel 7 emulation in desktop Chrome 159.0.8154.113 | 136 | 0 | 0 |

The 544 executions cover 136 distinct cases, including ten new cases for languages, theme changes, starter checklists and trends. The CSV aligns case names and durations across environments. The 26 Web Platform Tests adaptations include attribution and license text in the source archives.

- The full validation log includes diagnostics, review tests, ten fictional local sites, cross-tab history, a Chrome run, workspace checks, ten local security regressions, Worker type checking and 18 mocked Worker tests. The separate Chrome and security logs are excerpts. Counts overlap.
- Coverage measures selected review logic and Worker code. It does not cover the entire interface. The dependency audit records the registry result at test time.
- An independent source review considered first-time developers, site owners and maintainers. Automated checks cover keyboard operation, focus, template privacy, and serious or critical axe findings on selected dark and light views and the dashboard. No human usability study or accessibility certification was performed.
- During development, adding trend filtering exposed ambiguous test selectors for the release name and snapshots. The final tests distinguish the history list from the chart and check updates to both.

## Limitations

No physical Android or iOS device was connected. No iOS Safari or screen-reader session was run. The [device checklist](https://github.com/pavanchow/siteguard-scorecard/blob/v1.1.0/docs/device-checks.md) records those gaps. Desktop Safari uses WebDriver keyboard activation, DOM input, in-memory files, export blobs, a test frame and print CSS. It does not test mouse hit targets, native dialogs, saved PDFs or printer output. Firefox uses the Playwright build. New translations have not had independent linguistic review.

The manual checklist records self-reported progress. These results do not measure scanner accuracy, false positives or the security of any website. No third-party website was scanned. Local regression checks and dependency audits cannot establish that software is vulnerability-free.

## Reproduce

Check out the v1.1.0 tag. With Google Chrome installed, run these commands sequentially from the root.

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
diff -u docs/reports/v1.1.0/build-hashes.txt build-hashes.txt
```

Safari requires macOS and Remote Automation. The reproduction command compares two independent output directories in the same toolchain, then lists SHA-256 hashes for the default static build. Different platforms, customized environments, container images and archive metadata are outside this comparison.

Download all release attachments together and run `shasum -a 256 -c SHA256SUMS` in that directory. Checksums check file integrity, without independently attesting to test execution. Logs remove local paths, ephemeral ports, terminal formatting and trailing whitespace. All review data is fictional.
