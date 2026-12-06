# Codebase audit

Baseline commit `ba2195e` on the enterprise design-system refactoring branch. Scope includes application routes, feature templates and styles, shared UI, data stores, configuration and build scripts. The `tmp/pdfs` guide images are reference assets outside the Angular build.

- Angular 22.3.2, TypeScript 6, standalone components and lazy feature routes. No external UI library. IBM Plex Sans is bundled locally.
- Baseline had 94 files under `src` and 17 declared shared Angular selectors. Existing button, field, calendar, table-region, pagination, tabs, dialog and toolbar primitives already have broad adoption.
- `npm run build` completed with zero errors, zero detected unauthorized color literals and an initial bundle of 521.59 kB against a 500 kB warning budget. No lint or test target was configured.
- With the exception of document blob conversion, the current app uses local demo stores and browser persistence. There is no application HTTP client pipeline to consolidate. Auth guards, demo identities, role assignments and storage key scopes are existing contracts.

| Finding and location | Replacement | Migration risk |
| --- | --- | --- |
| Plain string option loops in `leave`, `settings`, `platform/client`, and `platform/support` | Add data-driven options to the existing native select pattern | Medium. Keep string values, selected option and native Angular form integration. |
| Repeated flat table headers and cells, especially Platform Activity and the dashboard attendance alternative | A typed table renderer composed from the existing table region and sort and pagination controls | Medium. Keep tailored row content and let domain tables own their item ordering and mutations. |
| Repeated page heading classes in the dashboard, platform, attendance, employee, master, operations, leave and settings pages | Adopt the existing visual header convention through a typed Angular directive | Low. Keep real headings and local action layout. |
| Pagination arithmetic in employees and operations | Shared pure pagination helpers with separate page sizes | Low. Preserve the module defaults and one-based page semantics. |
| Identical month and two-digit date formatting in date picker, attendance, leave and operations | Shared cached formatters for matching output only | Low. Keep UTC and locale exact and retain feature-specific variants. |
| Repeated JSON storage error handling in stores | Shared storage primitives with caller-selected fallbacks and per-feature schema checks | Medium. Preserve failed-write behavior and all key names. |
| Danger button class applied on top of primary buttons | A typed danger variant of the existing button directive | Low. Keep original action, disabled state and colors. |
| Inline font stacks, type sizes and overlays in global/shared styles | Foundation tokens with semantic and component aliases | Low. Keep existing values and selectors. |

Native calendar/navigation controls, upload triggers, responsive feature grids and file actions have different accessibility or business contracts. Keep feature-specific layout until equivalence is established. The date picker can be operated through its buttons, but its composite-grid keyboard and focus behavior merit dedicated regression checks. Exact source checks and coverage limits are recorded in the migration report.
