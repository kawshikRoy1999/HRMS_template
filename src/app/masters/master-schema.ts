/**
 * Master catalogs. Columns follow the client's HRMS functional guide
 * (section 02 Masters menu, figure 5; section 03 figures 6–18; section 05 figures 25–32),
 * merged with the proposed SQL Server schema (md namespace). Table names and field keys
 * are storage keys: rename labels freely, but keep keys stable.
 */

export type MasterFieldType =
  | 'text' | 'email' | 'url' | 'tel' | 'password' | 'number' | 'date' | 'month' | 'time' | 'textarea'
  | 'boolean' | 'reference' | 'select' | 'multiselect' | 'image';

export interface MasterField {
  key: string;
  label: string;
  type: MasterFieldType;
  required: boolean;
  reference?: string;
  /** Fixed choices for `select` and `multiselect` (stored comma-separated). */
  options?: readonly string[];
  scale?: number;
  min?: number;
  max?: number;
  maxLength?: number;
  pattern?: string;
  patternHint?: string;
  hint?: string;
  initial?: string | boolean;
  /** Screen section the field belongs to (mirrors the guide's tabs and panels). */
  section?: string;
}

export interface MasterCatalog {
  table: string;
  slug: string;
  title: string;
  group: string;
  primary: string;
  /** Platform-wide catalog (states, banks, currencies) used by every client. */
  shared: boolean;
  /** Kept once per client (tenant) and used by all of that client's companies, never visible to other clients. */
  tenant?: boolean;
  unique: readonly (readonly string[])[];
  /** Guide reference shown in Help, e.g. "Masters → Branch (figures 9–11)". */
  guide?: string;
  fields: readonly MasterField[];
}

const weekDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
const PAN = { pattern: '[A-Za-z]{5}[0-9]{4}[A-Za-z]', patternHint: '10 characters, for example ABCDE1234F.' };
const TAN = { pattern: '[A-Za-z]{4}[0-9]{5}[A-Za-z]', patternHint: '10 characters, for example MUMA12345B.' };
const IFSC = { pattern: '[A-Za-z]{4}0[A-Za-z0-9]{6}', patternHint: '11 characters, for example HDFC0001234.' };
const MICR = { pattern: '[0-9]{9}', patternHint: '9 digits.' };
const PINCODE = { pattern: '[0-9]{6}', patternHint: '6 digits.' };
const PHONE = { pattern: '\\+?[0-9 ()-]{6,20}', patternHint: 'Digits with an optional STD code, for example 080 4123 4567.' };
const TIME_HHMM = { pattern: '([01][0-9]|2[0-3]):[0-5][0-9]', patternHint: 'Use HH:MM, for example 09:30.' };
const active = (initial = true): MasterField => ({ key: 'IsActive', label: 'Active', type: 'boolean', required: false, initial });

/** Attendance codes reserved by the system. Custom leave short names may not start with these (guide figure 30). */
export const reservedAttendanceCodes: Record<string, string> = {
  P: 'Present', O: 'On duty', W: 'Weekly off', H: 'Holiday', U: 'Unpaid (LWP)', A: 'Absent',
  C: 'Casual leave', B: 'Bereavement leave', E: 'Earned leave', X: 'Extra working', Y: 'Comp. off (earn)',
  S: 'Sick leave', M: 'Maternity leave', R: 'Restricted leave', L: 'Comp. off (avail)',
};

