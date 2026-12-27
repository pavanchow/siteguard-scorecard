# SiteGuard v1.5.3 · Project Intelligence

[Open Projects](https://pavanchow.github.io/siteguard-scorecard/projects/) · [Project guide](https://github.com/pavanchow/siteguard-scorecard/blob/v1.5.3/docs/projects.md) · [Testing dashboard](https://pavanchow.github.io/siteguard-scorecard/testing/#v1.5.3) · [Test source](https://github.com/pavanchow/siteguard-scorecard/tree/v1.5.3/frontend/tests)

## What changed

- Open Projects for a local dashboard of websites, unresolved tasks and incidents. Attach saved Website Health and Review Board snapshots and import Sentinel exports to build a timeline.
- Compare the two most recent reports and reviews. Record completion, evidence-backed verification and reopening separately. See overdue work, upcoming reviews and expiring reports.
- Prepare a monthly PDF or Markdown summary with aggregate results. Owner names, project aliases, notes and incident narratives stay out of the client summary.
- Export one project or back up the entire Projects workspace. Preview conflicts by ID before restoring selected records. Projects remain local and backups are private plain-text JSON.

## Recorded browser results

| Environment | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Chrome 159.0.8154.113 | 184 | 0 | 0 |
| Playwright Firefox 162.0.1 | 184 | 0 | 0 |
| Desktop Safari 27.4 | 184 | 0 | 0 |
| Pixel 7 emulation in desktop Chrome 159.0.8154.113 | 184 | 0 | 0 |

The four final runs recorded 736 executions of 184 distinct cases. 138 Review Board cases · 22 Website Health cases · 9 Sentinel cases · 15 Projects cases. Projects checks include small screens, timeline, comparisons, reminders, verification, print privacy and backup conflicts.

The CSV aligns cases and durations across environments. The four text logs retain the browser version, case names, timings and runner totals. A preliminary print test found an empty monthly preview. The corrected print view was checked again in the browser and by extracting text from a Chrome PDF. Only final runs appear in these totals. Supplemental checks are reported separately. Local paths, ports, personal data and raw browser traces are excluded.

## Scope and limits

The matrix used a local production build on macOS 27.4 with Node 24.22.0 and npm 11.19.1. A separate keyboard check found that routing could move focus away from the workspace skip link. The full matrix was repeated after correcting focus handling. A separate Chrome check covers the final dashboard. The build manifest covers the standalone release build including the results.

No physical phone, iOS Safari, screen reader or printer was tested. Desktop Safari uses WebDriver, keyboard activation, simulated input, in-memory files, a test frame and print CSS. Pixel 7 emulation runs in desktop Chrome. The checks use fictional data. They do not exercise a live scanner or Worker, measure scanner accuracy or certify security.

## Reproduce

Use the v1.5.3 source on macOS with Chrome installed and Safari Remote Automation enabled. Run the commands sequentially from the repository root.

```sh
npm ci --workspace frontend
node node_modules/playwright-core/cli.js install firefox
npm run test:matrix --workspace frontend
npm run test:firefox --workspace frontend
npm run test:safari --workspace frontend
npm run test:mobile-emulated --workspace frontend
node scripts/verify-reports.mjs v1.5.3
npm run --silent reproduce
```

To check downloaded release assets, put all files listed in SHA256SUMS beside it and run `shasum -a 256 -c SHA256SUMS`. Browser versions and timings can vary.
