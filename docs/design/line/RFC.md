<a id="target"></a>
<a id="rich-menu-統一契約與出入口"></a>

# RFC · 圖文選單統一契約（提案）

以下為統一契約提案。正式選單已有 Git 版本化來源、編譯與渲染。原 MINI App 編輯器、草稿與 Web PNG RPC 已退役；無須維護平行 Grid 或 Web 輸入契約。其餘項目仍須依證據驗收，候選 Oracle 不計入已通過項目。發布另行授權。

[Current operations, menus and publishing entry points](../../development/integrations/line/README.md#rich-menu) · [Platform responsibilities and release order](../../../src/infrastructure/integrations/line/messaging/rich-menu/README.md) · [Runtime boundaries](../../development/architecture.md#line-整合與執行環境約束)

<a id="目標與非目標"></a>

## Goals and non-goals

Use the versioned native definition with one validation, compilation and rendering core for CLI and CI. Production release follows one explicitly authorized flow. Do not expose a second MINI App menu editor or draft contract.

Preserve the existing three-page UX, deep links, native LINE collapsing, source use case authorization and published Aliases. A unified entry does not mean introducing a global RPC, forcing home page first, centralizing every operation in one class or exposing server capabilities to browsers. Introduce no new Domain Context, database, global state, service or package without a separate concrete need and acceptance evidence.

<a id="現行路徑與差距"></a>

## Current paths and gaps

| Responsibility           | Current source                                                                                                                                                                                                                   | Remaining convergence                                                           |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Definition and hit areas | [grid.ts](../../../src/infrastructure/integrations/line/messaging/rich-menu/line-grid.protocol.ts)                                                                                                                               | Validate source actions and closed native Alias scope                           |
| CLI rendering            | [renderDefaultPage / renderNative](../../../scripts/line/line-rich-menu.tool.ts)                                                                                                                                                 | Already share renderRichMenu; preserve source selection and file writing        |
| Artwork and PNG          | [artwork.ts](../../../src/infrastructure/integrations/line/messaging/rich-menu/line-artwork.protocol.ts), [render.server.ts](../../../src/infrastructure/integrations/line/messaging/rich-menu/line-render.server.ts)            | Already share menuArtwork and renderRichMenu                                    |
| Publication              | [publishNative](../../../src/infrastructure/integrations/line/messaging/rich-menu/line-publish-native.server.ts), [manageRichMenu](../../../src/infrastructure/integrations/line/messaging/rich-menu/line-manage-menu.server.ts) | Native release is separately authorized; low-level maintenance remains separate |
| Platform protocol        | [RichMenuProtocol / RichMenuImageProtocol](../../../src/infrastructure/integrations/line/messaging/line-rich-menu-protocol.protocol.ts)                                                                                          | Reuse types and client; select minimum capability per operation                 |

Both CLI renders derive from workspaceMenuPages(). The former editor and legacy Grid drafts are not accepted. Artifact validation compares definitions and PNG bytes to the versioned native source.

<a id="責任與依賴方向"></a>

## Responsibilities and dependency direction

| Layer                      | Responsibility                                                                          | Limits                                                                                      |
| -------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| LINE Rich Menu shared core | Pure data validation, layout compilation, artwork and hit area contracts                | Pure functions only; no I/O or business writes                                              |
| Server Renderer            | Generate SVG/PNG from compiled artifacts                                                | Fonts, Satori and Resvg stay server-side; no LINE operations                                |
| CLI/CI                     | Source selection, file I/O, manifest and release authorization                          | Do not reimplement action validation or layout compilation                                  |
| Publisher/LINE Adapter     | Artifact verification, version comparison, remote reconciliation and controlled release | Do not authorize source use cases or read drafts; all production effects remain server-side |
| Business Context           | Source identity, permissions, state, transactions and notifications                     | Rich Menu only provides navigation or native LINE actions; owns no business rules           |

Dependency direction: CLI → native compiler and renderer; renderer → compiled definition and artwork; authorized CI → Publisher → LINE Protocol. No App Feature, Page or RPC participates in menu editing, rendering or publication. Native menu actions open existing source-owned capabilities.

<a id="目標契約"></a>

## Target contract

The actual contract is the [native compiler](../../../src/infrastructure/integrations/line/messaging/rich-menu/line-grid.protocol.ts), whose compiled results pair a LINE definition with visual panels and whose stable Alias is retained by the CLI. No separate generic Facade, alternate source registry, browser-draft type or discriminated Grid/Native input is needed without a demonstrated consumer.

| Capability                 | Input → output                                                                           | Preconditions and failures                                                             |
| -------------------------- | ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| nativeMenus                | Versioned source and public MINI App URL → compiled pages                                | Validate actions, aliases and geometry; no remote effects                              |
| renderRichMenu             | Compiled page → definition, SVG and PNG                                                  | Render from the same panels; reject font or size failures                              |
| CLI render / render-native | Versioned source → local artifacts                                                       | Default-page export is not a complete release; full export includes its Alias manifest |
| publish-native             | Reviewed complete versioned release and authorized Channel → confirmed result or failure | Compare all artifacts to source first and preserve the existing release workflow       |

Compiled definitions are derived without browser drafts or remote state. Retain existing source validation and exact alias/URI semantics. The actual release sequence is specified in the [owning guide](../../../src/infrastructure/integrations/line/messaging/rich-menu/README.md).

<a id="驗證與版型"></a>

## Validation and layout

Use the existing native action validation baseline: nonempty title after trimming, max 20; icon must meet renderable content rules (currently nonempty, max 24); color is six-digit hexadecimal; nonempty value after trimming; message max 300; uri max 1000 and parseable HTTPS; alias conforms to isValidMenuAlias. Retain LINE SDK remote validation as final check, not replacing platform requirements with local rules. Preserve existing JS length counting semantics initially; verify LINE contract and compatibility before switching to Unicode code points or platform-specific counting.

The official layout is three pages with six cells each, 2500 × 1686, tabs 320, two rows 523 each, and footer 320. System-generated tabs may lack icons; selected tabs have no switch action. Each hit area matches its artwork panel, has positive size, stays in bounds and does not overlap. Visible noninteractive areas need not define actions. Do not broaden the published source scope or introduce business writes through navigation.

PNG artifacts must meet existing PNG signature, defined dimensions and 1 MiB cap. Decide during implementation whether full PNG decoding/additional IHDR validation is needed based on risk and cost. Fingerprint uses SHA-256 of current definition JSON and PNG bytes, retaining workspace-native- prefix and existing version identity. Changes to serialization order require checking whether redelivery unexpectedly recreates menus. Identical inputs should yield identical results with fixed renderer, font and environment versions; PNG bytes are not guaranteed identical across tool versions.

<a id="使用者導航與業務出口"></a>

## User navigation and business entry points

Reuse the [three native menu pages](../../development/integrations/line/README.md#三頁原生選單) as the sole source for 18-cell order, destination paths and unavailable states; no duplicate route list here. Official Native retains workspace-menu-main, workspace-menu-daily and workspace-menu-requests, default daily, selected: true. Eighteen named URIs; daily, leave, attendance correction and approval reuse quick Human pages and existing source commands. Booking reuses Repository.Actions one-time to-do scheduling; no earlier than specified time, scanned by existing daily UTC 03:00 schedule. Quick check-in/check-out 1:1 result notifications use existing reliable delivery; production Channel requires separate acceptance.

Target navigation distinguishes internal destinations, LINE message and LINE richmenuswitch. Internal business destinations compose existing miniAppUrl() and registered routes; external URLs must not masquerade as internal business operations. If typed destination IDs are introduced later, prefer existing Router types or named public contracts without a parallel routing authority. Versioned HTTPS links and official business routes must preserve their distinct semantics.

Open MINI App → initialize/verify identity → Router resolves legal destination → source authorization/eligibility → explicit user confirmation → existing Application Operation → confirmed result. Login, reload, back navigation, load, preview and unavailable messages must trigger no business writes. Rejection, cancellation or unknown state must not appear successful. Check-in/out results and notifications remain governed by [existing quick entry specification](../../development/integrations/line/README.md#rich-menu-participation-entry) and source Context; no new callback, Webhook or permission mechanism here.

<a id="發布契約與失敗模型"></a>

## Publication contract and failure model

Production release unit includes versioned source, artifacts accepted at the same SHA, defaultAlias and complete Alias list; reuse [Production Rich Menu Workflow](../../../.github/workflows/rich-menu.yml) and existing release input classification. Local CLI export creates artifacts, not publication. Push CI only verifies them. Actual production publication requires explicit workflow dispatch with publish authorization, same-SHA acceptance, and successful Web deployment; the last successful publication remains the baseline. Normal publication retains target Channel check, authorization and serialization. The table below describes candidate reconciliation improvements, not the currently adopted clear-and-rebuild sequence; use the owning guide for actual production behavior. Low-level create/upload/activate is only explicitly authorized maintenance/recovery, not an alternative normal release.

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

| ID    | Potential law (all valid scopes and inputs)                                                      | Evidence/cases                                                                                     |
| ----- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| RM-01 | Native actions preserve approved message, URI and field rules                                    | Empty, whitespace, 300/301, 1000/1001, HTTP/HTTPS, colors, labels, Alias                           |
| RM-02 | Deterministic compilation without source mutation; artwork and definition hit areas share source | Repeat compilation, integer boundaries, mutual exclusion, three pages, selected tab                |
| RM-03 | Same versioned source and render config yield deterministic CLI artifacts                        | JSON equivalence, PNG dimensions/bytes, SVG, Chinese fonts, 1 MiB, errors                          |
| RM-04 | Native release Alias set is closed and default exists                                            | Duplicate/missing/invalid Alias, unknown target; zero mutation effects                             |
| RM-05 | Switch default only after all images ready and Alias readback confirmed                          | Fault injection, event order, partial Alias update, readback error                                 |
| RM-06 | Replay of same confirmed version adds no remote resources; prepare new version only if different | Same version, PNG or definition change, reread after partial failure                               |
| RM-07 | No cleanup on unconfirmed default/Alias; cleanup protects references and ownership               | Other Alias, unknown prefix, readback mismatch, deletion failure                                   |
| RM-08 | Local rendering does not publish; navigation itself commits no business write                    | CLI/CI boundaries, unavailable message, unauthenticated, cancellation, reopen, source rejection    |
| RM-09 | Published Aliases, deep links and business capabilities remain unchanged during pure convergence | Current three-page fixture, source routes and journeys; breaking changes require separate decision |

Existing publication tests, release input classification and native artifact comparison provide partial evidence. Prefer extending their responsibilities rather than duplicating tests. Remote state requires isolated LINE Simulator or injected fake client; real Channel and devices require separate authorization.

<a id="已知差距與證據狀態"></a>

### Known gaps and evidence status

- RM-01/02/03: the versioned native compiler validates tileAction and compiles shared visual panels and action hit areas; the browser editor, Web RPC and legacy Grid compiler have retired. Compare real native artifacts before and after structural change.
- Low-level management is separately authorized. Only the existing publishNative flow handles the standard release.
- The candidate reconciliation improvements remain proposals and do not change the current publication sequence or authorization.

<a id="遷移次序與完成門檻"></a>

## Migration order and completion gates

| Phase | Minimum change                                                                                           | Acceptance/exit criteria                                                         |
| ----- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| P0-A  | Keep the versioned native source, layout and action validation                                           | Existing 18 paths, Alias set, default and menu geometry unchanged                |
| P0-B  | Retain one renderer and native artifact format; retire browser editor and its private rendering plumbing | Native manifest, JSON, SVG and PNG equality and current route/contract inventory |
| P1-A  | Extend artifact contracts only for demonstrated release needs                                            | One source, no alternate draft inputs                                            |
| P1-B  | Review candidate reconciliation improvements separately from current publication                         | RM-04–07; no unauthorized production writes                                      |
| P2    | Recheck navigation contracts and source use cases                                                        | RM-08/09; preserve business capabilities                                         |
