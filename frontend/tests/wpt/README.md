# Web Platform Tests adaptations

Copyright © web-platform-tests contributors. See the [BSD 3-Clause license](LICENSE.md).

The fixtures are pinned to [web-platform-tests/wpt at 632168c](https://github.com/web-platform-tests/wpt/tree/632168c802cb34916c0400998424dbe0e4f65a9e). No upstream JavaScript runs in the test process.

- [Date input tests by Morishita Hiromitsu](https://github.com/web-platform-tests/wpt/blob/632168c802cb34916c0400998424dbe0e4f65a9e/html/semantics/forms/the-input-element/date.html) supply the 25 month-end and leap-year value pairs in [dates.json](dates.json). Each pair is the original input and the expected native date control value. [SiteGuard tests](../matrix.mjs) also check the JSON importer accepts or rejects each date consistently.
- [Dialog focus tests](https://github.com/web-platform-tests/wpt/blob/632168c802cb34916c0400998424dbe0e4f65a9e/html/semantics/interactive-elements/the-dialog-element/dialog-focus-previous-outside.html) supply the modal blur and close scenario. The Playwright adaptation checks focus returns to SiteGuard’s export button.