export const masterCatalogs: readonly MasterCatalog[] = [
  // ---------------- Organization ----------------
  { table: 'Company', slug: 'company', title: 'Company information', group: 'Organization', primary: 'LegalName', shared: false, tenant: true, unique: [['CompanyCode']],
    guide: 'Masters → Company Information (figures 6, 7 and 8)', fields: [
    { key: 'CompanyCode', label: 'Company short code', type: 'text', required: true, maxLength: 16, section: 'Company details' },
    { key: 'LegalName', label: 'Name of the company', type: 'text', required: true, maxLength: 200, section: 'Company details' },
    { key: 'TradeName', label: 'Trade name', type: 'text', required: false, maxLength: 200, section: 'Company details' },
    { key: 'Constitution', label: 'Constitution', type: 'select', required: false, options: ['Proprietorship', 'Partnership', 'LLP', 'Private limited', 'Public limited', 'Trust', 'Society', 'Government'], section: 'Company details' },
    { key: 'BranchCode', label: 'Branch code', type: 'text', required: true, maxLength: 16, section: 'Company details' },
    { key: 'RegisteredAddress', label: 'Address', type: 'textarea', required: true, section: 'Company details' },
    { key: 'CountryCode', label: 'Country', type: 'select', required: true, options: ['IN'], initial: 'IN', section: 'Company details' },
    { key: 'StateProvinceId', label: 'State', type: 'reference', required: false, reference: 'StateProvince', section: 'Company details' },
    { key: 'City', label: 'City', type: 'text', required: true, maxLength: 200, section: 'Company details' },
    { key: 'PostalCode', label: 'Pincode', type: 'text', required: false, maxLength: 6, ...PINCODE, section: 'Company details' },
    { key: 'Phone', label: 'Telephone no. (with STD code)', type: 'tel', required: false, maxLength: 20, ...PHONE, section: 'Company details' },
    { key: 'Fax', label: 'Fax no. (with STD code)', type: 'tel', required: false, maxLength: 20, ...PHONE, section: 'Company details' },
    { key: 'PayrollEmail', label: 'E-mail ID', type: 'email', required: false, maxLength: 254, section: 'Company details' },
    { key: 'Website', label: 'Website', type: 'url', required: false, maxLength: 200, section: 'Company details' },
    { key: 'FinancialYearFrom', label: 'Financial year from', type: 'date', required: true, section: 'Company details' },
    { key: 'FinancialYearTo', label: 'Financial year to', type: 'date', required: true, section: 'Company details' },
    { key: 'IncorporationDate', label: 'Establishment date', type: 'date', required: false, section: 'Company details' },
    { key: 'ContactPerson', label: 'Name of contact person', type: 'text', required: false, maxLength: 200, section: 'Company details' },
    { key: 'ContactNo', label: 'Contact no.', type: 'tel', required: false, maxLength: 20, ...PHONE, section: 'Company details' },
    { key: 'CurrencyId', label: 'Currency', type: 'reference', required: false, reference: 'Currency', section: 'Company details' },
    { key: 'TimeZoneId', label: 'Time zone', type: 'select', required: true, options: ['Asia/Kolkata'], initial: 'Asia/Kolkata', section: 'Company details' },
    { key: 'RegistrationNumber', label: 'Company / firm regn. no.', type: 'text', required: false, maxLength: 64, section: 'Statutory registrations' },
    { key: 'LicenceNumber', label: 'Licence number', type: 'text', required: false, maxLength: 64, section: 'Statutory registrations' },
    { key: 'PAN', label: 'PAN', type: 'text', required: false, maxLength: 10, ...PAN, section: 'Statutory registrations' },
    { key: 'TAN', label: 'Tax deduction a/c no. (TAN)', type: 'text', required: false, maxLength: 10, ...TAN, section: 'Statutory registrations' },
    { key: 'PFEstablishmentCode', label: 'PF registration no.', type: 'text', required: false, maxLength: 64, section: 'Statutory registrations' },
    { key: 'PFRegistrationDate', label: 'PF registration date', type: 'date', required: false, section: 'Statutory registrations' },
    { key: 'EDLIPolicy', label: 'Policy in lieu of EDLI', type: 'text', required: false, maxLength: 64, hint: 'Insurance policy number, if EDLI is exempted.', section: 'Statutory registrations' },
    { key: 'GratuityRegistrationNo', label: 'Gratuity registration no.', type: 'text', required: false, maxLength: 64, section: 'Statutory registrations' },
    { key: 'ESIEmployerCode', label: 'E.S.I. regn. no.', type: 'text', required: false, maxLength: 17, section: 'Statutory registrations' },
    { key: 'ESIRegistrationDate', label: 'E.S.I. regn. date', type: 'date', required: false, section: 'Statutory registrations' },
    { key: 'ProfTaxRegistrationNo', label: 'Prof. tax regn. no.', type: 'text', required: false, maxLength: 64, section: 'Statutory registrations' },
    { key: 'ProfTaxRegistrationDate', label: 'Prof. tax regn. date', type: 'date', required: false, section: 'Statutory registrations' },
    { key: 'ChangesApplicableFrom', label: 'Change applicable from', type: 'month', required: false, hint: 'Change company details from period: edits apply from this month onward (figure 8).', section: 'Statutory registrations' },
    { key: 'WeeklyOff', label: 'Weekly off', type: 'multiselect', required: false, options: weekDays, initial: 'Sunday', section: 'Misc. details / settings' },
    { key: 'Logo', label: 'Company logo', type: 'image', required: false, hint: 'PNG or JPG up to 200 KB. Used on salary slips and reports.', section: 'Misc. details / settings' },
    { key: 'DefaultAttendance', label: 'Default attendance', type: 'select', required: false, options: ['Present', 'Absent'], initial: 'Present', section: 'Misc. details / settings' },
    { key: 'AttendanceDatabase', label: 'Attendance database', type: 'text', required: false, maxLength: 200, hint: 'Linked biometric / attendance data source.', section: 'Misc. details / settings' },
    { key: 'LeaveEncashmentDays', label: 'No. of days to be divided (leave encashment)', type: 'number', required: false, scale: 0, min: 1, max: 31, initial: '26', section: 'Misc. details / settings' },
    { key: 'MinimumJoiningAge', label: 'Minimum age for joining', type: 'number', required: false, scale: 0, min: 14, max: 70, initial: '18', section: 'Misc. details / settings' },
    { key: 'RetirementAge', label: 'Max. age for retirement', type: 'number', required: false, scale: 0, min: 40, max: 80, initial: '58', section: 'Misc. details / settings' },
    { key: 'SubdepartmentLevel', label: 'Subdepartment level', type: 'select', required: false, options: ['0', '1', '2'], initial: '0', section: 'Misc. details / settings' },
    { key: 'AllowLeaveOnOffDays', label: 'Allow leaves on weekly off / holiday in non-shift', type: 'boolean', required: false, initial: false, section: 'Misc. details / settings' },
    { key: 'PrincipalOfficerName', label: 'Principal officer name', type: 'text', required: false, maxLength: 200, section: 'Principal officer' },
    { key: 'PrincipalOfficerDesignation', label: 'Designation', type: 'text', required: false, maxLength: 200, section: 'Principal officer' },
    { key: 'PrincipalOfficerFatherName', label: "Father's name", type: 'text', required: false, maxLength: 200, section: 'Principal officer' },
    { key: 'PrincipalOfficerContact', label: 'Contact no.', type: 'tel', required: false, maxLength: 20, ...PHONE, section: 'Principal officer' },
    { key: 'PrincipalOfficerAddress', label: 'Address', type: 'textarea', required: false, section: 'Principal officer' },
    { key: 'BackupReminder', label: 'Backup reminder', type: 'boolean', required: false, initial: true, section: 'Backup reminder setting' },
    { key: 'BackupNotTakenDays', label: 'Backup not taken in (days)', type: 'number', required: false, scale: 0, min: 1, max: 90, initial: '7', section: 'Backup reminder setting' },
    active(),
  ] },
  { table: 'FinancialYear', slug: 'financial-year', title: 'Financial years', group: 'Organization', primary: 'YearCode', shared: false, unique: [['YearCode']],
    guide: 'Masters → Create New Financial Year / Change Financial Year (figures 25 and 26)', fields: [
    { key: 'YearCode', label: 'Year code', type: 'text', required: true, maxLength: 64, hint: 'For example 2026–27.' },
    { key: 'StartDate', label: 'From', type: 'date', required: true },
    { key: 'EndDate', label: 'To', type: 'date', required: true },
    { key: 'CarryForwardLoans', label: 'Carry forward loan and advance balances', type: 'boolean', required: false, initial: true },
    { key: 'IsClosed', label: 'Closed (read-only)', type: 'boolean', required: false, initial: false, hint: 'Closed years open in view-only mode.' },
  ] },
  { table: 'Branch', slug: 'branch', title: 'Branches', group: 'Organization', primary: 'BranchName', shared: false, unique: [['BranchCode']],
    guide: 'Masters → Branch (figures 9, 10 and 11)', fields: [
    { key: 'BranchCode', label: 'Branch code', type: 'text', required: true, maxLength: 64 },
    { key: 'BranchName', label: 'Branch name', type: 'text', required: true, maxLength: 200 },
    { key: 'Description', label: 'Description', type: 'textarea', required: false },
    { key: 'StateProvinceId', label: 'State', type: 'reference', required: true, reference: 'StateProvince' },
    { key: 'PFRegionCode', label: 'PF region code', type: 'text', required: false, maxLength: 8, section: 'Provident fund' },
    { key: 'PFOfficeCode', label: 'PF office code', type: 'text', required: false, maxLength: 8, section: 'Provident fund' },
    { key: 'PFEstablishmentCode', label: 'PF estab. code', type: 'text', required: false, maxLength: 16, section: 'Provident fund' },
    { key: 'PFExtension', label: 'PF extn. (if any)', type: 'text', required: false, maxLength: 8, section: 'Provident fund' },
    { key: 'Address', label: 'Address', type: 'textarea', required: false, section: 'Contact and registrations' },
    { key: 'City', label: 'City', type: 'text', required: false, maxLength: 200, section: 'Contact and registrations' },
    { key: 'PostalCode', label: 'Pincode', type: 'text', required: false, maxLength: 6, ...PINCODE, section: 'Contact and registrations' },
    { key: 'Phone', label: 'Phone', type: 'tel', required: false, maxLength: 20, ...PHONE, section: 'Contact and registrations' },
    { key: 'Email', label: 'E-mail', type: 'email', required: false, maxLength: 254, section: 'Contact and registrations' },
    { key: 'ESIEmployerCode', label: 'ESI employer code', type: 'text', required: false, maxLength: 17, section: 'Contact and registrations' },
    { key: 'PTRegistrationNo', label: 'PT registration no.', type: 'text', required: false, maxLength: 64, section: 'Contact and registrations' },
    { key: 'LWFRegistrationNo', label: 'LWF registration no.', type: 'text', required: false, maxLength: 64, section: 'Contact and registrations' },
    { key: 'HolidayCalendarId', label: 'Holiday calendar', type: 'reference', required: false, reference: 'HolidayCalendar', section: 'Contact and registrations' },
    { ...active(), section: 'Contact and registrations' },
  ] },
  { table: 'Division', slug: 'division', title: 'Divisions', group: 'Organization', primary: 'DivisionName', shared: false, unique: [['BranchId', 'DivisionCode']],
    guide: 'Masters → Division (figure 5)', fields: [
    { key: 'BranchId', label: 'Branch', type: 'reference', required: true, reference: 'Branch' },
    { key: 'DivisionCode', label: 'Division code', type: 'text', required: true, maxLength: 64 },
    { key: 'DivisionName', label: 'Division name', type: 'text', required: true, maxLength: 200 },
    { key: 'Description', label: 'Description', type: 'textarea', required: false },
    active(),
  ] },
  { table: 'Department', slug: 'department', title: 'Departments', group: 'Organization', primary: 'DepartmentName', shared: false, unique: [['DivisionId', 'DepartmentCode']],
    guide: 'Masters → Department (figure 12)', fields: [
    { key: 'DivisionId', label: 'Division', type: 'reference', required: true, reference: 'Division' },
    { key: 'DepartmentCode', label: 'Department code', type: 'text', required: true, maxLength: 64 },
    { key: 'DepartmentName', label: 'Name', type: 'text', required: true, maxLength: 200 },
    { key: 'Description', label: 'Description', type: 'textarea', required: false },
    { key: 'ParentDepartmentId', label: 'Parent department (subdepartment of)', type: 'reference', required: false, reference: 'Department', hint: 'Up to the subdepartment level set in Company information.' },
    { key: 'CostCenterCode', label: 'Cost center code', type: 'text', required: false, maxLength: 64 },
    active(),
  ] },
  { table: 'CompanySetting', slug: 'company-setting', title: 'Company settings', group: 'Organization', primary: 'SettingKey', shared: false, unique: [['SettingKey', 'EffectiveFrom']], fields: [
    { key: 'SettingKey', label: 'Setting key', type: 'text', required: true, maxLength: 64 },
    { key: 'SettingValue', label: 'Setting value', type: 'textarea', required: true },
    { key: 'ValueType', label: 'Value type', type: 'select', required: true, options: ['Text', 'Integer', 'Decimal', 'Boolean', 'Date'] },
    { key: 'EffectiveFrom', label: 'Effective from', type: 'date', required: true },
    { key: 'EffectiveTo', label: 'Effective to', type: 'date', required: false },
    active(),
  ] },

  // ---------------- Employee setup ----------------
  { table: 'Designation', slug: 'designation', title: 'Designations', group: 'Employee setup', primary: 'DesignationName', shared: false, unique: [['DesignationCode']],
    guide: 'Masters → Designation (figure 13)', fields: [
    { key: 'DesignationCode', label: 'Designation code', type: 'text', required: true, maxLength: 64 },
    { key: 'DesignationName', label: 'Name', type: 'text', required: true, maxLength: 200 },
    { key: 'Description', label: 'Description', type: 'textarea', required: false },
    { key: 'CategoryId', label: 'Category', type: 'reference', required: false, reference: 'EmployeeCategory', hint: 'Optional employee category for this designation.' },
    active(),
  ] },
  { table: 'EmployeeGrade', slug: 'employee-grade', title: 'Employee grades', group: 'Employee setup', primary: 'GradeName', shared: false, unique: [['GradeCode']],
    guide: 'Masters → Employee Grade (figure 5)', fields: [
    { key: 'GradeCode', label: 'Grade code', type: 'text', required: true, maxLength: 64 },
    { key: 'GradeName', label: 'Grade name', type: 'text', required: true, maxLength: 200, hint: 'For example STAFF or WORKER.' },
    { key: 'RankOrder', label: 'Rank order', type: 'number', required: true, scale: 0 },
    { key: 'MinimumCTC', label: 'Minimum CTC', type: 'number', required: false, scale: 2 },
    { key: 'MaximumCTC', label: 'Maximum CTC', type: 'number', required: false, scale: 2 },
    active(),
  ] },
  { table: 'EmployeeCategory', slug: 'employee-category', title: 'Employee categories', group: 'Employee setup', primary: 'CategoryName', shared: false, unique: [['CategoryCode']],
    guide: 'Masters → Employee Category (figure 5)', fields: [
    { key: 'CategoryCode', label: 'Category code', type: 'text', required: true, maxLength: 64 },
    { key: 'CategoryName', label: 'Category name', type: 'text', required: true, maxLength: 200 },
    { key: 'EmploymentType', label: 'Employment type', type: 'select', required: true, options: ['Full-time', 'Part-time', 'Contract', 'Trainee', 'Consultant'] },
    { key: 'IsPayrollEligible', label: 'Payroll eligible', type: 'boolean', required: false, initial: true },
    active(),
  ] },
  { table: 'ReportingHead', slug: 'reporting-head', title: 'Reporting heads / authorized persons', group: 'Employee setup', primary: 'ReportingName', shared: false, unique: [['ReportingCode']],
    guide: 'Masters → Reporting Head/Authorized Person (figures 27 and 28)', fields: [
    { key: 'ReportingName', label: 'Reporting name', type: 'text', required: true, maxLength: 200 },
    { key: 'ReportingCode', label: 'Code', type: 'text', required: true, maxLength: 64 },
    { key: 'Description', label: 'Description', type: 'textarea', required: false },
    { key: 'ReportingDesignation', label: 'Designation', type: 'text', required: false, maxLength: 200 },
    { key: 'FatherName', label: "Father's name", type: 'text', required: false, maxLength: 200 },
    { key: 'Email', label: 'E-mail ID', type: 'email', required: false, maxLength: 254 },
    { key: 'Mobile', label: 'Mobile no.', type: 'tel', required: false, maxLength: 20, ...PHONE },
    { key: 'Address', label: 'Address', type: 'textarea', required: false },
    { key: 'AdminRightsNotOnESS', label: 'Admin rights not applicable on ESS', type: 'boolean', required: false, initial: false },
    { key: 'EmployeeId', label: 'Linked employee', type: 'reference', required: false, reference: 'Employee', section: 'Approval scope', hint: 'Link when the reporting head is also an employee.' },
    { key: 'AuthorityType', label: 'Authority type', type: 'select', required: true, options: ['Reporting manager', 'Department approver', 'HR approver', 'Payroll approver'], initial: 'Reporting manager', section: 'Approval scope' },
    { key: 'ScopeBranchId', label: 'Scope branch', type: 'reference', required: false, reference: 'Branch', section: 'Approval scope' },
    { key: 'ScopeDepartmentId', label: 'Scope department', type: 'reference', required: false, reference: 'Department', section: 'Approval scope' },
    { key: 'EffectiveFrom', label: 'Effective from', type: 'date', required: true, section: 'Approval scope' },
    { key: 'EffectiveTo', label: 'Effective to', type: 'date', required: false, section: 'Approval scope' },
    { ...active(), section: 'Approval scope' },
  ] },
  { table: 'DocumentType', slug: 'document-type', title: 'Document types', group: 'Employee setup', primary: 'DocumentName', shared: false, unique: [['DocumentCode']], fields: [
    { key: 'DocumentCode', label: 'Document code', type: 'text', required: true, maxLength: 64 },
    { key: 'DocumentName', label: 'Document name', type: 'text', required: true, maxLength: 200 },
    { key: 'IsMandatory', label: 'Mandatory', type: 'boolean', required: false, initial: false },
    { key: 'RequiresExpiry', label: 'Requires expiry', type: 'boolean', required: false, initial: false },
    { key: 'RetentionDays', label: 'Retention days', type: 'number', required: false, scale: 0 },
    { key: 'IsSensitive', label: 'Sensitive', type: 'boolean', required: false, initial: true },
    active(),
  ] },

  // ---------------- Time and leave ----------------
  { table: 'HolidayCalendar', slug: 'holiday-calendar', title: 'Holiday calendars', group: 'Time and leave', primary: 'CalendarName', shared: false, unique: [['CalendarCode', 'FinancialYearId']], fields: [
    { key: 'CalendarCode', label: 'Calendar code', type: 'text', required: true, maxLength: 64 },
    { key: 'CalendarName', label: 'Calendar name', type: 'text', required: true, maxLength: 200 },
    { key: 'FinancialYearId', label: 'Financial year', type: 'reference', required: true, reference: 'FinancialYear' },
    { key: 'StateProvinceId', label: 'State', type: 'reference', required: false, reference: 'StateProvince' },
    active(),
  ] },
  { table: 'Holiday', slug: 'holiday', title: 'Holidays', group: 'Time and leave', primary: 'HolidayName', shared: false, unique: [['HolidayCalendarId', 'HolidayDate']], fields: [
    { key: 'HolidayCalendarId', label: 'Holiday calendar', type: 'reference', required: true, reference: 'HolidayCalendar' },
    { key: 'HolidayDate', label: 'Holiday date', type: 'date', required: true },
    { key: 'HolidayName', label: 'Holiday name', type: 'text', required: true, maxLength: 200 },
    { key: 'HolidayType', label: 'Holiday type', type: 'select', required: true, options: ['Public', 'National', 'Festival', 'Restricted', 'Company'] },
    { key: 'IsPaid', label: 'Paid', type: 'boolean', required: false, initial: true },
    { key: 'IsOptional', label: 'Optional', type: 'boolean', required: false, initial: false },
  ] },
  { table: 'LeaveType', slug: 'leave-type', title: 'Leave types', group: 'Time and leave', primary: 'LeaveName', shared: false, unique: [['LeaveCode']], fields: [
    { key: 'LeaveCode', label: 'Leave code', type: 'text', required: true, maxLength: 4 },
    { key: 'LeaveName', label: 'Leave name', type: 'text', required: true, maxLength: 200 },
    { key: 'Unit', label: 'Unit', type: 'select', required: true, options: ['Days', 'Hours'], initial: 'Days' },
    { key: 'IsPaid', label: 'Paid', type: 'boolean', required: false, initial: true },
    { key: 'IsCarryForwardAllowed', label: 'Carry forward allowed', type: 'boolean', required: false, initial: false },
    { key: 'IsEncashable', label: 'Encashable', type: 'boolean', required: false, initial: false },
    { key: 'IsHalfDayAllowed', label: 'Half day allowed', type: 'boolean', required: false, initial: false },
    { key: 'RequiresDocument', label: 'Requires document', type: 'boolean', required: false, initial: false },
    { key: 'IsNegativeBalanceAllowed', label: 'Negative balance allowed', type: 'boolean', required: false, initial: false },
    { key: 'MaximumBalance', label: 'Maximum balance', type: 'number', required: false, scale: 2 },
    { key: 'GenderRestriction', label: 'Gender restriction', type: 'select', required: false, options: ['Female', 'Male'] },
    { key: 'MinimumServiceDays', label: 'Minimum service days', type: 'number', required: true, scale: 0, initial: '0' },
    active(),
  ] },
  { table: 'LeaveSetup', slug: 'leave-setup', title: 'Leave setup', group: 'Time and leave', primary: 'LeaveName', shared: false, unique: [['GradeId', 'ShortName', 'PeriodFrom']],
    guide: 'Masters → Leave Setup (figures 29 and 30)', fields: [
    { key: 'GradeId', label: 'Grade', type: 'reference', required: true, reference: 'EmployeeGrade', section: 'Period' },
    { key: 'PeriodType', label: 'Period type', type: 'select', required: true, options: ['Calendar year', 'Financial year'], initial: 'Financial year', section: 'Period' },
    { key: 'PeriodFrom', label: 'Period from', type: 'date', required: true, section: 'Period' },
    { key: 'PeriodTo', label: 'Period to', type: 'date', required: true, section: 'Period' },
    { key: 'LeaveTypeId', label: 'Leave type', type: 'reference', required: false, reference: 'LeaveType', section: 'Primary leave' },
    { key: 'LeaveName', label: 'Leave name', type: 'text', required: true, maxLength: 64, section: 'Primary leave' },
    { key: 'ShortName', label: 'Short name', type: 'text', required: true, maxLength: 3, section: 'Primary leave', hint: 'Can’t start with a reserved attendance code (P, O, W, H, U, A) unless it is that status.' },
    { key: 'AllocationMethod', label: 'Allotment', type: 'select', required: true, options: ['Fixed', 'Calculate'], initial: 'Fixed', section: 'Primary leave' },
    { key: 'DaysWorkedInMonth', label: 'Days worked in a month', type: 'number', required: false, scale: 2, hint: 'For Calculate: days worked that earn one unit.', section: 'Primary leave' },
    { key: 'MonthlyEarning', label: 'Duration of leave earned', type: 'number', required: false, scale: 2, hint: 'For Calculate: leave earned per unit.', section: 'Primary leave' },
    { key: 'AnnualEntitlement', label: 'Maximum no. of leaves allotted', type: 'number', required: false, scale: 2, section: 'Primary leave' },
    { key: 'CarryForwardNextMonth', label: 'C/F balance to next month', type: 'boolean', required: false, initial: true, section: 'Treatment of balance leaves' },
    { key: 'NextYearTreatment', label: 'Treatment of leaves to next year', type: 'select', required: false, options: ['Carry forward', 'Encash', 'Lapse'], initial: 'Carry forward', section: 'Treatment of balance leaves' },
    { key: 'CarryForwardLimit', label: 'Max. leave C/F', type: 'number', required: false, scale: 2, section: 'Treatment of balance leaves' },
    { key: 'MaximumAccumulation', label: 'Maximum accumulation', type: 'number', required: false, scale: 2, section: 'Treatment of balance leaves' },
    { key: 'AvailedInSameYear', label: 'Availed in same year', type: 'boolean', required: false, initial: false, section: 'Treatment of balance leaves' },
    { key: 'IsSupplementary', label: 'Other leave allowed', type: 'boolean', required: false, initial: false, section: 'Details of other leave(s) allowed' },
    { key: 'OtherMaximumLeaves', label: 'Maximum leaves (in days)', type: 'number', required: false, scale: 2, section: 'Details of other leave(s) allowed' },
    { key: 'OtherMaximumDuration', label: 'Maximum duration (HH:MM)', type: 'text', required: false, maxLength: 5, ...TIME_HHMM, section: 'Details of other leave(s) allowed' },
    { key: 'OtherDeductibleDays', label: 'Deductible days if exceeds maximum leaves', type: 'number', required: false, scale: 2, section: 'Details of other leave(s) allowed' },
  ] },
  { table: 'Shift', slug: 'shift', title: 'Shifts', group: 'Time and leave', primary: 'ShiftName', shared: false, unique: [['ShiftCode']], fields: [
    { key: 'ShiftCode', label: 'Shift code', type: 'text', required: true, maxLength: 64 },
    { key: 'ShiftName', label: 'Shift name', type: 'text', required: true, maxLength: 200 },
    { key: 'StartTime', label: 'Start time', type: 'time', required: true },
    { key: 'EndTime', label: 'End time', type: 'time', required: true },
    { key: 'CrossesMidnight', label: 'Crosses midnight', type: 'boolean', required: false, initial: false },
    { key: 'BreakMinutes', label: 'Break minutes', type: 'number', required: true, scale: 0, initial: '0' },
    { key: 'GraceInMinutes', label: 'Grace in minutes', type: 'number', required: true, scale: 0, initial: '0' },
    { key: 'GraceOutMinutes', label: 'Grace out minutes', type: 'number', required: true, scale: 0, initial: '0' },
    { key: 'MinimumFullDayMinutes', label: 'Minimum full day minutes', type: 'number', required: true, scale: 0 },
    { key: 'MinimumHalfDayMinutes', label: 'Minimum half day minutes', type: 'number', required: true, scale: 0 },
    { key: 'OvertimeThresholdMinutes', label: 'Overtime threshold minutes', type: 'number', required: false, scale: 0 },
    { key: 'IsFlexible', label: 'Flexible', type: 'boolean', required: false, initial: false },
    active(),
  ] },
  { table: 'BiometricMachine', slug: 'biometric-machine', title: 'Biometric machines', group: 'Time and leave', primary: 'MachineName', shared: false, unique: [['MachineCode']],
    guide: 'Masters → Biometric Machine (figures 31 and 32)', fields: [
    { key: 'MachineName', label: 'Machine name', type: 'text', required: true, maxLength: 200 },
    { key: 'MachineCode', label: 'Machine code', type: 'text', required: true, maxLength: 64 },
    { key: 'BranchId', label: 'Branch', type: 'reference', required: true, reference: 'Branch' },
    { key: 'ConnectionType', label: 'Source', type: 'select', required: true, options: ['TCP/IP device', 'Attendance file'], initial: 'TCP/IP device' },
    { key: 'PunchFilePath', label: 'Attendance file', type: 'text', required: false, maxLength: 260, hint: 'Path of the exported punch file (for Attendance file source).', section: 'Attendance file' },
    { key: 'MachineType', label: 'Machine type', type: 'select', required: false, options: ['ZKTeco', 'eSSL', 'Realtime', 'Matrix', 'BioMax', 'Other'], section: 'Device settings' },
    { key: 'HostName', label: 'IP address', type: 'text', required: false, maxLength: 64, pattern: '((25[0-5]|2[0-4][0-9]|1?[0-9]?[0-9])\\.){3}(25[0-5]|2[0-4][0-9]|1?[0-9]?[0-9])', patternHint: 'IPv4 address, for example 192.168.1.201.', section: 'Device settings' },
    { key: 'Port', label: 'Port no.', type: 'number', required: false, scale: 0, min: 1, max: 65535, initial: '4370', section: 'Device settings' },
    { key: 'DeviceId', label: 'Machine ID / device ID', type: 'text', required: false, maxLength: 64, section: 'Device settings' },
    { key: 'CommKey', label: 'Comm. key / password', type: 'password', required: false, maxLength: 32, section: 'Device settings' },
    { key: 'Manufacturer', label: 'Manufacturer', type: 'text', required: false, maxLength: 200, section: 'Device details' },
    { key: 'Model', label: 'Model', type: 'text', required: false, maxLength: 200, section: 'Device details' },
    { key: 'SerialNumber', label: 'Serial number', type: 'text', required: false, maxLength: 64, section: 'Device details' },
    { key: 'TimeZoneId', label: 'Time zone', type: 'select', required: true, options: ['Asia/Kolkata'], initial: 'Asia/Kolkata', section: 'Device details' },
    { ...active(), section: 'Device details' },
  ] },

  // ---------------- Payroll and compliance ----------------
  { table: 'GradeWorkRule', slug: 'grade-work-rule', title: 'Grade rules (income & deduction heads)', group: 'Payroll and compliance', primary: 'GradeId', shared: false, unique: [['GradeId', 'EffectiveMonth']],
    guide: 'Masters → Heads of Income/Deduction, grade settings (figures 15 and 16)', fields: [
    { key: 'GradeId', label: 'Grade', type: 'reference', required: true, reference: 'EmployeeGrade', section: 'Grade and period' },
    { key: 'EffectiveMonth', label: 'Month applicable from', type: 'date', required: true, section: 'Grade and period' },
    { key: 'IncomeHeadCount', label: 'No. of income heads', type: 'number', required: false, scale: 0, min: 1, max: 30, initial: '6', section: 'Grade and period' },
    { key: 'DeductionHeadCount', label: 'No. of deduction heads', type: 'number', required: false, scale: 0, min: 0, max: 30, initial: '2', section: 'Grade and period' },
    { key: 'MinimumWorkingHours', label: 'Minimum working hrs/day', type: 'number', required: true, scale: 2, section: 'Attendance and working hours' },
    { key: 'MaximumWorkingHours', label: 'Maximum working hrs/day', type: 'number', required: true, scale: 2, section: 'Attendance and working hours' },
    { key: 'FirstHalfFrom', label: '1st half from', type: 'time', required: false, section: 'Attendance and working hours' },
    { key: 'FirstHalfUpto', label: '1st half upto', type: 'time', required: false, section: 'Attendance and working hours' },
    { key: 'SecondHalfFrom', label: '2nd half from', type: 'time', required: false, section: 'Attendance and working hours' },
    { key: 'SecondHalfUpto', label: '2nd half upto', type: 'time', required: false, section: 'Attendance and working hours' },
    { key: 'WeeklyOff', label: 'Weekly off', type: 'multiselect', required: true, options: weekDays, initial: 'Sunday', section: 'Attendance and working hours' },
    { key: 'TreatWeeklyOffAs', label: 'Treat weekly off & holidays as', type: 'select', required: false, options: ['On-Duty', 'Weekly off', 'Holiday', 'Absent'], initial: 'On-Duty', section: 'Attendance and working hours' },
    { key: 'BereavementLeave', label: 'Bereavement leave', type: 'boolean', required: false, initial: false, section: 'Attendance and working hours' },
    { key: 'ShiftsApplicable', label: 'Shifts applicable on this grade', type: 'boolean', required: false, initial: false, section: 'Attendance and working hours' },
    { key: 'RelaxationFormula', label: 'Relaxation formula', type: 'textarea', required: false, hint: 'Attendance grace rule, for example 3 late marks of up to 15 minutes = ½ day.', section: 'Attendance and working hours' },
    { key: 'IncludeWeeklyOffInSalary', label: 'Salary calculation: include weekly off & holidays', type: 'boolean', required: false, initial: true, section: 'Leave and salary rules' },
    { key: 'SandwichInclude', label: 'Sandwich include', type: 'boolean', required: false, initial: false, section: 'Leave and salary rules' },
    { key: 'PriorIntimationDays', label: 'Prior intimation (in days)', type: 'number', required: false, scale: 0, section: 'Leave and salary rules' },
  ] },
  { table: 'SalaryHead', slug: 'salary-head', title: 'Heads of income / deduction', group: 'Payroll and compliance', primary: 'HeadName', shared: false, unique: [['HeadCode']],
    guide: 'Masters → Heads of Income/Deduction (figures 15–18)', fields: [
    { key: 'HeadCode', label: 'Head code', type: 'text', required: true, maxLength: 64 },
    { key: 'HeadName', label: 'Head name', type: 'text', required: true, maxLength: 200, hint: 'For example Basic, HRA, Education allow, PTAX.' },
    { key: 'HeadType', label: 'Head type', type: 'select', required: true, options: ['Earning', 'Deduction', 'Misc. income', 'Misc. deduction'], hint: 'Up to 5 miscellaneous income and 5 miscellaneous deduction heads per grade.' },
    { key: 'GradeId', label: 'Grade', type: 'reference', required: false, reference: 'EmployeeGrade', hint: 'Leave empty to use the head for every grade.' },
    { key: 'IncomeType', label: 'Income type', type: 'select', required: false, options: ['Basic salary', 'H.R.A.', 'None'], initial: 'None', section: 'Type and calculation' },
    { key: 'DeductionType', label: 'Deduction type', type: 'select', required: false, options: ['Prof. tax', 'None'], initial: 'None', section: 'Type and calculation' },
    { key: 'CalculationType', label: 'Calculation type', type: 'select', required: true, options: ['Fixed', 'Percentage', 'Formula', 'Slab'], initial: 'Fixed', section: 'Type and calculation' },
    { key: 'FormulaExpression', label: 'Formula', type: 'textarea', required: false, section: 'Type and calculation' },
    { key: 'DefaultAmount', label: 'Default amount', type: 'number', required: false, scale: 2, section: 'Type and calculation' },
    { key: 'DefaultRate', label: 'Default rate %', type: 'number', required: false, scale: 4, section: 'Type and calculation' },
    { key: 'CalculationOrder', label: 'Calculation order', type: 'number', required: true, scale: 0, section: 'Type and calculation' },
    { key: 'RoundingMode', label: 'Rounding', type: 'select', required: true, options: ['Nearest', 'Up', 'Down', 'None'], initial: 'Nearest', section: 'Type and calculation' },
    { key: 'LedgerCode', label: 'Ledger code', type: 'text', required: false, maxLength: 64, section: 'Type and calculation' },
    { key: 'IsVariable', label: 'Variable head', type: 'boolean', required: false, initial: false, section: 'Inclusion rules' },
    { key: 'NotIncludeInGross', label: 'Not include in gross', type: 'boolean', required: false, initial: false, section: 'Inclusion rules' },
    { key: 'NotIncludeInCTC', label: 'Not include in CTC', type: 'boolean', required: false, initial: false, section: 'Inclusion rules' },
    { key: 'IsPFApplicable', label: 'P.F.', type: 'boolean', required: false, initial: false, section: 'Inclusion rules' },
    { key: 'IsESIApplicable', label: 'E.S.I.', type: 'boolean', required: false, initial: false, section: 'Inclusion rules' },
    { key: 'IsPTApplicable', label: 'P. tax', type: 'boolean', required: false, initial: false, section: 'Inclusion rules' },
    { key: 'IsOTApplicable', label: 'O.T.', type: 'boolean', required: false, initial: false, section: 'Inclusion rules' },
    { key: 'IsLeaveEncashApplicable', label: 'Leave encash', type: 'boolean', required: false, initial: false, section: 'Inclusion rules' },
    { key: 'IsLWFApplicable', label: 'L.W.F.', type: 'boolean', required: false, initial: false, section: 'Inclusion rules' },
    { key: 'IsTaxable', label: 'Taxable (TDS)', type: 'boolean', required: false, initial: false, section: 'Inclusion rules' },
    { key: 'IsProrated', label: 'Prorated on attendance', type: 'boolean', required: false, initial: true, section: 'Inclusion rules' },
    { key: 'IsPayslipVisible', label: 'Show on payslip', type: 'boolean', required: false, initial: true, section: 'Inclusion rules' },
    { ...active(), section: 'Inclusion rules' },
  ] },
  { table: 'OvertimeFormula', slug: 'overtime-formula', title: 'Over time formulas', group: 'Payroll and compliance', primary: 'FormulaName', shared: false, unique: [['FormulaName']],
    guide: 'Masters → Over Time Formula Master; Heads → Over-time Formula (figure 17)', fields: [
    { key: 'FormulaName', label: 'OT formula name', type: 'text', required: true, maxLength: 200 },
    { key: 'WagesRateHeadId', label: 'Wages rate head', type: 'reference', required: true, reference: 'SalaryHead' },
    { key: 'Multiplier', label: 'Multiplier', type: 'number', required: true, scale: 2, initial: '2' },
    { key: 'DenominatorBasis', label: 'Field 1 (days)', type: 'select', required: true, options: ['Days in month', '26', '30', 'Working days'], initial: 'Days in month' },
    { key: 'HoursBasis', label: 'Field 2 (hours)', type: 'select', required: true, options: ['Grade working hours', 'Shift hours', '8'], initial: 'Grade working hours' },
    { key: 'Factor', label: 'Factor', type: 'number', required: false, scale: 2, initial: '1' },
    { key: 'FormulaExpression', label: 'Over time formula', type: 'textarea', required: false, initial: '(WAGES RATE × multiplier) / (Field1 × Field2 × factor)' },
    { key: 'RoundingMode', label: 'Rounding', type: 'select', required: false, options: ['Nearest', 'Up', 'Down', 'None'], initial: 'Nearest' },
    { key: 'ApprovalStatus', label: 'Approval status', type: 'select', required: true, options: ['Draft', 'Approved'], initial: 'Draft' },
    active(),
  ] },
  { table: 'SalaryStructureTemplate', slug: 'salary-structure-template', title: 'Salary structure templates', group: 'Payroll and compliance', primary: 'TemplateName', shared: false, unique: [['TemplateCode', 'VersionNo']], fields: [
    { key: 'TemplateCode', label: 'Template code', type: 'text', required: true, maxLength: 64 },
    { key: 'TemplateName', label: 'Template name', type: 'text', required: true, maxLength: 200 },
    { key: 'EmployeeGradeId', label: 'Employee grade', type: 'reference', required: false, reference: 'EmployeeGrade' },
    { key: 'CurrencyId', label: 'Currency', type: 'reference', required: true, reference: 'Currency' },
    { key: 'PayFrequency', label: 'Pay frequency', type: 'select', required: true, options: ['Monthly', 'Fortnightly', 'Weekly'], initial: 'Monthly' },
    { key: 'EffectiveFrom', label: 'Effective from', type: 'date', required: true },
    { key: 'EffectiveTo', label: 'Effective to', type: 'date', required: false },
    { key: 'VersionNo', label: 'Version no.', type: 'number', required: true, scale: 0, initial: '1' },
    { key: 'ApprovalStatus', label: 'Approval status', type: 'select', required: true, options: ['Draft', 'Approved'], initial: 'Draft' },
    active(),
  ] },
  { table: 'SalaryStructureTemplateLine', slug: 'salary-structure-template-line', title: 'Salary template lines', group: 'Payroll and compliance', primary: 'SalaryHeadId', shared: false, unique: [['SalaryStructureTemplateId', 'SalaryHeadId']], fields: [
    { key: 'SalaryStructureTemplateId', label: 'Salary structure template', type: 'reference', required: true, reference: 'SalaryStructureTemplate' },
    { key: 'SalaryHeadId', label: 'Salary head', type: 'reference', required: true, reference: 'SalaryHead' },
    { key: 'CalculationType', label: 'Calculation type', type: 'select', required: true, options: ['Fixed', 'Percentage', 'Formula', 'Slab'], initial: 'Fixed' },
    { key: 'FixedAmount', label: 'Fixed amount', type: 'number', required: false, scale: 2 },
    { key: 'Rate', label: 'Rate %', type: 'number', required: false, scale: 4 },
    { key: 'BaseSalaryHeadId', label: 'Base salary head', type: 'reference', required: false, reference: 'SalaryHead' },
    { key: 'FormulaExpression', label: 'Formula', type: 'textarea', required: false },
    { key: 'MinimumAmount', label: 'Minimum amount', type: 'number', required: false, scale: 2 },
    { key: 'MaximumAmount', label: 'Maximum amount', type: 'number', required: false, scale: 2 },
    { key: 'CalculationOrder', label: 'Calculation order', type: 'number', required: true, scale: 0 },
    { key: 'IsMandatory', label: 'Mandatory', type: 'boolean', required: false, initial: true },
  ] },
  { table: 'ProfessionalTaxSlab', slug: 'professional-tax-slab', title: 'Professional tax slabs', group: 'Payroll and compliance', primary: 'EffectiveFrom', shared: false, unique: [['StateProvinceId', 'EffectiveFrom', 'LowerWage', 'ApplicableMonth', 'GenderRestriction']], fields: [
    { key: 'StateProvinceId', label: 'State', type: 'reference', required: true, reference: 'StateProvince' },
    { key: 'EffectiveFrom', label: 'Effective from', type: 'date', required: true },
    { key: 'EffectiveTo', label: 'Effective to', type: 'date', required: false },
    { key: 'LowerWage', label: 'Lower wage', type: 'number', required: true, scale: 2 },
    { key: 'UpperWage', label: 'Upper wage', type: 'number', required: false, scale: 2 },
    { key: 'GenderRestriction', label: 'Gender restriction', type: 'select', required: false, options: ['Female', 'Male'] },
    { key: 'ApplicableMonth', label: 'Applicable month (1–12)', type: 'number', required: false, scale: 0, min: 1, max: 12 },
    { key: 'EmployeeAmount', label: 'Employee amount', type: 'number', required: true, scale: 2 },
    { key: 'RuleReference', label: 'Rule reference', type: 'text', required: false, maxLength: 200 },
    active(),
  ] },
  { table: 'LabourWelfareSlab', slug: 'labour-welfare-slab', title: 'Labour welfare slabs', group: 'Payroll and compliance', primary: 'EffectiveFrom', shared: false, unique: [['StateProvinceId', 'EffectiveFrom', 'LowerWage']], fields: [
    { key: 'StateProvinceId', label: 'State', type: 'reference', required: true, reference: 'StateProvince' },
    { key: 'EffectiveFrom', label: 'Effective from', type: 'date', required: true },
    { key: 'EffectiveTo', label: 'Effective to', type: 'date', required: false },
    { key: 'LowerWage', label: 'Lower wage', type: 'number', required: true, scale: 2 },
    { key: 'UpperWage', label: 'Upper wage', type: 'number', required: false, scale: 2 },
    { key: 'EmployeeAmount', label: 'Employee amount', type: 'number', required: true, scale: 2 },
    { key: 'EmployerAmount', label: 'Employer amount', type: 'number', required: true, scale: 2 },
    { key: 'ContributionMonths', label: 'Contribution months', type: 'multiselect', required: true, options: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] },
    { key: 'RuleReference', label: 'Rule reference', type: 'text', required: false, maxLength: 200 },
    active(),
  ] },
  { table: 'StatutoryRule', slug: 'statutory-rule', title: 'Statutory rules', group: 'Payroll and compliance', primary: 'RuleName', shared: false, unique: [['RuleCode', 'EffectiveFrom', 'StateProvinceId']], fields: [
    { key: 'RuleCode', label: 'Rule code', type: 'text', required: true, maxLength: 64 },
    { key: 'RuleName', label: 'Rule name', type: 'text', required: true, maxLength: 200 },
    { key: 'Scheme', label: 'Scheme', type: 'select', required: true, options: ['PF', 'EPS', 'EDLI', 'ESI', 'PT', 'LWF', 'Gratuity', 'Bonus', 'TDS'] },
    { key: 'StateProvinceId', label: 'State', type: 'reference', required: false, reference: 'StateProvince' },
    { key: 'EffectiveFrom', label: 'Effective from', type: 'date', required: true },
    { key: 'EffectiveTo', label: 'Effective to', type: 'date', required: false },
    { key: 'EmployeeRate', label: 'Employee rate %', type: 'number', required: false, scale: 4 },
    { key: 'EmployerRate', label: 'Employer rate %', type: 'number', required: false, scale: 4 },
    { key: 'WageCeiling', label: 'Wage ceiling', type: 'number', required: false, scale: 2 },
    { key: 'WageFloor', label: 'Wage floor', type: 'number', required: false, scale: 2 },
    { key: 'FixedAmount', label: 'Fixed amount', type: 'number', required: false, scale: 2 },
    { key: 'FormulaExpression', label: 'Formula', type: 'textarea', required: false },
    { key: 'RuleReference', label: 'Rule reference', type: 'text', required: true, maxLength: 200 },
    { key: 'SourceUrl', label: 'Source URL', type: 'url', required: false, maxLength: 500 },
    { key: 'ApprovalStatus', label: 'Approval status', type: 'select', required: true, options: ['Draft', 'Approved'], initial: 'Draft' },
    active(),
  ] },

  // ---------------- Shared catalogs ----------------
  { table: 'StateProvince', slug: 'state-province', title: 'States / provinces', group: 'Shared catalogs', primary: 'StateName', shared: true, unique: [['CountryCode', 'StateCode']],
    guide: 'Masters → State/Province Master (figure 5)', fields: [
    { key: 'CountryCode', label: 'Country', type: 'select', required: true, options: ['IN'], initial: 'IN' },
    { key: 'StateCode', label: 'State code', type: 'text', required: true, maxLength: 8 },
    { key: 'StateName', label: 'State name', type: 'text', required: true, maxLength: 200 },
    active(),
  ] },
  { table: 'Bank', slug: 'bank', title: 'Banks', group: 'Shared catalogs', primary: 'BankName', shared: true, unique: [['BankCode']],
    guide: 'Masters → Bank Master (figure 14)', fields: [
    { key: 'BankName', label: 'Name', type: 'text', required: true, maxLength: 200 },
    { key: 'BankCode', label: 'Bank code', type: 'text', required: true, maxLength: 64 },
    { key: 'CountryCode', label: 'Country', type: 'select', required: true, options: ['IN'], initial: 'IN' },
    { key: 'SWIFTCode', label: 'SWIFT code', type: 'text', required: false, maxLength: 11 },
    active(),
  ] },
  { table: 'BankBranch', slug: 'bank-branch', title: 'Bank branches', group: 'Shared catalogs', primary: 'BranchName', shared: true, unique: [['IFSC']],
    guide: 'Masters → Bank Master → Add Branch (figure 14)', fields: [
    { key: 'BankId', label: 'Bank', type: 'reference', required: true, reference: 'Bank' },
    { key: 'BranchName', label: 'Branch', type: 'text', required: true, maxLength: 200 },
    { key: 'IFSC', label: 'IFSC code', type: 'text', required: true, maxLength: 11, ...IFSC },
    { key: 'MICR', label: 'MICR code', type: 'text', required: false, maxLength: 9, ...MICR },
    { key: 'PayMode', label: 'Pay mode', type: 'select', required: true, options: ['Salary A/c', 'Bank Transfer', 'Both'], initial: 'Bank Transfer' },
    { key: 'Address', label: 'Address', type: 'textarea', required: false },
    { key: 'City', label: 'City', type: 'text', required: false, maxLength: 200 },
    active(),
  ] },
  { table: 'Currency', slug: 'currency', title: 'Currency setup', group: 'Shared catalogs', primary: 'CurrencyName', shared: true, unique: [['CurrencyCode']],
    guide: 'Masters → Currency Setup (figure 5)', fields: [
    { key: 'CurrencyCode', label: 'Currency code', type: 'text', required: true, maxLength: 3, pattern: '[A-Za-z]{3}', patternHint: 'ISO code, for example INR.' },
    { key: 'CurrencyName', label: 'Currency name', type: 'text', required: true, maxLength: 200 },
    { key: 'Symbol', label: 'Symbol', type: 'text', required: false, maxLength: 4 },
    { key: 'SubunitName', label: 'Sub-unit name', type: 'text', required: false, maxLength: 32, hint: 'For example Paise.' },
    { key: 'DecimalPlaces', label: 'Decimal places', type: 'number', required: true, scale: 0, min: 0, max: 4, initial: '2' },
    active(),
  ] },
];
