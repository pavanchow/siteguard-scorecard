# Changelog

## [v1.5.4 · Project Reliability](https://github.com/pavanchow/siteguard-scorecard/releases/tag/v1.5.4)

- Projects remembers when the latest verification cycle started. Expiring a report removes its contents without reactivating earlier decisions. Older backups cannot reconstruct dates already removed before this update.
- Unrecorded evidence stays with its project and task in the current tab across scheduling changes, switches and refreshes from another tab. Record a decision before leaving. Drafts are excluded from storage, backups and client reports.
- The queue and overdue reminders use the same assignment. A newer selected report supplies its owner and due date together, including cleared values. A newer follow-up review takes precedence over the report.

## [v1.5.3 · Project Intelligence](https://github.com/pavanchow/siteguard-scorecard/releases/tag/v1.5.3)

- Open Projects for a local dashboard of websites, unresolved tasks and incidents. Attach saved Website Health and Review Board snapshots and import Sentinel exports to build a timeline.
- Compare the two most recent reports and reviews. Record completion, evidence-backed verification and reopening separately. See overdue work, upcoming reviews and expiring reports.
- Prepare a monthly PDF or Markdown summary with aggregate results. Owner names, project aliases, notes and incident narratives stay out of the client summary.
- Export one project or back up the entire Projects workspace. Preview conflicts by ID before restoring selected records. Projects remain local and backups are private plain-text JSON.

## [v1.5.2 · Safer Saves and Imports](https://github.com/pavanchow/siteguard-scorecard/releases/tag/v1.5.2)

- Website Health detects a changed, deleted or expired saved plan. The open edits remain available. Choose a retention period and save a separate copy to keep both.
- Reopening a saved plan keeps its absolute expiry. Choose a new duration to renew it.
- Sending tasks to an existing Review Board opens a preview. Existing work is unchecked by default. Merge selected rows, replace the review or cancel.
- Sentinel previews portfolio imports. Add services with new IDs while preserving existing incidents, skip duplicate IDs or explicitly replace the portfolio. Start a new portfolio or replace the example before adding real services.

## [v1.5.1 · Reliability and Privacy](https://github.com/pavanchow/siteguard-scorecard/releases/tag/v1.5.1)

- Warn before replacing a client summary or branding. Stop comparing when the saved baseline disappears.
- Label fictional CSV exports and keep the manual sample visible when JavaScript is disabled.
- Restore offline reload for the review route and expose the mobile Next button’s progress to assistive technology.
- Route manual tests to the Review Board and add 22 Website Health and Sentinel cases. [Browser results](docs/reports/v1.5.1/RELEASE.md)

## [v1.5.0 · Website Health Edition](https://github.com/pavanchow/siteguard-scorecard/releases/tag/v1.5.0)

- Open Website Health, Review Board or Sentinel from the homepage. Explore an example without a configured backend.
- Plan work in three report views, compare saved summaries, and prepare selected tasks for PDF, Markdown, CSV or a GitHub draft.
- Transfer open tasks to the manual review board or prepare an unmonitored service for Sentinel.
- Add nine core language packs, Arabic right-to-left layout, accessible status messages, optional history retention, an embeddable lesson and two checklist templates.

No tests were run for this release. Historical results apply only to the version identified in each report.

## [v1.4.0 · Sentinel Edition](https://github.com/pavanchow/siteguard-scorecard/releases/tag/v1.4.0)

- Add a service command center with an interactive example, service policies, response charts, renewal reminders and deployment groups.
- Track incidents, assignments, acknowledgments, escalation, maintenance, recovery and postmortems.
- Keep rolling evidence history and distinguish missing measurements from outages.
- Add the Node 24 CLI for scheduled HTTPS health checks, evidence ingestion and JSON-line events.
- Add an optional authenticated, read-only portfolio feed to the self-hosted team server.

No tests were run for this release. The published v1.1.1 evidence predates Sentinel.

## [v1.3.0](https://github.com/pavanchow/siteguard-scorecard/releases/tag/v1.3.0)

No tests were run for this release. The latest published evidence covers v1.1.1.

