<a id="rich-menu-統一契約與出入口"></a>

# Unified Rich Menu contract and entry points

**Candidate target design v1 · 2026-12-17**. P0 shared validation, single-page compiled artifacts and rendering paths are implemented in the worktree and passed local acceptance. The remainder is a candidate target and does not authorize production publication or activation of business capabilities.

[Current operations, menus and publishing entry points](../../development/integrations/line/README.md#rich-menu) · [Platform responsibilities and release order](../../../src/infrastructure/integrations/line/messaging/rich-menu/README.md) · [Runtime boundaries](../../development/architecture.md#line-整合與執行環境約束)

<a id="目標與非目標"></a>

## Goals and non-goals

Adopt Unified Contract + Shared Core + Multiple Adapters. Web Editor, CLI and CI may retain their own transport entry points but use the same validation, compilation and rendering core for identical valid input. Production release follows one controlled flow. Grid and Native are layout differences, not separate business systems.

Preserve the existing three-page UX, deep links, native LINE collapsing, source use case authorization and published Aliases. A unified entry does not mean introducing a global RPC, forcing home page first, centralizing every operation in one class or exposing server capabilities to browsers. Introduce no new Domain Context, database, global state, service or package without a separate concrete need and acceptance evidence.

<a id="現行路徑與差距"></a>

## Current paths and gaps

| Responsibility           | Current source                                                                                                                                                                                                                                                                                                                  | Remaining convergence                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Draft and preview        | [RichMenuEditor](../../../src/app/features/rich-menu/rich-menu-editor.tsx)                                                                                                                                                                                                                                                      | Grid/Native separately store and validate; preserve layout differences and share contracts                           |
| Definition and hit areas | [grid.ts](../../../src/infrastructure/integrations/line/messaging/rich-menu/grid.ts)                                                                                                                                                                                                                                            | Share tileAction already; layout and Alias scopes remain independent                                                 |
| Web rendering            | [renderPng](../../../src/routes/functions/rich-menu/render-rich-menu-png.functions.ts) → [renderRichMenuPng](../../../src/bootstrap/operations/rich-menu/rich-menu-render.server.ts)                                                                                                                                            | Already share renderRichMenu; preserve input page selection and HTTP response                                        |
| CLI rendering            | [renderGrid / renderNative](../../../scripts/line/rich-menu.ts)                                                                                                                                                                                                                                                                 | Already share renderRichMenu; preserve source selection and file writing                                             |
| Artwork and PNG          | [artwork.ts](../../../src/infrastructure/integrations/line/messaging/rich-menu/artwork.ts), [render.server.ts](../../../src/infrastructure/integrations/line/messaging/rich-menu/render.server.ts)                                                                                                                              | Already share menuArtwork and renderRichMenu                                                                         |
| Publication              | [publishNative](../../../src/infrastructure/integrations/line/messaging/rich-menu/publish-native.server.ts), [publishGrid](../../../src/infrastructure/integrations/line/messaging/rich-menu/publish-grid.server.ts), [manageRichMenu](../../../src/infrastructure/integrations/line/messaging/rich-menu/manage-menu.server.ts) | Normal release converges on safe Native flow; low-level maintenance separately authorized; review Grid compatibility |
| Platform protocol        | [RichMenuProtocol / RichMenuImageProtocol](../../../src/infrastructure/integrations/line/messaging/rich-menu-protocol.ts)                                                                                                                                                                                                       | Reuse types and client; select minimum capability per operation                                                      |

The current official Native source is workspaceMenuPages(); Grid defaults to rich-menu.json. Browser localStorage contains unpublished drafts, not official source. Grid publishGrid currently has tests as external callers; Native is CI's normal release path. Do not delete public contracts solely because a graph shows no calls.

<a id="責任與依賴方向"></a>

## Responsibilities and dependency direction

| Layer                      | Responsibility                                                                          | Limits                                                                                      |
| -------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| App Feature                | Drafts, editing, preview, export and error display                                      | No SDK runtime, Node, font renderer, credentials or Publisher                               |
| Routes/Bootstrap           | RPC validation and wiring, HTTP PNG Response                                            | Preserve operation IDs, transport and authorization; own no layout rules                    |
| LINE Rich Menu shared core | Pure data validation, layout compilation, artwork and hit area contracts                | Browser-safe portions depend only on types/pure functions; no I/O or business writes        |
| Server Renderer            | Generate SVG/PNG from compiled artifacts                                                | Fonts, Satori and Resvg stay server-side; no LINE operations                                |
| CLI/CI                     | Source selection, file I/O, manifest and release authorization                          | Do not reimplement action validation or layout compilation                                  |
| Publisher/LINE Adapter     | Artifact verification, version comparison, remote reconciliation and controlled release | Do not authorize source use cases or read drafts; all production effects remain server-side |
| Business Context           | Source identity, permissions, state, transactions and notifications                     | Rich Menu only provides navigation or native LINE actions; owns no business rules           |

Dependency direction: Web Editor → pure core; Editor PNG RPC → Bootstrap → Server Renderer → pure core; CLI → same pure core and Server Renderer; authorized CI → Publisher → LINE Protocol. Core must not depend back on UI, CLI, Bootstrap or remote clients.

<a id="目標契約"></a>

## Target contract

P0 actual contract is CompiledMenu (definition, panels) in grid.ts. compileGrid and nativeMenus generate single-page results that can be passed directly to renderRichMenu; the latter also retains existing alias. gridMenu remains a compatible definition output. No separate generic Facade, duplicate types or source registry. The full release contract below remains a P1 candidate; extend only for demonstrated consumers and do not require one new file per function.

```ts
type RichMenuSpec =
  | { kind: 'grid'; tiles: readonly Tile[] }
  | { kind: 'native'; pages: readonly Page[]; defaultAlias: string; appUrl: string }

type CompiledMenu = {
  key: string
  definition: messagingApi.RichMenuRequest
  panels: readonly Panel[]
}

type CompiledRichMenu = {
  kind: RichMenuSpec['kind']
  menus: readonly CompiledMenu[]
  defaultKey: string
}

type RenderedMenu = {
  key: string
  definition: messagingApi.RichMenuRequest
  svg: string
  png: Uint8Array
}
```

Tile, Page, Panel and LINE SDK definition retain existing semantics. Panel is not public yet; decide whether to export based on actual consumers. Grid key identifies a single page, not LINE Alias; Native key is Alias. Native appUrl comes from trusted public configuration; never treat a user draft URL as deployment Channel configuration. Browser single-page index belongs to editor/RPC input, not published version. All compiled results derive from explicit input without reading localStorage, environment clock or remote state.

| Capability       | Input → output                                                                                             | Pre/postconditions and failures                                                                                 |
| ---------------- | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| validateRichMenu | unknown → valid specification or named error                                                               | Validate shape, fields, actions and layout rules; no side effects; errors identify page/cell and reason         |
| compileRichMenu  | Valid specification → CompiledRichMenu                                                                     | Do not mutate input; definition and panels share source; reject invalid specifications                          |
| renderRichMenu   | CompiledMenu → RenderedMenu                                                                                | Generate PNG/SVG from same definition/panels; reject font or size failures explicitly without success artifacts |
| export           | Compiled or rendered artifact → JSON/SVG/PNG                                                               | Distinguish source JSON and LINE definition; single-page export is not a full release                           |
| publishRichMenu  | Reviewed complete Native release, target Channel and restricted client → confirmed result or failure state | Verify all artifacts first; reject unreviewed drafts or manifests missing images                                |

Retain isGrid and isNativeDraft as structural type guards if useful, but shape validity is not semantic validity. Existing renderPng RPC Tile[]/NativeDraft input may be normalized by an adapter, retaining image/png and private, no-store responses; naming changes need not break consumers.

<a id="驗證與版型"></a>

## Validation and layout

Use existing Grid rules as candidate shared action validation baseline: nonempty title after trimming, max 20; icon must meet renderable content rules (currently nonempty, max 24 for Grid); color is six-digit hexadecimal; nonempty value after trimming; message max 300; uri max 1000 and parseable HTTPS; alias conforms to isValidMenuAlias. Retain LINE SDK remote validation as final check, not replacing platform requirements with local rules. Preserve existing JS length counting semantics initially; verify LINE contract and compatibility before switching to Unicode code points or platform-specific counting.

Separate product-editable/publishable configurations from lower-level layout capabilities: Native editor requires two-character Chinese labels and three fixed pages with six cells; nativeMenus supports 1–3 pages and up to 12 cells each. Convergence must not broaden official publication scope. System-generated tabs may lack icons; selected tabs have no switch action. Grid can reference a well-formed Alias not published with this artifact, while a complete Native release must be closed within the manifest. Do not collapse these differences.

| Layout | Target retained contract                                                                                                                                                                                      |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Grid   | Six cells, 3 columns × 2 rows, 2500 × 1686, integer boundaries                                                                                                                                                |
| Native | Official three pages with six cells each, 2500 × 1686; tabs 320, two rows 523 each, footer 320; tab switches use existing Aliases and footer opens MINI App                                                   |
| Shared | Every action hit area matches artwork panel, has positive size, stays in bounds and does not overlap. Visible noninteractive areas need not define actions; do not invent business actions to fill the screen |

PNG artifacts must meet existing PNG signature, defined dimensions and 1 MiB cap. Decide during implementation whether full PNG decoding/additional IHDR validation is needed based on risk and cost. Fingerprint uses SHA-256 of current definition JSON and PNG bytes, retaining workspace-native- prefix and existing version identity. Changes to serialization order require checking whether redelivery unexpectedly recreates menus. Identical inputs should yield identical results with fixed renderer, font and environment versions; PNG bytes are not guaranteed identical across tool versions.

<a id="使用者導航與業務出口"></a>

## User navigation and business entry points

Reuse the [three native menu pages](../../development/integrations/line/README.md#三頁原生選單) as the sole source for 18-cell order, destination paths and unavailable states; no duplicate route list here. Official Native retains workspace-menu-main, workspace-menu-daily and workspace-menu-requests, default daily, selected: true. Eighteen named URIs; daily, leave, attendance correction and approval reuse quick Human pages and existing source commands. Booking reuses Repository.Actions one-time to-do scheduling; no earlier than specified time, scanned by existing daily UTC 03:00 schedule. Quick check-in/check-out 1:1 result notifications use existing reliable delivery; production Channel requires separate acceptance.

Target navigation distinguishes internal destinations, LINE message and LINE richmenuswitch. Internal business destinations compose existing miniAppUrl() and registered routes; external URLs must not masquerade as internal business operations. If typed destination IDs are introduced later, prefer existing Router types or named public contracts without a parallel routing authority. General Editor valid HTTPS links and official business routes remain distinct semantics.

Open MINI App → initialize/verify identity → Router resolves legal destination → source authorization/eligibility → explicit user confirmation → existing Application Operation → confirmed result. Login, reload, back navigation, load, preview and unavailable messages must trigger no business writes. Rejection, cancellation or unknown state must not appear successful. Check-in/out results and notifications remain governed by [existing quick entry specification](../../development/integrations/line/README.md#rich-menu-participation-entry) and source Context; no new callback, Webhook or permission mechanism here.

<a id="發布契約與失敗模型"></a>

## Publication contract and failure model

Production release unit includes versioned source, artifacts accepted at the same SHA, defaultAlias and complete Alias list; reuse [Production Rich Menu Workflow](../../../.github/workflows/rich-menu.yml) and existing release input classification. Web export creates only drafts or files, not automatic publication. CI acceptance has no production-write credentials. Official native source reconciles automatically via existing workflow after same-SHA acceptance and successful Web deployment, retaining last successful release baseline. Normal publication retains target Channel check, authorization and serialization. Low-level create/upload/activate is only explicitly authorized maintenance/recovery, not an alternative normal release.

| Phase     | Success criteria                                                                                                                                                                            | Failure/redelivery                                                                                                                        |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Preflight | Unique manifest Aliases, existing default, closed switch targets, all valid PNGs and definitions, remote validation passes                                                                  | No create, upload or switch                                                                                                               |
| Prepare   | Read current Aliases, reuse IDs with identical versions; create and upload remainder                                                                                                        | Do not write Aliases until all ready; orphan artifacts may exist, no claim of publication                                                 |
| Reconcile | After all images ready, update changed Aliases and reread each for match                                                                                                                    | Some Alias writes may take effect; no cross-LINE-API atomicity guarantee. Do not switch default; reread current state before retry        |
| Activate  | Set default as needed; reread default and all Aliases                                                                                                                                       | Unconfirmed means incomplete/pending reconciliation; do not claim success or clean up early                                               |
| Cleanup   | Confirm new versions all exist in remote menu list first; clean only versions owned by same Publisher, not referenced by current default or any Alias, and confirmed safe; reread afterward | Never delete unknown ownership or referenced menus; disclose cleanup failures without blindly recreating or redelivering business effects |

Successful replay of the same fully confirmed version should reuse IDs and avoid repeated creation, upload and unchanged switches. Partial remote failures may require recreating artifacts without attached Aliases; current replayability does not imply exactly-once for every remote call. Whether this Publisher cleans directly user-linked menus and how to prove absence of other references remain open maintenance policies. Do not expand unproven safe cleanup paths. Production Channel state, mobile switching and deep links require separate acceptance.

<a id="候選-oracle-laws-與驗收"></a>

## Potential Oracle laws and acceptance

Follow [Oracles exploration and isolation rules](../../development/workflow/codex.md#tanstack-oracles) and probe actual functions first. The following are potential laws requiring approval, not passed guarantees. Oracle model independently calculates expectations and driver invokes real public functions. Retain constructed histories, shrinkable random inputs, seed, calibration and applicable gap check together. Official regression uses existing Node/Playwright entry points without arbitrarily adding project dependencies for exploration.

| ID    | Potential law (all valid scopes and inputs)                                                         | Evidence/cases                                                                                      |
| ----- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| RM-01 | Shared message, URI and field rules do not differ by layout; layout-specific limits remain separate | Empty, whitespace, 300/301, 1000/1001, HTTP/HTTPS, colors, labels, Alias                            |
| RM-02 | Deterministic compilation without source mutation; artwork and definition hit areas share source    | Repeat compilation, integer boundaries, mutual exclusion, three pages, selected tab                 |
| RM-03 | Same compiled page and render config yield same semantics and image via CLI and RPC                 | JSON equivalence, PNG dimensions/bytes, SVG, Chinese fonts, 1 MiB, errors                           |
| RM-04 | Native release Alias set is closed and default exists                                               | Duplicate/missing/invalid Alias, unknown target; zero mutation effects                              |
| RM-05 | Switch default only after all images ready and Alias readback confirmed                             | Fault injection, event order, partial Alias update, readback error                                  |
| RM-06 | Replay of same confirmed version adds no remote resources; prepare new version only if different    | Same version, PNG or definition change, reread after partial failure                                |
| RM-07 | No cleanup on unconfirmed default/Alias; cleanup protects references and ownership                  | Other Alias, unknown prefix, readback mismatch, deletion failure                                    |
| RM-08 | Preview/export does not publish; navigation itself commits no business write                        | UI/RPC/CLI boundaries, unavailable message, unauthenticated, cancellation, reopen, source rejection |
| RM-09 | Published Aliases, deep links and business capabilities remain unchanged during pure convergence    | Current three-page fixture, source routes and journeys; breaking changes require separate decision  |

Existing [publication tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/rich-menu-publish.test.ts), [release input classification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/contract/rich-menu-release-inputs.test.mjs) and [render/browser comparison (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/rich-menu-render/render.spec.ts) provide partial evidence. Prefer extending their responsibilities rather than duplicating tests. Remote state requires isolated LINE Simulator or injected fake client; real Channel and devices require separate authorization.

<a id="已知差距與證據狀態"></a>

### Known gaps and evidence status

- RM-01: formerly gridMenu rejected blank or 301-character message while nativeMenus accepted. P0 converged via shared tileAction. isNativeDraft still checks structure only; layout compilation checks full action semantics.
- Native rejects unknown Alias and Grid accepts well-formed Alias by design due to distinct scopes, not a defect to eliminate.
- Web and CLI formerly assembled artwork and rendering parameters separately. P0 converged on renderRichMenu; internal renderArtwork is no longer a public output.
- Management command can activate directly; publishGrid is not called by normal CI. Inventory compatibility needs and authorization scopes; convergence does not justify direct deletion.

Exploration baseline: designated Box worktree work, initial exploration HEAD a76261e and documentation HEAD ef006a5; no difference in related Rich Menu paths. Existing Graphify CLI snapshot of 10,882 nodes served as a lead; TypeScript Native 7.1.1-rc AST verified against actual sources; LSP initialized but References received no response. Existing Node publication/contract tests passed 7/7. Isolated TanStack Oracles 0.0.7 exploration for candidate RM-01 gave 11 pass, 5 fail (counts include random, constructed and calibration tests, not five independent defects). Isolated oracle file was /workspace/home/rich-menu-oracle.wgIH8D/rich-menu.oracle.test.ts in Box; not versioned source or CI pass evidence. Reproduce using public functions and cases in this section.

<a id="p0-工作樹驗收ef006a5-基準2026-12-17"></a>

### P0 worktree acceptance (ef006a5 baseline, 2026-12-17)

- TypeScript Native AST confirmed shared single-page contract; LSP References found three renderRichMenu callers (one Web RPC, two CLI). Graphify located original paths using existing snapshot, not as post-change evidence.
- TanStack Oracles RM-01 message exploration converged from 11 pass/5 fail to 16/16 pass; isolated copy rerun passed. Mutation gap check with seed 42, contexts 1, sample 10: 2 killed, 7 gaps, 1 unowned. Partial sampling does not prove all laws. Remaining areas include invalid fields, URI, empty-page fallback, hit-area coordinates, selected and NativeDraft.
- pnpm verify:rich-menu: Node 8/8 and Playwright 4/4 passed. pnpm typecheck, pnpm check:architecture (including contract checks), pnpm build and pnpm check:bundle passed.
- Against ef006a5 in the same environment, Grid and three-page Native JSON, SVG and PNG outputs had all 12 SHA-256 hashes identical. Compatibility evidence for existing official configurations, not proof for every input.
- P0 adopted existing Grid body action constraints (including nonempty icon, trim, JS length and HTTPS), preserving empty icon for Native system tabs and closed Alias scope. No change to official sources, navigation, release protocol or authorization; no LINE publication calls.

<a id="遷移次序與完成門檻"></a>

## Migration order and completion gates

| Phase | Minimum change                                                                                                 | Acceptance/exit criteria                                                                                                         |
| ----- | -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| P0-A  | Fix candidate RM-01 rules first, then extract shared Tile Action validation; preserve Grid/Native differences  | Reproduce in Oracle before fixing; identical inputs agree; existing layout and actions unchanged                                 |
| P0-B  | Share single-page rendering/compiled artifacts between Web RPC and CLI; retain transport and file adapters     | RM-02/03; existing JSON/PNG/SVG formats, fonts, RPC headers and CLI paths unchanged                                              |
| P1-A  | Establish discriminated union contract and shared artifact validation/fingerprint based on actual consumers    | No parallel source; adapters maintain old draft/public input compatibility; test new and historical version replay               |
| P1-B  | Concentrate normal release in existing safe Native Publisher; inventory management commands and Grid publisher | RM-04–07; unchanged release classification; low-level operations do not bypass normal release; no unauthorized production writes |
| P2    | Converge navigation contract based on actual need, evaluate retirement of mechanisms without consumers         | RM-08/09; proven consumers and compatibility; do not activate undeployed business capabilities or increase steps                 |

Select [available checks](../../development/workflow/pnpm.md#驗收入口) per phase. Verify rendering, tap targets, source authorization, transactions and end-to-end behavior. Record unavailable acceptance checks. Publication remains blocked pending replacement checks. Verify Graphify findings against source and public behavior. Device testing across environments, deployment and publication require separate authorization.

<a id="尚待決策"></a>

## Pending decisions

1. P0 uses existing Grid body action validation; separately approve product contract if relaxing two-character Native editor labels, empty icons or other custom content.
2. Identify actual maintenance consumers of Grid publication and low-level management commands. Retain before compatibility evidence exists and do not broaden scope.
3. Confirm remote user-linked menu retention policy and reconciliation/recovery ownership for partial failures.
4. Approve whether typed navigation IDs are needed; keep current design if existing Router and destination contracts suffice.
