import { Injectable, computed, signal } from '@angular/core';
import { DEMO_SUPER_ADMIN } from '../auth/demo-accounts';

export interface PlatformAdmin {
  name: string;
  email: string;
  createdOn: string;
}

interface StoredAdmin extends PlatformAdmin { codeHash: string }

const storageKey = 'hr-xpert.platform.v1.admins';
const demoAdmin: PlatformAdmin = { name: DEMO_SUPER_ADMIN.name, email: DEMO_SUPER_ADMIN.email, createdOn: '' };

function readAdmins(): StoredAdmin[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    return Array.isArray(saved) ? saved.filter((admin): admin is StoredAdmin => admin && typeof admin.name === 'string'
      && typeof admin.email === 'string' && typeof admin.createdOn === 'string' && typeof admin.codeHash === 'string') : [];
  } catch {
    return [];
  }
}

async function hash(code: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}

@Injectable({ providedIn: 'root' })
export class PlatformAdminStore {
  private readonly state = signal(readAdmins());
  readonly admins = computed<PlatformAdmin[]>(() => [demoAdmin, ...this.state().filter(admin => admin.email !== demoAdmin.email)]);

  find(email: string): PlatformAdmin | undefined {
    return this.admins().find(admin => admin.email === email);
  }

  async verify(email: string, code: string): Promise<PlatformAdmin | undefined> {
    if (email === demoAdmin.email) return code === DEMO_SUPER_ADMIN.password ? demoAdmin : undefined;
    const admin = this.state().find(item => item.email === email);
    return admin && admin.codeHash === await hash(code) ? admin : undefined;
  }

  async add(name: string, email: string): Promise<string | undefined> {
    const code = crypto.randomUUID();
    const codeHash = await hash(code);
    if (this.find(email)) return undefined;
    const next = [...this.state(), { name, email, codeHash, createdOn: new Date().toISOString() }];
    localStorage.setItem(storageKey, JSON.stringify(next));
    this.state.set(next);
    return code;
  }
}
