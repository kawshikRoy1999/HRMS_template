import { Injectable, inject, signal } from '@angular/core';
import { Company } from '../shared/workspace.service';
import { TenantStore } from '../platform/tenant.store';
import { MasterCatalog } from './master-schema';

export type MasterValues = Record<string, string | boolean>;
export interface MasterRecord { id: string; values: MasterValues }

/** Company information starts with one record per company the client was provisioned with. */
function companySeed(companies: readonly Company[]): MasterValues[] {
  return companies.map(company => ({ CompanyCode: company.code, LegalName: company.name, BranchCode: 'HO', RegisteredAddress: 'Registered office address', City: 'Bengaluru', StateProvinceId: 'sample-1', CountryCode: 'IN', CurrencyId: 'sample-1', TimeZoneId: 'Asia/Kolkata', FinancialYearFrom: '2026-04-01', FinancialYearTo: '2027-03-31', Constitution: 'Private limited' }));
}

const seeds: Record<string, MasterValues[]> = {
  StateProvince: [{ CountryCode: 'IN', StateCode: 'KA', StateName: 'Karnataka' }, { CountryCode: 'IN', StateCode: 'MH', StateName: 'Maharashtra' }],
  Currency: [{ CurrencyCode: 'INR', CurrencyName: 'Indian rupee', Symbol: '₹', DecimalPlaces: '2' }],
  FinancialYear: [{ YearCode: '2026–27', StartDate: '2026-04-01', EndDate: '2027-03-31' }],
  Branch: [{ BranchCode: 'BLR-HQ', BranchName: 'Bengaluru HQ', Description: 'Head office', StateProvinceId: 'sample-1', City: 'Bengaluru', PFRegionCode: 'KN', PFOfficeCode: 'BNG', PFEstablishmentCode: '1234567', HolidayCalendarId: 'sample-1' }],
  Division: [{ BranchId: 'sample-1', DivisionCode: 'CORP', DivisionName: 'Corporate' }],
  Department: [{ DivisionId: 'sample-1', DepartmentCode: 'HR', DepartmentName: 'Human Resources', Description: 'People operations and payroll' }],
  Designation: [{ DesignationCode: 'HRBP', DesignationName: 'HR Business Partner', CategoryId: 'sample-1' }],
  EmployeeGrade: [{ GradeCode: 'STAFF', GradeName: 'STAFF', RankOrder: '1' }],
  Bank: [{ BankCode: 'HDFC', BankName: 'HDFC Bank', CountryCode: 'IN' }],
  BankBranch: [{ BankId: 'sample-1', BranchName: 'Koramangala', IFSC: 'HDFC0001234', MICR: '560240002', PayMode: 'Both', City: 'Bengaluru' }],
  BiometricMachine: [{ MachineName: 'Main gate', MachineCode: 'BIO-01', BranchId: 'sample-1', ConnectionType: 'TCP/IP device', MachineType: 'ZKTeco', HostName: '192.168.1.201', Port: '4370', DeviceId: '1', TimeZoneId: 'Asia/Kolkata' }],
  EmployeeCategory: [{ CategoryCode: 'FT', CategoryName: 'Full-time', EmploymentType: 'Full-time' }],
  ReportingHead: [{ ReportingName: 'Priya Sharma', ReportingCode: 'RH-01', ReportingDesignation: 'HR Business Partner', EmployeeId: 'EMP-1001', ScopeDepartmentId: 'sample-1', AuthorityType: 'Department approver', EffectiveFrom: '2026-04-01' }],
  HolidayCalendar: [{ CalendarCode: 'KA-2026', CalendarName: 'Karnataka office calendar', FinancialYearId: 'sample-1', StateProvinceId: 'sample-1' }],
  Holiday: [{ HolidayCalendarId: 'sample-1', HolidayDate: '2027-01-26', HolidayName: 'Republic Day', HolidayType: 'Public' }],
  LeaveType: [{ LeaveCode: 'CL', LeaveName: 'Casual leave', Unit: 'Days', IsHalfDayAllowed: true }],
  Shift: [{ ShiftCode: 'GEN', ShiftName: 'General shift', StartTime: '09:00', EndTime: '18:00', BreakMinutes: '60', MinimumFullDayMinutes: '480', MinimumHalfDayMinutes: '240' }],
  SalaryHead: [
    { HeadCode: 'BASIC', HeadName: 'Basic', HeadType: 'Earning', IncomeType: 'Basic salary', CalculationType: 'Fixed', CalculationOrder: '1', RoundingMode: 'Nearest', IsPFApplicable: true, IsESIApplicable: true, IsOTApplicable: true, IsLeaveEncashApplicable: true },
    { HeadCode: 'HRA', HeadName: 'HRA', HeadType: 'Earning', IncomeType: 'H.R.A.', CalculationType: 'Percentage', DefaultRate: '40', CalculationOrder: '2', RoundingMode: 'Nearest', IsESIApplicable: true },
    { HeadCode: 'PTAX', HeadName: 'PTAX', HeadType: 'Deduction', DeductionType: 'Prof. tax', CalculationType: 'Slab', CalculationOrder: '10', RoundingMode: 'Nearest' },
    { HeadCode: 'BONUS', HeadName: 'Bonus', HeadType: 'Misc. income', CalculationType: 'Fixed', CalculationOrder: '20', RoundingMode: 'Nearest', IsVariable: true },
  ],
  SalaryStructureTemplate: [{ TemplateCode: 'STANDARD', TemplateName: 'Standard salary structure', CurrencyId: 'sample-1', PayFrequency: 'Monthly', EffectiveFrom: '2026-04-01' }],
  SalaryStructureTemplateLine: [{ SalaryStructureTemplateId: 'sample-1', SalaryHeadId: 'sample-1', CalculationType: 'Fixed', CalculationOrder: '1' }],
  DocumentType: [{ DocumentCode: 'OFFER', DocumentName: 'Offer letter', IsMandatory: true }],
  GradeWorkRule: [{ GradeId: 'sample-1', EffectiveMonth: '2026-04-01', MinimumWorkingHours: '4', MaximumWorkingHours: '9', IncomeHeadCount: '6', DeductionHeadCount: '2', FirstHalfFrom: '09:00', FirstHalfUpto: '13:00', SecondHalfFrom: '14:00', SecondHalfUpto: '18:00', WeeklyOff: 'Sunday', TreatWeeklyOffAs: 'On-Duty', IncludeWeeklyOffInSalary: true, PriorIntimationDays: '3' }],
  LeaveSetup: [{ GradeId: 'sample-1', PeriodType: 'Financial year', LeaveTypeId: 'sample-1', LeaveName: 'Casual leave', ShortName: 'CL', PeriodFrom: '2026-04-01', PeriodTo: '2027-03-31', AllocationMethod: 'Calculate', DaysWorkedInMonth: '20', MonthlyEarning: '1', AnnualEntitlement: '12', MaximumAccumulation: '12', CarryForwardLimit: '6' }],
  OvertimeFormula: [{ FormulaName: 'Standard OT 2x', WagesRateHeadId: 'sample-1', Multiplier: '2', DenominatorBasis: 'Days in month', HoursBasis: 'Grade working hours', Factor: '1', FormulaExpression: '(WAGES RATE × 2) / (26 × 8 × 1)', RoundingMode: 'Nearest', ApprovalStatus: 'Draft' }],
  CompanySetting: [{ SettingKey: 'PayrollCutoffDay', SettingValue: '25', ValueType: 'Integer', EffectiveFrom: '2026-04-01' }],
};

