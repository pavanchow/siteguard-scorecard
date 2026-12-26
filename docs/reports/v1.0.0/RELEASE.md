# SiteGuard Scorecard v1.0.0

This release publishes the manual release review application, its test cases and reproducible test evidence. Reviews support local history, release comparison, follow-up queues, optional team sharing and printable reports.

## Results and provenance

Recorded local runs used macOS 27.4 and Node.js 24.22.0. The files below are sanitized copies of observed output. Browser versions and durations appear in their logs.

| Evidence | Tested application commit | Result |
| --- | --- | --- |
| desktop-chrome.txt | 814afd0 | Chrome 159.0.8154.113, 126 passed |
| desktop-firefox.txt | 814afd0 | Playwright Firefox 162.0.1, 126 passed |
| desktop-safari.txt | 814afd0 | Native Safari 27.4, 126 passed |
| cross-browser.csv | 814afd0 | The same 126 case names across three desktop browsers |
| android-emulated.txt | c843d92 | Pixel 7 emulation in desktop Chrome, 126 passed |
| security.txt | c843d92 | 10 local security regression tests passed |
| release-validation.txt | c843d92 application code | Fresh full suite before publication |
| release-mobile-validation.txt | c843d92 application code | Fresh emulation run before publication, 126 passed |
| dependency-audit.txt | Release lockfile | npm audit reported zero known vulnerabilities |

The release commit adds this report, its README link and release packaging. The application code and dependency lockfile are unchanged from c843d92. Each historical result applies to its recorded commit. A later commit does not inherit a test result automatically.

The full suite includes a 126-case browser matrix, ten local demo scenarios with a two-tab history check, workspace tests, 10 security tests and 18 mocked Worker tests. Node's demo-suite count includes a parent test. Counts from different suites overlap and should not be interpreted as unique security checks.

## Scope and limitations

- No real Android or iOS device was available. Android results use desktop Chrome device emulation. They do not establish Android Chrome or iOS Safari compatibility.
- Native desktop Safari runs use Apple WebDriver keyboard activation, DOM input events, in-memory file imports and inspection of the actual export blob. Exact viewport sizes use a test frame. Print checks activate the app's print CSS. Mouse hit testing, native file dialogs, saved PDFs and physical printer output are outside these 126 cases.
- Chrome and Firefox use Playwright contexts. Firefox is the Playwright browser build. These runs are not a statement about every installed Firefox version.
- The ten demo websites run locally with fictional ads, dialogs, redirects and delayed assets. They contain no live ads or malware.
- Security checks exercise the local team server's authentication, input rejection, revision conflicts and concurrency, plus literal HTML rendering in the review UI. They are focused regressions, not a comprehensive penetration test.
- Mocked Worker tests and manual UI tests do not measure scanner detection accuracy or false-positive rates. No third-party website was scanned for this report.
- Passing tests and zero audit findings are observations for the recorded environment and time. They do not prove that the software has no vulnerabilities.
- Some regression cases pause or replace browser APIs to reproduce timing and storage conditions. Results should be interpreted alongside the test source.

## Reproduce

Use Node.js 24, npm and Google Chrome. Check out this release tag. Run from the repository root.

```sh
npm ci
npm test
npm run test:mobile-emulated --workspace frontend
node node_modules/playwright-core/cli.js install firefox
npm run test:firefox --workspace frontend
npm audit
```

On macOS with Safari Remote Automation enabled, run `npm run test:safari --workspace frontend`. Run browser commands sequentially because they share a build directory. Security tests run inside `npm run test:workspace --workspace frontend` using a temporary key and data directory.

Test sources are included in GitHub's source archives under `frontend/tests`. The 26 Web Platform Tests adaptations retain their pinned source references and BSD license in `frontend/tests/wpt`. SiteGuard's own code is MIT licensed.

## Reading and verifying the evidence

Download the release assets together and run `shasum -a 256 -c SHA256SUMS`. Checksums detect changes to the published files and do not independently attest to the test environment.

Sanitization removes ANSI formatting, absolute local user paths and ephemeral loopback ports. Test outcomes, failure counts, case labels and browser versions are preserved. The logs use fictional review data. They contain no test keys, credentials, personal review notes or third-party scan results.

The public source includes tests for previously fixed issues involving stale imports, focus changes, duplicate labels, dates, comparison labels and search normalization. Report new security issues privately through the repository's security reporting link before public disclosure.
