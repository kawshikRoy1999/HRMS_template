# Wiz HR Evolved Angular template

HR staff can find an employee, resolve attendance and leave exceptions, and review the next payroll run from one company-scoped workspace. The template uses standalone Angular components and the console patterns supplied with the Wiz HR Evolved architecture.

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

## Platform onboarding

At `/superadmin/login`, **Use platform owner demo** opens the owner role and **Use super admin demo** fills the built-in delegate account. The owner can also open **Super admins** to add delegates who sign in with a generated demo access code in the same browser. The owner sees all companies. Each delegate sees the companies they onboarded.

Use **Companies → Onboard company** to set up a company and provision its workspace with a 30-day Starter trial in one flow. If you record an administrator invitation, reopen the **Administrator** step after saving and choose **Activate demo access**. The administrator then signs in at `/login` with their email and the company demo password shown by **Use demo account**. Existing subscription records are available to the platform owner under **Subscriptions**.

## Source map

- `src/app/navigation.ts` defines the sidebar and searchable destinations. `src/app/app.routes.ts` defines the lazy routes.
- `src/app/dashboard` contains the overview, sample attendance chart, and linked work queues.
- `src/app/employees` contains employee data, directory, profile, and onboarding form.
- `src/app/operations` contains the reusable module views, sample records, and shared approval state.
- `src/app/masters` contains catalog definitions, forms, reference selectors, and browser-local records. Company profiles are editable examples, while the workspace selector uses the two predefined demo companies.
- `src/styles.css` and `src/app/shared` contain theme tokens, controls, icons, and company selection.

## Change the design in one place

The theme in `src/styles.css` has three token layers.

1. **Primitive palette** (between `palette:start` and `palette:end`) is the only place in the project where a literal colour value (hex, `rgb()`, a named colour) may appear.
2. **Semantic tokens** (`--accent`, `--success-bg`, `--gradient-brand`, …) reference the palette. Components, templates, inline SVG and scripts use only these tokens.
3. **Component tokens** such as `--field-border`, `--option-selected-bg` and `--chart-line` assign semantic values to component states.

**No hard-coded colours anywhere else.** `npm run check:colors` scans `src` and `public` and fails on any literal colour outside the palette. It runs before `npm run check` and `npm run build`. The logo (`app-brand-logo`), the favicon and the browser `theme-color` are drawn from tokens, so re-theming means editing the palette only.

| Change | Source |
| --- | --- |
| Brand palette (`--brand-50` … `--brand-900`) and gradients (`--gradient-brand`, `--gradient-brand-soft`, `--gradient-brand-vertical`) | `src/styles.css` |
| Semantic tones (`--success*`, `--warning*`, `--error*`, `--info*`, `--neutral-*`, `--tone-brand-*`) | `src/styles.css` |
| Shadows, overlays, chart colours and scrollbar (`--scrollbar-*`) | `src/styles.css` |
| Control height, table row height, spacing and radius | `src/styles.css` |
| Shared buttons, fields, panels, dialogs, status badges, `.ui-tone` chips, `.ui-banner` messages and table styles | `src/app/shared/ui/ui.css` |
| Dropdown chrome and search fields | `src/app/shared/ui/ui-fields.ts` |
| Table, sort buttons and pagination | `src/app/shared/ui/ui-data-table.ts` and `src/app/shared/ui/ui-table.ts` |

The default theme uses a cool navigation rail and canvas, white work surfaces, and solid blue primary actions. Mint, amber and rose distinguish success, attention and errors. Corners (`--radius-sm`, `--radius`, `--radius-panel`), elevation (`--panel-shadow`, `--shadow-*`), type and density use shared tokens.

Form fields follow one pattern, styled entirely by the `--field-*`, `--dropdown-*`, `--option-*` and `--checkbox-*` tokens in `src/styles.css`. Wrap each field in `.ui-field`: a `<label>` (add `<span class="ui-required">*</span>` for required fields), the control, then an optional `.ui-field-hint` or `.ui-field-error`. Use `.ui-checkbox` for a checkbox with its label. In Chromium 135+ the select dropdown list is styled through `appearance: base-select`; other browsers fall back to the native list with the same styled trigger.

Use `appControl` on native form elements, `app-select-field` for select controls and `app-search-field` for search inputs. Use `app-data-table` with columns and rows or with a projected native table. Use `appButton` for text and icon-only actions. The feature page owns values, validation, sorting and records.

Open `/design-system` as a platform owner to explore the actual tokens, interactive components and sample workflows. See the [developer guide](docs/design-system/DESIGN_SYSTEM_GUIDELINES.md) and [migration report](docs/design-system/MIGRATION_REPORT.md).

This front-end template uses fictional records and stores new employee profiles and operational decisions in the current browser. The ASP.NET Core API, SQL Server, authentication, server-side authorization, payroll calculations, bank transfers, and statutory submissions are outside this template. Company selection demonstrates scope in the interface. Production company and role permissions belong in the API.
