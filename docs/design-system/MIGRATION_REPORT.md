# Design system migration report

Baseline `ba2195e`. The table records the first refactoring pass. Use `node scripts/measure-design-system.mjs ba2195e` for live measurements after subsequent changes.

| Metric | Before | After |
| --- | ---: | ---: |
| Unauthorized hardcoded colour occurrences detected | 0 | 0 |
| Repeated standalone string-option loops in feature templates | 24 | 0 |
| Shared Angular component and directive selectors | 17 | 20 |
| Duplicate CSS declaration bodies with at least three declarations, counting repetitions beyond the first | 54 | 47 |
| Literal CSS font-size declarations in pixels | 314 | 0 |
| Feature templates adopting the new header, select renderer or table | 0 | 15 |
| Configured tables used by feature pages | 0 | 2 |
| Production build errors | 0 | 0 |
| Production initial bundle | 521.59 kB | 481.52 kB |
| Executed automated tests passed | No test target | 5 |

## Verification

`npm run check`, `npm run build`, `npm test` and `git diff --check` passed. The initial production bundle is below its existing 500 kB warning budget. The test runner on Node 26 reports a module-type warning when importing the project's TypeScript helpers directly. Colour and dependency checks run in both build commands.

Browser probes covered signed-out redirect, owner sign-in and return to the showcase, delegated denial, table paging and sorting, option search, reactive selectors, keyboard calendar navigation and focus return, dialogs, code and token-copy feedback, mock CRUD, platform activity links, Leave options and employee filtering. A 390px viewport exercise showed a single-column showcase without page-level horizontal scroll.

## Scope and retained composition

Complex feature tables retain native markup, pagination, sort and status controls. The prototype uses browser-based demo persistence, so network integrations, server-side CRUD and production identity were outside runtime verification. The Node cases cover shared data adapters and the showcase route contract. Angular runtime interactions were checked in the browser. Full workflow regression and WCAG conformance certification were outside the performed checks.

## Customer-template consolidation

`app-data-table` now owns the scroll region for native projection and configured columns. Text and icon-only actions use `appButton`, and badges use `app-status`. The retired table, icon-button and badge aliases are rejected by the architecture check. Browser verification covered employee pagination, the workspace search dialog close button, dashboard data and showcase sorting and pagination.
