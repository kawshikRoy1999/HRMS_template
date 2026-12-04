import { GuideOperationKey, guideModules } from './operation-guide-data';

export type OperationKey = 'attendance' | 'leave' | 'payroll' | 'approvals' | 'compliance' | 'finance' | 'assets' | 'people' | 'reports' | 'settings' | 'integrations' | 'audit' | 'self-service' | GuideOperationKey;

export interface OperationRecord {
  id: string;
  name: string;
  context: string;
  date: string;
  status: string;
  fields: Record<string, string>;
  note?: string;
}

interface OperationColumn {
  key: string;
  label: string;
  numeric?: boolean;
}

interface OperationMetric {
  label: string;
  icon: string;
  hint: string;
  statuses?: string[];
  tone: 'brand' | 'success' | 'warning';
}

export interface OperationAction {
  label: string;
  from: string;
  to: string;
  description: string;
  tone?: 'secondary';
}

export interface OperationModule {
  title: string;
  section: string;
  description: string;
  collection: string;
  identityLabel: string;
  dateLabel: string;
  search: string;
  icon: string;
  columns: OperationColumn[];
  metrics: OperationMetric[];
  records: OperationRecord[];
  actions?: OperationAction[];
  related?: { label: string; route: string; icon: string }[];
}

const decisions: OperationAction[] = [
  { label: 'Decline request', from: 'Pending', to: 'Declined', description: 'The request will leave the pending queue and be marked declined.', tone: 'secondary' },
  { label: 'Approve request', from: 'Pending', to: 'Approved', description: 'The request will leave the pending queue and be marked approved.' },
];

const leaveRequests: OperationRecord[] = [
  { id: 'LV-1048', name: 'Ananya Sharma', context: 'Product · Bengaluru', date: '2026-11-30', status: 'Pending', fields: { type: 'Casual leave', start: '03 Dec 2026', end: '04 Dec 2026', days: '2 days', reviewer: 'Meera Shah' }, note: 'Family commitment. Two full working days requested.' },
  { id: 'LV-1047', name: 'Rohan Mehta', context: 'Engineering · Mumbai', date: '2026-11-29', status: 'Pending', fields: { type: 'Earned leave', start: '07 Dec 2026', end: '09 Dec 2026', days: '3 days', reviewer: 'Karan Malhotra' } },
  { id: 'LV-1046', name: 'Diya Patel', context: 'Finance · Ahmedabad', date: '2026-11-27', status: 'Approved', fields: { type: 'Sick leave', start: '30 Nov 2026', end: '30 Nov 2026', days: '1 day', reviewer: 'Neha Kapoor' } },
  { id: 'LV-1045', name: 'Kabir Joshi', context: 'Operations · Bengaluru', date: '2026-11-27', status: 'Approved', fields: { type: 'Earned leave', start: '04 Dec 2026', end: '07 Dec 2026', days: '2 days', reviewer: 'Sneha Iyer' } },
  { id: 'LV-1044', name: 'Priya Nair', context: 'People Operations · Bengaluru', date: '2026-11-24', status: 'Declined', fields: { type: 'Casual leave', start: '28 Nov 2026', end: '30 Nov 2026', days: '1 day', reviewer: 'Meera Shah' } },
  { id: 'LV-1042', name: 'Aditya Rao', context: 'Sales · Mumbai', date: '2026-10-29', status: 'Approved', fields: { type: 'Casual leave', start: '03 Nov 2026', end: '03 Nov 2026', days: '1 day', reviewer: 'Karan Malhotra' } },
];

const attendanceRequests: OperationRecord[] = [
  { id: 'AT-9031', name: 'Vikram Singh', context: 'Operations · Bengaluru', date: '2026-11-30', status: 'Pending', fields: { type: 'Missing punch', workDate: '30 Nov 2026', reviewer: 'Sneha Iyer' }, note: 'Employee reported a 09:05 check-in at the reception terminal.' },
  { id: 'AT-9030', name: 'Farah Khan', context: 'Engineering · Mumbai', date: '2026-11-28', status: 'Pending', fields: { type: 'Attendance adjustment', workDate: '28 Nov 2026', reviewer: 'Karan Malhotra' } },
];

