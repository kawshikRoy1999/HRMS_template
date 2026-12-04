import { Injectable, computed, inject, signal } from '@angular/core';
import { ModuleKey, moduleByKey } from '../platform/platform-catalog';
import { Client, ClientCompany, TenantStore } from '../platform/tenant.store';

/** A company workspace. Company ids key all HR data (employees, masters) for that legal entity. */
export type Company = ClientCompany;

const clientKey = 'hr-xpert.selected-client';
const companyKey = 'hr-xpert.selected-company';

function readKey(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeKey(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Selection remains available in memory when storage is disabled.
  }
}

/**
 * The signed-in client (tenant) and the company being worked on. Only the current client's companies are
 * ever listed, so one client's users never see another client's companies or data.
 */
@Injectable({ providedIn: 'root' })
export class WorkspaceService {
  private readonly tenants = inject(TenantStore);
  private readonly clientId = signal(readKey(clientKey));
  private readonly companyId = signal(readKey(companyKey));

  readonly client = computed<Client>(() => this.tenants.client(this.clientId())
    ?? this.tenants.clientForCompany(this.companyId() ?? '')
    ?? this.tenants.clients()[0]);
  readonly companies = computed(() => this.client().companies);
  readonly company = computed<Company>(() => this.companies().find(company => company.id === this.companyId()) ?? this.companies()[0]);
  private readonly modules = computed(() => new Set<string>(this.client().modules));

  /** Whether the current client's subscription includes a module. Core HR is always on. */
  entitled(key: ModuleKey | undefined): boolean {
    if (!key) return true;
    return !!moduleByKey(key)?.locked || this.modules().has(key);
  }

  select(company: Company): void {
    this.companyId.set(company.id);
    writeKey(companyKey, company.id);
  }

  /** Switches the workspace to another client (platform support access) and opens one of its companies. */
  openClient(clientId: string, companyId?: string): boolean {
    const client = this.tenants.client(clientId);
    const company = client?.companies.find(item => item.id === companyId) ?? client?.companies[0];
    if (!client || !company) return false;
    this.clientId.set(client.id);
    writeKey(clientKey, client.id);
    this.select(company);
    return true;
  }
}
