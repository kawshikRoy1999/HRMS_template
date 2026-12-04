import { Injectable, signal } from '@angular/core';
import { OperationKey, OperationRecord, modules } from './operation-data';

const STORAGE_KEY = 'hr-xpert.operation-status.v1';

@Injectable({ providedIn: 'root' })
export class OperationStatusService {
  private readonly statuses = signal(this.readStatuses());

  records(companyId: string, module: OperationKey): OperationRecord[] {
    if (companyId !== 'acme') return [];
    const statuses = this.statuses();
    return modules[module].records.map((record) => ({
      ...record,
      status: statuses[`${companyId}:${record.id}`] ?? record.status,
    }));
  }

  /** A decision saved for a record that is not in the demo data (for example leave applied on behalf). */
  statusOf(companyId: string, recordId: string): string | undefined {
    return this.statuses()[`${companyId}:${recordId}`];
  }

  update(companyId: string, recordId: string, status: string): boolean {
    const next = { ...this.statuses(), [`${companyId}:${recordId}`]: status };
    this.statuses.set(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return true;
    } catch {
      return false;
    }
  }

  private readStatuses(): Record<string, string> {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') ?? {};
    } catch {
      return {};
    }
  }
}
