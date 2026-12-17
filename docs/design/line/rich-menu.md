# Rich Menu 統一契約與出入口

**候選目標設計 v1 · 2026-12-17**。P0 共用驗證、單頁編譯產物及渲染路徑已在工作樹實作並通過本機驗收；其餘為候選目標，不授予正式發布或啟用業務功能的權限。

[現行操作、選單與發布入口](../../development/integrations/line/README.md#rich-menu) · [平台責任與發布順序](../../../src/infrastructure/integrations/line/messaging/rich-menu/README.md) · [執行環境邊界](../../development/architecture.md#line-整合與執行環境約束)

## 目標與非目標

採用 Unified Contract + Shared Core + Multiple Adapters。Web Editor、CLI 與 CI 可保留各自的傳輸入口，但對同一合法輸入使用相同驗證、編譯與渲染核心；正式版本發布走單一受控流程。Grid 和 Native 是版型差異，不是兩套業務系統。

保留既有三頁 UX、深層連結、LINE 原生收合、來源用例授權及已發布 Alias。統一入口不等於新增一個全域 RPC、強制先開首頁、把所有操作集中到同一類別，或將伺服器能力暴露給瀏覽器。不引入新的 Domain Context、資料庫、全域狀態、服務或套件，除非另有具體需求和驗收證據。

## 現行路徑與差距

| 責任       | 現行來源                                                                                                                                                                                                                                                                                                                        | 待收斂                                                               |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| 草稿與預覽 | [RichMenuEditor](../../../src/app/features/rich-menu/rich-menu-editor.tsx)                                                                                                                                                                                                                                                      | Grid / Native 各自儲存與驗證；保留版型差異，共用契約                 |
| 定義與熱區 | [grid.ts](../../../src/infrastructure/integrations/line/messaging/rich-menu/grid.ts)                                                                                                                                                                                                                                            | 已共用 tileAction；版型與 Alias 作用域仍獨立                         |
| Web 產圖   | [renderPng](../../../src/routes/functions/rich-menu/render.functions.ts) → [renderRichMenuPng](../../../src/bootstrap/operations/rich-menu/rich-menu-render.server.ts)                                                                                                                                                          | 已共用 renderRichMenu；保留輸入選頁及 HTTP 回應                      |
| CLI 產圖   | [renderGrid / renderNative](../../../scripts/line/rich-menu.ts)                                                                                                                                                                                                                                                                 | 已共用 renderRichMenu；保留來源選擇及檔案寫入                        |
| 畫稿與 PNG | [artwork.ts](../../../src/infrastructure/integrations/line/messaging/rich-menu/artwork.ts)、[render.server.ts](../../../src/infrastructure/integrations/line/messaging/rich-menu/render.server.ts)                                                                                                                              | 已共用 menuArtwork 與 renderRichMenu                                 |
| 發布       | [publishNative](../../../src/infrastructure/integrations/line/messaging/rich-menu/publish-native.server.ts)、[publishGrid](../../../src/infrastructure/integrations/line/messaging/rich-menu/publish-grid.server.ts)、[manageRichMenu](../../../src/infrastructure/integrations/line/messaging/rich-menu/manage-menu.server.ts) | 正常發布收斂至 Native 的安全流程；低階維運另行授權；盤點 Grid 相容性 |
| 平台協定   | [RichMenuProtocol / RichMenuImageProtocol](../../../src/infrastructure/integrations/line/messaging/rich-menu-protocol.ts)                                                                                                                                                                                                       | 沿用既有型別與 client；依操作選最小能力                              |

現行 Native 正式來源為 workspaceMenuPages()，Grid 預設來源為 rich-menu.json。瀏覽器 localStorage 是未發布草稿，不是正式來源。Grid 的 publishGrid 目前外部呼叫端為測試，Native 才是 CI 的正常發布路徑；不可僅因圖譜沒顯示呼叫就刪除公開契約。

## 責任與依賴方向

| 層                       | 責任                                   | 限制                                                       |
| ------------------------ | -------------------------------------- | ---------------------------------------------------------- |
| App Feature              | 草稿、編輯、預覽、匯出與錯誤呈現       | 不載入 SDK runtime、Node、字型渲染器、憑證或 Publisher     |
| Routes / Bootstrap       | RPC 驗證與組裝、HTTP PNG Response      | 保留現行操作 ID、傳輸及授權，不持有版型規則                |
| LINE Rich Menu 共用核心  | 純資料驗證、版型編譯、畫稿與熱區契約   | 瀏覽器可用部分只依賴型別／純函式，不做 I/O 或業務寫入      |
| Server Renderer          | 以編譯產物產生 SVG / PNG               | 字型、Satori、Resvg 留在 server；不操作 LINE               |
| CLI / CI                 | 來源選擇、檔案讀寫、manifest、發布授權 | 不另寫動作驗證與版型編譯                                   |
| Publisher / LINE Adapter | 驗證產物、版本比對、遠端對帳及受控發布 | 不替來源用例授權、不讀草稿；所有正式副作用留在服務端       |
| 業務 Context             | 來源身分、權限、狀態、交易與通知       | Rich Menu 只提供導航或 LINE 原生動作，不取得業務規則所有權 |

依賴方向：Web Editor → 純核心；Editor PNG RPC → Bootstrap → Server Renderer → 純核心；CLI → 同一純核心與 Server Renderer；授權 CI → Publisher → LINE Protocol。不得形成核心回依賴 UI、CLI、Bootstrap 或遠端 client。

## 目標契約

P0 實際契約為 grid.ts 的 CompiledMenu（definition、panels），compileGrid 與 nativeMenus 產生可直接交給 renderRichMenu 的單頁結果；後者額外保留既有 alias。gridMenu 仍為相容的 definition 出口。未另建通用 Facade、重複型別或來源 registry。以下完整 release 契約仍為 P1 候選，僅在消費者確有需求時擴充；不要求一個函式對應一個新檔。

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

Tile、Page、Panel 與 LINE SDK definition 沿用既有語意；Panel 目前不是公開型別，實作時依實際消費端決定是否匯出。Grid key 是單頁識別，不代表 LINE Alias；Native key 為 Alias。Native appUrl 由可信公開配置提供，不將使用者草稿中的網址當作部署 Channel 設定。瀏覽器單頁選擇 index 屬於編輯器／RPC 輸入，不屬於發布版本。所有編譯結果以明確輸入決定，不讀取 localStorage、環境時鐘或遠端狀態。

| 能力             | 輸入 → 輸出                                                                  | 前後條件與失敗                                                                |
| ---------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| validateRichMenu | unknown → 合法規格或具名錯誤                                                 | 驗證 shape、欄位、動作與版型規則；無副作用；錯誤帶頁／格及原因                |
| compileRichMenu  | 合法規格 → CompiledRichMenu                                                  | 不改寫輸入；definition 和 panels 同源；非法規格拒絕                           |
| renderRichMenu   | CompiledMenu → RenderedMenu                                                  | 同一 definition / panels 產 PNG / SVG；字型或大小失敗明確拒絕，不回傳成功產物 |
| export           | 已編譯或渲染產物 → JSON / SVG / PNG                                          | 來源 JSON 與 LINE definition 明確區別；單頁匯出不等於完整 release             |
| publishRichMenu  | 完整受審查 Native release、目標 Channel 與受限 client → 已確認結果或失敗狀態 | 先驗證全部產物；不接受未審查草稿或缺圖 manifest                               |

可保留 isGrid、isNativeDraft 作為結構 type guard，不能把 shape 通過當作語意通過。既有 renderPng RPC 的 Tile[] / NativeDraft 輸入可先由 adapter 正規化，回傳仍為 image/png、private, no-store；無需為命名改動打破呼叫者。

## 驗證與版型

共用動作驗證依現有 Grid 規則建立候選基準：title trim 後非空且最多 20、icon 符合可渲染內容規則（Grid 現行非空、最多 24）、color 為六位十六進位色碼、value trim 後非空；message 最多 300、uri 最多 1000 且為可解析 HTTPS、alias 符合 validMenuAlias。保留 LINE SDK 遠端驗證作為最後一道檢查，不以本機規則替代平台規格。字元計數先保留現行 JS length 語意，若需改成 Unicode code point 或平台口徑，先驗證 LINE 契約與相容性。

對 Native 兩字中文標籤、固定三頁六格的 Editor 草稿規則與 nativeMenus 可編譯 1–3 頁、每頁至多 12 格的較寬能力，明確分離「產品可編輯／可發布配置」與「底層版型能力」；不因合併而擴大正式可發布範圍。系統產生的頁籤可無 icon，選中的頁籤不設切換 action。Grid 可引用未隨本產物發布的格式合法 Alias，但 Native 整組發布必須閉合於 manifest；不得將這一差異誤合併。

| 版型   | 目標保留契約                                                                                                           |
| ------ | ---------------------------------------------------------------------------------------------------------------------- |
| Grid   | 六格、3 欄 2 列、2500 × 1686，整數邊界                                                                                 |
| Native | 正式 3 頁各 6 格，2500 × 1686；頁籤 320、兩列各 523、底部 320；頁籤切換使用既有 Alias，底部開啟 MINI App               |
| 共用   | 每個 action 熱區與畫稿 panel 一致、正尺寸、不超界、不重疊；可見但非可操作區不必建立 action；不得為填滿畫面製造業務動作 |

PNG 產物需符合既有 PNG signature、定義尺寸及 1 MiB 上限；是否需要完整 PNG 解碼／額外 IHDR 驗證須在實作階段依實際風險與成本決定。Fingerprint 依目前 definition JSON 及 PNG bytes 的 SHA-256，保留 workspace-native- 前綴與既有版本辨識；序列化順序若改變須驗證重送是否意外重建。固定 renderer、字型與環境版本下，相同輸入應產生相同結果；跨工具版本不承諾 PNG 位元組相同。

## 使用者導航與業務出口

沿用[三頁原生選單](../../development/integrations/line/README.md#三頁原生選單)作為 18 格順序、目的路徑及未開放狀態的唯一來源。本規格不再抄錄第二份路由清單。Native 正式維持 workspace-menu-main、workspace-menu-daily、workspace-menu-requests，預設 daily、selected: true。18 格具名 URI；日常、請假、補卡及審批復用快捷人力頁及既有來源命令。預約復用 Repository.Actions 單次待辦預約；不早於指定時間，由既有每日 UTC 03:00 排程掃描。快捷簽到／簽退 1:1 結果通知使用既有可靠派送；正式 Channel 仍需另行驗收。

目標導航契約區分站內目的地、LINE message、LINE richmenuswitch；站內業務目的地由既有 miniAppUrl() 與已註冊路由組合，禁止來源外網址偽裝成站內業務操作。若日後引入具型別的 destination ID，優先重用 Router 已有型別或具名公開契約，不能新增平行路由權威；一般 Editor 合法 HTTPS 連結與正式業務路由仍為不同語意。

開啟 MINI App → 初始化／身分驗證 → Router 解析合法目的地 → 來源權限／資格 → 使用者明確確認 → 既有 Application Operation → 已確認結果。登入、重新整理、返回、載入、預覽、未開放訊息均不得觸發業務寫入。拒絕、取消或未知狀態不得呈現成功。簽到簽退的回傳與通知仍由[既有快捷入口規格](../../development/integrations/line/README.md#rich-menu-participation-entry)及來源 Context 決定；本案不另建 callback、Webhook 或權限機制。

## 發布契約與失敗模型

正式 release 以版本化來源、同一 SHA 驗收的產物、defaultAlias 和完整 Alias 清單為單位；沿用 [Production Rich Menu Workflow](../../../.github/workflows/rich-menu.yml) 及既有發布輸入分類。Web 匯出只產草稿或檔案，不自動發布。CI 驗收無正式寫入憑證；正式原生來源由既有工作流程在同 SHA 驗收及 Web 部署成功後自動對帳，保留上次成功發布基準。正常發布保留目標 Channel 核對、授權與序列化，低階 create/upload/activate 僅作明確授權的維運／復原，不視作正常發布替代路徑。

| 階段      | 成功條件                                                                                                                | 失敗／重送                                                                            |
| --------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Preflight | manifest Alias 唯一、default 存在、切換目標閉合、全數 PNG 與 definition 合法、遠端驗證通過                              | 不建立、不上傳、不切換                                                                |
| Prepare   | 讀取現行 Alias；重用版本相同的 ID；其餘建立並上傳                                                                       | 未全部準備好不得寫 Alias；可能存在孤兒產物，不能宣稱已發布                            |
| Reconcile | 全數圖像準備完才更新有差異的 Alias，逐一讀回吻合                                                                        | 部分 Alias 寫入可能已生效，不承諾跨 LINE API 原子交易；不得切換 default；重送先讀現況 |
| Activate  | 必要時設定 default，讀回 default 與全部 Alias                                                                           | 未確認視為未完成／待對帳；不得宣稱成功或先清理                                        |
| Cleanup   | 先確認新版均存在於遠端選單清單，只清理受同一 Publisher 管理、不被現行 default 或任何 Alias 引用且確認安全的舊版；再讀回 | 不刪除未知所有權或仍被引用的選單；清理失敗須可見，不能盲目重建或重送業務              |

成功重播已完整確認的相同版本，應重用 ID、避免再次建立、上傳及無差異切換。遠端部分失敗可能需要再次建立未掛 Alias 的產物；不能把目前可重播性宣稱為每個遠端呼叫的 exactly-once。直接 user-linked menu 是否由此 Publisher 清理、如何證明沒有其他引用，屬於待確認的維運政策；未證明安全的清理路徑不得擴張。正式 Channel 狀態、手機端切換與深連結須另行驗收。

## 候選 Oracle Laws 與驗收

依 [Oracles 探索及隔離規則](../../development/workflow/codex.md#tanstack-oracles)，先以實際函式 probe，以下為待核定的 potential laws，不是已通過的保證。Oracle model 獨立計算預期，driver 呼叫真實公開函式；固定歷史、可縮減隨機輸入、seed、calibration 與適用 gap check 一併保留。正式回歸用現有 Node / Playwright 入口，不為探索任意增加專案依賴。

| ID    | 候選 law（對所有合法作用域與輸入）                          | 證據／案例                                                    |
| ----- | ----------------------------------------------------------- | ------------------------------------------------------------- |
| RM-01 | 共用 message、URI、欄位規則不因版型而改變；版型專屬限制分開 | 空白、空格、300/301、1000/1001、HTTP/HTTPS、顏色、標籤、Alias |
| RM-02 | 編譯確定且不改寫來源；畫稿與 definition 熱區同源            | 重複編譯、整數邊界、互斥、三頁、選中 tab                      |
| RM-03 | 相同編譯頁與渲染配置從 CLI、RPC 得到相同語意和圖像          | JSON 等價、PNG 尺寸／bytes、SVG、中文字型、1 MiB、錯誤        |
| RM-04 | Native 發布的 Alias 集合閉合且 default 存在                 | 重複／缺失／非法 Alias，未知目標；零變更副作用                |
| RM-05 | 全數圖像就緒及 Alias 讀回確認後才能切換 default             | 故障注入、事件順序、部分 Alias 更新、讀回錯誤                 |
| RM-06 | 已確認的同版本重播不增加遠端資源；版本不同才準備新版本      | 同版本、PNG 或 definition 改動、部分失敗後重讀                |
| RM-07 | 未確認 default / Alias 不做清理；清理保護引用與所有權       | 其他 Alias、未知前綴、讀回不符、刪除失敗                      |
| RM-08 | 預覽／匯出不發布；導航本身不提交業務寫入                    | UI/RPC/CLI 邊界、未開放 message、未登入、取消、重開、來源拒絕 |
| RM-09 | 已發布 Alias、深連結與業務能力在純收斂中保持不變            | 現行三頁 fixture、來源路由及既有旅程；破壞性變更另決策        |

已有 [發布測試](../../../tests/rich-menu-publish.test.ts)、[發布輸入分類](../../../tests/contract/rich-menu-release-inputs.test.mjs)、[渲染與瀏覽器對照](../../../tests/rich-menu-render/render.spec.ts) 提供部分證據。正式測試優先擴充其責任，而非複製另一套測試。遠端狀態需使用隔離 LINE Simulator 或注入 fake client；真實 Channel 與真機另行授權。

### 已知差距與證據狀態

- RM-01：原先 gridMenu 拒絕空白或 301 字元 message，nativeMenus 仍接受。P0 已由共用 tileAction 收斂；isNativeDraft 仍只驗證結構，版型編譯才驗證完整動作語意。
- Native 的未知 Alias 拒絕、Grid 的合法格式 Alias 接受是合理的不同作用域，不列為待消除缺陷。
- Web 和 CLI 原先各自組合畫稿與渲染參數；P0 已統一至 renderRichMenu，內部 renderArtwork 不再作為公開出口。
- 管理命令可直接 activate，publishGrid 未被正常 CI 呼叫；兩者的相容需求和授權範圍需盤點，不因收斂直接刪除。

探索基準：指定 Box 工作樹 work，原探索 HEAD a76261e，文件撰寫時 HEAD ef006a5；相關 Rich Menu 路徑無差異。Graphify CLI 既有 10,882 節點快照作為線索；TypeScript Native 7.1.1-rc AST 與實際來源核對，LSP 初始化成功但 References 未取得回應。既有 Node 發布／契約測試 7/7 通過；隔離 TanStack Oracles 0.0.7 探索對候選 RM-01 得 11 pass、5 fail（含隨機／固定案例與 calibration 的測試計數，不是五個獨立缺陷）。隔離 oracle file 為 Box 內 /workspace/home/rich-menu-oracle.wgIH8D/rich-menu.oracle.test.ts；不屬於版本化來源，不能作為 CI 通過證據。重現以公開函式和本節案例為準。

### P0 工作樹驗收（ef006a5 基準，2026-12-17）

- TypeScript Native AST 確認共用單頁契約；LSP References 找到 renderRichMenu 的三個呼叫點（Web RPC 一處、CLI 兩處）。Graphify 使用既有快照定位原路徑，未將舊快照當作修改後的證據。
- TanStack Oracles RM-01 message 探索由 11 pass / 5 fail 收斂為 16/16 pass；隔離副本重跑通過。Seed 42、contexts 1、sample 10 的 mutation gap check：2 killed、7 gaps、1 unowned，屬部分抽樣，未證明全量法則。待補的面向包括非法欄位、URI、空頁 fallback、熱區座標、selected 與 NativeDraft。
- pnpm verify:rich-menu：Node 8/8、Playwright 4/4 通過。pnpm typecheck、pnpm check:architecture（含契約檢查）、pnpm build、pnpm check:bundle 通過。
- 以 ef006a5 為基準，同環境比較 Grid 與三頁 Native 的 JSON、SVG、PNG，共 12 個 SHA-256 雜湊完全一致。這是既有正式配置的產物相容證據，不是所有輸入的證明。
- P0 採用 Grid 既有 body action 限制（包括非空 icon、trim、JS length、HTTPS）；保留 Native 系統頁籤空 icon 及 Alias 閉合作用域。未改變正式來源、導航、發布協定或授權，也未呼叫 LINE 發布。

## 遷移次序與完成門檻

| 階段 | 最小變更                                                                    | 驗收／退出條件                                                          |
| ---- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| P0-A | 先固定 RM-01 候選規則，再抽取共用 Tile Action 驗證；保留 Grid / Native 差異 | 先以 Oracle 重現，再修正；相同輸入一致；現行版型及動作不變              |
| P0-B | 讓 Web RPC 與 CLI 共用單頁渲染／編譯產物；保留傳輸與檔案 adapter            | RM-02/03；既有 JSON/PNG/SVG 格式、字型、RPC headers、CLI 路徑不變       |
| P1-A | 視實際消費端建立 discriminated union 契約及共用產物驗證／fingerprint        | 無額外平行來源；舊草稿與公開輸入由 adapter 相容；測試新版與歷史版本重播 |
| P1-B | 正常發布集中到既有安全 Native Publisher；盤點管理命令與 Grid publisher      | RM-04–07、發布分類不變；低階操作不繞過正常發布；無未授權正式寫入        |
| P2   | 視實際需求收斂導航契約，評估淘汰無消費端機制                                | RM-08/09；消費者與相容性已證明；不啟用未部署業務，不增加操作步驟        |

每階段依 [驗收入口](../../development/workflow/pnpm.md#驗收入口)執行最小充分驗證。Rich Menu 必跑 pnpm verify:rich-menu；若改動型別、依賴與執行環境，增加 pnpm typecheck、pnpm check:architecture、正式 build 與 pnpm check:bundle；若改動來源用例，另外跑該來源的授權、交易和 E2E。Graphify CLI 查詢以實際 AST／LSP 和公開行為核對，不用節點／行數減少代替正確性。跨環境真機、部署或正式發布皆不在本文件寫入的授權範圍。

## 尚待決策

1. P0 已採 Grid 既有 body action 基礎驗證；若需放寬 Native 編輯器兩字標籤、空 icon 或其他自訂內容，另行核定產品契約。
2. 確認 Grid 發布與低階管理命令的實際維運消費者；無相容性證據前保留，不擴大使用範圍。
3. 確認遠端 user-linked menu 保留政策與部分失敗的對帳／復原責任。
4. 核定是否需要新增具型別導航 ID；如既有 Router 與目的地契約足夠，維持現狀。
