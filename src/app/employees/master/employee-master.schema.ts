/**
 * Employee Master definition, taken from the client's HRMS functional guide
 * (Appendix A, section 04: Employee Master, six tabs, figures 19–24).
 *
 * Every tab, section, field and row grid is declared here. The Employee Master
 * components render view and edit modes from this file. To add or change a field,
 * edit this file only.
 */

export type EmployeeFieldType = 'text' | 'email' | 'tel' | 'date' | 'number' | 'select' | 'textarea' | 'checkbox' | 'checkboxes' | 'photo';

/** Option lists that come from master data instead of a fixed list. */
export type MasterOptionSource = 'EmployeeGrade' | 'Division' | 'StateProvince' | 'OvertimeFormula' | 'DocumentType';

export interface EmployeeField {
  key: string;
  label: string;
  type: EmployeeFieldType;
  required?: boolean;
  /** Stored on the core Employee record instead of in `details`. */
  core?: boolean;
  /** Shown but not editable on this tab (for example, the employee code). */
  readonly?: boolean;
  options?: readonly string[];
  source?: MasterOptionSource;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: string;
  patternHint?: string;
  hint?: string;
  wide?: boolean;
  /** Masks the value in view mode (identity numbers). */
  sensitive?: boolean;
}

export interface EmployeeFieldGroup {
  id: string;
  title: string;
  description?: string;
  fields: readonly EmployeeField[];
}

export type EmployeeTabId = 'personal' | 'organization' | 'salary' | 'documents' | 'previous-employer' | 'family';

export interface EmployeeTab {
  id: EmployeeTabId;
  label: string;
  icon: string;
  description: string;
}

export const employeeTabs: readonly EmployeeTab[] = [
  { id: 'personal', label: 'Personal detail', icon: 'user', description: 'Demographics, contact details, addresses, identity documents and photo.' },
  { id: 'organization', label: 'Organization', icon: 'building', description: 'Hierarchy, codes, statutory accounts, leave eligibility, location and exit details.' },
  { id: 'salary', label: 'Salary structure', icon: 'wallet', description: 'Effective-dated earnings, deductions, CTC and bank payout.' },
  { id: 'documents', label: 'Documents', icon: 'file-text', description: 'Attached KYC, education and employment files.' },
  { id: 'previous-employer', label: 'Previous employer', icon: 'briefcase', description: 'Prior employers, tenures and last drawn salary.' },
  { id: 'family', label: 'Family & nominee', icon: 'users', description: 'Dependents and PF, ESI and gratuity nominations.' },
];

const yesNo = ['Yes', 'No'] as const;
const PAN = { pattern: '[A-Za-z]{5}[0-9]{4}[A-Za-z]', patternHint: 'Use the 10-character PAN format, for example ABCDE1234F.' };
const AADHAAR = { pattern: '[0-9]{4} ?[0-9]{4} ?[0-9]{4}', patternHint: 'Enter the 12-digit Aadhaar number.' };
const MOBILE = { pattern: '\\+?[0-9 ]{10,15}', patternHint: 'Enter 10 to 15 digits.' };
const IFSC = { pattern: '[A-Za-z]{4}0[A-Za-z0-9]{6}', patternHint: 'Use the 11-character IFSC format, for example HDFC0001234.' };

