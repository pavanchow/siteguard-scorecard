# Contributing to SiteGuard

Start from the latest `dev`. Open pull requests against `dev`. Use [private reporting](SECURITY.md) for security issues.

1. Install Node 24, npm and Google Chrome. Run `npm ci` at the repository root.
2. Run `npm run dev:frontend` and use fictional reviews. Avoid committing notes, generated reports or environment files.
3. Add a regression test alongside the relevant browser or unit tests. Keep saved files readable and update the Spanish strings when changing the interface.
4. Run `npm test`, `npm run coverage`, `npm run build:frontend` and `npm audit`. For interface changes, check keyboard operation, mobile layout and print preview.
5. Describe the change, test results and any storage or compatibility implications. Update the changelog for user-facing changes.

Maintainers promote the tested dev commit to main by fast-forward. Pushing a tag such as `v1.2.3` on a commit from main publishes a GitHub release with generated notes. Tag only when ready to publish.
