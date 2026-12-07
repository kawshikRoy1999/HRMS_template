/**
 * DEMO SIGN-IN ACCOUNTS — front-end template only.
 *
 * In production, sign-in is handled by the backend (hashed passwords, MFA, SSO) and no password ever
 * ships in the browser bundle. These test values exist so the template can be demonstrated.
 *
 * Company users sign in at /login with the workspace password below. Platform Owners sign in at
 * /platform/login. Customer-account Superadmins sign in separately at /superadmin/login.
 */
export const DEMO_CLIENT_PASSWORD = 'Demo@12345';

export const DEMO_PLATFORM_OWNER = {
  email: 'platform.owner@wizhrevolved.example',
  password: 'Admin@12345',
  name: 'Platform administrator',
  role: 'Platform owner',
} as const;

export const DEMO_SUPER_ADMIN = {
  email: 'superadmin@acme.example',
  password: 'CompanyDemo@12345',
  name: 'Ananya Sharma',
  role: 'Superadmin',
} as const;

/** Pre-filled by the "Use demo account" button on each sign-in page. */
export const DEMO_CLIENT_EMAIL = 'ananya.sharma@acme.example';