/** Tab 1: Personal Detail (figure 19). */
export const personalGroups: readonly EmployeeFieldGroup[] = [
  {
    id: 'identity', title: 'Employee', description: 'Name and personal profile.', fields: [
      { key: 'photo', label: 'Photo', type: 'photo', hint: 'JPG or PNG, up to 300 KB.' },
      { key: 'firstName', label: 'First name', type: 'text', required: true, core: true, maxLength: 200 },
      { key: 'lastName', label: 'Last name', type: 'text', core: true, maxLength: 200 },
      { key: 'gender', label: 'Gender', type: 'select', required: true, options: ['Female', 'Male', 'Other'] },
      { key: 'dateOfBirth', label: 'Date of birth', type: 'date', required: true },
      { key: 'fatherName', label: "Father's name", type: 'text', required: true, maxLength: 200 },
      { key: 'bloodGroup', label: 'Blood group', type: 'select', options: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] },
      { key: 'qualification', label: 'Edu. & prof. qualification', type: 'text', maxLength: 200 },
      { key: 'religion', label: 'Religion', type: 'text', maxLength: 64 },
      { key: 'nationality', label: 'Nationality', type: 'text', maxLength: 64 },
      { key: 'maritalStatus', label: 'Marital status', type: 'select', options: ['Single', 'Married', 'Divorced', 'Widowed'] },
      { key: 'spouse', label: 'Spouse', type: 'text', maxLength: 200 },
      { key: 'anniversary', label: 'Anniversary', type: 'date' },
      { key: 'workerType', label: 'Worker type', type: 'select', options: ['Skilled', 'Semi-skilled', 'Unskilled', 'Highly skilled'] },
      { key: 'disability', label: 'Disability', type: 'select', options: yesNo },
      { key: 'disabilityPercent', label: 'Disability %', type: 'number', min: 0, max: 100 },
      { key: 'childrenInEducation', label: 'Children in education', type: 'number', min: 0, max: 20 },
      { key: 'childrenInHostel', label: 'Children in hostel', type: 'number', min: 0, max: 20 },
    ],
  },
  {
    id: 'contact', title: 'Contact', description: 'Personal contact details and addresses.', fields: [
      { key: 'personalEmail', label: 'Personal e-mail ID', type: 'email', maxLength: 254 },
      { key: 'mobile', label: 'Mobile', type: 'tel', ...MOBILE },
      { key: 'telephone', label: 'Telephone', type: 'tel', maxLength: 32 },
      { key: 'correspondenceAddress', label: 'Correspondence address', type: 'textarea', wide: true },
      { key: 'permanentAddress', label: 'Permanent address', type: 'textarea', wide: true, hint: 'Use “Same as correspondence” to copy the address.' },
    ],
  },
  {
    id: 'emergency', title: 'Emergency contact', fields: [
      { key: 'emergencyContactName', label: 'Contact person', type: 'text', maxLength: 200 },
      { key: 'emergencyContactRelation', label: 'Relation', type: 'text', maxLength: 64 },
      { key: 'emergencyContactPhone', label: 'Phone', type: 'tel', ...MOBILE },
    ],
  },
  {
    id: 'kyc', title: 'Identity documents', description: 'Numbers are masked when viewing.', fields: [
      { key: 'pan', label: 'PAN', type: 'text', maxLength: 10, sensitive: true, ...PAN },
      { key: 'aadhaar', label: 'Aadhaar card', type: 'text', maxLength: 14, sensitive: true, ...AADHAAR },
      { key: 'voterId', label: 'Voter ID', type: 'text', maxLength: 20, sensitive: true },
      { key: 'drivingLicence', label: 'Driving licence', type: 'text', maxLength: 20, sensitive: true },
      { key: 'drivingLicenceExpiry', label: 'Driving licence expiry', type: 'date' },
      { key: 'passport', label: 'Passport', type: 'text', maxLength: 20, sensitive: true },
      { key: 'passportExpiry', label: 'Passport expiry', type: 'date' },
      { key: 'visaNumber', label: 'Visa no.', type: 'text', maxLength: 20, sensitive: true },
      { key: 'visaType', label: 'Visa type', type: 'text', maxLength: 64 },
      { key: 'visaExpiry', label: 'Visa expiry', type: 'date' },
    ],
  },
];

export const leaveCodes = ['CL', 'EL', 'SL', 'ML', 'RL', 'CO', 'XD'] as const;

