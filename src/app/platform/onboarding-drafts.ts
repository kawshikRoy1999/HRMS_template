import { Injectable, signal } from '@angular/core';
import { branches, departments, employeeCategories, EmployeeInput } from '../employees/employee.store';
import { MasterValues } from '../masters/master-store';
import { AdminRole, BillingCycle } from './platform-catalog';
import { ModuleKey } from './platform-catalog';

/** Plan chosen while onboarding a new company. */
export interface OnboardingPlan {
  planId: string;
  billingCycle: BillingCycle;
  seats: number;
  start: 'trial' | 'active';
  trialDays: 14 | 30;
  modules: ModuleKey[];
}

export type SetupTemplate = 'leave' | 'shift' | 'holidays' | 'roles';
export const setupTemplates: readonly { key: SetupTemplate; title: string; detail: string; icon: string }[] = [
  { key: 'leave', title: 'Default leave types', detail: 'Casual 12, sick 8, earned 18 and comp-off 2 days a year', icon: 'calendar' },
  { key: 'shift', title: 'General shift', detail: '09:30–18:30, Monday to Friday, 60-minute break', icon: 'clock' },
  { key: 'holidays', title: 'Holiday calendar', detail: 'National holidays plus the state’s gazetted holidays', icon: 'star' },
  { key: 'roles', title: 'Roles & approval workflows', detail: 'HR admin, manager and employee roles with two-level leave approval', icon: 'shield' },
];

export interface OnboardingDraft {
  id: string;
  name: string;
  code: string;
  savedOn: string;
  savedBy: string;
  step: number;
  shortName: string;
  values: MasterValues;
  invite: { name: string; email: string; role: AdminRole };
  plan: OnboardingPlan;
  templates: SetupTemplate[];
  /** Raw CSV kept so the import can be checked again on resume. */
  csv: string;
  csvName: string;
}

const storageKey = 'hr-xpert.platform.v1.onboarding-drafts';

/** Unfinished onboardings. Nothing reaches the client registry until the company is activated. */
@Injectable({ providedIn: 'root' })
export class OnboardingDraftStore {
  private readonly state = signal<OnboardingDraft[]>(this.read());
  readonly drafts = this.state.asReadonly();

  get(id: string | null | undefined): OnboardingDraft | undefined {
    return id ? this.state().find(draft => draft.id === id) : undefined;
  }

  save(draft: OnboardingDraft): boolean {
    return this.write([draft, ...this.state().filter(item => item.id !== draft.id)]);
  }

  discard(id: string): boolean {
    return this.write(this.state().filter(item => item.id !== id));
  }

  private write(drafts: OnboardingDraft[]): boolean {
    try {
      localStorage.setItem(storageKey, JSON.stringify(drafts));
    } catch {
      return false;
    }
    this.state.set(drafts);
    return true;
  }

  private read(): OnboardingDraft[] {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
}

/** Templates applied to a new company, kept per company for the setup screens. */
export function saveCompanySetup(companyId: string, templates: readonly SetupTemplate[], state: string): boolean {
  try {
    localStorage.setItem(`hr-xpert.company-setup.v1.${companyId}`, JSON.stringify({ templates, state, appliedOn: new Date().toISOString().slice(0, 10) }));
    return true;
  } catch {
    return false;
  }
}

export const importColumns = ['firstName', 'lastName', 'workEmail', 'designation', 'department', 'branch', 'category', 'dateOfJoining'] as const;
export const importTemplate = `${importColumns.join(',')}\nPriya,Sharma,priya.sharma@example.com,HR Manager,Human Resources,Bengaluru,Full-time,2026-12-15\n`;

export interface ImportResult {
  rows: EmployeeInput[];
  problems: { line: number; message: string }[];
  missingColumns: string[];
}

function splitLine(line: string): string[] {
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (quoted) {
      if (char === '"' && line[i + 1] === '"') { cell += '"'; i++; }
      else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') { cells.push(cell.trim()); cell = ''; }
    else cell += char;
  }
  cells.push(cell.trim());
  return cells;
}

/** Parses an employee CSV in the browser and checks each row against the employee master's rules. */
export function parseEmployeeCsv(text: string): ImportResult {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).map((line, index) => ({ line: index + 1, text: line })).filter(item => item.text.trim());
  if (!lines.length) return { rows: [], problems: [], missingColumns: [] };
  const header = splitLine(lines[0].text);
  const missingColumns = importColumns.filter(column => !header.includes(column));
  if (missingColumns.length) return { rows: [], problems: [], missingColumns };
  const at = Object.fromEntries(importColumns.map(column => [column, header.indexOf(column)])) as Record<typeof importColumns[number], number>;
  const rows: EmployeeInput[] = [];
  const problems: ImportResult['problems'] = [];
  const emails = new Set<string>();
  for (const { line, text: raw } of lines.slice(1)) {
    const cells = splitLine(raw);
    const get = (column: typeof importColumns[number]) => cells[at[column]] ?? '';
    const email = get('workEmail').toLowerCase();
    const message =
      !get('firstName') ? 'First name is missing'
      : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? 'Work email is not valid'
      : emails.has(email) ? 'Work email appears twice'
      : !(departments as readonly string[]).includes(get('department')) ? `Department must be one of ${departments.join(', ')}`
      : !(branches as readonly string[]).includes(get('branch')) ? `Branch must be one of ${branches.join(', ')}`
      : !(employeeCategories as readonly string[]).includes(get('category')) ? `Category must be one of ${employeeCategories.join(', ')}`
      : !/^\d{4}-\d{2}-\d{2}$/.test(get('dateOfJoining')) || Number.isNaN(Date.parse(get('dateOfJoining'))) ? 'Date of joining must be YYYY-MM-DD'
      : '';
    if (message) { problems.push({ line, message }); continue; }
    emails.add(email);
    rows.push({
      firstName: get('firstName'), lastName: get('lastName'), workEmail: email, designation: get('designation') || 'Employee',
      department: get('department') as EmployeeInput['department'], branch: get('branch') as EmployeeInput['branch'],
      category: get('category') as EmployeeInput['category'], dateOfJoining: get('dateOfJoining'),
    });
  }
  return { rows, problems, missingColumns };
}
