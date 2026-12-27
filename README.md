<p align="center">
  <img src="frontend/public/favicon.svg" width="88" height="88" alt="SiteGuard logo">
</p>
<h1 align="center">SiteGuard Scorecard · Website Health Edition</h1>
<p align="center">Turn a website report into a plan, hand it to your team and monitor service health.</p>
<p align="center">
  <a href="https://pavanchow.github.io/siteguard-scorecard/#health"><strong>Try Website Health</strong></a> ·
  <a href="https://pavanchow.github.io/siteguard-scorecard/sentinel/">Sentinel</a> ·
  <a href="https://pavanchow.github.io/siteguard-scorecard/#review">Review Board</a> ·
  <a href="docs/sentinel.md">Set up monitoring</a> ·
  <a href="https://github.com/pavanchow/siteguard-scorecard/releases/tag/v1.5.4">v1.5.4 release</a>
</p>

## Track progress across websites

[Open Projects](https://pavanchow.github.io/siteguard-scorecard/projects/) and choose **Explore example** to compare two reports, follow an incident and generate a monthly update. For real work, create a project, attach saved reports and reviews, and import a Sentinel portfolio. [Project guide](docs/projects.md)

Projects stores private snapshots on this device. Monthly summaries omit names and notes. JSON backups include them. Matching IDs require explicit selection before replacement.

## From report to handoff

[Open Website Health](https://pavanchow.github.io/siteguard-scorecard/#health) and choose **Try a sample report**. The fictional example works without sending a website address. Choose **Simple** for a plain-language summary, **Professional** for business impact, or **Technical** for available evidence.

1. Choose tasks, adjust priorities and effort, then assign owners and deadlines. Marking work done updates the plan while preserving the original score.
2. Preview the selected actions. Export a branded PDF, CSV or Markdown, prepare a GitHub issue draft or transfer open tasks to Review Board. Names and deadlines are opt-in. Technical evidence and the submitted address are excluded from plan exports.
3. Give the project an alias and save a local summary for 1, 7, 30 or 90 days. Compare successive reports or delete saved copies from the browser. Save only on a trusted device.

The optional scanner sends the submitted address to the service shown on the form. Website Health has nine core language packs, including Arabic and Telugu. Some interface text and technical details remain in English.

[Agency and privacy guide](docs/website-health.md) · [Embeddable lesson](https://pavanchow.github.io/siteguard-scorecard/example/) · [Contribute translations](CONTRIBUTING.md#website-health-translations)

**v1.5.4 · Project Reliability** [Release notes and browser results](#published-test-evidence-for-v154)

## Start here

| I want to… | Start with | Where it runs |
| --- | --- | --- |
| See which services need attention | [Sentinel demo](https://pavanchow.github.io/siteguard-scorecard/sentinel/) with fictional incidents | Browser |
| Monitor my own services continuously | [Schedule HTTPS checks](docs/sentinel.md#schedule-https-checks) or [import observations](docs/sentinel.md#use-existing-health-observations) | Node 24 on your host or CI runner |
| Give my team a shared dashboard | [Connect a read-only feed](docs/sentinel.md#optional-self-hosted-feed) | Private team server |
| Review a release and assign follow-ups | [Manual review board](#manual-review-board) or [sample release comparison](https://pavanchow.github.io/siteguard-scorecard/?example=compare) | Browser, no account required |

## Sentinel command center

Open the [fictional portfolio](https://pavanchow.github.io/siteguard-scorecard/sentinel/) and compare **Checkout** with **Orders**. Checkout reported a failure. Orders stopped reporting. Sentinel marks one **Offline** and the other **Missing** so the team can distinguish an outage from a gap in monitoring.

1. Select **Checkout** to inspect response times, the latest deployment and timestamped observations.
2. Assign an owner and acknowledge the incident. Repeated failures stay on the same timeline.
3. Under **Record a current observation**, choose **Up** and enter **200** milliseconds. This is below the demo service’s threshold. A fresh healthy observation confirms recovery. Add a postmortem to record what changed.

**GitHub Pages hosts the interface.** It never polls service endpoints. Choose **New portfolio** before entering real data, or import a Sentinel JSON file. Export edits before closing the tab. Files include owners, deployment IDs and postmortems. Keep them private.

### Run Sentinel locally

With Node 24 installed, run these commands from the repository root. The CLI requires no dependency installation.

```sh
node scripts/sentinel.mjs add checkout "Store checkout" 800 10
node scripts/sentinel.mjs status
```

This registers a service with an 800 ms response threshold and a 10-minute freshness window. It starts as **Missing** until a measurement arrives. Import `.sentinel/sentinel.json` in the command center to see it.

For continuous monitoring, [configure your own health endpoints](docs/sentinel.md#schedule-https-checks) and run the watcher on a host that stays online. The CLI emits changes as JSON lines. It does not send external notifications. Certificate and domain reminders use dates you supply. Availability is the share of successful observations, excluding gaps.

## Manual review board

![SiteGuard showing a fictional store with four topics passed and two to review](docs/scorecard.png)

### Getting started

1. Choose **Take a tour** on the sample. Name a practice release, set a status and owner for Security headers, then choose **Use this review** to continue editing. Close the tour to discard the practice entries.
2. For a separate history, choose **Local project** before starting a review. Enter a case-sensitive name and choose **Create or switch**. Save a snapshot to keep the project in the picker. Existing snapshots stay in **Default**, which opens on reload. Switching closes the current review and prompts before discarding unsaved edits.
3. Save two snapshots in the same project. Open **Local history → Compare snapshots**, pick a baseline and a second snapshot, and read the changes in reviewed topics, follow-ups and exclusions. Completion changes use percentage points when both snapshots have applicable topics. The open draft stays untouched.
4. On a phone, use the bottom bar to jump to the release name, focus an unreviewed topic or download the editable JSON.

### Pick up where you left off

- Open **Local project** for a dashboard sorted by the latest saved snapshot. Each card shows the release, save time, completion and open follow-ups. Select a project and open **Local history** to resume a snapshot. Unsaved edits do not change these totals.
- On a private device, enable **Draft recovery → Remember unfinished reviews on this device** for the selected project. SiteGuard writes checklist edits, including notes, to local browser storage. Return to the same project and choose **Restore draft** by name and time. Each editing session has its own copy. Restoring starts a new session and keeps the original available for manual deletion.
- Saving a snapshot or confirming a JSON download clears the active session’s recovery copy. Closing a review or switching away can leave an unfinished copy. Delete individual copies in **Draft recovery** or turn recovery off to delete all recovery copies in that project across tabs. This leaves snapshots and branding intact. Browser storage can fill up or be cleared. Keep a separate JSON backup.

### Prepare a handoff

- **Review readiness** points to unreviewed topics, unassigned follow-ups, missing deadlines and overdue work. Select a count to jump to the first match. One topic can count in multiple groups. These are planning reminders, not a security rating.
- In **Follow-up queue**, filter by exact owner or an inclusive **Due by** date, which excludes undated items. **Export matching items** previews just those results for Markdown or a GitHub issue draft. Notes are optional. **Export follow-ups** on the main checklist still exports the full queue.
- In **Local history → Compare snapshots**, select two snapshots and choose **Print this comparison** to print their names, timestamps and changes separately from the open review. Choose **Save as PDF** in the browser to keep a copy.
- Comparisons show owner and deadline changes. **Show and print changed notes** reveals before and after text, including notes on removed topics. Leave it off to hide those details. The standalone comparison has its own setting. For an active draft report, **Omit topic notes and exclusion reasons** also hides the note changes in print.
- Under **Report branding**, save the organization, preparer, title, accent and logo with **Save project branding**. New reviews in the same local project reuse them. **Clear project branding** removes the saved settings. The executive summary stays with the current view. Recovery copies and branding are excluded from history backups and team sharing.
- In **Take a tour**, keyboard focus moves to the first field of each step and then to the summary heading. Step announcements include the position and topic.

### Bring in a review or share a spreadsheet

In **Import preview and CSV**, choose or drop one SiteGuard review JSON file (up to 256 KiB). Check the title and counts before choosing **Open** or, with a draft open, **Compare**. For a history archive, use **Restore history** instead.

**Download CSV** exports all topics, statuses, owners and deadlines in the selected language. Notes and exclusion reasons are opt-in. Formula-like values receive an apostrophe prefix. Keep JSON for editing and re-import. CSV is for spreadsheets only.

### Customize a PDF

Open **Report branding** to add a report title, an accent stripe and a PNG or JPEG logo up to 2 MiB. Check the preview, then choose **Print / PDF**. Unsaved branding changes reset when switching reviews. JSON, history backups and team reviews omit it.

[Suggest an improvement](https://github.com/pavanchow/siteguard-scorecard/issues/new?template=feature.yml) or [make a first contribution](CONTRIBUTING.md#first-contribution).

## From sample to handoff

1. **Explore the sample.** Expand any of the six topics. The example grade is fictional and the sample works without JavaScript.
2. **Start a review.** Name the release. Add up to 24 custom topics alongside the six defaults. Every topic starts as *Unreviewed*. Choose *Follow up* to record an owner, optional due date and next step, or *Reviewed* to count a topic towards completion. Choose *Not applicable* to exclude a topic from the total and record why.
3. **Keep an editable copy.** Choose **Save JSON** and verify the download before selecting **I saved the JSON file**. A local snapshot also clears the unsaved warning. **Open JSON** restores the checklist for the next review.
4. **Share open work.** Choose **Export follow-ups** for a Markdown task list with owners. Review the preview, then copy or download it. Notes are excluded unless selected. Nothing posts to GitHub automatically.
5. **Share a report.** Choose **Print / PDF** to include every topic and note, even when the sample rows are collapsed.
6. **Start next release.** Save the current review first. By default, this keeps topics and owners and clears the release name, due dates, statuses and notes. Select **Carry open follow-ups into next release** before confirming to keep pending items, including their dates and notes. They appear as *Still open* in the comparison.

The manual checklist tracks progress. It does not assign a security grade. Editing requires JavaScript but needs no account or backend.

### Reuse a checklist

Choose **Core checklist**, **Store launch**, **Open-source release**, **Agency handoff** or **Community website**. Add or remove custom topics and choose **Download template**. The JSON keeps topic names and IDs, clears the project, owners, dates and notes, and resets every status. Check custom names before sharing. Use **Open JSON** to start a new review from the template. **Next unreviewed topic** moves keyboard focus directly to the next status field.

New reviews created from the same starter share topic IDs. This keeps comparisons consistent across languages. Starter names follow the selected language in the board, queue, comparisons and Markdown. JSON retains the original names and IDs. Earlier files with randomly assigned IDs remain unchanged. To compare against one of those files, create the next review from its downloaded template or use **Start next release**.

### Track completion

Choose **Local history → Completion trends** after saving a snapshot. Filter snapshot names by a shared project prefix to compare releases. The chart shows up to 12 matches in chronological order, each with its reviewed and applicable counts and open follow-ups. An entirely excluded review has no completion percentage. The chart uses saved snapshots only.

### Find the next action

Open **Follow-up queue** to see open items in deadline order, with undated items last. Search by topic or owner, combine **Overdue only** and **Unassigned only**, or choose **Go to topic** to edit the matching row. Filters apply to the queue and its matching-item export. The checklist, CSV, JSON and printed review retain all topics.

### Compare two releases

[Open the editable March and April example](https://pavanchow.github.io/siteguard-scorecard/?example=compare). One follow-up is resolved and one remains open. Change Cookie flags to *Reviewed* and watch the comparison update. Save a snapshot to keep edits.

For real releases, open the newer review. Choose **Compare JSON** and select the previous file, or choose **Compare** beside a snapshot in **Local history**. The current draft stays open. Starting the next release compares against the previous draft automatically. Only a change from Follow up to Reviewed counts as resolved. Excluded and reset topics are shown separately.

### Report for a release meeting

Enter the organization and author under **Report branding** and the executive summary under **PDF report settings**. Choose **Print report** and select **Save as PDF** in the browser. Turn off browser headers and footers for a clean page. The executive summary resets when switching releases. By default the report includes all current notes. Select **Omit topic notes and exclusion reasons** to remove those fields from print. Check the summary, topic titles, owners, dates and active comparison before sharing because those remain visible. This option applies only to printing.

### Work offline or switch languages

Open the production page online first. Once the app has cached its files, reopen it offline in the same browser profile. Use the browser’s install or Add to Home Screen option where available. Save a snapshot or JSON before closing. Offline caching keeps the app files only. GitHub and team sharing require a connection.

Choose **English**, **Español**, **Français** or **Português** (Brazil) on the review board. Switch between light and dark themes in the same toolbar. This changes labels and exports for this session and preserves entered text. Dates become overdue the day after the deadline in the device’s local time. Switching away from *Follow up* removes its date.

### Move local history between browsers

Under **Local history**, choose **Back up history** to download the selected project’s saved snapshots as one plain-text JSON file. Back up each project separately. Save current edits as a snapshot first if they should travel too. In the destination browser select the receiving project first, then choose **Restore history**, select the backup (up to 16 MiB) and confirm. Use **Open JSON** for an individual review instead.

When local history is open in two tabs of the same browser profile, saving, restoring or deleting snapshots updates both lists. In-progress drafts stay separate.

Restore validates the whole backup, preserves original timestamps and skips identical copies. Conflicting snapshots or insufficient storage stop the import and roll back new entries. The current draft stays open. Store the backup privately because it includes every saved note, even when notes are hidden in a PDF.

### Where the data goes

Projects group snapshots within the same browser profile and share its storage and access permissions. Project names are visible in storage. A named project stays in the picker while it has snapshots, saved branding or recovery data. By default, drafts stay in memory. **Local history → Save snapshot** stores a plain-text copy in this browser until deleted or browser data is cleared. Anyone using this profile and other apps served from the same origin can access it. Export JSON for a backup. Opening a snapshot creates an editable copy. Deleting a snapshot leaves the current draft intact. If that snapshot backed the draft, the unsaved warning returns even when another tab deletes it. JSON files and printed copies include notes in plain text. Copied or downloaded Markdown can also include follow-up notes. Review them before sharing.

**Export follow-ups** includes owners and dates. Enter a GitHub repository as `owner/repository` to open an issue draft. Opening it sends the preview to GitHub in the URL, which can remain in browser history. Notes are opt-in. Only submit on GitHub after checking the preview. Copy Markdown for long drafts.

The reader accepts SiteGuard manual reviews up to 256 KiB. Custom topics or dates use `siteguard-review-v3`. Other reviews use v2 for exclusions and v1 otherwise. Scanner responses use a separate format.

When an older review contains duplicate topic names, SiteGuard adds a number such as `(2)` to the conflicting custom label, shortening it if needed to stay within 90 characters. This also applies to names matching built-in topics in any of the four board languages. IDs, notes, owners, dates and statuses stay intact. Saving a new copy includes the adjusted names.

## Run locally

Use Node.js 24 and npm. The repository includes an `.nvmrc` for nvm users.

```sh
git clone https://github.com/pavanchow/siteguard-scorecard.git
cd siteguard-scorecard
npm ci
npm run build:frontend
npm run preview --workspace frontend
```

Open [the local scorecard](http://localhost:4321/siteguard-scorecard/). If the port is busy, use the URL printed by Astro. For hot reload, run `npm run dev:frontend`.

## Optional team server

Use one server per trusted group. The public site has no team server. To try a private instance on localhost, run from the repository root with Docker and OpenSSL installed.

```sh
docker build -t siteguard .
export TEAM_KEY="$(openssl rand -hex 32)"
```

In the same private terminal, run `printenv TEAM_KEY` and store the key in a password manager. Then start the container in that shell.

```sh
docker run --rm -p 127.0.0.1:8080:8080 -v siteguard-data:/data -e TEAM_KEY siteguard
```

Open [the local workspace](http://localhost:8080/siteguard-scorecard/). Use HTTPS behind a reverse proxy before allowing remote access.

Under **Team workspace**, enter the key and a name of 1–48 lowercase letters, digits or hyphens. **Share review** creates a workspace with all notes. Teammates use **Load team review** before editing and share explicitly to save changes. If a newer version exists, save local JSON, load the shared version, compare against the file and reconcile edits manually. Disconnect clears the key field. Switching from a draft to the sample, a JSON file or a local snapshot also disconnects the previous workspace. The review remains open.

The shared key grants read and write access to every workspace. There are no individual accounts or live co-editing. The volume holds the latest copy of each review as plain JSON. Back it up, restrict access, and run only one server process per volume.

See the [contributor guide](CONTRIBUTING.md) for reproducible builds and the [physical device checklist](docs/device-checks.md) for outstanding coverage.

## Branch workflow

Use `dev` for day-to-day work and target it with pull requests. GitHub Actions runs the test suite on pushes to `dev` and on pull requests to either branch. After checks succeed, promote the tested commit from `dev` to `main` with a fast-forward merge. Pushes to `main` trigger deployment.

Dependabot opens routine version updates against `dev`. GitHub targets security updates at the default branch, `main`. Bring those changes into `dev` for testing before release.

## Published test evidence for v1.5.4

- Projects remembers when the latest verification cycle started. Expiring a report removes its contents without reactivating earlier decisions. Older backups cannot reconstruct dates already removed before this update.
- Unrecorded evidence stays with its project and task in the current tab across scheduling changes, switches and refreshes from another tab. Record a decision before leaving. Drafts are excluded from storage, backups and client reports.
- The queue and overdue reminders use the same assignment. A newer selected report supplies its owner and due date together, including cleared values. A newer follow-up review takes precedence over the report.

[Dashboard](https://pavanchow.github.io/siteguard-scorecard/testing/#v1.5.4) · [776 passing executions of 194 cases](docs/reports/v1.5.4/cross-browser.csv) · [Sanitized logs and checksums](https://github.com/pavanchow/siteguard-scorecard/releases/tag/v1.5.4) · [Scope and reproduction](docs/reports/v1.5.4/RELEASE.md)

138 Review Board cases · 22 Website Health cases · 9 Sentinel cases · 25 Projects cases. Ten new regressions cover expiry, drafts and assignment changes. Runs use Chrome, Playwright Firefox, desktop Safari and Pixel 7 emulation in Chrome. They use local fictional data and exclude physical phones and live scanning.

## Published test evidence for v1.5.3

- Open Projects for a local dashboard of websites, unresolved tasks and incidents. Attach saved Website Health and Review Board snapshots and import Sentinel exports to build a timeline.
- Compare the two most recent reports and reviews. Record completion, evidence-backed verification and reopening separately. See overdue work, upcoming reviews and expiring reports.
- Prepare a monthly PDF or Markdown summary with aggregate results. Owner names, project aliases, notes and incident narratives stay out of the client summary.
- Export one project or back up the entire Projects workspace. Preview conflicts by ID before restoring selected records. Projects remain local and backups are private plain-text JSON.

[Dashboard](https://pavanchow.github.io/siteguard-scorecard/testing/#v1.5.3) · [736 passing executions of 184 cases](docs/reports/v1.5.3/cross-browser.csv) · [Sanitized logs and checksums](https://github.com/pavanchow/siteguard-scorecard/releases/tag/v1.5.3) · [Scope and reproduction](docs/reports/v1.5.3/RELEASE.md)

138 Review Board cases · 22 Website Health cases · 9 Sentinel cases · 15 Projects cases. Projects checks include small screens, timeline, comparisons, reminders, verification, print privacy and backup conflicts. Runs use Chrome, Playwright Firefox, desktop Safari and Pixel 7 emulation in Chrome. They use local fictional data and exclude physical phones and live scanning.

## Published test evidence for v1.5.2

- Website Health detects a changed, deleted or expired saved plan. The open edits remain available. Choose a retention period and save a separate copy to keep both.
- Reopening a saved plan keeps its absolute expiry. Choose a new duration to renew it.
- Sending tasks to an existing Review Board opens a preview. Existing work is unchecked by default. Merge selected rows, replace the review or cancel.
- Sentinel previews portfolio imports. Add services with new IDs while preserving existing incidents, skip duplicate IDs or explicitly replace the portfolio. Start a new portfolio or replace the example before adding real services.

[Dashboard](https://pavanchow.github.io/siteguard-scorecard/testing/#v1.5.2) · [676 passing executions of 169 cases](docs/reports/v1.5.2/cross-browser.csv) · [Sanitized logs and checksums](https://github.com/pavanchow/siteguard-scorecard/releases/tag/v1.5.2) · [Scope and reproduction](docs/reports/v1.5.2/RELEASE.md)

138 Review Board cases · 22 Website Health cases · 9 Sentinel cases. New checks cover expiry, stale saves, task merging and portfolio imports. Runs use Chrome, Playwright Firefox, desktop Safari and Pixel 7 emulation in Chrome. They use local fictional data and exclude physical phones and live scanning.

## Published test evidence for v1.5.1

The [testing dashboard](https://pavanchow.github.io/siteguard-scorecard/testing/#v1.5.1) shows 640 of 640 executions passed for 160 cases across Chrome, Playwright Firefox, desktop Safari and Pixel 7 emulation in desktop Chrome. The [case results](docs/reports/v1.5.1/cross-browser.csv) align each test with its outcome and duration in each environment.

The [release report](docs/reports/v1.5.1/RELEASE.md) includes reproduction steps and coverage limits. Download the [sanitized logs and checksums](https://github.com/pavanchow/siteguard-scorecard/releases/tag/v1.5.1). These local tests use fictional data. Physical phones, live scanning and scanner accuracy are outside this run.

## Published test evidence for v1.1.1

[SiteGuard v1.1.1](https://github.com/pavanchow/siteguard-scorecard/releases/tag/v1.1.1) fixes starter comparisons and translations, protects drafts after snapshot deletion, rejects out-of-range deadlines and disconnects the previous team workspace when switching to another local review.

The [testing dashboard](https://pavanchow.github.io/siteguard-scorecard/testing/#v1.1.1) shows **138 cases across four environments**. All 552 executions passed in the recorded run. The fourth environment uses Pixel 7 emulation in desktop Chrome. Physical Android and iOS remain untested.

Browse the [case results](docs/reports/v1.1.1/cross-browser.csv), [test sources](https://github.com/pavanchow/siteguard-scorecard/tree/v1.1.1/frontend/tests) and [release report](docs/reports/v1.1.1/RELEASE.md) for sanitized logs, reproduction steps, build hashes and limitations. These checks cover the manual review workflow and do not establish scanner accuracy or guarantee security.

## Tests and dependency checks

```sh
npm test
npm run coverage
npm run reproduce
node scripts/verify-reports.mjs
npm audit
```

The test suite uses locally installed Google Chrome via Playwright Core. It checks Astro diagnostics, four production configurations, keyboard controls, file handling, small screens and print visibility. The workspace suite tests two independent browser sessions, offline reload, Spanish controls and serious or critical axe findings on a mobile draft. It also runs the Worker type check and mocked Vitest suite. No live website is required.

The root manifest pins two dependencies of SVGO 4.1.0 to patched versions. Revisit those overrides when upgrading SVGO. Verify the lockfile with a fresh `npm ci` before committing changes.

### 194 browser regression cases

The [browser tests](frontend/tests/matrix.mjs) use a local production build. Chrome and Firefox run in a fresh Playwright context per case. Safari uses Apple’s WebDriver with a fresh frame and cleared test storage per case. Ten cases each cover topic names, date round trips, invalid imports, release comparisons, responsive layouts, queue filters, issue draft links, printed content, snapshots and next-release behavior. Twelve further cases cover starter checklists, language changes, light mode trend filtering and comparisons across languages. Draft links are inspected locally. No issues are posted.

An additional 26 cases adapt [Web Platform Tests](frontend/tests/wpt/README.md) for month boundaries, leap years and modal focus restoration. The pinned fixtures are stored locally under their BSD 3-Clause license.

The original Website Health and Sentinel cases cover language layouts, report protection, export privacy, transfers, comparisons, status filters and incident acknowledgment.

The full `npm test` command also checks that a delayed JSON import cannot overwrite newer edits and that opening a review leaves focus in the field the user selects.

Run from the repository root after `npm ci`. The default `npm test` includes the Chrome run. CI also runs Firefox in a separate job.

```sh
npm run test:matrix --workspace frontend
node node_modules/playwright-core/cli.js install firefox
npm run test:firefox --workspace frontend
```

For native desktop Safari, use a Mac with Remote Automation enabled and run `npm run test:safari --workspace frontend`. The [Safari runner](frontend/tests/safari.mjs) launches a temporary SafariDriver session. Run browser commands sequentially because they share a build directory. The local demo suite can also use Firefox via `MATRIX_BROWSER=firefox npm run test:sites --workspace frontend`.

Safari uses keyboard activation, DOM input events, in-memory files and JSON blobs, and a test frame for exact viewport sizes. Print checks activate the app’s print CSS in that frame. These tests do not cover mouse hit testing, native file dialogs, printer output or iOS Safari.

### Mobile and security checks

Run `npm run test:mobile-emulated --workspace frontend` for all 194 cases using Playwright’s Pixel 7 settings in desktop Chrome, including touch input, device scale and mobile user agent. This runs in CI. It is emulation, and does not establish compatibility with Android Chrome or iOS Safari on a device. The responsive layout cases also deliberately override viewport dimensions.

The workspace command includes [local security regression tests](frontend/tests/security.mjs) for unauthorized reads and writes, invalid and oversized bodies, stale revisions, concurrent writes and imported HTML displayed as text. These exercise a disposable local team server with a temporary key and directory. They are focused checks, not a comprehensive penetration test.

### Ten local demo sites

Run `npm run demo:sites --workspace frontend` to print ten local URLs. Each site runs on its own loopback port until Ctrl+C. In another terminal, use `npm run dev:frontend` to open SiteGuard alongside them. All ads and stories are fictional. The demos use no external assets.

| Demo sites | Browser interactions |
| --- | --- |
| City Ledger, Trail Maps, Market Box | Stacked ads, dismissible fixed banner and rotating offer |
| Sunday Post, River Cinema | Newsletter dialog and separate ticket window |
| Station Journal, Green Line | HTTP redirect and browser navigation |
| Harbor Weather, Orchard Studio | Delayed forecast and image |
| Local Festival | Ad, interstitial, redirect and delayed lineup |

Run `npm run test:sites --workspace frontend` to start and stop the sites automatically and exercise the production review UI in Chrome. Each scenario uses a fresh browser context. The test switches tabs, records the displayed content in a custom follow-up, checks the Markdown preview with and without notes, checks keyboard focus and reopens a snapshot after reload. A separate check covers history across two tabs. These tests run inside `npm test` and cover manual reviews only.

### Project layout

- [Review board](frontend/src/components/ReviewBoard.tsx) renders the sample and editable checklist.
- [Review format](frontend/src/components/review.ts) defines the saved fields and input limits.
- [Review styles](frontend/src/styles/review.css) include the print layout.
- [Browser tests](frontend/tests/review.mjs) exercise the built page.
- [Worker](scanner/) contains the optional backend and its tests.

## Build modes

These settings control the review board at the root of the site. Sentinel is available at `/siteguard-scorecard/sentinel/` in all modes.

| Mode | Page behavior |
| --- | --- |
| Production with no Worker URL, empty string or whitespace | Website Health sample and manual reviews without the scanner form |
| Development without a configured URL | Also shows the existing local Worker form |
| Configured `PUBLIC_WORKER_URL` | Also shows the separate form and its destination |

The optional scanner form sends a website URL to the configured service. Only use it with websites you own or have permission to assess. A grade summarizes the checks performed and cannot certify a site as secure.

GitHub Pages uses the `/siteguard-scorecard/` base path. The deployment workflow reads `PUBLIC_WORKER_URL` from repository variables at build time.

## API Reference

### POST /scan

Scan a website for security vulnerabilities.

**Request Body:**
```json
{
  "url": "https://example.com"
}
```

**Response shape** (abbreviated)
```text
{
  "url": "https://example.com",
  "overallScore": 85,
  "grade": "B",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "checks": {
    "securityHeaders": {
      "status": "warning",
      "score": 75,
      "findings": [...],
      "remediation": "..."
    },
    "cookieFlags": {...},
    "exposedFiles": {...},
    "tlsGrade": {...},
    "mixedContent": {...},
    "subdomainTakeover": {...}
  }
}
```

### GET /health

Health check endpoint.

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

## Scanner grade bands

| Grade | Score |
| --- | --- |
| A | 90–100 |
| B | 80–89 |
| C | 70–79 |
| D | 60–69 |
| F | 0–59 |

## License

[MIT License](LICENSE) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md)
