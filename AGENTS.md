# HRMS development

- Build on the installed Angular version. Keep standalone feature routes lazy and preserve existing guards, validation and persisted data contracts.
- Reuse the existing standalone selectors in `src/app/shared/ui`. Shared UI may import generic utilities and core configuration. Keep it independent of business feature folders.
- Keep business forms, workflows and record state in the feature. Use native semantics, Angular form controls and typed configuration before introducing a new presentation abstraction.
- Put literal colours in the primitive palette in `src/styles.css`. Consume semantic or component tokens elsewhere. Keep hover, focus, disabled and validation states readable.
- Keep one public shared UI entry point per purpose for the customer template. Use `appButton` with `iconOnly` for icon actions, `app-status` for badges and `app-data-table` for configured or projected tables.
- Use `app-select-field` with a native Angular Forms select.
- Add or update showcase examples and documentation when a shared API changes. Use sample-only data in the platform-owner showcase.
- Run `npm run check:design`, `npm test`, `npm run check` and `npm run build`. Report existing warnings and include focused browser verification for interaction and layout changes.
