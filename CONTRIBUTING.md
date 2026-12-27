# Contributing to SiteGuard

Start from the latest `dev`. Open pull requests against `dev`. Use [private reporting](SECURITY.md) for security issues.

## First contribution

- **Documentation only**. Edit a confusing step in the README or add a fictional example. Use GitHub’s editor on a branch from `dev`. No local setup is needed for wording changes.
- **Translations**. Improve a label in `frontend/src/components/language.ts`. Include the language and where the label appears. Keep saved status values unchanged.
- **Feedback**. [Report a bug](https://github.com/pavanchow/siteguard-scorecard/issues/new?template=bug.yml) with steps, expected behavior and browser details, or [suggest a feature](https://github.com/pavanchow/siteguard-scorecard/issues/new?template=feature.yml) with a concrete release workflow. Use fictional names and remove private notes, logos and customer data from screenshots.

## Code changes

1. Install Node 24, npm and Google Chrome. Run `npm ci` at the repository root.
2. Run `npm run dev:frontend` and use fictional reviews. Avoid committing notes, generated reports or environment files.
3. Add a regression test alongside the relevant browser or unit tests. Keep saved files readable and update the translated strings when changing the interface.
4. Run `npm test`, `npm run coverage`, `npm run build:frontend` and `npm audit`. For interface changes, check keyboard operation, mobile layout and print preview.
5. Describe the change, test results and any storage or compatibility implications. Update the changelog for user-facing changes.

Maintainers promote the tested dev commit to main by fast-forward. Pushing a tag such as `v1.2.3` on a commit from main publishes a GitHub release with the verified report as its notes. Tag only when ready to publish.

## Where to start

- Review logic and persisted formats live in `frontend/src/components/review.ts`. Keep it independent of React because the optional Node server uses it directly.
- For a new board label, add its English key and translations to the dictionaries in `language.ts`. Built-in topic names live in `review.ts`. Check all four languages, both themes, keyboard focus and print output.
- Add browser cases in `frontend/tests/matrix.mjs`. Keep the cases compatible with the Safari adapter. Use `frontend/tests/workspace.mjs` for full server, storage, file download and axe checks.
- Use the [physical device checklist](docs/device-checks.md) for iOS Safari, Android Chrome and screen readers. Record untested cases explicitly.

## Reproduce a release build

Use the Node and npm versions in the report, check out the release tag and run `npm ci` at the repository root. Run the following commands in a POSIX shell with no local environment files.

```sh
npm run --silent reproduce > build-hashes.txt
diff -u docs/reports/v1.1.1/build-hashes.txt build-hashes.txt
```

The command makes two separate static builds with team mode off, an empty Worker URL and UTC, compares every output path and SHA-256 digest, then prints the manifest. CI repeats the two-build check. Compare the manifest with the matching release starting at v1.1.0. Toolchain or platform changes may produce different output. This covers static assets only, excluding container images, source archives and customized deployments.

## Prepare release evidence

1. Run the full suite and each browser command from the README on the candidate. Save raw logs outside the checkout. Record the candidate SHA and environment.
2. Stage sanitized release evidence outside the repo. Remove local paths, ports, credentials and private data. Review the logs manually. Include `desktop-chrome.txt`, `desktop-firefox.txt`, `desktop-safari.txt`, `android-emulated.txt`, `cross-browser.csv` and `RELEASE.md`. The dashboard reads the browser version and Node test summaries from these logs at build time.
3. Move the complete report to `docs/reports/vX.Y.Z/`. Generate `build-hashes.txt` with the report present. In that folder run `shasum -a 256 RELEASE.md *.txt *.csv > SHA256SUMS` for this file set. Run `node scripts/verify-reports.mjs` at the root. Never alter earlier releases to reflect later runs.
4. Verify the dashboard, run the suite again and push to dev. After CI succeeds, fast-forward main, tag that commit and check the release attachments against the manifest.

## Website Health translations

Use [the English pack](frontend/src/components/health-locales/en.ts) as the key list. Each language has a separate file in [health-locales](frontend/src/components/health-locales/). Keep the same six positions in the comma-separated topics, actions and business impacts, and three effort sizes. Use no commas inside a single entry. Register new packs in [healthLanguage.ts](frontend/src/components/healthLanguage.ts) in the same order as the language picker. Preserve the distinction between a reported pass, a warning and an unknown result. Use fictional names when sharing screenshots.
