# SiteGuard Scorecard

Keep a website release review in one file. Start with a six-topic checklist, give each follow-up an owner, then print a handoff or reopen the review for the next release.

[Project page](https://pavanchow.github.io/siteguard-scorecard/) · [Report an issue](https://github.com/pavanchow/siteguard-scorecard/issues)

## Try a review

1. Expand a topic in the fictional **store.example** sample. The grade is illustrative.
2. Choose **Start a review**. Name the release and mark each topic **Unreviewed**, **Follow up** or **Reviewed**. Record the owner and next step.
3. Choose **Save JSON** before leaving. **Open JSON** restores the editable file. **Print / PDF** includes all six topics, even when the sample is collapsed.

Manual progress counts reviewed topics. It never generates a security grade. The sample works without JavaScript. Editing requires JavaScript but needs no account or backend.

### Where the data goes

Manual notes stay in memory. The page does not autosave, upload or sync them. Downloaded JSON and printed copies contain the notes in plain text. Keep private material out of shared copies. The reader accepts SiteGuard manual reviews (`siteguard-review-v1`, up to 64 KiB). Scanner responses use a separate format.

## Run the frontend

From a checkout with Node.js 22 and npm, run these commands at the repository root.

```sh
git clone https://github.com/pavanchow/siteguard-scorecard.git
cd siteguard-scorecard
npm ci --workspace frontend
npm run build:frontend
npm run preview --workspace frontend
```

Open the printed preview URL under [the project path](http://localhost:4321/siteguard-scorecard/). For hot reload, use `npm run dev:frontend`.

## Contribute

```sh
npm run check --workspace frontend
npm test --workspace frontend
```

The frontend suite runs Astro diagnostics, builds with four configuration variants, then uses a locally installed Google Chrome via Playwright Core. It intercepts browser requests and serves built assets from disk. No live endpoint is required.

- `frontend/src/components/ReviewBoard.tsx` renders the sample and manual review.
- `frontend/src/components/review.ts` defines the file format, input limits and status values.
- `frontend/src/styles/review.css` includes print styles.
- `frontend/tests/review.mjs` covers configuration, keyboard navigation, narrow screens, file handling and print visibility.
- `scanner/` is the separate Cloudflare Worker workspace. The existing scanner tests and type checks live there.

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