const expenseClaims: OperationRecord[] = [
  { id: 'FN-7406', name: 'Aditi Verma', context: 'Sales · Mumbai', date: '2026-11-30', status: 'Pending', fields: { type: 'Expense claim', amount: '₹4,850', category: 'Client travel', reviewer: 'Neha Kapoor' }, note: 'Travel claim for the November client site visit.' },
  { id: 'FN-7404', name: 'Rahul Desai', context: 'Engineering · Bengaluru', date: '2026-11-25', status: 'Active', fields: { type: 'Salary advance', amount: '₹25,000', category: 'Payroll recovery', reviewer: 'Neha Kapoor' } },
  { id: 'FN-7403', name: 'Leena Menon', context: 'People Operations · Bengaluru', date: '2026-11-18', status: 'Paid', fields: { type: 'Expense claim', amount: '₹7,120', category: 'Recruiting event', reviewer: 'Meera Shah' } },
];

const approvals = [...leaveRequests.slice(0, 3), ...attendanceRequests, expenseClaims[0]];

export const modules: Record<OperationKey, OperationModule> = {
  attendance: {
    title: 'Attendance', section: 'Workforce', description: 'Review daily time records and identify exceptions before payroll close.', collection: 'Attendance records', identityLabel: 'Employee', dateLabel: 'Work date', search: 'Search employee or ID', icon: 'clock',
    columns: [{ key: 'shift', label: 'Shift' }, { key: 'checkIn', label: 'Check-in' }, { key: 'checkOut', label: 'Check-out' }, { key: 'work', label: 'Worked', numeric: true }],
    metrics: [{ label: 'Attendance records', icon: 'calendar', hint: 'Across the demo attendance log', tone: 'brand' }, { label: 'Present', icon: 'check-circle', statuses: ['Present'], hint: 'Completed attendance records', tone: 'success' }, { label: 'Exceptions', icon: 'triangle-alert', statuses: ['Late arrival', 'Missing punch'], hint: 'Late arrivals and missing punches', tone: 'warning' }],
    related: [{ label: 'Review approvals', route: '/approvals', icon: 'clipboard-check' }],
    records: [
      { id: 'AD-5828', name: 'Ananya Sharma', context: 'EMP-1024 · Product', date: '2026-11-30', status: 'Present', fields: { shift: 'General', checkIn: '09:01', checkOut: '18:02', work: '8h 01m' } },
      { id: 'AD-5827', name: 'Vikram Singh', context: 'EMP-1043 · Operations', date: '2026-11-30', status: 'Missing punch', fields: { shift: 'General', checkIn: '—', checkOut: '18:03', work: '—' }, note: 'An attendance correction is in the approvals queue.' },
      { id: 'AD-5826', name: 'Rohan Mehta', context: 'EMP-1027 · Engineering', date: '2026-11-30', status: 'Late arrival', fields: { shift: 'General', checkIn: '09:32', checkOut: '18:09', work: '7h 37m' } },
      { id: 'AD-5825', name: 'Diya Patel', context: 'EMP-1031 · Finance', date: '2026-11-30', status: 'On leave', fields: { shift: 'General', checkIn: '—', checkOut: '—', work: '—' } },
      { id: 'AD-5824', name: 'Priya Nair', context: 'EMP-1062 · People Operations', date: '2026-11-30', status: 'Present', fields: { shift: 'Flex', checkIn: '09:17', checkOut: '18:30', work: '8h 13m' } },
      { id: 'AD-5823', name: 'Aditya Rao', context: 'EMP-1075 · Sales', date: '2026-11-30', status: 'Present', fields: { shift: 'Flex', checkIn: '09:35', checkOut: '18:36', work: '8h 01m' } },
      { id: 'AD-5223', name: 'Aditya Rao', context: 'EMP-1075 · Sales', date: '2026-10-30', status: 'Present', fields: { shift: 'Flex', checkIn: '09:38', checkOut: '18:45', work: '8h 07m' } },
    ],
  },
  leave: {
    title: 'Leave management', section: 'Workforce', description: 'Review employee leave requests, dates, and approval decisions.', collection: 'Leave requests', identityLabel: 'Employee', dateLabel: 'Submitted', search: 'Search employee or request ID', icon: 'calendar',
    columns: [{ key: 'type', label: 'Leave type' }, { key: 'start', label: 'Starts' }, { key: 'end', label: 'Ends' }, { key: 'days', label: 'Duration', numeric: true }],
    metrics: [{ label: 'Leave requests', icon: 'calendar', hint: 'Across all request statuses', tone: 'brand' }, { label: 'Approved', icon: 'check-circle', statuses: ['Approved'], hint: 'Requests with a positive decision', tone: 'success' }, { label: 'Awaiting approval', icon: 'clock', statuses: ['Pending'], hint: 'Requests still awaiting a decision', tone: 'warning' }],
    records: leaveRequests, actions: decisions,
  },
  payroll: {
    title: 'Payroll', section: 'Operations', description: 'Review payroll periods, run versions, and settlement status.', collection: 'Payroll runs', identityLabel: 'Payroll period', dateLabel: 'Period end', search: 'Search period or run ID', icon: 'wallet',
    columns: [{ key: 'version', label: 'Run' }, { key: 'employees', label: 'Employees', numeric: true }, { key: 'gross', label: 'Gross pay', numeric: true }, { key: 'net', label: 'Net pay', numeric: true }],
    metrics: [{ label: 'Payroll runs', icon: 'wallet', hint: 'Across available payroll periods', tone: 'brand' }, { label: 'Locked or settled', icon: 'check-circle', statuses: ['Locked', 'Settled'], hint: 'Runs with approved payroll results', tone: 'success' }, { label: 'Open runs', icon: 'clock', statuses: ['Draft', 'In review'], hint: 'Draft runs and runs under review', tone: 'warning' }],
    records: [
      { id: 'PR-2026-11', name: 'November 2026', context: 'Monthly payroll · India', date: '2026-11-30', status: 'Draft', fields: { version: 'Version 1', employees: '248', gross: '₹20,43,180', net: '₹18,64,200' }, note: 'Attendance has been prepared for review. This demo action updates the run status in this browser.' },
      { id: 'PR-2026-10', name: 'October 2026', context: 'Monthly payroll · India', date: '2026-10-31', status: 'Settled', fields: { version: 'Version 1', employees: '245', gross: '₹20,15,710', net: '₹18,39,540' } },
      { id: 'PR-2026-09', name: 'September 2026', context: 'Monthly payroll · India', date: '2026-09-30', status: 'Settled', fields: { version: 'Version 2', employees: '243', gross: '₹19,85,660', net: '₹18,16,820' } },
      { id: 'PR-2026-08', name: 'August 2026', context: 'Monthly payroll · India', date: '2026-08-31', status: 'Locked', fields: { version: 'Version 1', employees: '239', gross: '₹19,54,310', net: '₹17,85,160' } },
    ],
    actions: [{ label: 'Submit for review', from: 'Draft', to: 'In review', description: 'The period will be marked in review so a checker can review the prepared run.' }, { label: 'Return to draft', from: 'In review', to: 'Draft', description: 'The run will return to draft for corrections.', tone: 'secondary' }],
    related: [{ label: 'View compliance', route: '/compliance', icon: 'shield' }],
  },
  approvals: {
    title: 'Approvals', section: 'Workforce', description: 'Review the requests assigned to your approval queue.', collection: 'Approval queue', identityLabel: 'Requested by', dateLabel: 'Submitted', search: 'Search name, request, or ID', icon: 'clipboard-check',
    columns: [{ key: 'type', label: 'Request type' }, { key: 'reviewer', label: 'Reviewer' }],
    metrics: [{ label: 'Requests in queue', icon: 'clipboard-check', hint: 'Across available approval decisions', tone: 'brand' }, { label: 'Approved', icon: 'check-circle', statuses: ['Approved'], hint: 'Requests already approved', tone: 'success' }, { label: 'Pending review', icon: 'clock', statuses: ['Pending'], hint: 'Requests still awaiting a decision', tone: 'warning' }],
    records: approvals, actions: decisions,
  },
  compliance: {
    title: 'Compliance', section: 'Operations', description: 'Track statutory filings and their submission status by period.', collection: 'Statutory filings', identityLabel: 'Filing', dateLabel: 'Due date', search: 'Search filing or reference', icon: 'shield',
    columns: [{ key: 'period', label: 'Period' }, { key: 'jurisdiction', label: 'Jurisdiction' }, { key: 'reference', label: 'Acknowledgement' }],
    metrics: [{ label: 'Filing records', icon: 'file-text', hint: 'Across listed filing periods', tone: 'brand' }, { label: 'Acknowledged', icon: 'check-circle', statuses: ['Acknowledged'], hint: 'Filings with a recorded acknowledgement', tone: 'success' }, { label: 'In preparation', icon: 'clock', statuses: ['Draft', 'Ready'], hint: 'Filings requiring follow-through', tone: 'warning' }],
    records: [
      { id: 'ST-104', name: 'Provident Fund return', context: 'EPF · Monthly contribution', date: '2026-12-15', status: 'Draft', fields: { period: 'November 2026', jurisdiction: 'India', reference: '—' } },
      { id: 'ST-103', name: 'Employees’ State Insurance return', context: 'ESI · Monthly contribution', date: '2026-12-15', status: 'Draft', fields: { period: 'November 2026', jurisdiction: 'India', reference: '—' } },
      { id: 'ST-102', name: 'Professional Tax return', context: 'PT · State filing', date: '2026-11-20', status: 'Ready', fields: { period: 'October 2026', jurisdiction: 'Karnataka', reference: '—' } },
      { id: 'ST-101', name: 'Provident Fund return', context: 'EPF · Monthly contribution', date: '2026-11-15', status: 'Acknowledged', fields: { period: 'October 2026', jurisdiction: 'India', reference: 'EPF-DEMO-0241' } },
    ],
  },
  finance: {
    title: 'Loans & reimbursements', section: 'Operations', description: 'Track employee advances, payroll recoveries, and expense claims.', collection: 'Finance requests', identityLabel: 'Employee', dateLabel: 'Submitted', search: 'Search employee, type, or ID', icon: 'wallet',
    columns: [{ key: 'type', label: 'Request type' }, { key: 'category', label: 'Category' }, { key: 'amount', label: 'Amount', numeric: true }],
    metrics: [{ label: 'Finance requests', icon: 'wallet', hint: 'Across claims and advances', tone: 'brand' }, { label: 'Paid', icon: 'check-circle', statuses: ['Paid'], hint: 'Reimbursements marked paid', tone: 'success' }, { label: 'Awaiting approval', icon: 'clock', statuses: ['Pending'], hint: 'Requests still awaiting a decision', tone: 'warning' }],
    records: expenseClaims, actions: decisions,
  },
  assets: {
    title: 'Assets', section: 'Operations', description: 'Review tagged equipment, employee assignments, and inventory availability.', collection: 'Asset inventory', identityLabel: 'Asset', dateLabel: 'Last movement', search: 'Search asset, assignee, or tag', icon: 'box',
    columns: [{ key: 'category', label: 'Category' }, { key: 'assignedTo', label: 'Assigned to' }, { key: 'location', label: 'Location' }],
    metrics: [{ label: 'Tagged assets', icon: 'box', hint: 'Across inventory and assignments', tone: 'brand' }, { label: 'Available', icon: 'check-circle', statuses: ['Available'], hint: 'Items available to issue', tone: 'success' }, { label: 'Issued', icon: 'users', statuses: ['Issued'], hint: 'Items currently held by employees', tone: 'warning' }],
    records: [
      { id: 'AST-0238', name: 'ThinkPad T14 Gen 5', context: 'Laptop · Bengaluru inventory', date: '2026-11-28', status: 'Issued', fields: { category: 'Laptop', assignedTo: 'Ananya Sharma', location: 'Bengaluru HQ' } },
      { id: 'AST-0237', name: 'Dell 27-inch QHD monitor', context: 'Display · Mumbai inventory', date: '2026-11-26', status: 'Available', fields: { category: 'Display', assignedTo: '—', location: 'Mumbai office' } },
      { id: 'AST-0233', name: 'YubiKey 5 NFC', context: 'Security key · Bengaluru inventory', date: '2026-11-21', status: 'Issued', fields: { category: 'Security key', assignedTo: 'Farah Khan', location: 'Bengaluru HQ' } },
      { id: 'AST-0221', name: 'iPhone SE', context: 'Mobile device · Ahmedabad inventory', date: '2026-11-19', status: 'Available', fields: { category: 'Mobile device', assignedTo: '—', location: 'Ahmedabad office' } },
    ],
  },
  people: {
    title: 'HR & performance', section: 'Workforce', description: 'Keep track of performance cycles and employee letter requests.', collection: 'HR records', identityLabel: 'Record', dateLabel: 'Updated', search: 'Search employee, cycle, or ID', icon: 'users',
    columns: [{ key: 'type', label: 'Record type' }, { key: 'owner', label: 'Owner' }, { key: 'period', label: 'Period' }],
    metrics: [{ label: 'HR records', icon: 'users', hint: 'Across cycles and employee letters', tone: 'brand' }, { label: 'Completed', icon: 'check-circle', statuses: ['Completed', 'Issued'], hint: 'Closed cycles and issued letters', tone: 'success' }, { label: 'In progress', icon: 'clock', statuses: ['Active', 'Draft'], hint: 'Open cycles and letter drafts', tone: 'warning' }],
    records: [
      { id: 'HR-301', name: 'Annual performance review', context: 'All departments', date: '2026-11-28', status: 'Active', fields: { type: 'Performance cycle', owner: 'Meera Shah', period: 'FY 2026–27' } },
      { id: 'HR-300', name: 'Employment confirmation', context: 'Aditya Rao · Sales', date: '2026-11-26', status: 'Draft', fields: { type: 'HR letter', owner: 'Priya Nair', period: 'November 2026' } },
      { id: 'HR-299', name: 'Experience letter', context: 'Kavya Bose · Finance', date: '2026-11-24', status: 'Issued', fields: { type: 'HR letter', owner: 'Priya Nair', period: 'November 2026' } },
      { id: 'HR-298', name: 'Mid-year check-in', context: 'All departments', date: '2026-10-31', status: 'Completed', fields: { type: 'Performance cycle', owner: 'Meera Shah', period: 'FY 2026–27' } },
    ],
  },
  reports: {
    title: 'Reports', section: 'Operations', description: 'Find standard HR reports and review their most recent run.', collection: 'Report catalog', identityLabel: 'Report name', dateLabel: 'Last run', search: 'Search report or module', icon: 'file-text',
    columns: [{ key: 'module', label: 'Module' }, { key: 'period', label: 'Reporting period' }, { key: 'format', label: 'Format' }],
    metrics: [{ label: 'Available reports', icon: 'file-text', hint: 'Across functional modules', tone: 'brand' }, { label: 'Generated', icon: 'check-circle', statuses: ['Generated'], hint: 'Reports with a completed run', tone: 'success' }, { label: 'Ready to run', icon: 'clock', statuses: ['Ready'], hint: 'Available report definitions', tone: 'warning' }],
    records: [
      { id: 'RP-105', name: 'Employee register', context: 'Employee and organization assignments', date: '2026-11-30', status: 'Generated', fields: { module: 'Employees', period: 'Current', format: 'CSV' } },
      { id: 'RP-104', name: 'Monthly attendance register', context: 'Daily work and exception details', date: '2026-11-29', status: 'Generated', fields: { module: 'Attendance', period: 'November 2026', format: 'CSV' } },
      { id: 'RP-103', name: 'Leave ledger', context: 'Leave transactions and balances', date: '2026-11-28', status: 'Generated', fields: { module: 'Leave', period: 'November 2026', format: 'CSV' } },
      { id: 'RP-102', name: 'Monthly salary register', context: 'Gross earnings, deductions, and net pay', date: '2026-10-31', status: 'Ready', fields: { module: 'Payroll', period: 'October 2026', format: 'CSV' } },
    ],
  },
  settings: {
    title: 'Settings', section: 'Administration', description: 'Review organization master data, policies, and workspace administration.', collection: 'Configuration catalog', identityLabel: 'Configuration', dateLabel: 'Last updated', search: 'Search configuration or category', icon: 'settings',
    columns: [{ key: 'category', label: 'Category' }, { key: 'scope', label: 'Scope' }, { key: 'owner', label: 'Owner' }],
    metrics: [{ label: 'Configuration records', icon: 'settings', hint: 'Across the workspace catalog', tone: 'brand' }, { label: 'Active', icon: 'check-circle', statuses: ['Active'], hint: 'Currently effective configurations', tone: 'success' }, { label: 'Draft', icon: 'clock', statuses: ['Draft'], hint: 'Configurations undergoing review', tone: 'warning' }],
    related: [{ label: 'Master data', route: '/masters', icon: 'building' }, { label: 'Integrations', route: '/integrations', icon: 'activity' }, { label: 'Audit log', route: '/audit', icon: 'shield' }],
    records: [
      { id: 'CFG-105', name: 'Financial year 2026–27', context: 'Organization master data', date: '2026-11-26', status: 'Active', fields: { category: 'Financial year', scope: 'Company', owner: 'Neha Kapoor' } },
      { id: 'CFG-104', name: 'Bengaluru HQ branch', context: 'Organization master data', date: '2026-11-25', status: 'Active', fields: { category: 'Branch', scope: 'Bengaluru', owner: 'Meera Shah' } },
      { id: 'CFG-103', name: 'India holiday calendar 2027', context: 'Attendance master data', date: '2026-11-24', status: 'Draft', fields: { category: 'Holiday calendar', scope: 'India', owner: 'Priya Nair' } },
      { id: 'CFG-102', name: 'General shift', context: 'Attendance master data', date: '2026-11-18', status: 'Active', fields: { category: 'Shift', scope: 'All branches', owner: 'Sneha Iyer' } },
      { id: 'CFG-101', name: 'Standard salary structure', context: 'Payroll master data', date: '2026-11-16', status: 'Active', fields: { category: 'Salary template', scope: 'Company', owner: 'Neha Kapoor' } },
    ],
  },
  integrations: {
    title: 'Integrations', section: 'Administration', description: 'Review import batches and connected workflow jobs.', collection: 'Integration activity', identityLabel: 'Integration', dateLabel: 'Last activity', search: 'Search integration or batch ID', icon: 'activity',
    columns: [{ key: 'type', label: 'Job type' }, { key: 'source', label: 'Source' }, { key: 'rows', label: 'Records', numeric: true }],
    metrics: [{ label: 'Integration jobs', icon: 'activity', hint: 'Across available batch history', tone: 'brand' }, { label: 'Completed', icon: 'check-circle', statuses: ['Completed'], hint: 'Jobs successfully processed', tone: 'success' }, { label: 'Needs attention', icon: 'triangle-alert', statuses: ['Failed'], hint: 'Jobs with processing errors', tone: 'warning' }],
    records: [
      { id: 'INT-133', name: 'Biometric attendance import', context: 'Bengaluru HQ device', date: '2026-11-30', status: 'Completed', fields: { type: 'Attendance import', source: 'HQ reception terminal', rows: '186' } },
      { id: 'INT-132', name: 'Employee master import', context: 'People Operations', date: '2026-11-27', status: 'Failed', fields: { type: 'Employee import', source: 'CSV file', rows: '7' }, note: 'One source row is missing an employee code.' },
      { id: 'INT-131', name: 'Payslip message delivery', context: 'Payroll notifications', date: '2026-10-31', status: 'Completed', fields: { type: 'Message delivery', source: 'Payroll queue', rows: '245' } },
    ],
  },
  audit: {
    title: 'Audit log', section: 'Administration', description: 'Inspect recorded changes and their actors across the workspace.', collection: 'Audit events', identityLabel: 'Event', dateLabel: 'Event date', search: 'Search event, actor, or reference', icon: 'shield',
    columns: [{ key: 'actor', label: 'Actor' }, { key: 'record', label: 'Record' }, { key: 'module', label: 'Module' }],
    metrics: [{ label: 'Audit events', icon: 'shield', hint: 'Across the demo audit log', tone: 'brand' }, { label: 'Succeeded', icon: 'check-circle', statuses: ['Succeeded'], hint: 'Events with a completed outcome', tone: 'success' }, { label: 'Denied', icon: 'triangle-alert', statuses: ['Denied'], hint: 'Events blocked by access controls', tone: 'warning' }],
    records: [
      { id: 'AUD-714', name: 'Leave request approved', context: 'Approval decision', date: '2026-11-30', status: 'Succeeded', fields: { actor: 'Neha Kapoor', record: 'LV-1046', module: 'Leave' } },
      { id: 'AUD-713', name: 'Payroll register access', context: 'Report access', date: '2026-11-28', status: 'Denied', fields: { actor: 'Rohan Mehta', record: 'RP-102', module: 'Reports' } },
      { id: 'AUD-712', name: 'Branch details updated', context: 'Configuration change', date: '2026-11-25', status: 'Succeeded', fields: { actor: 'Meera Shah', record: 'CFG-104', module: 'Settings' } },
    ],
  },
  'self-service': {
    title: 'Employee self-service', section: 'Workforce', description: 'Review employee-submitted requests and their current decisions.', collection: 'Employee requests', identityLabel: 'Employee', dateLabel: 'Submitted', search: 'Search employee, request, or ID', icon: 'users',
    columns: [{ key: 'type', label: 'Request type' }, { key: 'reviewer', label: 'Current reviewer' }],
    metrics: [{ label: 'Submitted requests', icon: 'file-text', hint: 'Across employee self-service', tone: 'brand' }, { label: 'Approved', icon: 'check-circle', statuses: ['Approved'], hint: 'Requests with a positive decision', tone: 'success' }, { label: 'Pending review', icon: 'clock', statuses: ['Pending'], hint: 'Requests still awaiting a decision', tone: 'warning' }],
    records: approvals,
    related: [{ label: 'Go to approvals', route: '/approvals', icon: 'clipboard-check' }],
  },
  ...guideModules,
};