- Browse recent project snapshots and opt into local draft recovery per project.
- Print a standalone historical comparison and optionally show before-and-after notes.
- Jump to missing assignments, missing dates, overdue items and unreviewed topics. Export a filtered follow-up list by owner and deadline.
- Save reusable project branding locally and navigate the guided tour with step-specific keyboard focus.

## [v1.2.0](https://github.com/pavanchow/siteguard-scorecard/releases/tag/v1.2.0)

No tests were run for this release. The latest published evidence covers v1.1.1.

- Practice a first review in a guided tour and use shortcuts on mobile.
- Organize snapshots, backups and trends by local project. Compare two saved reviews without opening either as a draft.
- Preview review JSON before importing and export spreadsheet CSV with optional notes.
- Customize printed reports with a title, accent color and local logo.
- Add contributor guidance and direct links for feedback.

## [v1.1.1](https://github.com/pavanchow/siteguard-scorecard/releases/tag/v1.1.1) (2026-12-26)

- Match built-in starter topics across independent reviews and translate their display names without changing custom labels.
- Keep the previous deadline when a date falls outside years 0001 through 9999. Check that a snapshot can be read before reporting a successful save.
- Restore the unsaved warning when the active snapshot is deleted in this tab or another tab.
- Clear the team workspace connection when replacing a draft with a different local review.

## [v1.1.0](https://github.com/pavanchow/siteguard-scorecard/releases/tag/v1.1.0) (2026-12-26)

- Guide first reviews with starter checklists and reusable JSON templates that reset personal fields.
- Chart the latest 12 matching snapshots and include text equivalents.
- Add French, Brazilian Portuguese, light mode and a skip link.
- Keep unsaved warnings until a snapshot is stored or the user confirms the JSON download.
- Improve focus after deletion and associate history actions with the snapshot name and time.
- Publish browser results on a dashboard, run 136 cases per environment and compare two static builds in CI.

- Distinguish duplicate topic names in imported reviews and saved history while retaining both records.
- Indicate when local changes are newer than the review shared with the team.
- Check every release report in CI and block publication of unlisted files.

## [v1.0.0](https://github.com/pavanchow/siteguard-scorecard/releases/tag/v1.0.0) (2026-12-26)

- Publish sanitized test evidence with reproduction steps and coverage limitations.

- Run the 126 browser cases with Pixel 7 emulation in desktop Chrome.
- Add local security regression tests for authentication, invalid imports, concurrency and literal HTML rendering.

- Match equivalent Unicode spellings and repeated spaces when searching for follow-up owners and topics.
- Run the 126 browser cases in Chrome, Firefox and desktop Safari. Firefox joins CI and Safari is available on a Mac.

- Keep newer edits when an earlier JSON file finishes loading.
- Show the old and new names of a renamed custom topic in release comparisons.
- Catch duplicate topic names across English and Spanish, including equivalent Unicode spellings and repeated spaces.
- Reject year-zero due dates and malformed custom topic IDs on import.
- Keep focus in the selected field when a review opens or a topic is added.
- Run 126 isolated Chrome cases, including 26 adapted from Web Platform Tests.

- Refresh open local history lists when another tab saves, restores or deletes snapshots. Each tab keeps its own draft.
- Add ten loopback demo sites and browser tests for manual reviews across tabs.

- Carry open follow-ups into the next release and jump to tasks by owner, topic or deadline.
- Omit topic notes and exclusion reasons from print without changing the saved review.
- Back up and restore all local snapshots with duplicate detection and validation.

- Add up to 24 custom topics, assign due dates and see overdue follow-ups. New fields use JSON v3. Older reviews still open.
- Preview a GitHub issue draft, switch between English and Spanish and continue manual reviews offline.
- Share a review with a trusted team through the optional Docker server. Concurrent saves preserve the newest server copy.
- Add an editable release example, browser accessibility checks, coverage reports and tag-based releases.

## 2026-12-26 · Release reviews

- Compare releases from a file, a local snapshot or the previous draft.
- Save and manage snapshots on the current device.
- Print a branded report with a summary, progress, notes and the active comparison.