/** Tab 2: Organization (figure 20). Branch, department, designation and Reporting To change through the Applicable From dialog. */
export const organizationGroups: readonly EmployeeFieldGroup[] = [
  {
    id: 'codes', title: 'Codes and grade', fields: [
      { key: 'id', label: 'Emp. code', type: 'text', core: true, readonly: true },
      { key: 'punchCardNo', label: 'Punch card no.', type: 'text', maxLength: 32, hint: 'Must match the biometric device enrolment.' },
      { key: 'employeeType', label: 'Employee type', type: 'select', options: ['New employee', 'Transferred', 'Re-join'] },
      { key: 'dateOfJoining', label: 'Joining date', type: 'date', required: true, core: true },
      { key: 'confirmationDate', label: 'Confirmation date', type: 'date' },
      { key: 'grade', label: 'Grade', type: 'select', required: true, source: 'EmployeeGrade' },
      { key: 'division', label: 'Division', type: 'select', source: 'Division' },
      { key: 'category', label: 'Employment category', type: 'select', required: true, core: true, options: ['Full-time', 'Part-time', 'Contract'] },
      { key: 'workEmail', label: 'Official e-mail ID', type: 'email', core: true, maxLength: 254 },
      { key: 'noticePeriodDays', label: 'Notice period (days)', type: 'number', min: 0, max: 365 },
    ],
  },
  {
    id: 'statutory', title: 'Statutory accounts', description: 'PF, UAN, ESIC, gratuity and LWF registrations.', fields: [
      { key: 'epfNo', label: 'EPF no.', type: 'text', maxLength: 32 },
      { key: 'epfDate', label: 'EPF date', type: 'date' },
      { key: 'uan', label: 'UAN', type: 'text', maxLength: 12, pattern: '[0-9]{12}', patternHint: 'UAN has 12 digits.' },
      { key: 'vpfPercent', label: 'VPF %', type: 'number', min: 0, max: 100 },
      { key: 'esicNo', label: 'ESIC no.', type: 'text', maxLength: 17 },
      { key: 'esicDate', label: 'ESIC date', type: 'date' },
      { key: 'gratuityNo', label: 'Gratuity no.', type: 'text', maxLength: 32 },
      { key: 'gratuityDate', label: 'Gratuity date', type: 'date' },
      { key: 'lwfNo', label: 'LWF no.', type: 'text', maxLength: 32 },
      { key: 'lwfDate', label: 'LWF date', type: 'date' },
    ],
  },
  {
    id: 'experience', title: 'Experience', fields: [
      { key: 'previousExperienceYears', label: 'Previous experience (years)', type: 'number', min: 0, max: 60 },
      { key: 'otherJoiningDate', label: 'Other joining date', type: 'date', hint: 'Used to count total experience, for example group service.' },
    ],
  },
  {
    id: 'leave', title: 'Leave and self-service', fields: [
      { key: 'applicableLeaves', label: 'Applicable for leaves', type: 'checkboxes', options: leaveCodes, wide: true, hint: 'CL casual · EL earned · SL sick · ML maternity · RL restricted · CO comp-off · XD extra day' },
      { key: 'essNotApplicable', label: 'ESS not applicable', type: 'checkbox' },
    ],
  },
  {
    id: 'location', title: 'Location', fields: [
      { key: 'locationState', label: 'State', type: 'select', source: 'StateProvince' },
      { key: 'region', label: 'Region / zone', type: 'text', maxLength: 64 },
      { key: 'district', label: 'District', type: 'text', maxLength: 64 },
      { key: 'locationCity', label: 'Location / city', type: 'text', maxLength: 64 },
      { key: 'otherDetail', label: 'Other detail', type: 'textarea', wide: true },
    ],
  },
  {
    id: 'custom', title: 'Customized field detail', description: 'Company-defined fields, also updatable through Excel.', fields: [
      { key: 'customField1', label: 'Custom field 1', type: 'text', maxLength: 200 },
      { key: 'customField2', label: 'Custom field 2', type: 'text', maxLength: 200 },
      { key: 'customField3', label: 'Custom field 3', type: 'text', maxLength: 200 },
    ],
  },
  {
    id: 'exit', title: 'Exit', description: 'Setting a date of leaving marks the employee as left from that date.', fields: [
      { key: 'dateOfLeaving', label: 'Date of leaving', type: 'date' },
      { key: 'leavingReason', label: 'Reason', type: 'select', options: ['Resignation', 'Retirement', 'Termination', 'Absconding', 'Death', 'Transfer', 'Other'] },
      { key: 'leavingRemark', label: 'Remark', type: 'textarea', wide: true },
    ],
  },
];

/** Tab 3: Salary Structure (figure 21). One structure per Applicable From date. */
export const salaryGroups: readonly EmployeeFieldGroup[] = [
  {
    id: 'period', title: 'Structure', fields: [
      { key: 'applicableFrom', label: 'Applicable from', type: 'date', required: true },
      { key: 'workingHours', label: 'Working hours / day', type: 'number', min: 0, max: 24 },
      { key: 'salaryBifurcation', label: 'Salary bifurcation', type: 'checkbox' },
      { key: 'otApplicable', label: 'O.T. applicable', type: 'checkbox' },
      { key: 'otFormula', label: 'O.T. rate / formula', type: 'select', source: 'OvertimeFormula' },
      { key: 'incentiveApplicable', label: 'Incentive applicable', type: 'checkbox' },
    ],
  },
  {
    id: 'statutory', title: 'Deductions setup', fields: [
      { key: 'pfType', label: 'P.F. type', type: 'select', required: true, options: ['Both', 'Employer', 'Without limit', 'Not applicable'] },
      { key: 'voluntaryPfPercent', label: 'Voluntary P.F. %', type: 'number', min: 0, max: 100 },
      { key: 'deductProfTax', label: 'Deduct prof. tax', type: 'checkbox' },
    ],
  },
  {
    id: 'payout', title: 'Bank payout', fields: [
      { key: 'paymentMode', label: 'Payment mode', type: 'select', required: true, options: ['Bank transfer', 'Salary A/c', 'Cheque', 'Cash'] },
      { key: 'accountNo', label: 'A/c no.', type: 'text', maxLength: 20, pattern: '[0-9]{6,20}', patternHint: 'Use 6 to 20 digits.', sensitive: true },
      { key: 'bankName', label: 'Bank name', type: 'text', maxLength: 200 },
      { key: 'bankBranch', label: 'Branch name', type: 'text', maxLength: 200 },
      { key: 'ifsc', label: 'IFSC', type: 'text', maxLength: 11, ...IFSC },
      { key: 'micr', label: 'MICR', type: 'text', maxLength: 9, pattern: '[0-9]{9}', patternHint: 'MICR has 9 digits.' },
      { key: 'sendSlipTo', label: 'Send salary slip to', type: 'select', options: ['Personal email', 'Office email', 'Do not send'] },
    ],
  },
];

