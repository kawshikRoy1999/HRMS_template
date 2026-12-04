import type { OperationModule } from './operation-data';

// Workflows from the client's HRMS functional guide (pp. 07–09): monthly payroll handoff,
// Excel import utilities and the acceptance checklist.
export type GuideOperationKey = 'data-entry' | 'bulk-import' | 'verification';

export const guideModules: Record<GuideOperationKey, OperationModule> = {
  'data-entry': {
    title: 'Data entry', section: 'Operations', description: 'Prepare monthly payroll inputs: confirm the period, reconcile attendance, overtime and leave, then calculate and lock salary.', collection: 'Monthly handoff stages', identityLabel: 'Stage', dateLabel: 'Due', search: 'Search stage, input, or owner', icon: 'clipboard-check',
    columns: [{ key: 'period', label: 'Payroll month' }, { key: 'input', label: 'Input or rule to verify' }, { key: 'owner', label: 'Owner' }, { key: 'items', label: 'Open items', numeric: true }],
    metrics: [{ label: 'Handoff stages', icon: 'clipboard-check', hint: 'From period confirmation to salary lock', tone: 'brand' }, { label: 'Reconciled', icon: 'check-circle', statuses: ['Completed', 'Locked'], hint: 'Stages ready for the next step', tone: 'success' }, { label: 'Open stages', icon: 'clock', statuses: ['Pending', 'In review'], hint: 'Stages with unresolved inputs', tone: 'warning' }],
    records: [
      { id: 'DE-2611-1', name: 'Confirm the period', context: 'Company, FY 2026–27 and payroll month', date: '2026-12-01', status: 'Completed', fields: { period: 'November 2026', input: 'Company, financial year and payroll month', owner: 'Meera Shah', items: '0' } },
      { id: 'DE-2611-2', name: 'Attendance entry', context: 'Punch card mapping, weekly off, holidays', date: '2026-12-02', status: 'In review', fields: { period: 'November 2026', input: 'Missing punches, absences and payable days', owner: 'Sneha Iyer', items: '4' }, note: 'Two missing punches and two late arrivals are still open in Attendance.' },
      { id: 'DE-2611-3', name: 'Over time entry', context: 'Standard OT 2x formula', date: '2026-12-02', status: 'Pending', fields: { period: 'November 2026', input: 'Approved OT hours × OT rate or formula', owner: 'Karan Malhotra', items: '6' }, note: 'Check O.T. applicable in each salary structure before entry. Test case: ₹100/hr base × 2 × 2 hours = ₹400 before rounding.' },
      { id: 'DE-2611-4', name: 'Leave and adjustments', context: 'Approved leave and variable heads', date: '2026-12-03', status: 'Pending', fields: { period: 'November 2026', input: 'Approved leave, arrears and miscellaneous heads', owner: 'Neha Kapoor', items: '3' } },
      { id: 'DE-2611-5', name: 'Salary calculation', context: 'Effective salary structures and pay heads', date: '2026-12-04', status: 'Pending', fields: { period: 'November 2026', input: 'Gross, deductions, net pay and sample slips', owner: 'Meera Shah', items: '—' } },
      { id: 'DE-2611-6', name: 'Salary lock', context: 'Approval, lock and payment procedure', date: '2026-12-05', status: 'Pending', fields: { period: 'November 2026', input: 'Approval, lock and export steps', owner: 'Neha Kapoor', items: '—' }, note: 'Locking keeps the approved outputs for the period. Corrections need the approved rerun procedure.' },
      { id: 'DE-2610-6', name: 'Salary lock', context: 'Approval, lock and payment procedure', date: '2026-11-05', status: 'Locked', fields: { period: 'October 2026', input: 'Approval, lock and export steps', owner: 'Neha Kapoor', items: '0' } },
    ],
    actions: [
      { label: 'Send for review', from: 'Pending', to: 'In review', description: 'The stage will be marked in review so the owner can reconcile its inputs.' },
      { label: 'Mark reconciled', from: 'In review', to: 'Completed', description: 'The stage will be marked complete and the next stage can start.' },
      { label: 'Lock stage', from: 'Completed', to: 'Locked', description: 'The stage will be locked. Further changes require the approved rerun procedure.', tone: 'secondary' },
    ],
    related: [{ label: 'Open attendance', route: '/attendance', icon: 'clock' }, { label: 'Open payroll', route: '/payroll', icon: 'wallet' }],
  },
  'bulk-import': {
    title: 'Bulk import utilities', section: 'Administration', description: 'Choose the Excel utility for the record type, verify column mapping, then reconcile inserted, updated and rejected rows.', collection: 'Import utilities', identityLabel: 'Utility', dateLabel: 'Last run', search: 'Search utility or record type', icon: 'download',
    columns: [{ key: 'target', label: 'Creates or updates' }, { key: 'template', label: 'Workbook rule' }, { key: 'rows', label: 'Rows', numeric: true }, { key: 'rejected', label: 'Rejected', numeric: true }],
    metrics: [{ label: 'Import utilities', icon: 'download', hint: 'Masters, employees and salary', tone: 'brand' }, { label: 'Reconciled', icon: 'check-circle', statuses: ['Completed'], hint: 'Last run matches the target screen', tone: 'success' }, { label: 'Needs attention', icon: 'triangle-alert', statuses: ['Failed', 'Ready'], hint: 'Rejected rows or mapping to verify', tone: 'warning' }],
    records: [
      { id: 'IMP-01', name: 'Import Masters thru Excel', context: 'Branch, division, designation, department, bank, reporting', date: '2026-11-20', status: 'Completed', fields: { target: 'Master lists', template: 'Master type, start row and column positions', rows: '42', rejected: '0' } },
      { id: 'IMP-02', name: 'Import Employee Master thru Excel', context: 'New employee records', date: '2026-11-27', status: 'Failed', fields: { target: 'Employee records', template: 'Orange mandatory fields, DD-MM-YYYY dates', rows: '7', rejected: '1' }, note: 'Row 5 has no employee code. Check which rows were saved before correcting and retrying.' },
      { id: 'IMP-03', name: 'Import Salary Structure thru Excel', context: 'New salary structures', date: '2026-10-28', status: 'Completed', fields: { target: 'Salary structures', template: 'Employee code, Applicable From, pay heads', rows: '245', rejected: '0' } },
      { id: 'IMP-04', name: 'Update Salary Structure of Employee', context: 'Bulk salary revisions', date: '2026-11-15', status: 'Ready', fields: { target: 'Existing salary structures', template: 'Applicable From must follow the last processed period', rows: '18', rejected: '—' } },
      { id: 'IMP-05', name: 'Update Employee Master thru Excel', context: 'Bulk employee changes', date: '2026-09-30', status: 'Completed', fields: { target: 'Existing employees', template: 'Employee code must exist', rows: '31', rejected: '0' } },
      { id: 'IMP-06', name: 'Import Increment from Excel', context: 'Increment information', date: '2026-04-10', status: 'Completed', fields: { target: 'Increments', template: 'Employee code, increment month, amount', rows: '212', rejected: '0' } },
      { id: 'IMP-07', name: 'Update Customized Employee Fields', context: 'Configured custom fields', date: '2026-08-12', status: 'Completed', fields: { target: 'Custom employee fields', template: 'Field name must match configuration', rows: '64', rejected: '0' } },
      { id: 'IMP-08', name: 'Accounting synchronisation', context: 'Accounting synchronisation entry', date: '2026-11-01', status: 'Ready', fields: { target: 'Accounting entries', template: 'Verify configuration and direction', rows: '—', rejected: '—' } },
    ],
    actions: [
      { label: 'Mark reconciled', from: 'Ready', to: 'Completed', description: 'The run will be marked reconciled after its counts match the target screen.' },
      { label: 'Retry import', from: 'Failed', to: 'Ready', description: 'The utility will return to ready after the rejected rows are corrected.', tone: 'secondary' },
    ],
    related: [{ label: 'Open master data', route: '/masters', icon: 'building' }, { label: 'View integrations', route: '/integrations', icon: 'activity' }],
  },
  verification: {
    title: 'Verification checklist', section: 'Administration', description: 'Verify behavior that affects live processing using a test company or controlled sample records.', collection: 'Acceptance checks', identityLabel: 'Check', dateLabel: 'Last tested', search: 'Search check or evidence', icon: 'check-circle',
    columns: [{ key: 'area', label: 'Area' }, { key: 'evidence', label: 'Test and expected evidence' }, { key: 'tester', label: 'Tester' }],
    metrics: [{ label: 'Acceptance checks', icon: 'check-circle', hint: 'From the functional guide', tone: 'brand' }, { label: 'Passed', icon: 'check-circle', statuses: ['Passed'], hint: 'Checks with recorded evidence', tone: 'success' }, { label: 'Open checks', icon: 'triangle-alert', statuses: ['Pending', 'Failed'], hint: 'Not yet tested or failed', tone: 'warning' }],
    records: [
      { id: 'VC-01', name: 'Company and FY isolation', context: 'Two companies or fiscal years', date: '2026-11-18', status: 'Passed', fields: { area: 'Access', evidence: 'Title, sample records and active year change on switch; historical year is view-only', tester: 'Meera Shah' } },
      { id: 'VC-02', name: 'New financial year', context: 'Year-end sequence in a test copy', date: '2026-11-19', status: 'Pending', fields: { area: 'Financial year', evidence: 'Dates, active period, unpaid loans and advances carried forward, prior year view-only', tester: 'Neha Kapoor' }, note: 'Future-dated creation should be blocked with “Date can NOT be a future Date”.' },
      { id: 'VC-03', name: 'Effective periods', context: 'Two dated assignments and structures', date: '2026-11-20', status: 'Pending', fields: { area: 'Employee organization', evidence: 'Values apply to each pay period; backdated edits handled', tester: 'Karan Malhotra' } },
      { id: 'VC-04', name: 'Earnings and overtime', context: 'Regular, variable and OT earnings', date: '2026-11-21', status: 'Failed', fields: { area: 'Pay rules', evidence: 'Formula, precedence, rounding and salary-slip lines', tester: 'Karan Malhotra' }, note: 'Rounding was not configured on the OT formula. Expected ₹400, got ₹399.99.' },
      { id: 'VC-05', name: 'Leave and attendance', context: 'Eligible and ineligible employee', date: '2026-11-22', status: 'Pending', fields: { area: 'Time and leave', evidence: 'Period boundary, missed punch, carry-forward; payable days match rules', tester: 'Sneha Iyer' } },
      { id: 'VC-06', name: 'Excel import', context: 'Small test workbook', date: '2026-11-23', status: 'Passed', fields: { area: 'Bulk operations', evidence: 'Blanks, invalid dates, unknown lookups and duplicates reconciled', tester: 'Meera Shah' } },
      { id: 'VC-07', name: 'ESS and reporting', context: 'Documents and nominee details', date: '2026-11-24', status: 'Pending', fields: { area: 'Self-service', evidence: 'Routing, permissions, review outcome and employee record after approval', tester: 'Neha Kapoor' } },
      { id: 'VC-08', name: 'Monthly close', context: 'Test month calculation', date: '2026-11-25', status: 'Pending', fields: { area: 'Payroll', evidence: 'Totals match slips and register; lock and rerun procedure', tester: 'Meera Shah' } },
    ],
    actions: [
      { label: 'Record failure', from: 'Pending', to: 'Failed', description: 'The check will be marked failed so the issue can be corrected and retested.', tone: 'secondary' },
      { label: 'Record pass', from: 'Pending', to: 'Passed', description: 'The check will be marked passed with the expected evidence.' },
      { label: 'Retest', from: 'Failed', to: 'Pending', description: 'The check will return to pending for another test.' },
    ],
  },
};
