import { AlertComponent } from '../shared/ui/ui-alert';
import { DataTableComponent } from '../shared/ui/ui-data-table';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, Injector, linkedSignal, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TitleCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IconComponent } from '../shared/icon.component';
import { WorkspaceService } from '../shared/workspace.service';
import { SelectFieldComponent, SelectOptionsComponent } from '../shared/ui/ui-fields';
import { ButtonDirective, ControlDirective, DialogDirective, PanelDirective, StatusComponent, PageHeaderDirective } from '../shared/ui/ui-primitives';
import { TabsComponent, UiTab } from '../shared/ui/ui-tabs';
import { EmployeeStore, employeeName } from '../employees/employee.store';
import {
  DataScope, Permission, Role, SecurityPolicy, SettingsStore, WorkspaceUser, approverOptions, dataScopes, permissionModules, permissions,
} from './settings.store';

type TabId = 'users' | 'roles' | 'workflows' | 'security';
const tabIds: readonly TabId[] = ['users', 'roles', 'workflows', 'security'];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Component({
  selector: 'app-settings',
  imports: [AlertComponent, SelectOptionsComponent, PageHeaderDirective, FormsModule, TitleCasePipe, RouterLink, IconComponent, ButtonDirective, ControlDirective, DialogDirective, PanelDirective, StatusComponent, SelectFieldComponent, DataTableComponent, TabsComponent],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly store = inject(SettingsStore);
  private readonly people = inject(EmployeeStore);
  private readonly injector = inject(Injector);
  private readonly confirmDialog = viewChild<ElementRef<HTMLDialogElement>>('confirmDialog');
  private readonly discardDialog = viewChild<ElementRef<HTMLDialogElement>>('discardDialog');
  private readonly tabsComponent = viewChild(TabsComponent);
  protected readonly workspace = inject(WorkspaceService);
  private readonly query = toSignal(this.route.queryParamMap, { requireSync: true });

  protected readonly permissions = permissions;
  protected readonly modules = permissionModules;
  protected readonly scopes = dataScopes;
  protected readonly approvers = approverOptions;
  protected readonly state = this.store.state;
  protected readonly feedback = signal('');
  protected readonly error = signal('');
  protected readonly pendingConfirm = signal<{ kind: 'disable-user'; user: WorkspaceUser } | { kind: 'delete-role'; role: Role } | null>(null);
  protected readonly pendingNav = signal<(() => void) | null>(null);

  protected readonly tab = computed<TabId>(() => {
    const value = this.query().get('tab') as TabId | null;
    return value && tabIds.includes(value) ? value : 'users';
  });
  protected readonly tabs = computed<UiTab[]>(() => {
    const state = this.state();
    return [
      { id: 'users', label: 'Users', icon: 'users', badge: String(state.users.length) },
      { id: 'roles', label: 'Roles and permissions', icon: 'shield', badge: String(state.roles.length) },
      { id: 'workflows', label: 'Approval workflows', icon: 'clipboard-check' },
      { id: 'security', label: 'Login and security', icon: 'lock', badge: String(this.score().value), badgeTone: this.score().value >= 80 ? 'success' : 'warning' },
    ];
  });

  // ---- Users ----
  protected readonly userStats = computed(() => {
    const users = this.state().users;
    const admins = new Set(['super-admin', 'hr-admin']);
    const noTwoStep = users.filter(user => user.status === 'Active' && user.signIn === 'Password only');
    return {
      licensed: this.workspace.subscription().seats,
      used: users.filter(user => user.status !== 'Disabled').length,
      active: users.filter(user => user.status === 'Active').length,
      invited: users.filter(user => user.status === 'Invited').length,
      noTwoStep: noTwoStep.length,
      noTwoStepAdmins: noTwoStep.filter(user => user.roles.some(role => admins.has(role))).length,
    };
  });
  protected readonly adding = signal(false);
  protected readonly draftUser = signal<{ employeeId: string; name: string; email: string; roles: string[]; scope: DataScope }>({ employeeId: '', name: '', email: '', roles: ['employee'], scope: 'Only self' });
  /** The existing user whose employee link, role assignments, or data scope is being changed. */
  protected readonly editingUser = signal<WorkspaceUser | null>(null);
  protected readonly editUserDraft = signal<{ employeeId: string; roles: string[]; scope: DataScope } | null>(null);
  protected readonly employees = computed(() => this.people.list(this.workspace.company().id).map(employee => ({ id: employee.id, label: `${employeeName(employee)} · ${employee.id}`, name: employeeName(employee), email: employee.workEmail })));

  protected roleName(id: string): string {
    return this.state().roles.find(role => role.id === id)?.name ?? id;
  }

  protected initials(name: string): string {
    return name.split(/\s+/).map(part => part.charAt(0)).join('').slice(0, 2).toUpperCase();
  }

  /** Avatars rotate through the soft tones so lists stay easy to scan. */
  protected avatarTone(name: string): string {
    const tones = ['brand', 'info', 'success', 'warning'];
    return tones[[...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % tones.length];
  }

  protected linkEmployee(id: string): void {
    const employee = this.employees().find(item => item.id === id);
    this.draftUser.update(user => ({ ...user, employeeId: id, name: employee?.name ?? user.name, email: employee?.email || user.email }));
  }

  protected toggleDraftRole(id: string, on: boolean): void {
    this.draftUser.update(user => ({ ...user, roles: on ? [...user.roles, id] : user.roles.filter(role => role !== id) }));
  }

  protected saveUser(): void {
    const draft = this.draftUser();
    const email = draft.email.trim().toLowerCase();
    const problem = !draft.name.trim() ? 'Enter the person’s name or link an employee.'
      : !EMAIL.test(email) ? 'Enter a valid work email. It is their sign-in ID.'
      : this.state().users.some(user => user.email.toLowerCase() === email) ? 'This email already has a user.'
      : !draft.roles.length ? 'Pick at least one role.'
      : this.userStats().used >= this.userStats().licensed ? 'All licences are in use. Disable a user or add seats first.'
      : '';
    this.error.set(problem);
    if (problem) return;
    const user: WorkspaceUser = {
      id: crypto.randomUUID(), employeeId: draft.employeeId || undefined, name: draft.name.trim(), email,
      roles: draft.roles, scope: draft.scope, signIn: 'Password only', lastActive: '—', status: 'Invited',
    };
    this.persist(state => ({ ...state, users: [...state.users, user] }), `Invite sent to ${user.name}.`);
    this.adding.set(false);
    this.draftUser.set({ employeeId: '', name: '', email: '', roles: ['employee'], scope: 'Only self' });
  }

  protected requestDisableUser(user: WorkspaceUser): void {
    if (user.roles.includes('super-admin') && this.state().users.filter(item => item.status === 'Active' && item.roles.includes('super-admin')).length <= 1) {
      this.error.set('Keep at least one active Company administrator.');
      return;
    }
    this.pendingConfirm.set({ kind: 'disable-user', user });
    afterNextRender(() => this.confirmDialog()?.nativeElement.showModal(), { injector: this.injector });
  }

  protected setUserStatus(user: WorkspaceUser, status: WorkspaceUser['status']): void {
    if (status === 'Disabled' && user.roles.includes('super-admin') && this.state().users.filter(item => item.status === 'Active' && item.roles.includes('super-admin')).length <= 1) {
      this.error.set('Keep at least one active Company administrator.');
      return;
    }
    this.persist(state => ({ ...state, users: state.users.map(item => item.id === user.id ? { ...item, status } : item) }),
      status === 'Disabled' ? `${user.name} can no longer sign in.` : status === 'Active' ? `${user.name} is active again.` : `Invite resent to ${user.name}.`);
  }

  protected resendAll(): void {
    this.feedback.set(`Invites resent to ${this.userStats().invited} people.`);
  }

  protected editUser(user: WorkspaceUser): void {
    this.error.set('');
    this.editingUser.set(user);
    this.editUserDraft.set({ employeeId: user.employeeId ?? '', roles: [...user.roles], scope: user.scope });
  }

  protected cancelEditUser(): void {
    this.editingUser.set(null);
    this.editUserDraft.set(null);
    this.error.set('');
  }

  protected linkEditEmployee(employeeId: string): void {
    this.editUserDraft.update(draft => draft && { ...draft, employeeId });
  }

  protected toggleEditRole(id: string, on: boolean): void {
    this.editUserDraft.update(draft => draft && {
      ...draft,
      roles: on ? [...new Set([...draft.roles, id])] : draft.roles.filter(role => role !== id),
    });
  }

  protected saveUserAccess(): void {
    const user = this.editingUser();
    const draft = this.editUserDraft();
    if (!user || !draft) return;
    const isOnlyActiveSuperAdmin = user.status === 'Active' && user.roles.includes('super-admin')
      && this.state().users.filter(item => item.status === 'Active' && item.roles.includes('super-admin')).length <= 1;
    const problem = !draft.roles.length ? 'Pick at least one role.'
      : isOnlyActiveSuperAdmin && !draft.roles.includes('super-admin') ? 'Keep at least one active Company administrator.'
      : draft.employeeId && this.state().users.some(item => item.id !== user.id && item.employeeId === draft.employeeId)
        ? 'That employee is already linked to another user.'
        : '';
    this.error.set(problem);
    if (problem) return;
    this.persist(state => ({
      ...state,
      users: state.users.map(item => item.id === user.id
        ? { ...item, employeeId: draft.employeeId || undefined, roles: draft.roles, scope: draft.scope }
        : item),
    }), `${user.name}'s access was updated.`);
    this.editingUser.set(null);
    this.editUserDraft.set(null);
  }

  // ---- Roles ----
  protected readonly roleId = linkedSignal(() => this.state().roles[0]?.id ?? '');
  protected readonly role = computed(() => this.state().roles.find(role => role.id === this.roleId()));
  protected readonly roleDraft = linkedSignal<Role | undefined>(() => this.role() && structuredClone(this.role()!));
  protected readonly roleDirty = computed(() => JSON.stringify(this.roleDraft()) !== JSON.stringify(this.role()));
  protected readonly roleUsers = computed(() => {
    const counts = new Map<string, number>();
    this.state().users.forEach(user => user.roles.forEach(role => counts.set(role, (counts.get(role) ?? 0) + 1)));
    return counts;
  });

  protected granted(module: string, permission: Permission): boolean {
    return !!this.roleDraft()?.grants[module]?.includes(permission);
  }

  protected toggleGrant(module: string, permission: Permission, on: boolean): void {
    this.roleDraft.update(role => {
      if (!role || role.builtIn) return role;
      const current = new Set(role.grants[module] ?? []);
      if (on) { current.add(permission); if (permission !== 'view') current.add('view'); } else { current.delete(permission); if (permission === 'view') current.clear(); }
      return { ...role, grants: { ...role.grants, [module]: permissions.filter(item => current.has(item)) } };
    });
  }

  protected patchRole(changes: Partial<Role>): void {
    this.roleDraft.update(role => role && !role.builtIn ? { ...role, ...changes } : role);
  }

  protected duplicateRole(): void {
    const source = this.role();
    if (!source) return;
    const copy: Role = { ...structuredClone(source), id: crypto.randomUUID(), name: `${source.name} (copy)`, builtIn: false };
    this.persist(state => ({ ...state, roles: [...state.roles, copy] }), `${copy.name} created. Rename it and adjust its permissions.`);
    this.roleId.set(copy.id);
  }

  protected saveRole(): void {
    const draft = this.roleDraft();
    if (!draft || draft.builtIn) return;
    if (!draft.name.trim()) return this.error.set('Enter a role name.');
    if (this.state().roles.some(role => role.id !== draft.id && role.name.toLowerCase() === draft.name.trim().toLowerCase())) return this.error.set('Another role already has this name.');
    this.persist(state => ({ ...state, roles: state.roles.map(role => role.id === draft.id ? { ...draft, name: draft.name.trim() } : role) }), `${draft.name} saved.`);
  }

  protected requestDeleteRole(): void {
    const role = this.role();
    if (!role || role.builtIn) return;
    if (this.roleUsers().get(role.id)) {
      this.error.set(`${role.name} is assigned to ${this.roleUsers().get(role.id)} user(s). Change their roles first.`);
      return;
    }
    this.pendingConfirm.set({ kind: 'delete-role', role });
    afterNextRender(() => this.confirmDialog()?.nativeElement.showModal(), { injector: this.injector });
  }

  protected confirmAction(): void {
    const pending = this.pendingConfirm();
    this.confirmDialog()?.nativeElement.close();
    if (!pending) return;
    if (pending.kind === 'disable-user') this.setUserStatus(pending.user, 'Disabled');
    else this.deleteRole();
  }

  protected deleteRole(): void {
    const role = this.role();
    if (!role || role.builtIn) return;
    if (this.roleUsers().get(role.id)) return this.error.set(`${role.name} is assigned to ${this.roleUsers().get(role.id)} user(s). Change their roles first.`);
    this.persist(state => ({ ...state, roles: state.roles.filter(item => item.id !== role.id) }), `${role.name} deleted.`);
  }

  // ---- Workflows ----
  protected readonly workflowId = linkedSignal(() => this.state().workflows[0]?.id ?? '');
  protected readonly workflow = computed(() => this.state().workflows.find(item => item.id === this.workflowId()));
  protected readonly workflowDraft = linkedSignal(() => this.workflow() && structuredClone(this.workflow()!));
  protected readonly workflowDirty = computed(() => JSON.stringify(this.workflowDraft()) !== JSON.stringify(this.workflow()));

  protected patchStep(index: number, changes: Partial<{ approver: string; escalateAfterHours: number }>): void {
    this.workflowDraft.update(flow => flow && { ...flow, steps: flow.steps.map((step, i) => i === index ? { ...step, ...changes } : step) });
  }

  protected addStep(): void {
    this.workflowDraft.update(flow => flow && flow.steps.length < 5 ? { ...flow, steps: [...flow.steps, { approver: 'HR admin', escalateAfterHours: 48 }] } : flow);
  }

  protected moveStep(index: number, by: number): void {
    this.workflowDraft.update(flow => {
      if (!flow || index + by < 0 || index + by >= flow.steps.length) return flow;
      const steps = [...flow.steps];
      [steps[index], steps[index + by]] = [steps[index + by], steps[index]];
      return { ...flow, steps };
    });
  }

  protected removeStep(index: number): void {
    this.workflowDraft.update(flow => flow && flow.steps.length > 1 ? { ...flow, steps: flow.steps.filter((_, i) => i !== index) } : flow);
  }

  protected saveWorkflow(): void {
    const draft = this.workflowDraft();
    if (!draft) return;
    if (draft.steps.some(step => !(step.escalateAfterHours >= 1 && step.escalateAfterHours <= 240))) return this.error.set('Escalation must be between 1 and 240 hours.');
    this.persist(state => ({ ...state, workflows: state.workflows.map(flow => flow.id === draft.id ? draft : flow) }), `${draft.label} workflow saved.`);
  }

  // ---- Security ----
  protected readonly security = linkedSignal(() => structuredClone(this.state().security));
  protected readonly securityDirty = computed(() => JSON.stringify(this.security()) !== JSON.stringify(this.state().security));
  protected readonly score = computed(() => {
    const policy = this.security();
    const checks: [boolean, number, string][] = [
      [policy.twoStep === 'Everyone', 25, 'Turn on 2-step login for everyone'],
      [policy.twoStep !== 'Nobody', 10, 'Require 2-step login at least for admins'],
      [policy.minLength >= 10, 15, 'Use passwords of 10 characters or more'],
      [policy.lockAfter <= 5, 15, 'Lock accounts after 5 failed attempts or fewer'],
      [policy.officeNetworkAdmins, 15, 'Allow admin sign-in only from the office network'],
      [policy.methods.otp || policy.methods.google || policy.methods.microsoft, 10, 'Offer mobile OTP or single sign-on'],
      [policy.rotateDays > 0 && policy.rotateDays <= 90, 10, 'Ask for a new password at least every 90 days'],
    ];
    return { value: checks.filter(check => check[0]).reduce((sum, check) => sum + check[1], 0), issues: checks.filter(check => !check[0]).map(check => check[2]) };
  });

  protected patchSecurity(changes: Partial<SecurityPolicy>): void {
    this.security.update(policy => ({ ...policy, ...changes }));
  }

  protected toggleMethod(method: keyof SecurityPolicy['methods'], on: boolean): void {
    const methods = { ...this.security().methods, [method]: on };
    if (!Object.values(methods).some(Boolean)) return this.error.set('Keep at least one sign-in method on.');
    this.error.set('');
    this.patchSecurity({ methods });
  }

  protected saveSecurity(): void {
    const policy = this.security();
    if (!(policy.minLength >= 8 && policy.minLength <= 64)) return this.error.set('Minimum password length must be between 8 and 64.');
    if (!(policy.lockAfter >= 3 && policy.lockAfter <= 10)) return this.error.set('Lock after must be between 3 and 10 attempts.');
    this.persist(state => ({ ...state, security: policy }), 'Login and security saved.');
  }

  // ---- Shared ----
  protected readonly hasDirtySection = computed(() =>
    (this.tab() === 'roles' && this.roleDirty())
    || (this.tab() === 'workflows' && this.workflowDirty())
    || (this.tab() === 'security' && this.securityDirty()),
  );

  protected selectRole(id: string): void {
    if (id === this.roleId()) return;
    this.runWithDirtyCheck(this.roleDirty(), () => {
      this.roleId.set(id);
      this.error.set('');
    });
  }

  protected selectWorkflow(id: string): void {
    if (id === this.workflowId()) return;
    this.runWithDirtyCheck(this.workflowDirty(), () => {
      this.workflowId.set(id);
      this.error.set('');
    });
  }

  protected selectTab(id: string): void {
    if (id === this.tab()) return;
    if (this.hasDirtySection()) this.tabsComponent()?.selected.set(this.tab());
    this.runWithDirtyCheck(this.hasDirtySection(), () => {
      this.feedback.set('');
      this.error.set('');
      void this.router.navigate([], { relativeTo: this.route, queryParams: { tab: id === 'users' ? null : id }, replaceUrl: true });
    });
  }

  protected confirmDiscard(): void {
    const action = this.pendingNav();
    this.discardDialog()?.nativeElement.close();
    action?.();
  }

  private runWithDirtyCheck(isDirty: boolean, action: () => void): void {
    if (!isDirty) {
      action();
      return;
    }
    this.pendingNav.set(action);
    afterNextRender(() => this.discardDialog()?.nativeElement.showModal(), { injector: this.injector });
  }

  private persist(change: Parameters<SettingsStore['update']>[0], message: string): void {
    if (!this.store.update(change)) {
      this.error.set('This browser could not save the change. Allow local storage and try again.');
      return;
    }
    this.error.set('');
    this.feedback.set(message);
  }
}
