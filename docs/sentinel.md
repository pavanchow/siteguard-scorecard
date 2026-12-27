# SiteGuard Sentinel Edition

[Open the command center](https://pavanchow.github.io/siteguard-scorecard/sentinel/) · [Review board](https://pavanchow.github.io/siteguard-scorecard/) · [Source](../frontend/src/components/sentinel.ts)

Sentinel tracks service health from timestamped observations. A reviewed checklist item, a deployment and a healthy response are three different facts. The manual review formats and the Sentinel portfolio stay separate.

## Choose where the data lives

| Mode | How evidence arrives | Where changes go |
| --- | --- | --- |
| GitHub Pages | Fictional example, imported portfolio or observations entered by hand | Current tab. Export JSON before leaving. |
| Node 24 CLI | Existing first-party observations or scheduled requests to configured health endpoints | Local file with a rolling history |
| Self-hosted command center | Authenticated feed refreshed every 30 seconds while open | Read only. Use the CLI to update the shared file. |

Opening the example contacts no monitored sites. Choose **New portfolio** before entering real information. Use **Register a service** with a stable ID such as `checkout`. Enter a current observation or import a complete exported portfolio. Import JSON previews the changes. Add new services keeps existing IDs and their incidents intact. Replace portfolio discards the current view. A JSON export includes service metadata, measurement sources, deployment IDs, incident owners, timelines and postmortems. Keep it private. No browser data is uploaded to a monitoring service.

## Start a local portfolio

Run the CLI from the repository root using Node 24. It uses Node built-ins and the same rules as the dashboard. No dependency installation is needed for the CLI.

```sh
node scripts/sentinel.mjs add checkout "Store checkout" 800 10
node scripts/sentinel.mjs add catalog "Catalog" 1200 15
node scripts/sentinel.mjs status
```

IDs are unique, 1–60 lowercase letters, digits or hyphens, starting with a letter or digit. The last two arguments set the slow response threshold in milliseconds and the freshness window in minutes. Defaults are 800 and 10. Services with no evidence start as **Missing**. Import the resulting `.sentinel/sentinel.json` in the browser at any time. To start the CLI from a browser export, use a new private directory and point `SENTINEL_FILE` at the exported portfolio. Keep a backup before allowing the CLI to update it.

### Use existing health observations

For a current observation, use `record ID up|down milliseconds [deployment]`. Use the actual measurement, including the time to failure when unavailable.

```sh
node scripts/sentinel.mjs record checkout up 214 release-42
node scripts/sentinel.mjs tick
```

For timestamped input, run `node scripts/sentinel.mjs ingest observations.json`. Supply a JSON array with at most one new observation per registered service in each batch. Example shape with an illustrative timestamp:

```json
[{"id":"checkout","at":1780000000000,"ok":true,"ms":214,"source":"Checkout heartbeat","deployment":"release-42"}]
```

Use Unix milliseconds in UTC. Future timestamps, duplicates and out-of-order records fail the batch. The optional deployment label groups services by their most recent reported release. A shared label alone cannot establish what caused an outage. Schedule `tick` even when no input arrives so stale evidence is recorded. In CI, persist the state file between runs and serialize writers. Use `status` for a read-only JSON-lines summary. It evaluates freshness in memory.

### Schedule HTTPS checks

For services you operate, create `.sentinel/endpoints.json` on the monitoring host. Map registered IDs to dedicated, read-only health endpoints. Replace the reserved examples with your own addresses.

```json
{
  "checkout": "https://store.example/health/checkout",
  "catalog": "https://store.example/health/catalog"
}
```

Use `node scripts/sentinel.mjs once` with an external scheduler, or keep `node scripts/sentinel.mjs watch 60` running under a process supervisor. The interval is the delay in seconds after a cycle finishes (30–86400). Choose a freshness window longer than the interval plus worst-case cycle time. The watcher checks up to five endpoints at a time. Only the private endpoint map supplies URLs. Portfolio imports cannot configure outbound requests.

Each check sends a GET with a ten-second timeout, accepts HTTP 2xx, discards the response body and does not follow redirects. URLs must use HTTPS without user information, query strings or fragments. Use dedicated endpoints that return a meaningful status. A 200 response does not establish that a purchase or other user journey succeeded. Network errors, timeouts and non-2xx responses count as unavailable from this runner’s location.

The CLI emits JSON lines on state transitions, renewal reminder changes and explicit incident actions. An unchanged failed service does not generate a new incident every cycle. Capture stdout in your existing operations logs. Polling errors go to stderr. Escalations are recorded locally. No email, webhook or third-party notification is sent. If the host stops, it cannot emit alerts. A separate running dashboard or subsequent evaluation can still identify stale evidence.

## Respond to an incident

| State | Rule |
| --- | --- |
| Maintenance | A timed window is active. New incidents are suppressed and open incidents stay open. |
| Missing | No observation, freshness window elapsed, or no new measurement since maintenance ended |
| Offline | A fresh observation reported failure |
| Degraded | A fresh success exceeded the service threshold |
| Healthy | A fresh success met the threshold |

Use the status tiles, search field and deployment groups to narrow the service list. The Incidents tile counts services with an open incident. It can overlap the other tiles. Select a service for the latest 60 observations, detailed evidence and incident timeline. Availability is successful observations divided by retained observations, including slow successes and any measurements during maintenance. It is **sample-based**, not a time-weighted uptime SLA. Missing intervals are not counted as successful checks.

Assign an owner, acknowledge, escalate and write a postmortem in a local portfolio or use the CLI on the shared host:

```sh
node scripts/sentinel.mjs assign checkout "On-call engineer"
node scripts/sentinel.mjs ack checkout
node scripts/sentinel.mjs escalate checkout
node scripts/sentinel.mjs summary checkout "Impact, contributing factors and follow-up actions"
node scripts/sentinel.mjs maintenance checkout 30
node scripts/sentinel.mjs dates checkout 2028-05-15 2028-07-01
```

The summary command edits the latest incident. Maintenance starts immediately, with duration in minutes. Set zero to end it now. Acknowledgment, escalation and maintenance never close an incident. A newer healthy observation is required. An observation can be manual, so check its source. Only one incident stays open per service. The timeline records changes of state and human actions. CLI timestamps reflect when they were evaluated. They may differ from the measurement timestamp.

Dates are operator-supplied certificate expiry and domain renewal dates, in that order. Use `-` to clear either field. Reminders start 30 UTC calendar days before the date. Sentinel does not discover or renew certificates or domains.

## Optional self-hosted feed

Build the [team edition](../README.md#optional-team-server) and start the CLI separately. Mount the state directory read-only for the server, separate from the writable team review directory. Prefer a dedicated state directory containing only the portfolio, with endpoint configuration elsewhere. The Node user in the container must have read access. With an existing team image, team key and a readable state directory:

```sh
docker run --rm -p 127.0.0.1:8080:8080 -e TEAM_KEY \
  -e SENTINEL_FILE=/operations/sentinel.json \
  -v "$PWD/.sentinel:/operations:ro" -v siteguard-data:/data siteguard
```

Open [the local command center](http://localhost:8080/siteguard-scorecard/sentinel/) and choose **Connect to self-hosted feed**. Use a trusted private server and HTTPS for remote access. The existing team key authorizes the entire portfolio and all team reviews. There are no individual roles. The feed is only enabled when the server has `SENTINEL_FILE` set. The browser uses the key in memory for same-origin requests. Disconnect to clear the view. A feed failure displays an error and retained measurements continue aging.

## Limits and storage

- The default files are `.sentinel/sentinel.json` and `.sentinel/endpoints.json`. Override with `SENTINEL_FILE` and `SENTINEL_ENDPOINTS`. The default directory is ignored by Git. Keep custom paths outside public assets and team review storage.
- The portfolio format is `siteguard-sentinel-v1`. Limits are 500 services, 720 samples and 80 incidents per service, 100 timeline entries per incident and 32 MiB overall. A file can reach the byte limit before the item limits. Archive exports separately for longer retention.
- The CLI uses a single writer lock and replaces the state file after validation. If a writer crashes, confirm the recorded process has stopped and back up the file before clearing its leftover lock.
- The command center is in English. The existing multilingual review board remains available. No hosted monitoring process is included with GitHub Pages.
- v1.4.0 was published without a test run. The historical results for v1.1.1 do not cover Sentinel.
