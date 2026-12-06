# Developer guide

## Add a page

Create a standalone OnPush component beside the feature's existing routes and state. Add the route with the appropriate workspace or platform guard. Lazy-load feature pages and keep business rules in the owning store or service. Use `header[appPageHeader]` with an `h1`, helper text as needed, and buttons or links for page actions.

## Build with shared UI

- Choose `appButton` primary, secondary, quiet, success or danger. Use success for Approve and danger for Reject or Decline, including the confirmation button. Those variants use soft theme gradients and a matching text color. Keep the action text visible. Add `iconOnly` and an accessible label for icon-only actions. Use native buttons for actions and links for navigation.
- Wrap fields in `.ui-field`. Keep native labels, validation rules and Forms bindings. Link help and validation by ID, set `aria-invalid` when the error is displayed, and use the date picker's Angular value accessor for ISO day and month values.
- Use `app-select-field` and a native `select appControl`. Pass strings or `{ value, label, disabled }` to `[appSelectOptions]` for data-backed options. Project an empty-value option or optgroups when required. Use native `multiple` and an array-valued Angular control. An optional search input may drive `optionFilter`; selections stay registered when search hides their options. API fetching and dependent options belong to feature state. The feature also controls disabled and loading states.
- Use `app-file-picker` in button, icon or drop mode. Supply the accessible label and accepted file hints. Validate the emitted file in the feature and pass its accepted name back for display. Use the shared `--motion-enter` and `--motion-offset` tokens for short overlay transitions. The global reduced-motion rule applies to component animations.
- Use `app-data-table` for all shared tables. Pass columns, rows and a stable row key for a configured table. Use native table markup inside the component for complex and editable tables. Connect sort and page outputs to feature state. Keep filtering, bulk actions and exports with the feature.
- Use the shared table surface tokens for headers, row dividers, and pagination. Keep the table body on the panel surface and use the softer footer tint for pagination and totals.
- Use `appDialog` on a labelled native dialog with cancel and close controls. Restore focus to the trigger.
- Attach `appTooltip` to a focusable control for supplemental text. The hint appears on pointer hover or keyboard focus and closes on Escape. Give icon-only controls an accessible name and keep essential instructions visible.
- Use `app-alert` for compact inline feedback. Choose a tone, supply visible text, and add a heading or an `alertAction` control when needed. Use a persistent `role="status"` region for polite updates and `role="alert"` for urgent dynamic errors. Use `dismissible` with `(dismissed)` when the feature can clear the message, and return focus to the relevant control.
- Pass record labels to `app-status` with `[status]`. Green marks approved, active or complete. Amber marks pending decisions or issues needing attention. Rose marks failed, rejected or blocked states. Sky blue marks informational or scheduled states. Gray marks draft, inactive or neutral states. Workspace blue marks navigation and primary actions. Keep the label visible and use an explicit tone for contextual feedback and priorities.
- Place floating notifications in `.ui-notification-viewport` with `app-alert` and use the shared `ui-notification-enter` and `ui-notification-leave` animation classes. Keep the live region mounted outside the notification so status changes are announced without moving the page. The workspace notification bell uses the same motion timing.
- Use `.ui-analytics-metrics` with `.ui-metric` and `appPanel` for standalone KPI cards. Give chart series a visible label and keyboard-accessible values, and label estimates or demo series in the chart itself.
- Render charts with `app-chart`. Supply typed ApexCharts options and use the chart palette for softer series lines and fills. Keep labels readable and use a second cue, such as a dashed line, when comparing series. The wrapper owns chart creation, updates, teardown, and motion preferences. Dashboard features own the data and accessible summaries. The customer template pins the [MIT-licensed ApexCharts 4.7.0 release](https://github.com/apexcharts/apexcharts.js/blob/v4.7.0/LICENSE). Check the target release license before upgrading.

## Update the theme

Keep literal colours inside the primitive palette in `src/styles.css`. Add a semantic alias for its intended use and point the shared component token at the alias. To extend the theme, scope overrides of semantic tokens to a theme root and let descendants inherit them. Adjust the foundation scales for shared typography and spacing. Keep media queries in CSS for this build, since runtime variables cannot substitute query lengths. The shell uses 850px for collapsed navigation and the base layout uses 680px for compact sizing.

Use blue gradients for primary actions and pale blue gradients for selected navigation and focused surfaces. Keep working areas and table bodies light for contrast with the workspace canvas.

Use the existing workspace shell for navigation. On desktop, the toolbar toggle collapses it to an icon rail. Hover or keyboard focus reveals the full labels without moving the content. On mobile, navigation slides over the page. Both modes use `--motion-navigation` and the global reduced-motion rule.

Use the shared motion timings for page and tab reveals, button presses, and overlay transitions. Keep page and tab reveals to opacity, and use transforms for small control and overlay effects. Leave data rows in place during filtering and sorting. The design-system tabs, modals, and table loading examples exercise the shared behavior.

## Add a reusable component or showcase example

Check the inventory and existing primitives first. Use typed inputs and outputs, stable tracking, native semantics and documented defaults. Add it under `shared/ui` and migrate a real consumer. Register the example in `src/app/design-system/catalog.ts`; use the actual shared component and local demo records. Include usage, API and keyboard guidance.

## Run and verify

Run `npm install`, `npm start`, `npm run check`, `npm test` and `npm run build`. Sign in through the super admin screen with the platform-owner demo to inspect `/design-system`. Check keyboard navigation, narrow layouts, form submission, empty states and role redirects with the project's demo data.
