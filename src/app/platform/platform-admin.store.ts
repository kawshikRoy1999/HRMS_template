import { Injectable, signal } from '@angular/core';

export interface PlatformAdmin {
  name: string;
  email: string;
  createdOn: string;
}

interface StoredAdmin extends PlatformAdmin { codeHash: string }

const storageKey = 'hr-xpert.platform.v1.admins';

function readAdmins(): StoredAdmin[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    return Array.isArray(saved) ? saved : [];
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
  readonly admins = this.state.asReadonly();

  find(email: string): PlatformAdmin | undefined {
    return this.state().find(admin => admin.email === email);
  }

  async verify(email: string, code: string): Promise<PlatformAdmin | undefined> {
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
