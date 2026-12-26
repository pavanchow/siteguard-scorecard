# Physical device and assistive technology checks

Use a dedicated test profile with fictional data. Record the exact commit or tag, phone model, OS and browser versions, input method, date and each result. Mark a row **untested** until somebody performs it on the named platform. Emulation and desktop Safari have separate results.

| Scenario | Expected observation | iOS Safari | Android Chrome |
| --- | --- | --- | --- |
| Open in portrait and landscape | No horizontal clipping at default size or with large text | Untested | Untested |
| Enable VoiceOver or TalkBack | Hear topic legends, field names, status changes and project context on snapshot actions | Untested | Untested |
| Launch Store launch | Eight topics, focus on the release name, a usable on-screen keyboard | Untested | Untested |
| Set a follow-up and date | Native date picker works and the entry appears in the queue | Untested | Untested |
| Switch languages and theme | Retained edits and readable labels without clipping | Untested | Untested |
| Save JSON, cancel, then attempt to leave the review | Discard prompt on switching to Sample | Untested | Untested |
| Download a template and open through Files | Custom topics retained with blank personal fields | Untested | Untested |
| Save two snapshots and filter trends | Correct chronological values and matching names | Untested | Untested |
| Reload offline after the service worker activates | Review shell and dashboard open, snapshots remain accessible | Untested | Untested |
| Print a report omitting notes | Inspect the actual preview or PDF for omitted notes and usable page breaks | Untested | Untested |

After testing, remove the fictional snapshots and downloads. Report failures with expected and observed behavior, using synthetic examples. Keep device identifiers and private files out of public issues.
