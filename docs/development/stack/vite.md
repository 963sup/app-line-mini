# Vite

Vite handles the development server, HMR, and builds. Check the lockfile for the actual versions of Vite, Rolldown, and the React, Tailwind CSS, and TanStack Start plugins, then inspect the stage each tool handles. The Router plugin converts route files into a route tree. Vite and Rolldown produce the application output.

<a id="開發"></a>

## Development

- Run `pnpm dev:vite` locally or `pnpm dev:vite --real` on a physical device. See [LINE development](../integrations/line/README.md) for environment setup. Enable TanStack Devtools with `TANSTACK_DEVTOOLS=1 pnpm dev:vite`.
- The HTTPS entry point for physical device development reads the default file denylist from the installed Vite version and adds local test data and temporary Firebase exports to `server.fs.deny`.
- For routing or environment issues, check the mode selected by the startup command first, then inspect environment sources and plugin conditions in `vite.config.ts`. For route generation issues, check `src/app/pages/`, `src/app/layouts/` (pages and parent layouts), `src/routes/api/` (HTTP), and the Virtual File Routes mounts in `vite.config.ts`. Let the framework update `src/routeTree.gen.ts`.

<a id="建置與驗收"></a>

## Builds and verification

When a local SPA exceeds its size budget, first distinguish between a single chunk and the full set of dependencies loaded by an entry point.

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Build["pnpm build succeeds"] --> Budget["Measure bundle budgets"]
    Budget -->|Single chunk over budget| Chunk["Check raw byte size and output manifest"]
    Budget -->|Entry gzip size over budget| Entry["Check device, sign-in state, and expanded sections"]
    Entry --> Imports["Check manifest, static dependencies, and loading-membership.json"]
    Chunk --> Code["Review route splitting and dynamic imports"]
    Imports --> Code
    Code -->|Rebuild after changes| Build
```

- Preview binds to IPv4 loopback (127.0.0.1) by default so that the IPv4/IPv6 resolution order for localhost does not affect TanStack Start prerendering or Vite preview. This keeps the service private and leaves physical device development settings unchanged.
- In local SPA mode, run `pnpm build` to build the application and `pnpm exec vite preview` to verify static assets and deep links. To verify the production server build, follow [Nitro and Vercel](#nitro-與-vercel) below.
- After changing entry points or dependencies, inspect output and measure budgets after building. The build plugin checks output boundaries for mocks, development panels, and designated server packages, including Firebase Admin, Google identity federation, Vercel OIDC, and the native Rich Menu renderer. The retired bundle script checked each chunk’s raw byte size, separate gzip budgets for static JavaScript on the SPA shell, guest home page, and signed-in home page, and lazy loading of identity SDK entry points. It also checked actual module membership using the build artifact `.vite/loading-membership.json` so regrouping packages cannot bypass entry limits. Verify the full set of dependencies automatically loaded on the signed-in home page separately for mobile, the desktop sidebar, and project expansion states. The archived suite defines the previous limits, excluded modules, and entry points. See the [bundle checks (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/client-bundle.ts).
- Keep separate on-demand entry points for the project table and team settings. The account page also uses `TeamVisibility` directly. Export it separately from `TeamSettings` so a static import cannot pull the entire settings form into the account entry point. Verify both the presence of dynamic references and the absence of static references.
- Follow the [App loading boundaries](../../../src/app/README.md#載入邊界) to measure static entries separately from modules actually started by users. The account directory and permission listeners start with the session. Count the account switcher in the desktop sidebar. On mobile, load it only when the drawer opens. Guest deep links to Browse, Explore, Search, and both Profile types include Firebase Auth startup and exclude the LIFF SDK and signed-in pages. Gzip estimates for transitive dependencies exclude CSS, network caching, and device execution time. Update verification coverage whenever adding an automatically loaded entry point.
- With the drawer closed, mobile Profile counts only the selected tab and features that start automatically. The current user retains a live collection of achievements. Other accounts’ Profiles do not load the current user’s editing UI or TanStack DB. Repository Rows use StarToggle and can share the starring module.
- Use Rolldown’s native automatic splitting. Avoid forcing TanStack DB packages into one group, which could cause a shared Firestore chunk to load DB prematurely through build dependencies. Access listeners on the signed-in mobile home page should leave TanStack DB unloaded. Start project content on expansion or when its detail route opens. Verify that both the initial view and subsequent pages load data and functionality when needed.

[Vite configuration](../../../vite.config.ts) · [App guide](../../../src/app/README.md) · [Vite 8.4.1](https://github.com/vitejs/vite/tree/v8.4.1) · [Rolldown 1.3.4 code splitting](https://github.com/rolldown/rolldown/blob/v1.3.4/docs/in-depth/manual-code-splitting.md)

<a id="nitro-與-vercel"></a>

## Nitro and Vercel

Nitro 3 RC integrates through `nitro/vite`. Builds with `VERCEL=1` enable the vercel preset and font dependency tracing and disable Start SPA mode. Reproduce `VERCEL=1 pnpm build` from the root using `vercel.json`. Check routes and dependencies in `.vercel/output` and inspect the packaging logs. For production changes, also verify deep links, Server Functions, HTTP routes, scheduled execution logs, and required native dependencies and fonts on the authorized target deployment. A local build alone cannot establish production behavior. Maintain schedule paths and UTC times in `vercel.json` and handling logic in the corresponding Server Route.

[Deployment configuration](../../../vercel.json) · [Package lockfile](../../../pnpm-lock.yaml) · [Nitro RC release commit](https://github.com/nitrojs/nitro/tree/c7cf4fe9cc3b0f5a05ca4e48d0ad6d533b03e939) · [Vercel project configuration](https://vercel.com/docs/project-configuration)
