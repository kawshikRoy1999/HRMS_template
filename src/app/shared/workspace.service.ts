import { Injectable, signal } from '@angular/core';

export const companies = [
  { id: 'acme', name: 'Acme Technologies', shortName: 'Acme', initials: 'A' },
  { id: 'northstar', name: 'Northstar Services', shortName: 'Northstar', initials: 'N' },
] as const;

export type Company = (typeof companies)[number];

const companyKey = 'hr-xpert.selected-company';

function initialCompany(): Company {
  try {
    const saved = localStorage.getItem(companyKey);
    return companies.find((company) => company.id === saved) ?? companies[0];
  } catch {
    return companies[0];
  }
}

@Injectable({ providedIn: 'root' })
export class WorkspaceService {
  private readonly selectedCompany = signal(initialCompany());
  readonly company = this.selectedCompany.asReadonly();

  select(company: Company): void {
    this.selectedCompany.set(company);
    try {
      localStorage.setItem(companyKey, company.id);
    } catch {
      // Company selection remains available in memory when storage is disabled.
    }
  }
}
