import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { WorkspaceService } from '../shared/workspace.service';
import { AuthService } from './auth.service';

/**
 * Company workspace pages: need a signed-in company user whose organisation and account are active,
 * or a super admin in a support session. The workspace always shows the signed-in user's own client.
 */
export const workspaceGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const workspace = inject(WorkspaceService);
  const router = inject(Router);
  if (auth.adminSession() && workspace.supportAccess()) return true;
  const session = auth.clientSession();
  if (!session?.clientId) return router.createUrlTree(['/login'], { queryParams: state.url && state.url !== '/' && state.url !== '/overview' ? { returnUrl: state.url } : {} });
  const problem = auth.accessProblem(session);
  if (problem) {
    auth.signOut('client');
    return router.createUrlTree(['/login'], { queryParams: { reason: problem } });
  }
  if (workspace.client().id !== session.clientId) workspace.signIn(session.clientId, auth.companyAccess(session));
  else workspace.restrict(auth.companyAccess(session));
  return true;
};

/** Super admin console: needs the separate super admin sign-in. */
export const superAdminGuard: CanActivateFn = (_route, state) => {
  if (inject(AuthService).adminSession()) return true;
  return inject(Router).createUrlTree(['/superadmin/login'], { queryParams: state.url !== '/superadmin' ? { returnUrl: state.url } : {} });
};