@Injectable({ providedIn: 'root' })
export class MasterStore {
  private readonly tenants = inject(TenantStore);
  private readonly revision = signal(0);

  records(company: Company | undefined, catalog: MasterCatalog): MasterRecord[] {
    if (!company && !catalog.shared) return [];
    this.revision();
    try {
      const saved = localStorage.getItem(company ? this.key(company, catalog) : this.scopedKey('shared', catalog));
      const parsed: unknown = saved && JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // Use the demo records if storage is unavailable.
    }
    const defaults = this.defaults(catalog);
    if (catalog.tenant && company) {
      const companies = this.tenants.clientForCompany(company.id)?.companies ?? [company];
      return companySeed(companies).map((values, index) => ({ id: `sample-${index + 1}`, values: { ...defaults, ...values } }));
    }
    if (!catalog.shared && company?.id !== 'acme') return [];
    return (seeds[catalog.table] ?? []).map((values, index) => ({ id: `sample-${index + 1}`, values: { ...defaults, ...values } }));
  }

  defaults(catalog: MasterCatalog): MasterValues {
    return Object.fromEntries(catalog.fields.map(field => [field.key, field.initial ?? (field.type === 'boolean' ? false : '')]));
  }

  save(company: Company, catalog: MasterCatalog, id: string | undefined, values: MasterValues): boolean {
    const records = this.records(company, catalog);
    const record = { id: id ?? crypto.randomUUID(), values };
    const updated = id ? records.map(current => current.id === id ? record : current) : [...records, record];
    try {
      localStorage.setItem(this.key(company, catalog), JSON.stringify(updated));
      this.revision.update(current => current + 1);
      return true;
    } catch {
      return false;
    }
  }

  remove(company: Company, catalog: MasterCatalog, id: string): boolean {
    const updated = this.records(company, catalog).filter(record => record.id !== id);
    try {
      localStorage.setItem(this.key(company, catalog), JSON.stringify(updated));
      this.revision.update(current => current + 1);
      return true;
    } catch {
      return false;
    }
  }

  /** Catalogs whose records point at this record. A referenced record can't be deleted. */
  references(company: Company, catalog: MasterCatalog, id: string, catalogs: readonly MasterCatalog[]): { title: string; count: number }[] {
    return catalogs.flatMap(other => {
      const fields = other.fields.filter(field => field.reference === catalog.table);
      if (!fields.length) return [];
      // A platform record (state, bank, currency…) may be used by any client's companies; a client-level
      // record only by that client's companies.
      const scopes = other.shared ? [company]
        : catalog.shared ? this.tenants.companies().map(item => item.company)
        : catalog.tenant && !other.tenant ? this.tenants.clientForCompany(company.id)?.companies ?? [company]
        : [company];
      const count = scopes.flatMap(scope => this.records(scope, other))
        .filter(record => !(other === catalog && record.id === id) && fields.some(field => record.values[field.key] === id)).length;
      return count ? [{ title: other.title, count }] : [];
    });
  }

  private key(company: Company, catalog: MasterCatalog): string {
    const scope = catalog.shared ? 'shared' : catalog.tenant ? `client-${this.tenants.clientForCompany(company.id)?.id ?? company.id}` : company.id;
    return this.scopedKey(scope, catalog);
  }

  private scopedKey(scope: string, catalog: MasterCatalog): string {
    return `hr-xpert.masters.v1.${scope}.${catalog.table}`;
  }
}
