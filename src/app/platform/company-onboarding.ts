import { MasterCatalog, masterCatalogs } from '../masters/master-schema';
import { MasterRecord, MasterStore } from '../masters/master-store';
import { Client, ClientAdmin, ClientCompany } from './tenant.store';

export const companyCatalog: MasterCatalog = masterCatalogs.find(catalog => catalog.table === 'Company')!;

/** The client's Company information record for this company (matched on the company code). */
export function companyInfo(store: MasterStore, company: ClientCompany): MasterRecord | undefined {
  return store.records(company, companyCatalog).find(record => String(record.values['CompanyCode'] ?? '').toUpperCase() === company.code);
}

/** Administrators given access to this company specifically (all-company administrators are client-level). */
export function companyAdmins(client: Client, companyId: string): ClientAdmin[] {
  return client.admins.filter(admin => admin.role !== 'Client owner' && admin.companyIds?.includes(companyId));
}

export interface OnboardingStatus { info: boolean; invited: boolean; active: boolean; done: number }

export function onboardingStatus(store: MasterStore, client: Client, company: ClientCompany): OnboardingStatus {
  const record = companyInfo(store, company);
  const info = !!record && companyCatalog.fields.every(field => !field.required || !!record.values[field.key]);
  const admins = companyAdmins(client, company.id).filter(admin => admin.status !== 'Disabled');
  const invited = admins.length > 0;
  const active = admins.some(admin => admin.status === 'Active');
  return { info, invited, active, done: [info, invited, active].filter(Boolean).length };
}
