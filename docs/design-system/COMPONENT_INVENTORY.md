# Component inventory

| Area | Shared surface | Feature use |
| --- | --- | --- |
| Page title and actions | `header[appPageHeader]` plus native headings and projected layout | Workspace Overview, Attendance, Leave, Employees, Company Setup, Operations, Settings and platform pages |
| Inputs and validation | `appControl`, `.ui-field`, `.ui-field-hint`, `.ui-field-error` and Angular validators | Login, onboarding, employee profile, masters and settings |
| Search, select and calendar | `app-search-field`, `app-select-field`, `select[appSelectOptions]` and `app-date-picker` | Dynamic options in Leave, Settings, Company Setup, Client and Support. Existing typed and grouped options remain supported through native projection. |
| Tables | `app-data-table`, `appSortButton`, `appTableFooter`, `app-pagination` | The same table component accepts columns and rows for dashboard attendance and activity, or projects native tables for employees, masters and operations. |
| Commands and overlays | `appButton`, `appDialog`, `app-record-toolbar` | Standard and icon-only actions, record navigation, search, confirmations and document previews |
| Content, navigation and feedback | `appPanel`, `app-tabs`, `app-status`, `.ui-banner`, `.ui-metrics`, `app-icon`, `app-brand-logo` | Workspaces and platform screens |

The showcase includes live examples for these families. File selection, tooltips and radio groups use native browser elements. The drawer sample applies positional styling to the same native dialog primitive.
