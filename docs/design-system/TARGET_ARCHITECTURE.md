# Target architecture

Keep standalone feature folders and lazy routes. Put shared Angular presentation in `shared/ui`, data-agnostic utilities beside it in `shared`, and cross-feature configuration and browser storage in `core`. Dependencies flow from feature and shell code to shared UI and core. Shared presentation has no feature imports. Existing feature-facing services keep their interfaces while consumers migrate incrementally.

The CSS entry point exposes primitive, semantic and component tokens. Layout-specific grid decisions stay near their pages. Native select controls are the reference implementation for straightforward single and multiple options. One table component handles typed columns and native table projection. It provides the same scroll region for both modes and supports template cells, pagination and sorting.

`/design-system` is a lazy platform-owner route. The showcase mounts the actual primitives on local fixture data and reads CSS token values at runtime.
