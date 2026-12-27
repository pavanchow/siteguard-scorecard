# Website Health · owner and agency guide

[Open Website Health](https://pavanchow.github.io/siteguard-scorecard/#health) · [Review Board](https://pavanchow.github.io/siteguard-scorecard/#review) · [Sentinel](sentinel.md)

## Prepare a client handoff

1. Choose **Try a sample report**. Maple Studio is fictional. The example makes no scanner request. Choose **Simple** for the owner’s summary, **Professional** for business context or **Technical** for the available detail. A saved summary and the example have no raw evidence.
2. Select the topics for the handoff. Use P1 for the first work to discuss, P2 for later work and P3 for lower priority. Effort is an editable planning estimate. Select **Done** to record a human decision. The original score and reported statuses stay unchanged.
3. For example, assign the sign-in task to the developer and the domain ownership question to operations. Leave an unknown result open until someone checks it. A pass describes the report at one point in time. It cannot certify a website.
4. Under **Agency branding**, enter an organization, add a PNG or JPEG logo up to 1 MiB, choose a color and write a client summary. Hide the SiteGuard name for a white-label handoff. These settings apply to this view. Disable browser headers and footers in the print dialog.
5. Review the white preview. Leave **Include names and dates** off unless the recipient needs the project alias, owners and deadlines. The generation and report dates, explicitly entered branding and client summary are separate. Do not put private data in those fields.
6. Choose **Print / PDF** for the client or **Markdown** for a teammate. The clipboard uses the Markdown version. **CSV** is a task table for spreadsheets. Inspect the exact Markdown under **Markdown & GitHub** before opening an issue draft. GitHub receives the draft in a URL that can remain in browser history. Nothing posts automatically.

## Keep a history

Choose an alias rather than a private URL. Select 1, 7, 30 or 90 days, then **Save locally**. Saving an open plan keeps its expiry unless a new duration is selected. If the stored plan changed, expired or was deleted, select a duration and save a separate copy or reopen the latest version. A new report creates a separate entry. Use the same alias for successive reports on the same project. Under **Local history**, open one and compare it against another. The chart shows the latest 12 matching scores. The change is the open score minus the selected baseline. Sample reports are grouped separately.

History holds up to 50 summaries in plain text in this browser profile. It includes aliases, task selections, owner names, dates, priorities, effort, completion and original statuses. Raw technical evidence, submitted URLs, logos and client summaries are excluded. Expiry is enforced when history is read, including periodic refresh while the page is open. There is no background deletion while the app is closed. Use **Delete** on an entry or **Privacy → Delete all health history**. **Clear view** closes the current report separately. Review Board and Sentinel have separate storage and export controls.

After the production site has cached its files, reopen it in the same browser to use the sample and saved summaries offline. Live requests, external documentation and GitHub require a connection.

## Transfer the work

**Send open tasks to Review Board** starts a separate editable draft with selected unfinished actions. Priority and action text become notes. The names-and-dates setting determines whether the project alias, owners and deadlines travel with them. With an existing review, inspect the transfer preview and select the rows to replace. Unchecked rows and custom topics stay intact when merging. Changes do not sync back to Website Health.

For reusable checklists, choose **Review Board → Sample** if a draft is open, then **Agency handoff** or **Community website**. Add custom topics and use **Download template** to reuse the checklist without carrying over owners or notes.

For a real report with an alias, **Sentinel → Download service JSON** creates a separate portfolio containing just the named service and default policy. In Sentinel, start a new portfolio or open an existing one. Choose Import JSON and Add new services to preserve the other services and incidents. Repeated IDs are skipped. Replace portfolio discards the current view. The service starts as Missing. A score is not a live measurement. [Configure ongoing measurements](sentinel.md).

## Teach the workflow

Share the [fictional classroom lesson](https://pavanchow.github.io/siteguard-scorecard/example/) or embed it on a training page. The lesson contains no scanner form or saved records.

```html
<iframe title="Reading a SiteGuard report" loading="lazy"
  src="https://pavanchow.github.io/siteguard-scorecard/example/"
  width="100%" height="540" sandbox="allow-popups allow-popups-to-escape-sandbox"></iframe>
```

## Privacy and limits

When configured, the separate scanner sends the submitted URL to the service displayed beside the form. Use only public addresses you manage. Keep sensitive paths out of the address. Credentials, query strings and fragments are rejected. The hosted dashboard does not promise deletion from third-party systems. Exported files and copied text must be managed separately.

The core Website Health report offers nine languages including right-to-left Arabic. Some controls, help text, agency settings, external references and technical details remain in English. The manual board has its own four languages. Sentinel is in English. v1.5.0 was published without a test run. See the [v1.5.1 results](reports/v1.5.1/RELEASE.md) for browser coverage.

## Keeping a client report

Save locally keeps the plan. Export a PDF before leaving to keep the client summary and branding. SiteGuard warns before replacing that content, even after saving the plan. A comparison disappears when its saved baseline expires or another tab deletes it. Sample CSV files identify their data as fictional.