export const defaultEarningHeads = ['Basic', 'HRA', 'Education allow', 'Mobile allow', 'Special allow', 'Miscellaneous'] as const;
export const defaultDeductionHeads = ['Prof. tax', 'Other'] as const;

/** Grid columns for the row-based tabs. */
export interface EmployeeRowSchema {
  tab: EmployeeTabId;
  collection: 'previousEmployers' | 'family';
  singular: string;
  plural: string;
  /** Field keys shown as table columns, in order. */
  columns: readonly string[];
  fields: readonly EmployeeField[];
}

/** Tab 5: Previous Employer (figure 23). */
export const previousEmployerSchema: EmployeeRowSchema = {
  tab: 'previous-employer', collection: 'previousEmployers', singular: 'previous employer', plural: 'previous employers',
  columns: ['employer', 'dateOfJoining', 'dateOfLeaving', 'designation', 'lastSalary'],
  fields: [
    { key: 'employer', label: 'Name of employer', type: 'text', required: true, maxLength: 200 },
    { key: 'address', label: 'Complete address', type: 'textarea', wide: true },
    { key: 'dateOfJoining', label: 'Date of joining', type: 'date', required: true },
    { key: 'dateOfLeaving', label: 'Date of leaving', type: 'date', required: true },
    { key: 'lastSalary', label: 'Last salary drawn (monthly)', type: 'number', min: 0 },
    { key: 'department', label: 'Department', type: 'text', maxLength: 200 },
    { key: 'designation', label: 'Designation', type: 'text', maxLength: 200 },
    { key: 'jobProfile', label: 'Job profile', type: 'textarea', wide: true },
  ],
};

/** Tab 6: Family & Nominee (figure 24). Nomination shares per scheme must total 100%. */
export const familySchema: EmployeeRowSchema = {
  tab: 'family', collection: 'family', singular: 'family member', plural: 'family members',
  columns: ['name', 'relation', 'dependent', 'pfShare', 'esiShare', 'gratuityShare'],
  fields: [
    { key: 'name', label: 'Name of the member', type: 'text', required: true, maxLength: 200 },
    { key: 'relation', label: 'Relation with employee', type: 'select', required: true, options: ['Spouse', 'Son', 'Daughter', 'Father', 'Mother', 'Brother', 'Sister', 'Other'] },
    { key: 'dateOfBirth', label: 'Date of birth', type: 'date' },
    { key: 'residing', label: 'Residing with employee', type: 'select', options: yesNo },
    { key: 'dependent', label: 'Dependent on employee', type: 'select', options: yesNo },
    { key: 'address', label: 'Address', type: 'textarea', wide: true },
    { key: 'pfShare', label: '%age if P.F. nominee', type: 'number', min: 0, max: 100 },
    { key: 'esiShare', label: '%age if E.S.I. nominee', type: 'number', min: 0, max: 100 },
    { key: 'gratuityShare', label: '%age if gratuity nominee', type: 'number', min: 0, max: 100 },
    { key: 'aadhaar', label: 'Nominee Aadhaar card', type: 'text', maxLength: 14, sensitive: true, ...AADHAAR },
  ],
};

export const nominationSchemes = [
  { key: 'pfShare', label: 'P.F.' },
  { key: 'esiShare', label: 'E.S.I.' },
  { key: 'gratuityShare', label: 'Gratuity' },
] as const;

/** Required fields that decide whether a tab counts as complete. */
export function requiredFields(groups: readonly EmployeeFieldGroup[]): EmployeeField[] {
  return groups.flatMap(group => group.fields.filter(field => field.required && !field.readonly));
}
