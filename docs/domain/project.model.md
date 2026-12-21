# 專案與收錄 · 領域模型

專案持有收錄項目、欄位、檢視與追蹤狀態。轉為儲存庫工項時保留項目身分。

[模組清冊](README.md) · [領域模型](project.model.md) · [不變量](project.invariants.md) · [集合歸屬](../../src/contexts/collections.json) · [驗證依據](../oracles/README.md)

<a id="scope"></a>

## 責任與邊界

### 使命與責任邊界

讓規劃者跨來源組織工作，讓讀者按當前資格追蹤計畫。

- **自主決策**　Project 定義範圍、欄位及視圖。Item 持有收錄與個別值。獨立工作清單保有自己的生命週期。
- **協作邊界**　消費 IAM 身分、Repository 可讀性及工作事實。收錄不授予來源權限，完成計畫不關閉 Issue。

### 業務情境與驗收依據

Project Item 保存專案內的規劃。獨立 ProjectTask 保留既有完成、重開與確認契約。只有本人可明示移交未完成、未指派的個人待辦至同 Owner 的開啟專案。目的草稿保留名稱、明示 Date Field 與 Todo 規劃狀態，原待辦保留終止收據。[移交用例](../../src/contexts/collaboration/application/project-manage-project-task.command.ts)

