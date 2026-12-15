# app

- **MUST** Let owning Pages and Layouts declare native TanStack routes and compose interactions from local Base Nova primitives; reread committed outcomes after interruption.
- **MUST** Cover desktop/mobile navigation, focus and Outlet when changing shared shells. [Placement and verification](README.md)
- **MUST** Follow the [Fork layout baseline](../../docs/development/shadcn.md#全庫版型基準fork) for feature screens; share neutral blocks, lists and Base Nova controls while retaining semantically specialized layouts.

## Atomic operations and workflow composition

- **MUST** Let source Features encapsulate named operations, forms, queries, mutations and source cache; Widgets compose display and wiring; Workflows compose named operations and coordinate steps, partial success, recovery and cache. Follow the [App responsibility matrix](README.md).
- **MUST** Make direct operations independently selectable and executable. Identify their source Operation ID, display outcomes and support reread verification. Use source Features for direct operations; load on expansion and clear stale interaction state on resource changes. Use isolated data and source authorization/version checks.
- **MUST NOT** Use composite pages, merged names, text-only operation labels, navigation-only or API-only capabilities to conceal unwired operations or replace independently executable operations.
- **MUST** Label navigation-only entries as opening pages; label unimplemented and platform/internal protocols separately, excluding them from manual operation coverage.
- **MUST NOT** Duplicate source business policies, server transactions or authorization in the frontend.
- **MUST** Delegate operations that cannot accept partial success to source server transactions.
- **MUST** Verify operation contracts, scope switching, success and rejection, applicable official entry points and browser behavior for Feature changes per the [verification guide](../../docs/development/pnpm.md#驗收入口).
- **MUST** Place code in the smallest responsibility unit that fully owns its semantics and lifecycle: named domain interactions, forms, queries and mutations in source Features; cross-context display in Widgets; cross-context operations in Workflows; generic non-business UI primitives in shadcn. Pages and Layouts retain only their composition and presentation responsibilities.

## Financial presentation

- **MUST** Distinguish budget capacity, commitments, request decisions and confirmed Points movements in labels and read models. Compose the authorized source views without a client-maintained balance or financial authorization rule; do not display an unconfirmed or rejected movement as successful.

## Loading boundaries

- **MUST** Load only runtime code and data required by the active Runtime → Session → Route → Interaction demand. Keep loading boundaries aligned with responsibility and authorization scope; measure the complete activated dependency graph rather than counting chunks.
- **MUST** Verify static dependency closure, production module membership and byte budgets plus representative cold navigation, actual browser requests and scope lifecycle. Tighten budgets only after measured improvement; do not increase them to conceal regressions. [Loading contract](README.md#載入邊界)

## Native routing

- **MUST** Register semantic Page/Layout modules in Vite Virtual File Routes, retaining URLs, Route IDs, parent lifecycles and intent-based splitting. Never manually edit the generated tree or introduce a separate routing layer.
- **MUST** Limit Loader/BeforeLoad to reads or navigation decisions, safe for preload replay. Never grant authority from Path, Search, SSR output or private cache. Only the existing Project and Repository layout loaders may directly call their corresponding named public-container query RPC.
- **MUST NOT** Import another File Route module from App; use native typed navigation and explicit props/slots for Feature, Widget and Workflow composition. Keep RPC and HTTP in the transport layer.
- **MUST** Verify native generation, static dependencies, production build, deep links, reload and applicable identity switching.
