import { Injectable, signal } from '@angular/core';
import { Company, companies } from '../shared/workspace.service';
import { MasterCatalog } from './master-schema';

export type MasterValues = Record<string, string | boolean>;
export interface MasterRecord { id: string; values: MasterValues }

const seeds: Record<string, MasterValues[]> = {
  Company: companies.map(company => ({ CompanyCode: company.id.toUpperCase(), LegalName: company.name, CountryCode: 'IN', CurrencyId: 'sample-1', TimeZoneId: 'Asia/Kolkata' })),
  StateProvince: [{ CountryCode: 'IN', StateCode: 'KA', StateName: 'Karnataka' }, { CountryCode: 'IN', StateCode: 'MH', StateName: 'Maharashtra' }],
  Currency: [{ CurrencyCode: 'INR', CurrencyName: 'Indian rupee', Symbol: '₹', DecimalPlaces: '2' }],
  FinancialYear: [{ YearCode: '2026–27', StartDate: '2026-04-01', EndDate: '2027-03-31' }],
  Branch: [{ BranchCode: 'BLR-HQ', BranchName: 'Bengaluru HQ', StateProvinceId: 'sample-1', City: 'Bengaluru', HolidayCalendarId: 'sample-1' }],
  Division: [{ BranchId: 'sample-1', DivisionCode: 'CORP', DivisionName: 'Corporate' }],
  Department: [{ DivisionId: 'sample-1', DepartmentCode: 'HR', DepartmentName: 'Human Resources' }],
  Designation: [{ DesignationCode: 'HRBP', DesignationName: 'HR Business Partner' }],
  EmployeeGrade: [{ GradeCode: 'G4', GradeName: 'Grade 4', RankOrder: '4' }],
  EmployeeCategory: [{ CategoryCode: 'FT', CategoryName: 'Full-time', EmploymentType: 'Full-time' }],
  ReportingHead: [{ EmployeeId: 'EMP-1001', ScopeDepartmentId: 'sample-1', AuthorityType: 'Department approver', EffectiveFrom: '2026-04-01' }],
  HolidayCalendar: [{ CalendarCode: 'KA-2026', CalendarName: 'Karnataka office calendar', FinancialYearId: 'sample-1', StateProvinceId: 'sample-1' }],
  Holiday: [{ HolidayCalendarId: 'sample-1', HolidayDate: '2027-01-26', HolidayName: 'Republic Day', HolidayType: 'Public' }],
  LeaveType: [{ LeaveCode: 'CL', LeaveName: 'Casual leave', Unit: 'Days', IsHalfDayAllowed: true }],
  Shift: [{ ShiftCode: 'GEN', ShiftName: 'General shift', StartTime: '09:00', EndTime: '18:00', BreakMinutes: '60', MinimumFullDayMinutes: '480', MinimumHalfDayMinutes: '240' }],
  SalaryHead: [{ HeadCode: 'BASIC', HeadName: 'Basic salary', HeadType: 'Earning', CalculationType: 'Fixed', CalculationOrder: '1', RoundingMode: 'Nearest' }],
  SalaryStructureTemplate: [{ TemplateCode: 'STANDARD', TemplateName: 'Standard salary structure', CurrencyId: 'sample-1', PayFrequency: 'Monthly', EffectiveFrom: '2026-04-01' }],
  SalaryStructureTemplateLine: [{ SalaryStructureTemplateId: 'sample-1', SalaryHeadId: 'sample-1', CalculationType: 'Fixed', CalculationOrder: '1' }],
  DocumentType: [{ DocumentCode: 'OFFER', DocumentName: 'Offer letter', IsMandatory: true }],
  GradeWorkRule: [{ GradeId: 'sample-1', EffectiveMonth: '2026-04-01', MinimumWorkingHours: '4', MaximumWorkingHours: '9', FirstHalfFrom: '09:00', FirstHalfUpto: '13:00', SecondHalfFrom: '14:00', SecondHalfUpto: '18:00', WeeklyOff: 'Sunday', TreatWeeklyOffAs: 'On-Duty', IncludeWeeklyOffInSalary: true, PriorIntimationDays: '3' }],
  LeaveSetup: [{ GradeId: 'sample-1', LeaveTypeId: 'sample-1', PeriodFrom: '2026-04-01', PeriodTo: '2027-03-31', AllocationMethod: 'Calculated', MonthlyEarning: '1', MaximumAccumulation: '12', CarryForwardLimit: '6' }],
  OvertimeFormula: [{ FormulaName: 'Standard OT 2x', WagesRateHeadId: 'sample-1', Multiplier: '2', DenominatorBasis: 'Days in month', HoursBasis: 'Grade working hours', Factor: '1', FormulaExpression: '(WAGES RATE × 2) / (26 × 8 × 1)', RoundingMode: 'Nearest', ApprovalStatus: 'Draft' }],
  CompanySetting: [{ SettingKey: 'PayrollCutoffDay', SettingValue: '25', ValueType: 'Integer', EffectiveFrom: '2026-04-01' }],
};

@Injectable({ providedIn: 'root' })
export class MasterStore {
  private readonly revision = signal(0);

  records(company: Company, catalog: MasterCatalog): MasterRecord[] {
    this.revision();
    try {
      const saved = localStorage.getItem(this.key(company, catalog));
      const parsed: unknown = saved && JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // Use the demo records if storage is unavailable.
    }
    if (!catalog.shared && company.id !== 'acme') return [];
    const defaults = this.defaults(catalog);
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
      // A shared record (state, bank, currency…) may be used by any company's records.
      const scopes = catalog.shared && !other.shared ? companies : [company];
      const count = scopes.flatMap(scope => this.records(scope, other))
        .filter(record => !(other === catalog && record.id === id) && fields.some(field => record.values[field.key] === id)).length;
      return count ? [{ title: other.title, count }] : [];
    });
  }

  private key(company: Company, catalog: MasterCatalog): string {
    return `hr-xpert.masters.v1.${catalog.shared ? 'shared' : company.id}.${catalog.table}`;
  }
}