核心子域「工作規劃與協作」。以專案的項目身分組織工作，保存草稿、收錄、視圖及導覽關係。Repository 提供來源 Issue、可見性與正式建立命令。欄位、迭代及專案角色依下方交付表評估。 [模型](#model) · [操作與驗收](project.invariants.md#ports) · [子域與跨域關係](../../src/contexts/domain-map.md)

儲存庫的 Projects 區提供 Views 與 Projects 入口。Views 由 Project 的既有可見專案清單衍生，僅列出與目前儲存庫連結的專案視圖，開啟時使用既有 Project 視圖路由。[視圖列表](../../src/interfaces/app/features/project/repository-link/project-repository-project-links.view.tsx) · [儲存庫入口](../../src/interfaces/app/pages/repository/repository-views.route.tsx)
Project 管理專案與所屬項目。個人帳戶查詢以 Session 的使用者 ID 限制資料範圍。組織帳戶依成員資格讀取，具有效擁有者身分者可建立。
專案詳情以 Owner 與編號限定查詢，再讀取該專案的收錄、視圖及連結。專案目錄只需容器摘要；單案側欄按展開狀態取得明細。
同一 Owner 內專案編號唯一，每個草稿隸屬一個專案。沒有草稿的專案仍會出現在結果中。

個人待辦沿用 Project 的工作規劃事項，由本人建立、編輯、完成、重新開啟及刪除。刪除後隱藏待辦並保留已使用的 ID，避免延遲重送將它重新建立。

收錄驗收涵蓋跨 Owner 收錄、重送、來源撤權、從 Project 解除後原 Issue 仍存在。收錄與 Repository 導覽連結分開。草稿轉正須有 Project 管理權，目的庫建立資格依現行政策，具名協作者可能符合，僅見摘要者不符。[收錄與解除的 Operation 契約](../../src/contexts/collaboration/contracts/project-item-manage-issue-items.contract.ts)

### 已驗證的 Issue 收錄路徑

Project UI 發起。Server Function 與 HTTP Route 共用接線、解析及 Project 用例，兩端按動作驗證結果。伺服器從 Session 取操作者。

Project 操作 （收錄）→ 確認專案管理權 → 確認 Repository Issue 讀權；確認 Repository Issue 讀權 → Project × 來源 Issue 唯一配對 → 成功回 itemId；Project 操作 （解除）→ 確認專案管理權 → 只寫 Project 收錄資料 → 成功僅回狀態。

Issue 仍歸 Repository。[用例](../../src/contexts/collaboration/application/project-manage-issue-items.command.ts)

<a id="scope-4"></a>

### 實作基準與目標模型

| 概念                          | 所有權、一致性與操作                                                                                                                                                                                                       | 目前交付                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Project                       | User 或 Organization 擁有的協作容器。Owner 內編號、建立意圖與名稱由 Project 維護。關閉可重開；刪除清除專案自有內容。                                                                                                       | 建立、查詢、改名、關閉、重開與刪除。刪除紀錄保留已核發編號。Owner 可公開或撤銷容器標題，來源資料另循來源權限。逐專案角色待開發。                                                                                                                                                                                                                                                                                                                                   |
| Project Item 與 Draft Issue   | Item 是收錄身分。Draft Issue 是尚無來源 Repository 的專案內容。轉正需 Project 管理權及目的庫建立 Issue 資格。建立 Issue 與繫結原 Item 在同一交易完成，保留 Item 身分、排序與欄位值。解除收錄後重送原轉正命令不會重建收錄。 | [建立草稿](../../src/contexts/collaboration/application/project-create-draft-issue.command.ts)、草稿查詢、Issue 收錄與解除。[原子轉正](../../src/contexts/collaboration/application/project-convert-draft-issue.command.ts)保留 Item 身分。原草稿建立資料只用於辨識重送；清單在單次查詢中解析當前來源。[Item 封存與還原](../../src/contexts/collaboration/application/project-access.service.ts)只改變專案呈現，草稿支援內容版本化編輯與退役。                     |
| Repository Link               | 專案與同 Owner 庫的導覽關係。Item 可跨 Owner 收錄。解除導覽、解除收錄各有獨立效果。                                                                                                                                        | Repository 的 Projects 頁籤可連結、解除及重讀。參見[導覽連結契約](../../src/contexts/collaboration/application/project-manage-repository-links.command.ts)。                                                                                                                                                                                                                                                                                                       |
| Field、Field Value、Iteration | Field 是專案欄位定義，Value 是 Item 對該 Field 的型別化取值。同專案限定、單選選項歸屬、Iteration 所屬欄位與值寫入一併驗證。Iteration 設定維護時段，調整顯示名稱保留識別。                                                  | Text、Number、Date、Single select 欄位及項目值已接入持久化、交易、RPC 與 Table，待 CI 驗收。欄位改名、增加／更名選項及刪除已接線；隔離 Emulator 與正式瀏覽器流程已驗收；選項及週期明示移除、單選預設值已接線。Iteration 已提供明確起訖日期、非重疊週期、穩定 ID 與項目引用；可依起始日及持續天數產生三個週期，仍由來源定義驗證非重疊。來源標題、編號、結案原因及有效 Milestone（含期限）從授權來源查詢投影；Project Date Field 與來源 Milestone 各自保有原始事實。 |
| View、Filter、Sort、Group     | View 保存版型與查詢設定。篩選、排序、分組是設定值。Table、Board、Roadmap、Matrix 消費同一組獲授權的項目。刪除 View 僅清除該視圖設定。                                                                                      | [已儲存表格視圖](../../src/contexts/collaboration/application/project-access.service.ts)支援名稱、標題篩選及排序。Board 已支援單選或 Iteration 欄位分組及欄位值移動；Roadmap 已提供來源期限或 Project Date／Iteration 欄位設定與未安排區。Matrix 已支援工項對齊、統計與逐格檢視。                                                                                                                                                                                  |
| Status、Workflow              | Status 是單選規劃欄位。Workflow 是專案的事件、條件與具名動作設定。事件重送須有相同效果，執行時驗證現行權限。狀態同步的 Owner 與選項條件見 [Item 規則](#domain-planning-project-item)。                                     | 新建 Project 原子建立 Status 單選規劃欄位；既有 Project 可明確新增，最多一個有效 Status，不自動重分類舊欄位；不寫入 Issue 結案狀態。Workflow 與同步規則待開發。Repository Actions 有獨立的執行模型。                                                                                                                                                                                                                                                               |
| Insights                      | 圖表設定歸 Project，統計從有權讀取的項目導出。歷史趨勢須有帶時間的事實來源，並於讀取時套用可見範圍。                                                                                                                       | 尚無圖表設定、歷史資料或正式報表。                                                                                                                                                                                                                                                                                                                                                                                                                                 |

公開 UI 型別 [Project](../../src/interfaces/app/features/project/project-public.entry.ts) 沿用讀取 Port 的 [ProjectListEntry](../../src/contexts/collaboration/ports/outbound/project-list-my-projects.out-port.ts)，描述清單讀取投影，包含可見收錄、導覽及視圖摘要。領域詞彙 Project 表示具有穩定識別、所有者及生命週期的專案容器。Issue 標題出現在結果中，持久化收錄僅保存引用。[Firestore Adapter](../../src/contexts/collaboration/adapters/outbound/persistence/project/firestore/project-main.server.ts)依[來源契約](project.invariants.md#ports)執行條件讀寫。定義欄位與視圖時，各自維護設定版本；欄位刪除與值寫入競爭時，提交結果必須排除失效引用。

#### GitHub 對照與產品差異

GitHub 的 ProjectV2、ProjectV2Item、DraftIssue 與各類 FieldValue 支持分開定位容器、收錄與內容。CLI 分別提供 item-add、item-delete、item-archive、field-create、link 與 close。公開 Roadmap 可由同一專案切換已儲存視圖。本產品沿用此所有權與操作語意。目前 [Project Item](../../src/contexts/collaboration/ports/outbound/project-list-my-projects.out-port.ts) 支援 Issue 與草稿。Repository 已有 Pull Request，Project 尚未提供收錄 Pull Request 的契約。GitHub 的 Read、Write、Admin 與可見性是設計對照；現行組織成員讀取、有效 Owner 寫入的範圍較窄，必須等 IAM 有對應授權契約後才開放個別協作者。來源撤權後本產品省略受限 Issue，連計數及圖表也須遵守此資訊隔離決策。

### 網頁入口與接線

Project 容器以 `/projects/$ownerId/$projectNumber` 定位，名稱可變更。Layout 使用 Session 身分及 Owner 範圍共用清單 Query Options。頁首只呈現清單授權後取得的名稱。所有項目以預設 Table 呈現，與已儲存 Table 共用表格實作；標題篩選與詳情面板分別用 URL 的 filter 與 item 保存。來源 Issue 連結使用授權查詢取得的來源 Owner、Repository 與庫內編號。

| 入口               | Project UI 與後續操作契約                                                                                                                                                                                                                                 |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 容器首頁與視圖頁籤 | 首頁以 Table 列出可見項目，包含空表格及底部草稿入口。以 View ID 建立頁籤並導向 views/$viewId；新增視圖位於共用頁籤列。解析範圍限定所屬 Project；缺少已授權定義時顯示找不到視圖。已儲存視圖可切換 Table、Board、Roadmap 與 Matrix，共用同一組已授權 Item。 |
| View Toolbar       | 首頁可篩選標題。已儲存視圖可設定版型、標題篩選與排序。Board 可依單選或 Iteration 欄位分組，Roadmap 可設定排程來源。Slice 待交付。                                                                                                                         |
| Item Detail        | 使用收錄 ID 開啟詳情，來源 Issue 可回原庫。收錄與解除沿用既有契約與入口。草稿建立後以 Item ID 開啟。轉正後同一 URL 可定位到來源 Issue。                                                                                                                   |
| Insights           | 固定頁面預留授權後的圖表與統計。                                                                                                                                                                                                                          |
| Settings           | 現階段限可管理的操作者。Field、Iteration、Workflow、成員與 Repository 連結將使用設定區的清單與操作表單，逐項接入正式契約。                                                                                                                                |

實作入口見 [Layout Route](../../src/interfaces/app/layouts/project/project-main.route.tsx) 與[清單實作](../../src/contexts/collaboration/application/project-list-my-projects.query.ts)。視圖版型及操作規則由[視圖規則](../../src/interfaces/app/features/project/views/README.md) 維護。

視圖表單共用操作契約的名稱、標題篩選與排序欄位規則，並在送出時回報欄位錯誤。更新與刪除以目前視圖版本提交。[表單](../../src/interfaces/app/features/project/views/project-view-form.view.tsx) · [操作契約](../../src/contexts/collaboration/contracts/project-view-manage-views.contract.ts)

Settings 的改名與永久刪除表單共用既有管理用例與 HTTP 入口的輸入解析。Server Function 比對可信 Session 與表單所在身分，寫入時重驗 Owner 範圍。改名保留定位，刪除需明確確認，成功後返回原所有者的專案清單。

關閉與重開保存項目、編號和設定。側欄預設顯示開啟中的專案，有關閉紀錄時可切換清單。兩個操作均帶 expectedVersion，提交處比對生命週期版本與當下 Owner 版本。舊版本重送拒絕寫入，重新讀取後可確認狀態。

[設定摘要可見性](../../src/bootstrap/operations/project/project/project-set-visibility.server.ts)後，訪客可從容器網址或[公開查詢](../../src/contexts/collaboration/application/project-read-public-container.query.ts)讀取標題。頁面與 HTTP API 共用此查詢。查詢依來源可見性只回傳標題，未公開與查無資料共用同一結果。來源內容、收錄及成員資料維持原有授權。

#### 專案項目、已儲存視圖與來源庫關聯

Repository 關聯須符合 Project Owner 且來源庫可寫。草稿名稱先去除空白再檢查長度。Project 清單型別組合可見項目與視圖摘要。[領域實作](../../src/contexts/collaboration/domain/project-planning-project-item.entity.ts) · [相關構件](../../src/contexts/collaboration/domain/project-repository-link.vo.ts) · [交易與驗收](project.invariants.md#ports)

Project Item 草稿建立、轉正、封存及 Project 可見性由已驗證的 POST RPC 接入。草稿建立成功回傳 itemId，轉正與封存沿用同一項目識別。 [Operation 入口與行為驗收](../development/operations.md#傳輸入口與意圖的雙向對照)

建立 Project 的 HTTP 與 RPC 共用[輸入輸出契約](../../src/contexts/collaboration/contracts/project-create-project.contract.ts)與[建立用例](../../src/contexts/collaboration/application/project-create-project.command.ts)。相同 Owner、操作者、requestId 與標題重送時共用同一份建立收據；更換標題產生衝突。RPC 另核對發出命令時的 Session 主體。

<a id="scope-8"></a>

### 專案與來源資源

Project 由 User 或 Organization 擁有，以 Owner 內獨立編號定位，清單與側欄顯示專案名稱。Project 擁有收錄、排序、規劃狀態、Field、View 與草稿；欄位值符合欄位型別，Iteration 僅能引用該欄位定義的期間。跨庫顯示來源庫與 Issue 編號。改來源欄位須經來源用例再授權。同 Owner 的庫頁導覽連結與跨 Owner 的 Issue 收錄獨立維護。關閉可重開，永久刪除保留被引用的來源資源。[收錄與狀態同步](#domain-planning-project-item)

**模組決策。** 保留容器、Item、View 和導覽連結；以草稿轉正檢驗 Project 與 Repository 的分工。待逐專案角色核定後才擴充規劃寫權。

**能力與事實邊界。** 規劃者在 Project 中收錄、組織及呈現有權工作的來源。專案對 Item 身分、草稿、可見性及視圖負責；來源 Issue 的標題、關閉理由與讀權在查閱當下解析。 [領域模組](../../src/contexts/domain-map.md#domain-module-邊界審查) · [本域模型](#model)

Project 提供群組設定所需的專案識別、Owner 與建立世代。 [群組綁定設計](../design/line/SPEC.md)

### 擴展與生效條件

逐專案角色、個別 Project Grant、欄位及值的可寫範圍尚待核定。規劃操作在 Project 授權，來源 Issue 異動在 Repository 授權；跨域轉正保留兩端資格與原子提交。Todo 優先由來源 Issue 或既有 Project 規劃呈現，不為投影另造可變工作事實。

Board 與 Table 共用已授權 Item 及欄位值；Board 設定引用同一 Project 內有效的單選或 Iteration 欄位，未填值為獨立群組，群組移動使用既有欄位值命令。引用中的欄位不可退役，應先變更或刪除視圖。

來源 Date Field 的期限提醒透過 IAM 的 Account 個人訂閱。[期限查詢](../../src/contexts/collaboration/application/project-read-project-date-deadline.query.ts)在每次評估與披露時查核目前 Item、Field、來源 Issue 讀權及未結狀態。退休欄位、封存／刪除項目、關閉 Project 或 Issue 停止提醒。內建 status 欄位原始 done 選項視為完成，不推斷自訂標籤語意。

<a id="scope-10"></a>

### 工項矩陣

- **MUST** Matrix 依當前可見、未封存且符合視圖篩選的收錄項目建構。以來源庫分區、批次標籤識別分列、模板位置分欄。標題只供顯示。
- **MUST** 每張已對齊 Issue 在所屬格計一次，只有 completed 計入完成數。其他結案原因仍在分母，空格沒有可見收錄，不推斷為未開始或不適用。
- **MUST** 將草稿及缺少有效座標的可見項目列為未對齊，排除在比例之外。無分母時不顯示百分比。
- **MUST NOT** 從規劃欄位推定來源工作已完成，或保存第二份來源工作狀態。

- **MUST** 依工項詢問未完成地點時，只列出該庫該欄至少一張可見且非 completed 的議題，逐筆連回收錄。空格、未對齊與不可見項目不提供推論依據。

### 專案關係探索

- **MUST** 只在具名專案詳細讀取明確請求時取得關係。探索以目前視圖可見且未封存的收錄為邊界，依 Issue ID 對齊，缺少任一端即捨棄該邊。
- **MUST** 上游與下游分別沿阻擋邊逆向與正向探索。每一段兩端都必須明確開啟。父子可導覽但不推導阻擋。
- **MUST** 問句有歧義時列出可選目標，搜尋受限時明示截斷。查詢失敗及權限撤回後不得沿用前一份答案。

- **MUST** 從證據反查議題時依來源庫與固定版次、文件提交位置或里程碑識別對齊，只列當前可見收錄，不以顯示文字推斷連結。

<a id="language"></a>

## 業務用語

### 核心詞義與易混淆概念

| 詞彙           | 適用語意                         |
| -------------- | -------------------------------- |
| Inclusion 收錄 | 專案與來源間的關係。             |
| Item 專案項目  | 在專案內持續識別，轉正時仍保留。 |
| Draft 草稿     | 未引用正式工作前的自有內容。     |
| Field 欄位     | 專案定義的資料維度，值屬於項目。 |
| View 視圖      | 同一組可見項目的呈現規則。       |

### 用語對照與操作語境

操作 （封存 Item）→ 只改專案呈現；操作 （關閉 Project）→ 改變容器生命週期；操作 （轉正）→ 草稿取得來源庫 Issue，保留 project item ID；操作 （解除收錄）→ 只解除收錄關係。

- Project 是 Owner 名下獨立編號的專案，可跨 Repository 組織工作。
- Draft Item 的內容由 Project 維護。Issue 收錄以穩定 ID 參照來源，來源內容與權限由 Repository 維護。
- Repository 導覽連結與 Issue 收錄是獨立關係，各有建立及解除操作。

- Draft Issue 是專案草稿內容；現有傳輸標記為 `kind: draft`。Project Item ID 定位專案中的收錄，Issue ID 定位來源。
- View 保存版型、篩選（Filter）與排序（Sort）設定。看板依同一專案的單選或迭代欄位分組（Group）。Iteration 是指定迭代欄位中的時段。

- 容器公開摘要包含顯示標題。Owner 依版本變更可見性，私人是初始狀態。

專案項目、已儲存視圖與來源庫關聯的實作語意及來源規則見[業務模組](../../src/contexts/collaboration/domain/project-planning-project-item.entity.ts)與[章程](#scope)。

**已解析項目**是給當前讀者的 Project Item 結果；其中的 Issue 標題和關閉原因由 Repository 供應。**導覽連結**以 Project 和 Repository 成對識別；解除它與移除單筆收錄是不同動作。

**收錄（Inclusion）**是專案內 Item 與來源 Issue 的持久關係；**已解析項目（Projected Item）**是當前觀看者可見的 Item 與來源欄位。同一 Item 可在撤權後暫時不出現在結果中。

- Project Field 是專案自有的型別化欄位定義；Field Value 是單一 Item 在該 Field 的版本化取值，不是 Repository Issue 欄位。Single select 使用欄位內 Option ID，不以選項名稱定位。

- Table、Board、Roadmap 與 Matrix 是 Project View 的版型，共用 Project Item。Date Field 是項目的規劃日期；Iteration 是規劃週期，不會觸發執行。Status 使用 Project 自有的單選選項，不推定 Issue 結案。獨立 ProjectTask 在等價草稿生命週期與遷移驗收前保持原責任。

Status 是具有 `status` 角色的 Project 單選欄位，描述 Item 在該專案的規劃狀態。來源 Issue 的開關狀態及結案原因由 Repository 維護。

<a id="model"></a>

## 模型與生命週期

### 能力與一致性邊界

| 能力         | 模型依據              | 不變量與驗收條件                       |
| ------------ | --------------------- | -------------------------------------- |
| Project 規劃 | Owner、專案識別與版本 | 關閉容器不關閉工作                     |
| Item 收錄    | 項目識別與來源引用    | 解除收錄保留來源，跨專案的值獨立       |
| Draft 轉正   | 草稿內容與目的 Issue  | 同次建立並替換引用，保留欄位及封存狀態 |
| View 投影    | 讀者與當前來源資格    | 計數和內容採相同可見範圍               |

以下依[章程](#scope)區分來源與衍生結果。驗證時固定身分及版本，分別比較成功、拒絕和重送後的狀態。

### 容器與工作身分

區分生命週期與公開設定。關閉與重開須符合當前版本。公開設定及草稿編輯接受上次相同命令的立即重送，初始零版沒有前版。[Item 編輯](../../src/contexts/collaboration/domain/project-planning-project-item.entity.ts)要求欄位定義與所指 ID 一致，封存與欄位重送均重驗來源 Issue。清空欄位值保留版本，草稿刪除只保留墓碑，過期寫入均不得復活內容。

Project 判定拒絕、重送或轉正，保留原 Item 的欄位值。Repository 在同一交易核對目的庫與來源 Issue。見[草稿轉正對照案例](#domain-planning-project-item-3)與[共同交易](../development/architecture.md#共同交易)。

Project 根有穩定 ID 與 Owner 內編號；名稱、生命週期及摘要可見性由專案控制。建立收據將 Owner、操作者及請求和建立結果關聯；改名或重新開啟延續原識別。刪除保留編號治理。[專案規則](../../src/contexts/collaboration/domain/project-planning-project.aggregate.ts)

Item 是專案內實體。草稿持有自己的文字。轉正須具目的庫 Issue 建立與 Project 管理資格，原 Item 改指新 Issue。列出 Item 時依當前來源權限解析標題、編號及狀態；取消收錄後重送舊轉換不能重建關係。封存旗標只影響專案中的 Item。Project–Repository 導覽 Link 限同 Owner，Item 收錄可跨 Owner，兩者有獨立生命週期。[Item 模型與驗收](#domain-planning-project-item) · [導覽關係](../../src/contexts/collaboration/domain/project-repository-link.vo.ts)

View 是以自身 ID 與版本維護的設定實體，Filter、Sort、Layout 為值。已儲存視圖以版本防止過期覆寫。Matrix 使用來源庫回傳的有效標籤和模板位置。欄名取目前排序中該欄第一張可見議題的標題，識別保持獨立。讀取視圖仍從有權項目構成。型別保留的版型值不代表已交付 UI。欄位、Iteration 與專案 Workflow 的目標由[交付表](#scope-4)維護；來源 Issue 事件及建立結果歸 Repository。[View](../../src/contexts/collaboration/domain/project-tracking-project-view.entity.ts)

**邊界裁定。** `project-item` 維護草稿與收錄語意，「已解析項目」由查詢 Port 表達。寫入只認 Item 身分與來源定位，讀取按觀看者取得 Issue 欄位。`repository-link` 的同 Owner 規則僅適用導覽。`project-view` 的版本只保護設定；編輯 View 不需對每一筆 Issue 加鎖。四個現行模組均留在 Project。草稿轉正是具名跨域交易，未引入通用跨域事件。[轉正 Port](../../src/contexts/collaboration/ports/outbound/project-convert-draft-issue.out-port.ts)

**Item 與讀取契約。** [草稿規則](../../src/contexts/collaboration/domain/project-planning-project-item.entity.ts)保護來源 Item 寫入；[查詢 Port](../../src/contexts/collaboration/ports/outbound/project-list-my-projects.out-port.ts)擁有 ProjectItem 投影，包含每次讀取依 Repository 資格解析的 Issue 欄位。轉正重送須指向由原草稿建立的 Issue，並重驗當前目的庫讀權。一般收錄保有自己的 Item 識別與操作入口。

<a id="model-3"></a>

### 工作清單

Project 獨立工作清單持有待辦和完成時間。來源 Repository 用來重驗目前管理權與歸屬世代，待辦保留未知日期和原始指派標籤。未結待辦可更新或清除到期日，寫入前比對目前日期。完成後拒絕再修改。[程式入口](../../src/contexts/collaboration/application/project-manage-project-task.command.ts)

群組設定以專案 ID 定位；顯示編號依 Owner 分區。 [群組綁定設計](../design/line/SPEC.md)

直接建立時由使用者選定可管理的 Repository，仍可無 Project ID。未結待辦可更名及改期，寫入檢查先前讀到的名稱與日期，以防並行覆蓋。

- project.task.moveToProject → 來源未完成、未指派、非群組，名稱及日期吻合？；來源未完成、未指派、非群組，名稱及日期吻合？ （否）→ 拒絕；來源未完成、未指派、非群組，名稱及日期吻合？ （是）→ 同一個人 Owner 的開啟 Project 有 Status／Todo；有期限時已選有效 Date Field？。
- 同一個人 Owner 的開啟 Project 有 Status／Todo；有期限時已選有效 Date Field？ （否）→ 拒絕；同一個人 Owner 的開啟 Project 有 Status／Todo；有期限時已選有效 Date Field？ （是）→ 同一原生交易：來源 movedTo 收據＋目標草稿；同一原生交易：來源 movedTo 收據＋目標草稿 → 重送只回仍有權的同一 Item；刪除後不復活。

草稿採穩定 Item ID、既有預設值、Todo 覆蓋 Status 預設及明示日期值。來源移交後不列出、不可異動或復用原 ID。無新集合、可變事實雙寫或歷史掃描與修改。

### Project Field

Field 與 Field Value 由 Project 所有，各自保留版次。新增欄位使用同 Project 的穩定 ID，欄位名稱在 Project 內不重複。每個 Project 最多 50 個欄位，包含退役識別。每欄最多 50 個有效選項及 1,000 個退役 ID，單選選項 ID 在欄位內唯一。

**定義與取值**。欄位定義重送相同內容可沿用原版，實際編輯、退役或更新欄位值時須能安全產生下一版。欄位必須有版本，新增從 1 起算。欄位名稱與選項依定義版本更新，可增加、更名、重排選項並保留既有 Option ID。

- 要移除什麼？ （選項或 Iteration 週期）→ 以定義版本及退役 ID 集合提交，舊 ID 不可復用；以定義版本及退役 ID 集合提交，舊 ID 不可復用 （既有 Item 引用失效）→ 授權投影顯示 null，保留原值版本，不回填；以定義版本及退役 ID 集合提交，舊 ID 不可復用 （移除預設選項）→ 清除預設。
- 要移除什麼？ （整個欄位）→ 仍有視圖引用？；仍有視圖引用？ （是）→ 拒絕退役；仍有視圖引用？ （否）→ 終止定義並保留識別，不改來源 Issue。
- 終止定義並保留識別，不改來源 Issue → 授權投影排除該欄位，拒絕後續值寫入。

退役欄位的值保留供後續保留與清除政策決策，識別計入上限以避免無限累積。Item 內版本化欄位值經交易驗證型別、欄位歸屬、來源讀權及目前版本。清除保留 null 與版本，草稿轉正保留值，解除收錄刪除 Item 自有值。摘要不讀欄位或值，來源 Issue 不受欄位異動影響。

**預設與週期**。單選預設值在新建草稿及收錄 Issue 的交易內固定，修改預設不變更既有項目。Iteration 可指定起始日和持續天數產生三個明確且連續的週期，仍可自訂起訖與間隔。週期由欄位定義持有，日期包含起訖日，不得重疊。Item 只保存週期 ID，日期修改不需改寫 Item。

**視圖**。Board 引用本 Project 有效單選或 Iteration 欄位，移動卡片修改相同的 Field Value。[Roadmap 現行畫面](../../src/interfaces/app/features/project/views/project-roadmap-view.view.tsx)依下圖決定排程。Milestone 期限由來源授權查詢投影，不複製到 Project 欄位。

- 已指定 Iteration 欄位？ （是）→ 取 Item 所選週期的起訖日；已指定 Iteration 欄位？ （否）→ 依日期欄位取開始日，是否指定結束欄位？；依日期欄位取開始日，是否指定結束欄位？ （是）→ 取該欄位值。
- 依日期欄位取開始日，是否指定結束欄位？ （否）→ Issue 取 Milestone 到期日，草稿無此來源；取 Item 所選週期的起訖日 → 可用日期；取該欄位值 → 可用日期。
- Issue 取 Milestone 到期日，草稿無此來源 → 可用日期；可用日期 （兩端都缺或起日晚於迄日）→ 未安排；可用日期 （只有一端）→ 以該日作為起訖日。
- 可用日期 （兩端有效且順序正確）→ 依起訖日排程。

關係探索是單一專案收錄及其可讀來源的暫時投影。來源端點以 Issue ID 串接，地點以庫內標籤識別，欄位以模板位置識別。位置、里程碑和固定證據只作佐證。答案保留經過的工作，無獨立生命週期。

## 情境與判斷

#### Domain modules

- [Project Container](#domain-planning-cases)
- [Work Inclusion and Drafts](#domain-planning-project-item)
- [Saved Views](#domain-tracking-project-view)
- [Project Fields](#domain-tracking-cases)
- [Repository Links](#domain-repository-link-cases)
- [Independent Task List](#domain-planning-task)

Project inclusion (reference) → Repository Issue; Project inclusion (remove inclusion) → Project no longer lists it; Repository Issue → Issue and original state remain.

P1 and P2 include the same Issue → Remove P1 inclusion; Remove P1 inclusion → P2 and the source Issue remain; Remove P1 inclusion → P1 no longer lists it; P1 no longer lists it (retry original conversion command) → Must not reinclude it.

- [ ] After removing inclusion, confirm the source Issue remains unchanged, including operation and test paths.

<a id="domain-planning-cases"></a>

## project / project · Project containers

Direct references: [create-project.ts](../../src/contexts/collaboration/application/project-create-project.command.ts), [manage-project.ts](../../src/contexts/collaboration/application/project-manage-project.command.ts).

Same-name Projects: Owner A and Owner B each have number 1 (query separately) → Distinguish by Owner plus number; name is insufficient for location; create with whitespace-only title → invalid, do not call persistence.

- [ ] Check Owner scope for Projects with the same name, including operation and test paths.

<a id="domain-planning-project-item"></a>

## Project Item domain contract

- Formal inclusion is unique by (projectId, issueId); writes must prevent duplicate concurrent inclusion atomically.
- Project defines fields; Item holds field values and a stable reference to the source Issue. Project maintains draft content. Conversion creates an Issue in the destination Repository and binds original Item in the same transaction, preserving order and field values. Repository subsequently supplies source content.
- Inclusion requires Project management and source Issue read permissions. Reads, searches, counts, notifications, exports, and caches must respect effective permissions at both ends. Modification of source fields requires source write authorization.
- Removing Items affects only inclusion and Project fields. Cross-Repository inclusion does not require first creating a Project link on the Repository page. Removing navigation links preserves existing Items.

Listed → Archived: Remove from normal views, retain inclusion and field values; Archived → Listed: Restore; Listed → Removed: Delete inclusion independently, retain original Issue.

- Project managers can remove inclusions whose source read access was lost. Handle through operation identity within Project scope, without disclosing source information in response.

- Creation receipt identifies replay by original title; retain original Item identity after rename or conversion. Draft title and body may be edited independently by content version; conversion preserves latest content and Project fields. Deleted drafts cannot be converted, restored, or have fields written again; replay of creation cannot revive them.

### Planning status and source status

- Current Status is a Project-owned single-select field. Changing Item planning status does not rewrite Issue open/closed state or closure reason.

#### Status synchronization not yet enabled

- The following is target design. Issue status synchronization is disabled by default. When enabled, match status names only for same-Owner sources, ignoring case, extra spaces, and emoji. When source change has no matching option, preserve Item value. Moving to unmatched or Duplicate options does not change source; Duplicate requires source operation to specify duplicate target. If source write is rejected, return to source-matching option. Built-in status workflows prefer matching options, otherwise use workflow configuration. Editing through synchronized field changes Issue via source command and authorization. Independent fields are updated only by Project use cases or configured workflows.

<a id="domain-planning-project-item-3"></a>

### Verification

- Verify cross-Owner inclusion, the same resource in different Projects, replay and concurrent inclusion in one Project, source revocation, and preservation of source Issue after removal of inclusion or deletion of Project.

The following compares decisions before draft use cases call write Ports. Both use cases return `forbidden` on failed permission checks.

- Authorized draft operation (create) → Valid title?; Valid title? (No) → invalid; Valid title? (Yes) → Create with trimmed title.
- Authorized draft operation (edit) → Valid title and body length no more than 8192?; Valid title and body length no more than 8192? (No) → conflict; Valid title and body length no more than 8192? (Yes) → Pass original command and expected version.
- Authorized draft operation (delete) → Pass original command and expected version; Create with trimmed title (obtain Item ID) → ok; Pass original command and expected version (write succeeds) → ok.
- Create with trimmed title (no Item ID obtained) → conflict; Pass original command and expected version (write Port returns false) → conflict.

After trimming leading and trailing whitespace, title must be 1 to 512 UTF-16 code units. Item ID is returned only on successful creation. See [comparison cases](#domain-planning-project-item-3) for identity and source reference on conversion.

Verify Item identity and source reference after converting draft to Issue.

Convert draft to Issue: check inclusion and target (first conversion) → Draft → Linked, retain Item identity, order, and field values; Convert draft to Issue: check inclusion and target (already references same Issue) → Plan replay; destination still must confirm; Convert draft to Issue: check inclusion and target (different Issue or inclusion absent) → reject; do not change source reference.

covers changing to different Issue, Owner transfer, destination Repository mismatch, source rejection, and revocation across pages. Replay only checks source; allow creation and binding only on first conversion.

<a id="domain-planning-task"></a>

## project / task · Standalone task lists

Direct references: [manage-project-task.ts](../../src/contexts/collaboration/application/project-manage-project-task.command.ts), [task-store.ts](../../src/contexts/collaboration/ports/outbound/project-task-store.out-port.ts).

Verify personal task completion, reopening, and handoff restrictions.

Own Task: incomplete → Own Task: completed : Complete, set completedAt; Own Task: completed → Own Task: incomplete : Reopen, clear completedAt; Own Task: completed → Own Task: completed : Reject handoff to Project draft; note right of Own Task: completed : Task completion is independent of whether the source Issue is closed.

- [ ] Distinguish list completion from closure of the source Issue, including operation and test paths.

<a id="domain-repository-link-cases"></a>

## project / repository-link · Repository links

#### Responsibility boundary

Recheck after linking or transfer → Repository exists and is not archived?; Repository exists and is not archived? (Yes) → Same Owner as Project?; Same Owner as Project? (Yes) → Pass; renaming alone has no effect; Repository exists and is not archived? & Same Owner as Project? (No) → Link criteria not met; existing links are not automatically deleted on failure.

- [ ] Recheck same-Owner requirement after transfer, including operation and test paths.

<a id="domain-tracking-cases"></a>

## project / project-field · Project fields

Direct references: [list-my-projects.ts](../../src/contexts/collaboration/ports/outbound/project-list-my-projects.out-port.ts), [manage-fields.ts](../../src/contexts/collaboration/application/project-access.service.ts).

- Verify Project ownership of field and value (string 3) → Reject write; Numeric field (projection) → Field definition exists?; Field definition exists? (No) → Omit value.
- Field definition exists? (Definition exists but value invalid) → Project as null.

#### Field identity and revocation

[Field and Item decisions](../../src/contexts/collaboration/domain/project-planning-project-item.entity.ts) verify identity, type, and version against definitions in the destination Project. When document key and definition ID differ, reject writes and creation replay, and omit the definition on reads. Items referencing an Issue still recheck source read permission on same-value replay and archival.

<a id="domain-tracking-project-view"></a>

## project / project-view · Saved views

Direct references: [list-my-projects.ts](../../src/contexts/collaboration/ports/outbound/project-list-my-projects.out-port.ts), [manage-views.ts](../../src/contexts/collaboration/application/project-access.service.ts).

Three authorized records, preserving source order and set → Filter by title fragment; Filter by title fragment (matches ignoring case) → List matching Items in original order; Filter by title fragment (no match) → Return empty set; List matching Items in original order & return empty set (clear criteria) → Three authorized records with source order and set preserved.

- [ ] Compare the original set of included Items after filtering, including operation and test paths.
