/**
 * DEMO SIGN-IN ACCOUNTS — front-end template only.
 *
 * In production, sign-in is handled by the backend (hashed passwords, MFA, SSO) and no password ever
 * ships in the browser bundle. These test values exist so the template can be demonstrated.
 *
 * Company users: any client administrator whose status is "Active" (see Super admin → Clients →
 * Administrators) signs in at /login with their work email and the client password below.
 * Platform owners and delegated super admins sign in at /superadmin/login.
 */
export const DEMO_CLIENT_PASSWORD = 'Demo@12345';

export const DEMO_PLATFORM_OWNER = {
  email: 'superadmin@wizhrevolved.example',
  password: 'Admin@12345',
  name: 'Platform administrator',
  role: 'Platform owner',
} as const;

export const DEMO_SUPER_ADMIN = {
  email: 'company.admin@wizhrevolved.example',
  password: 'CompanyDemo@12345',
  name: 'Demo super admin',
  role: 'Super admin',
} as const;

/** Pre-filled by the "Use demo account" button on each sign-in page. */
export const DEMO_CLIENT_EMAIL = 'ananya.sharma@acme.example';
