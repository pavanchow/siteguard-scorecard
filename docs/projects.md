# Project Intelligence

[Open Projects](https://pavanchow.github.io/siteguard-scorecard/projects/) and choose **Explore example**. The fictional Maple Studio project has two reports, a release review and a past incident. The example saves locally and can be deleted. It does not contact a website.

## Build a timeline

1. Enter a website alias and choose **Create project**. The project ID stays the same when moving between browsers. A matching name alone does not link two projects.
2. Use **Attach saved work** to copy a Website Health report or a Review Board snapshot from this browser. Save those records in their original workspace first. The example accepts sample health reports. Use a real project for regular reports, reviews and portfolios.
3. Import a Review Board JSON file or a Sentinel portfolio. Review the proposed additions, then choose **Apply selected**. Imported reviews are dated at import time. Importing a review again adds another checkpoint. Services use stable IDs. Choosing a matching service replaces its history, so use a complete export.
4. Select a project card to see open work, verification, incidents and reminders. Attached records are independent snapshots. Later edits in other tools do not update them automatically. Updating a report with the same ID replaces its attached copy. The original report expiry still applies. Deleting the original does not remove an attached copy.

## Decide what changed

The comparison uses the two latest retained reports and reviews by date. A transition involving an unknown result needs more evidence. Report scores describe the original observation. A manual decision never changes one.

The queue combines matching topic IDs. Mark finished work **Completed**. To record **Verified**, enter a note identifying who checked it and how, then choose **Record verification**. Reopen the task if it needs more work. These are human records, not independent checks by SiteGuard. A more recent report or review starts a fresh cycle. The timeline keeps prior decisions. Projects retains the cycle start date when a report expires, so an older verification stays historical. The expired report contents are removed. Backups from earlier versions can only use dates still present in those backups.

An unfinished evidence note stays in memory for its project and task in the current tab. Changing the review date, switching tasks or receiving another tab’s update preserves it. A successful decision records the note and clears its draft. Unrecorded text is absent from exports and local storage. Record it before leaving, reloading, deleting a project or replacing work.

For a selected report task and a review follow-up, the more recent source supplies both owner and deadline. A tie uses the review. A cleared field stays blank. Overdue reminders use the same deadline shown in the queue.

Set **Next review** for each project. While the page is open, reminders refresh every 30 seconds for overdue work, reviews due within seven days or overdue, and report expiries within seven days. There are no background notifications or emails.

## Prepare a monthly update

Select a month under **Client progress**. The preview counts retained reports, review snapshots, decisions and incident openings and recoveries in local calendar time. A reopened task may have multiple decisions in one month. Expired reports and replaced service histories can change past totals. Export a dated copy if a record must be retained. Print to PDF or download Markdown. The aggregate summary excludes aliases, owners, task notes and incident details. Turn off browser headers and footers before printing.

## Move between browsers

Use **Back up all projects** or **Export this project**. The plain-text JSON contains attached records, notes, service observations, evidence and reminders. Keep it private. This backup covers Projects. Separate drafts, unlinked history, team keys, report logos and branding are outside it.

Import the file in the destination browser, inspect the preview and apply the selected projects. New IDs are selected by default. A matching project stays unchecked unless explicitly selected for full replacement. Back up before replacing. Unselected projects stay intact. To remove a project and its attached copies, choose **Delete project**. Exported files and source records remain separate.

Projects uses browser storage. Limits include 100 projects, 50 retained reports, 100 reviews and 2,000 decisions per project, and 4 MiB for the encoded workspace or import. Browser quotas can be lower. Save a backup before clearing browser data.
