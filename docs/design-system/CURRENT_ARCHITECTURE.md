# Current architecture

`main.ts` bootstraps the workspace shell and routes. The shell owns navigation, context switching, profile actions and notifications. Client, super admin and platform owner guards select access before lazy features load. Feature folders contain their standalone pages, data and state.

`shared/ui` supplies the form, table and overlay primitives. `styles.css` owns the palette, semantic variables and global defaults. `record-output.ts` handles common CSV and print output. Workspace context coordinates the tenant selection. Feature stores own their records, browser keys and form rules. Build scripts already enforce palette placement.
