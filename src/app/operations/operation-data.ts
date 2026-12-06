import { GuideOperationKey, guideModules } from './operation-guide-data';
import type { ButtonVariant } from '../shared/ui/ui-primitives';

export type OperationKey = 'attendance' | 'leave' | 'payroll' | 'approvals' | 'compliance' | 'finance' | 'assets' | 'people' | 'reports' | 'settings' | 'integrations' | 'audit' | 'self-service' | 'shifts' | 'onboarding' | 'documents' | 'exit' | 'helpdesk' | 'recruitment' | GuideOperationKey;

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
  tone?: ButtonVariant;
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
  { label: 'Decline request', from: 'Pending', to: 'Declined', description: 'The request will leave the pending queue and be marked declined.', tone: 'danger' },
  { label: 'Approve request', from: 'Pending', to: 'Approved', description: 'The request will leave the pending queue and be marked approved.', tone: 'success' },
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

const approvals = [...leaveRequests.slice(0, 3), ...attendanceRequests];

export const modules: Record<OperationKey, OperationModule> = {
  recruitment: {
    title: 'Recruitment', section: 'People ops', description: 'Track job openings and move candidates from application to offer.', collection: 'Candidates', identityLabel: 'Candidate', dateLabel: 'Applied on', search: 'Search candidate, role or ID', icon: 'briefcase',
    columns: [{ key: 'opening', label: 'Opening' }, { key: 'source', label: 'Source' }, { key: 'interviewer', label: 'Interviewer' }, { key: 'experience', label: 'Experience', numeric: true }],
    metrics: [
      { label: 'In pipeline', icon: 'users', statuses: ['Applied', 'Screening', 'Interview'], hint: 'Applied, screening or interviewing', tone: 'brand' },
      { label: 'Interviews', icon: 'calendar', statuses: ['Interview'], hint: 'Scheduled with a panel', tone: 'warning' },
      { label: 'Offers', icon: 'check-circle', statuses: ['Offer sent', 'Offer accepted'], hint: 'Sent or accepted', tone: 'success' },
    ],
    records: [
      { id: 'RC-2108', name: 'Tanvi Kulkarni', context: 'Engineering · Bengaluru', date: '2026-11-29', status: 'Applied', fields: { opening: 'Frontend developer', source: 'Careers page', interviewer: '—', experience: '3 yrs' } },
      { id: 'RC-2107', name: 'Imran Sheikh', context: 'Sales · Mumbai', date: '2026-11-27', status: 'Screening', fields: { opening: 'Account executive', source: 'Referral · Aditya Rao', interviewer: 'Karan Malhotra', experience: '4 yrs' }, note: 'Referred by Aditya Rao. Screening call booked for 2 Dec.' },
      { id: 'RC-2105', name: 'Pooja Reddy', context: 'Finance · Hyderabad', date: '2026-11-22', status: 'Interview', fields: { opening: 'Payroll specialist', source: 'Job portal', interviewer: 'Neha Kapoor', experience: '5 yrs' }, note: 'Second round with the finance lead on 3 Dec, 11:00.' },
      { id: 'RC-2103', name: 'Arnav Choudhary', context: 'Engineering · Bengaluru', date: '2026-11-18', status: 'Interview', fields: { opening: 'Frontend developer', source: 'Job portal', interviewer: 'Arjun Mehta', experience: '2 yrs' } },
      { id: 'RC-2101', name: 'Sara Thomas', context: 'Engineering · Bengaluru', date: '2026-11-04', status: 'Offer accepted', fields: { opening: 'Developer', source: 'Careers page', interviewer: 'Arjun Mehta', experience: '3 yrs' }, note: 'Joining on 7 Dec. Moved to onboarding.' },
      { id: 'RC-2099', name: 'Manish Gupta', context: 'Operations · Delhi', date: '2026-11-02', status: 'Rejected', fields: { opening: 'Operations coordinator', source: 'Job portal', interviewer: 'Rohan Gupta', experience: '1 yr' } },
    ],
    actions: [
      { label: 'Move to screening', from: 'Applied', to: 'Screening', description: 'The candidate is shortlisted for a screening call.' },
      { label: 'Schedule interview', from: 'Screening', to: 'Interview', description: 'The candidate moves to the interview stage.' },
      { label: 'Send offer', from: 'Interview', to: 'Offer sent', description: 'An offer letter is generated from the Documents templates.' },
      { label: 'Reject', from: 'Interview', to: 'Rejected', description: 'The candidate is closed with a regret email.', tone: 'danger' },
    ],
    related: [{ label: 'Onboarding', route: '/onboarding', icon: 'user-plus' }],
  },
  attendance: {
    title: 'Attendance', section: 'Workforce', description: 'Review daily time records and identify exceptions before payroll close.', collection: 'Attendance records', identityLabel: 'Employee', dateLabel: 'Work date', search: 'Search employee or ID', icon: 'clock',
    columns: [{ key: 'shift', label: 'Shift' }, { key: 'checkIn', label: 'Check-in' }, { key: 'checkOut', label: 'Check-out' }, { key: 'work', label: 'Worked', numeric: true }],
    metrics: [{ label: 'Attendance records', icon: 'calendar', hint: 'Across daily attendance records', tone: 'brand' }, { label: 'Present', icon: 'check-circle', statuses: ['Present'], hint: 'Completed attendance records', tone: 'success' }, { label: 'Exceptions', icon: 'triangle-alert', statuses: ['Late arrival', 'Missing punch'], hint: 'Late arrivals and missing punches', tone: 'warning' }],
    related: [{ label: 'Monthly register', route: '/attendance/register', icon: 'grid' }, { label: 'Review approvals', route: '/approvals', icon: 'clipboard-check' }],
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
    related: [{ label: 'Company setup', route: '/masters', icon: 'building' }, { label: 'Integrations', route: '/integrations', icon: 'activity' }, { label: 'Audit log', route: '/audit', icon: 'shield' }],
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
    metrics: [{ label: 'Audit events', icon: 'shield', hint: 'Across recorded workspace events', tone: 'brand' }, { label: 'Succeeded', icon: 'check-circle', statuses: ['Succeeded'], hint: 'Events with a completed outcome', tone: 'success' }, { label: 'Denied', icon: 'triangle-alert', statuses: ['Denied'], hint: 'Events blocked by access controls', tone: 'warning' }],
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
  shifts: {
    title: 'Shifts & roster', section: 'Workforce', description: 'Plan weekly rosters, assign shifts and decide shift-swap requests.', collection: 'Roster and swap requests', identityLabel: 'Employee', dateLabel: 'Roster date', search: 'Search employee, shift or ID', icon: 'calendar',
    columns: [{ key: 'type', label: 'Entry' }, { key: 'shift', label: 'Shift' }, { key: 'week', label: 'Week' }, { key: 'reviewer', label: 'Approver' }],
    metrics: [{ label: 'Roster entries', icon: 'calendar', hint: 'Assignments and swap requests', tone: 'brand' }, { label: 'Published', icon: 'check-circle', statuses: ['Published', 'Approved'], hint: 'Live roster and approved swaps', tone: 'success' }, { label: 'Waiting', icon: 'clock', statuses: ['Pending', 'Draft'], hint: 'Draft rosters and pending swaps', tone: 'warning' }],
    records: [
      { id: 'RS-2049', name: 'Vikram Singh', context: 'Operations · Bengaluru', date: '2026-12-07', status: 'Pending', fields: { type: 'Shift swap', shift: 'Night → General', week: '7–13 Dec', reviewer: 'Sneha Iyer' }, note: 'Swapping with Kabir Joshi for one week.' },
      { id: 'RS-2048', name: 'Support team', context: '38 employees · Bengaluru', date: '2026-12-07', status: 'Draft', fields: { type: 'Weekly roster', shift: 'Rotational', week: '7–13 Dec', reviewer: 'Imran Ali' } },
      { id: 'RS-2047', name: 'Engineering', context: '84 employees · Mumbai', date: '2026-11-30', status: 'Published', fields: { type: 'Weekly roster', shift: 'General / Flex', week: '30 Nov–6 Dec', reviewer: 'Karan Malhotra' } },
      { id: 'RS-2046', name: 'Farah Khan', context: 'Engineering · Mumbai', date: '2026-11-28', status: 'Approved', fields: { type: 'Shift swap', shift: 'Flex → General', week: '30 Nov–6 Dec', reviewer: 'Karan Malhotra' } },
    ],
    actions: [...decisions, { label: 'Publish roster', from: 'Draft', to: 'Published', description: 'Employees will see this roster in self-service and the mobile app.' }],
    related: [{ label: 'Shift master', route: '/masters/shift', icon: 'clock' }],
  },
  onboarding: {
    title: 'Onboarding', section: 'People ops', description: 'Track offers, pre-joining documents and joining checklists for new hires.', collection: 'New joiners', identityLabel: 'Joiner', dateLabel: 'Joining date', search: 'Search joiner or ID', icon: 'user-plus',
    columns: [{ key: 'role', label: 'Role' }, { key: 'checklist', label: 'Checklist', numeric: true }, { key: 'buddy', label: 'Buddy' }],
    metrics: [{ label: 'Joiners', icon: 'user-plus', hint: 'Offers accepted and recent joiners', tone: 'brand' }, { label: 'Joined', icon: 'check-circle', statuses: ['Joined'], hint: 'Checklist complete', tone: 'success' }, { label: 'Pre-joining', icon: 'clock', statuses: ['Offer accepted', 'Documents pending'], hint: 'Tasks still open before day one', tone: 'warning' }],
    records: [
      { id: 'ON-311', name: 'Karan Malhotra', context: 'Sales · Delhi', date: '2026-12-07', status: 'Documents pending', fields: { role: 'Account executive', checklist: '4 / 9', buddy: 'Aditya Rao' }, note: 'PAN and previous employer relieving letter outstanding.' },
      { id: 'ON-310', name: 'Sara Thomas', context: 'Engineering · Bengaluru', date: '2026-12-07', status: 'Offer accepted', fields: { role: 'Developer', checklist: '2 / 9', buddy: 'Rohan Mehta' } },
      { id: 'ON-309', name: 'Nikhil Bose', context: 'Support · Bengaluru', date: '2026-12-07', status: 'Offer accepted', fields: { role: 'Support associate', checklist: '1 / 9', buddy: 'Vikram Singh' } },
      { id: 'ON-305', name: 'Leena Menon', context: 'People Operations · Bengaluru', date: '2026-11-16', status: 'Joined', fields: { role: 'HR executive', checklist: '9 / 9', buddy: 'Priya Nair' } },
    ],
    actions: [{ label: 'Mark documents received', from: 'Documents pending', to: 'Ready to join', description: 'All pre-joining documents are verified.' }, { label: 'Request documents', from: 'Offer accepted', to: 'Documents pending', description: 'The joiner gets a document checklist by email.' }, { label: 'Mark as joined', from: 'Ready to join', to: 'Joined', description: 'An employee record is created from the offer.' }],
    related: [{ label: 'Add employee', route: '/employees/new', icon: 'user-plus' }],
  },
  documents: {
    title: 'Documents & letters', section: 'People ops', description: 'Generate HR letters, collect employee documents and track acknowledgements.', collection: 'Documents', identityLabel: 'Document', dateLabel: 'Updated', search: 'Search document, employee or ID', icon: 'file-text',
    columns: [{ key: 'type', label: 'Type' }, { key: 'employee', label: 'Employee' }, { key: 'access', label: 'Visible to' }],
    metrics: [{ label: 'Documents', icon: 'file-text', hint: 'Letters and uploaded documents', tone: 'brand' }, { label: 'Acknowledged', icon: 'check-circle', statuses: ['Acknowledged', 'Verified'], hint: 'Signed or verified', tone: 'success' }, { label: 'Waiting', icon: 'clock', statuses: ['Draft', 'Sent', 'Uploaded'], hint: 'Needs action from HR or the employee', tone: 'warning' }],
    records: [
      { id: 'DOC-881', name: 'Offer letter', context: 'Karan Malhotra · Sales', date: '2026-11-30', status: 'Sent', fields: { type: 'Letter', employee: 'Karan Malhotra', access: 'Employee, HR' } },
      { id: 'DOC-880', name: 'PAN card', context: 'Sara Thomas · Engineering', date: '2026-11-29', status: 'Uploaded', fields: { type: 'Identity proof', employee: 'Sara Thomas', access: 'HR only' } },
      { id: 'DOC-879', name: 'Salary revision letter', context: 'Rohan Mehta · Engineering', date: '2026-11-27', status: 'Draft', fields: { type: 'Letter', employee: 'Rohan Mehta', access: 'Employee, HR' } },
      { id: 'DOC-874', name: 'Experience letter', context: 'Kavya Bose · Finance', date: '2026-11-24', status: 'Acknowledged', fields: { type: 'Letter', employee: 'Kavya Bose', access: 'Employee, HR' } },
    ],
    actions: [{ label: 'Send for acknowledgement', from: 'Draft', to: 'Sent', description: 'The employee signs the letter in self-service.' }, { label: 'Verify document', from: 'Uploaded', to: 'Verified', description: 'The document matches the employee record.' }],
  },
  exit: {
    title: 'Exit management', section: 'People ops', description: 'Process resignations, clearances and exit interviews before full and final settlement.', collection: 'Exits', identityLabel: 'Employee', dateLabel: 'Last working day', search: 'Search employee or ID', icon: 'log-out',
    columns: [{ key: 'reason', label: 'Reason' }, { key: 'clearance', label: 'Clearance', numeric: true }, { key: 'reviewer', label: 'Approver' }],
    metrics: [{ label: 'Exits', icon: 'log-out', hint: 'Resignations in progress and closed', tone: 'brand' }, { label: 'Settled', icon: 'check-circle', statuses: ['Settled'], hint: 'Full and final completed', tone: 'success' }, { label: 'In notice', icon: 'clock', statuses: ['Pending', 'Notice period', 'Clearance'], hint: 'Approval, notice or clearance open', tone: 'warning' }],
    records: [
      { id: 'EX-071', name: 'Meera Iyer', context: 'Sales · Mumbai', date: '2027-01-15', status: 'Pending', fields: { reason: 'Higher studies', clearance: '0 / 6', reviewer: 'Karan Malhotra' }, note: 'Resignation submitted on 30 Nov. Manager approval pending.' },
      { id: 'EX-070', name: 'Imran Ali', context: 'Support · Bengaluru', date: '2026-12-20', status: 'Notice period', fields: { reason: 'Relocation', clearance: '2 / 6', reviewer: 'Sneha Iyer' } },
      { id: 'EX-068', name: 'Neha Gupta', context: 'Finance · Ahmedabad', date: '2026-12-05', status: 'Clearance', fields: { reason: 'Career change', clearance: '5 / 6', reviewer: 'Neha Kapoor' } },
      { id: 'EX-064', name: 'Kavya Bose', context: 'Finance · Ahmedabad', date: '2026-11-15', status: 'Settled', fields: { reason: 'Personal', clearance: '6 / 6', reviewer: 'Neha Kapoor' } },
    ],
    actions: [
      { label: 'Decline resignation', from: 'Pending', to: 'Withdrawn', description: 'The resignation is withdrawn after discussion.', tone: 'danger' },
      { label: 'Accept resignation', from: 'Pending', to: 'Notice period', description: 'The notice period starts and clearance tasks are created.', tone: 'success' },
      { label: 'Start clearance', from: 'Notice period', to: 'Clearance', description: 'IT, finance, admin and manager clearances are requested.' },
      { label: 'Hand off to payroll', from: 'Clearance', to: 'Settled', description: 'Full and final settlement is sent to payroll.' },
    ],
    related: [{ label: 'Assets to recover', route: '/assets', icon: 'box' }],
  },
  helpdesk: {
    title: 'Helpdesk', section: 'People ops', description: 'Answer employee questions and requests within the agreed service levels.', collection: 'Tickets', identityLabel: 'Ticket', dateLabel: 'Raised', search: 'Search ticket, employee or ID', icon: 'circle-help',
    columns: [{ key: 'category', label: 'Category' }, { key: 'raisedBy', label: 'Raised by' }, { key: 'assignedTo', label: 'Assigned to' }, { key: 'sla', label: 'SLA' }],
    metrics: [{ label: 'Tickets', icon: 'circle-help', hint: 'Open and resolved this month', tone: 'brand' }, { label: 'Resolved', icon: 'check-circle', statuses: ['Resolved'], hint: 'Closed within or after SLA', tone: 'success' }, { label: 'Open', icon: 'clock', statuses: ['Open', 'In progress'], hint: 'Waiting on HR', tone: 'warning' }],
    records: [
      { id: 'HD-552', name: 'Form 16 not visible', context: 'Payroll query', date: '2026-11-30', status: 'Open', fields: { category: 'Payroll', raisedBy: 'Rohan Mehta', assignedTo: 'Neha Kapoor', sla: 'Due in 6 h' } },
      { id: 'HD-551', name: 'Wrong leave balance', context: 'Leave query', date: '2026-11-29', status: 'In progress', fields: { category: 'Leave', raisedBy: 'Diya Patel', assignedTo: 'Priya Nair', sla: 'Due today' } },
      { id: 'HD-549', name: 'Address proof letter', context: 'Letter request', date: '2026-11-27', status: 'Resolved', fields: { category: 'Documents', raisedBy: 'Aditya Rao', assignedTo: 'Priya Nair', sla: 'Met' } },
    ],
    actions: [{ label: 'Start work', from: 'Open', to: 'In progress', description: 'The ticket is assigned to you.' }, { label: 'Resolve ticket', from: 'In progress', to: 'Resolved', description: 'The employee is notified and can reopen within 7 days.' }],
  },
  ...guideModules,
};
