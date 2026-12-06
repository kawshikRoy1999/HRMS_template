export const categories = ['Foundations', 'Components', 'Patterns', 'Guidelines'] as const;
export type Category = typeof categories[number];

export interface Example {
  id: string;
  name: string;
  category: Category;
  summary: string;
  code?: string;
  guidance?: string;
}

export const examples: readonly Example[] = [
  { id: 'colours', name: 'Colours', category: 'Foundations', summary: 'Use semantic colours for text, surfaces, actions and statuses.' },
  { id: 'typography', name: 'Typography', category: 'Foundations', summary: 'Use the workspace font and shared sizes, weights and line heights.' },
  { id: 'spacing', name: 'Spacing', category: 'Foundations', summary: 'Use the spacing scale for gutters, alignment and component gaps.' },
  { id: 'borders', name: 'Borders & shadows', category: 'Foundations', summary: 'Use elevation to distinguish open overlays from the workspace surface.' },
  { id: 'icons', name: 'Icons', category: 'Foundations', summary: 'Add a text label or an accessible name when an icon is an action.' },
  { id: 'breakpoints', name: 'Breakpoints', category: 'Foundations', summary: 'The shell collapses at 850px and compact sizing applies at 680px. Resize the viewport to inspect the catalog layout.' },
  { id: 'buttons', name: 'Buttons', category: 'Components', summary: 'Primary, secondary, quiet and destructive actions share a single directive.', code: '<button type="button" appButton="primary">Save changes</button>', guidance: 'The default is secondary. Use one primary action per region. Use a real link for navigation and label icon-only actions.' },
  { id: 'inputs', name: 'Inputs & validation', category: 'Components', summary: 'Native email, text, number, password and textarea controls retain Angular Forms integration.', code: '<div class="ui-field">\n  <label for="email">Email</label>\n  <input id="email" type="email" appControl formControlName="email" required />\n</div>', guidance: 'Associate the label, hint and error with the control. Text and aria-invalid must convey an error in addition to colour.' },
  { id: 'dropdowns', name: 'Dropdowns', category: 'Components', summary: 'A native select supports asynchronous or static options without a second keyboard implementation.', code: '<app-select-field>\n  <select appControl [appSelectOptions]="options" [(ngModel)]="selected" aria-label="Department"></select>\n</app-select-field>', guidance: 'Options may be strings or { value, label, disabled }. Project a prompt option or native optgroup when needed. Loading is optional.' },
  { id: 'checks', name: 'Checkboxes & radio buttons', category: 'Components', summary: 'Use a checkbox for independent choices and a named radio group for mutually exclusive selections.', code: '<label class="ui-checkbox"><input type="checkbox" appControl /> Include inactive</label>', guidance: 'Use a fieldset and legend for each related group.' },
  { id: 'dates', name: 'Date & month pickers', category: 'Components', summary: 'The calendar works with Angular Forms and opens upward if space is limited.', code: '<app-date-picker ariaLabel="Start date" [(ngModel)]="date" min="2026-01-01" />', guidance: 'Use mode="month" for payroll periods. The default is date. Dates are ISO strings; the component also emits valueChange.' },
  { id: 'upload', name: 'File upload', category: 'Components', summary: 'Choose or drop a file with the shared file picker.', code: '<app-file-picker mode="drop" label="Choose CSV" accept=".csv,text/csv"\n  [fileName]="fileName" (fileSelected)="selectFile($event)" />', guidance: 'Use drop mode for import forms, button mode beside image previews and icon mode for table actions. Handle file size, type and storage in the feature.' },
  { id: 'tables', name: 'Tables & pagination', category: 'Components', summary: 'Configure columns and let the feature own filtering, pagination and sort state.', code: '<app-data-table [rows]="rows" [columns]="columns" [rowKey]="identify"\n  label="Teams" [pagination]="pages" (pageChange)="changePage($event)" />', guidance: 'Define columns as DataTableColumn<Row>[]. Use a TemplateRef cell for actions or links and a stable record key. Emit sortChange to the owning feature.' },
  { id: 'cards', name: 'Cards & badges', category: 'Components', summary: 'Panels group related content. Statuses pair a semantic tone with readable text.', code: '<article appPanel><app-status tone="success">Active</app-status></article>' },
  { id: 'charts', name: 'Charts', category: 'Components', summary: 'ApexCharts renders area, bar and other charts through one shared component.', code: '<app-chart [options]="chartOptions" />', guidance: 'Pass typed ApexOptions, and preserve the values in a keyboard-accessible summary, control or data table.' },
  { id: 'tabs', name: 'Tabs', category: 'Components', summary: 'Use tabs for closely related views with a single active panel.', code: '<app-tabs [tabs]="tabs" label="Details" [(selected)]="view">…</app-tabs>', guidance: 'Supply an idPrefix when more than one tab list is on the same page. Use Arrow keys, Home and End in the tab list.' },
  { id: 'overlays', name: 'Modals & drawers', category: 'Components', summary: 'Use the app dialog styling with native showModal and close behavior.', code: '<dialog #confirmation appDialog="440px" aria-labelledby="confirm-title">…</dialog>', guidance: 'Name the dialog and keep an explicit close action.' },
  { id: 'tooltips', name: 'Tooltips', category: 'Components', summary: 'Hover or focus a control for a short hint. Press Escape to dismiss it.', code: '<button type="button" appButton="secondary" appTooltip="Downloads the visible records as a CSV.">Export</button>', guidance: 'Use hints for supplemental context and keep essential instructions visible.' },
  { id: 'alerts', name: 'Alerts', category: 'Components', summary: 'Show compact inline messages with an icon, optional heading and dismiss action.', code: '<app-alert tone="warning" heading="Review incomplete records">Verify the missing employee details.</app-alert>', guidance: 'Use a persistent status region for polite updates or role="alert" for an urgent error.' },
  { id: 'feedback', name: 'Notifications, loaders & empty states', category: 'Components', summary: 'Show feedback where the action occurred and communicate asynchronous updates.', code: '<div role="status"><app-alert tone="success">Changes saved.</app-alert></div>' },
  { id: 'crud', name: 'CRUD & form layout', category: 'Patterns', summary: 'Combine a toolbar, form and confirmation dialog. This preview changes local sample data only.' },
  { id: 'filter', name: 'Responsive filters & search', category: 'Patterns', summary: 'Combine a labelled search field with a responsive table and visible match states.' },
  { id: 'dashboard', name: 'Dashboard layout', category: 'Patterns', summary: 'Place summary metrics before the detailed collection they describe.' },
  { id: 'errors', name: 'Error handling', category: 'Patterns', summary: 'Keep the context visible and provide a way to try again.' },
  { id: 'guidelines', name: 'Naming, usage, accessibility & architecture', category: 'Guidelines', summary: 'Use standalone app-prefixed components, native semantics, typed bindings and feature-owned workflows.', guidance: 'Use a shared primitive before adding a new component. Check labels, keyboard order, focus, narrow layouts and reduced motion. Publish a live example alongside the reusable API.' },
];
