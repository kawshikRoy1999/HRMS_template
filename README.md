# HR Xpert Angular template

HR staff can find an employee, resolve attendance and leave exceptions, and review the next payroll run from one company-scoped workspace. The template uses standalone Angular components and the console patterns supplied with the HR Xpert architecture.

## Run locally

Use Node.js 24.15+ in the 24.x line or Node.js 26, with npm.

```sh
npm ci
npm start
```

Open [the local workspace](http://127.0.0.1:4200/). Use `npm run check` to compile with strict Angular template checks and `npm run build` for the optimized output in `dist/hr-xpert/browser`. A static host needs an `index.html` fallback for Angular routes such as `/employees/EMP-1001`.

## What to try

| Workspace | Example workflow |
| --- | --- |
| Overview | Change the attendance date range and open a queue from its dashboard card. |
| Employees | Filter the directory, open a profile, return with the same filters, or add a new employee. |
| Attendance and leave | Inspect a missing punch or leave request by opening its record. |
| Approvals | Approve or decline a sample request and check its updated status in the corresponding module. |
| Payroll | Open the November 2026 draft and submit it for review. |
| Master data | Browse 26 catalogs based on the proposed SQL schema. Create or edit a sample record and select related records from the current company or a shared catalog. |
| Operations and administration | Browse compliance, loans and expenses, assets, HR development, self-service, reports, master data, integrations, and audit logs. |

Use the company selector to compare Acme Technologies with Northstar Services. Use `Ctrl+K` or `⌘+K` to find pages and actions.

## Source map

- `src/app/navigation.ts` defines the sidebar and searchable destinations. `src/app/app.routes.ts` defines the lazy routes.
- `src/app/dashboard` contains the overview, sample attendance chart, and linked work queues.
- `src/app/employees` contains employee data, directory, profile, and onboarding form.
- `src/app/operations` contains the reusable module views, sample records, and shared approval state.
- `src/app/masters` contains catalog definitions, forms, reference selectors, and browser-local records. Company profiles are editable examples, while the workspace selector uses the two predefined demo companies.
- `src/styles.css` and `src/app/shared` contain theme tokens, controls, icons, and company selection.

## Change the design in one place

| Change | Source |
| --- | --- |
| Colors, control height, table row height, and spacing | `src/styles.css` |
| Shared buttons, fields, panels, dialogs, badges, and table styles | `src/app/shared/ui/ui.css` |
| Dropdown chrome and search fields | `src/app/shared/ui/ui-fields.ts` |
| Table region, sort buttons, and pagination | `src/app/shared/ui/ui-table.ts` |

Use `appControl` on native form elements. Put a native `select` inside `app-select-field`, a search input inside `app-search-field`, or a native `table` inside `app-table-region`. The feature page owns the values, validation, sorting, and records while the shared components own presentation and common interactions.

This front-end template uses fictional records and stores new employee profiles and operational decisions in the current browser. The ASP.NET Core API, SQL Server, authentication, server-side authorization, payroll calculations, bank transfers, and statutory submissions are outside this template. Company selection demonstrates scope in the interface. Production company and role permissions belong in the API.
