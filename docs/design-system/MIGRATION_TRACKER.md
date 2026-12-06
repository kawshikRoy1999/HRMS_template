# Migration tracker

Baseline `ba2195e` records the original Angular UI and routes. Existing business behavior is the reference for each migration.

| Area | Status | Verification |
| --- | --- | --- |
| Baseline inventory and build | Complete | Color check and production bundle passed. |
| Tokens and shared controls | Migrated | Shared CSS and feature typography use the foundation scales. Production and development builds passed. |
| Workspace shell and login | Migrated | Existing demo sign-in modes exercised. The owner's new navigation goes to the guarded showcase. |
| Dashboard | Migrated | Attendance disclosure loads its configured table with seven demo rows. |
| Employees and Company Setup | Migrated | Employee list filtering and reactive add-employee select exercised. Company Setup retains its schema-driven form and table composition. |
| Attendance and Leave | Migrated | Shared date format and page header in Attendance. Leave draft displays the expected session default and choices. |
| Operations | Migrated | Shared pagination, summary metrics, dialog heading and feedback presentation. Domain-specific tables and actions use existing table primitives. |
| Settings, client and support | Migrated | String options use the shared renderer. Write contracts are preserved in the support store. These pages compiled with strict templates. |
| Platform consoles | Migrated | Existing overview, company directory, onboarding and administrator pages use the standard page header. Platform Activity uses configured columns and a custom client link. |
| Interactive showcase | Verified | Owner redirect, delegated denial, runtime tokens, copy, filtering, sort, pagination, state previews, date keyboard navigation, dialog dismissal and mock record changes exercised. |
| Architecture enforcement and regression checks | Verified | Token and import checks, five Node tests and both builds passed. |
