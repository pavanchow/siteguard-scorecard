<p align="center">
  <img src="frontend/public/favicon.svg" width="88" height="88" alt="SiteGuard logo">
</p>
<h1 align="center">SiteGuard Scorecard</h1>
<p align="center">
  A website security checklist for release day. Give each follow-up an owner and take the review with you.
</p>
<p align="center">
  <a href="https://pavanchow.github.io/siteguard-scorecard/"><strong>Try the scorecard</strong></a> ·
  <a href="#run-locally">Run locally</a> ·
  <a href="https://github.com/pavanchow/siteguard-scorecard/issues">Report an issue</a>
</p>

![SiteGuard showing a fictional store with four topics passed and two to review](docs/scorecard.png)

## From sample to handoff

1. **Explore the sample.** Expand any of the six topics. The example grade is fictional and the sample works without JavaScript.
2. **Start a review.** Name the release. Every topic starts as *Unreviewed*. Choose *Follow up* to record an owner and next step, or *Reviewed* to count a topic towards completion. Choose *Not applicable* to exclude a topic from the total and record why.
3. **Keep an editable copy.** Choose **Save JSON** before closing the tab. **Open JSON** restores the checklist for the next review.
4. **Share open work.** Choose **Export follow-ups** for a Markdown task list with owners. Review the preview, then copy or download it. Notes are excluded unless selected. Nothing posts to GitHub automatically.
5. **Share a report.** Choose **Print / PDF** to include every topic and note, even when the sample rows are collapsed.
6. **Start next release.** Save the current review first. Confirm to reuse owners and clear the release name, statuses and notes.

The manual checklist tracks progress. It does not assign a security grade. Editing requires JavaScript but needs no account or backend.

### Compare two releases

Open the newer review. Choose **Compare JSON** and select the previous file, or choose **Compare** beside a snapshot in **Local history**. The current draft stays open. Starting the next release compares against the previous draft automatically. Only a change from Follow up to Reviewed counts as resolved. Excluded and reset topics are shown separately.

### Report for a release meeting

Use **PDF report settings** to enter the organization, author and executive summary. Choose **Print report** and select **Save as PDF** in the browser. Turn off browser headers and footers for a clean page. Report-only fields stay in this view and are cleared when switching releases. The report includes all current notes and any active comparison.

### Where the data goes

By default, drafts stay in memory. **Local history → Save snapshot** stores a plain-text copy in this browser until deleted or browser data is cleared. Anyone using this profile and other apps served from the same origin can access it. Export JSON for a backup. Opening a snapshot creates an editable copy. Deleting a snapshot leaves the current draft intact. JSON files and printed copies include notes in plain text. Copied or downloaded Markdown can also include follow-up notes. Review them before sharing. The reader accepts SiteGuard manual reviews (up to 64 KiB, v1 and v2). Reviews with exclusions use `siteguard-review-v2`. All other reviews save in the original `siteguard-review-v1` format. Scanner responses use a separate format.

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

## Branch workflow

Use `dev` for day-to-day work and target it with pull requests. GitHub Actions runs the test suite on pushes to `dev` and on pull requests to either branch. After checks succeed, promote the tested commit from `dev` to `main` with a fast-forward merge. Pushes to `main` trigger deployment.

Dependabot opens routine version updates against `dev`. GitHub targets security updates at the default branch, `main`. Bring those changes into `dev` for testing before release.

## Tests and dependency checks

```sh
npm test
npm audit
```

The test suite uses locally installed Google Chrome via Playwright Core. It checks Astro diagnostics, four production configurations, keyboard controls, file handling, small screens and print visibility. It also runs the Worker type check and mocked Vitest suite. No live website is required.

The root manifest pins two dependencies of SVGO 4.1.0 to patched versions. Revisit those overrides when upgrading SVGO. Verify the lockfile with a fresh `npm ci` before committing changes.

### Project layout

- [Review board](frontend/src/components/ReviewBoard.tsx) renders the sample and editable checklist.
- [Review format](frontend/src/components/review.ts) defines the saved fields and input limits.
- [Review styles](frontend/src/styles/review.css) include the print layout.
- [Browser tests](frontend/tests/review.mjs) exercise the built page.
- [Worker](scanner/) contains the optional backend and its tests.

## Build modes

| Mode | Page behavior |
| --- | --- |
| Production with no Worker URL, empty string or whitespace | Sample and manual review only |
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

MIT License
