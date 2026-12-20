# Project

## 使命與責任邊界

讓規劃者跨來源組織工作，讓讀者按當前資格追蹤計畫。

- **自主決策**　Project 定義範圍、欄位及視圖。Item 持有收錄與個別值。獨立工作清單保有自己的生命週期。
- **協作邊界**　消費 IAM 身分、Repository 可讀性及工作事實。收錄不授予來源權限，完成計畫不關閉 Issue。
- **生效依據**　由[模型](model.md)界定成立條件，由[契約](ports.md)確認已開放的操作。候選、歷史及遷移說明不授予新能力。

## 業務情境與驗收依據

Project Item 保存專案內的規劃。獨立 ProjectTask 保留既有完成、重開與確認契約。只有本人可明示移交未完成、未指派的個人待辦至同 Owner 的開啟專案。目的草稿保留名稱、明示 Date Field 與 Todo 規劃狀態，原待辦保留終止收據。[移交用例](../application/project-manage-project-task.command.ts)

核心子域「工作規劃與協作」。以專案的項目身分組織工作，保存草稿、收錄、視圖及導覽關係。Repository 提供來源 Issue、可見性與正式建立命令。欄位、迭代及專案角色依下方交付表評估。 [模型](model.md) · [操作與驗收](ports.md) · [子域與跨域關係](../../domain-map.md)

儲存庫的 Projects 區提供 Views 與 Projects 入口。Views 由 Project 的既有可見專案清單衍生，僅列出與目前儲存庫連結的專案視圖，開啟時使用既有 Project 視圖路由。[視圖列表](../../../app/features/project/repository-link/project-repository-project-links.view.tsx) · [儲存庫入口](../../../app/pages/repository/repository-views.route.tsx)
Project 管理專案與所屬項目。個人帳戶查詢以 Session 的使用者 ID 限制資料範圍。組織帳戶依成員資格讀取，具有效擁有者身分者可建立。
專案詳情以 Owner 與編號限定查詢，再讀取該專案的收錄、視圖及連結。專案目錄只需容器摘要；單案側欄按展開狀態取得明細。
同一 Owner 內專案編號唯一，每個草稿隸屬一個專案。沒有草稿的專案仍會出現在結果中。
[查詢驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/project/tests/integration/project/list-my-projects.test.ts) · [通用語言](language.md)

個人待辦沿用 Project 的工作規劃事項，由本人建立、編輯、完成、重新開啟及刪除。刪除後隱藏待辦並保留已使用的 ID，避免延遲重送將它重新建立。

收錄驗收涵蓋跨 Owner 收錄、重送、來源撤權、從 Project 解除後原 Issue 仍存在。收錄與 Repository 導覽連結分開。草稿轉正須有 Project 管理權，目的庫建立資格依現行政策，具名協作者可能符合，僅見摘要者不符。[收錄與解除的 Operation 契約](../contracts/project-item-manage-issue-items.contract.ts)

## 已驗證的 Issue 收錄路徑

Project UI 發起。Server Function 與 HTTP Route 共用接線、解析及 Project 用例，兩端按動作驗證結果。伺服器從 Session 取操作者。

Project 操作 （收錄）→ 確認專案管理權 → 確認 Repository Issue 讀權；確認 Repository Issue 讀權 → Project × 來源 Issue 唯一配對 → 成功回 itemId；Project 操作 （解除）→ 確認專案管理權 → 只寫 Project 收錄資料 → 成功僅回狀態。

Issue 仍歸 Repository。[用例](../application/project-manage-issue-items.command.ts) · [跨 Owner 與重送驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/repository-issues.spec.ts)

## 實作基準與目標模型

| 概念                          | 所有權、一致性與操作                                                                                                                                                                                                       | 目前交付                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Project                       | User 或 Organization 擁有的協作容器。Owner 內編號、建立意圖與名稱由 Project 維護。關閉可重開；刪除清除專案自有內容。                                                                                                       | 建立、查詢、改名、關閉、重開與刪除。刪除紀錄保留已核發編號。Owner 可公開或撤銷容器標題，來源資料另循來源權限。逐專案角色待開發。                                                                                                                                                                                                                                                                                                                                   |
| Project Item 與 Draft Issue   | Item 是收錄身分。Draft Issue 是尚無來源 Repository 的專案內容。轉正需 Project 管理權及目的庫建立 Issue 資格。建立 Issue 與繫結原 Item 在同一交易完成，保留 Item 身分、排序與欄位值。解除收錄後重送原轉正命令不會重建收錄。 | [建立草稿](../application/project-create-draft-issue.command.ts)、草稿查詢、Issue 收錄與解除。[原子轉正](../application/project-convert-draft-issue.command.ts)保留 Item 身分。原草稿建立資料只用於辨識重送；清單在單次查詢中解析當前來源。[Item 封存與還原](../application/project-set-item-archived.command.ts)只改變專案呈現，草稿支援內容版本化編輯與退役。                                                                                           |
| Repository Link               | 專案與同 Owner 庫的導覽關係。Item 可跨 Owner 收錄。解除導覽、解除收錄各有獨立效果。                                                                                                                                        | Repository 的 Projects 頁籤可連結、解除及重讀。參見[導覽連結契約](../application/project-manage-repository-links.command.ts)。                                                                                                                                                                                                                                                                                                                               |
| Field、Field Value、Iteration | Field 是專案欄位定義，Value 是 Item 對該 Field 的型別化取值。同專案限定、單選選項歸屬、Iteration 所屬欄位與值寫入一併驗證。Iteration 設定維護時段，調整顯示名稱保留識別。                                                  | Text、Number、Date、Single select 欄位及項目值已接入持久化、交易、RPC 與 Table，待 CI 驗收。欄位改名、增加／更名選項及刪除已接線；隔離 Emulator 與正式瀏覽器流程已驗收；選項及週期明示移除、單選預設值已接線。Iteration 已提供明確起訖日期、非重疊週期、穩定 ID 與項目引用；可依起始日及持續天數產生三個週期，仍由來源定義驗證非重疊。來源標題、編號、結案原因及有效 Milestone（含期限）從授權來源查詢投影；Project Date Field 與來源 Milestone 各自保有原始事實。 |
| View、Filter、Sort、Group     | View 保存版型與查詢設定。篩選、排序、分組是設定值。Table、Board、Roadmap、Matrix 消費同一組獲授權的項目。刪除 View 僅清除該視圖設定。                                                                                      | [已儲存表格視圖](../application/project-manage-views.command.ts)支援名稱、標題篩選及排序。Board 已支援單選或 Iteration 欄位分組及欄位值移動；Roadmap 已提供來源期限或 Project Date／Iteration 欄位設定與未安排區。Matrix 已支援工項對齊、統計與逐格檢視。                                                                                                                                                                                                       |
| Status、Workflow              | Status 是單選規劃欄位。Workflow 是專案的事件、條件與具名動作設定。事件重送須有相同效果，執行時驗證現行權限。狀態同步的 Owner 與選項條件見 [Item 規則](domain/planning/project-item.md)。                                     | 新建 Project 原子建立 Status 單選規劃欄位；既有 Project 可明確新增，最多一個有效 Status，不自動重分類舊欄位；不寫入 Issue 結案狀態。Workflow 與同步規則待開發。Repository Actions 有獨立的執行模型。                                                                                                                                                                                                                                                               |
| Insights                      | 圖表設定歸 Project，統計從有權讀取的項目導出。歷史趨勢須有帶時間的事實來源，並於讀取時套用可見範圍。                                                                                                                       | 尚無圖表設定、歷史資料或正式報表。                                                                                                                                                                                                                                                                                                                                                                                                                                 |

公開 UI 型別 [Project](../../../app/features/project/project-public.entry.ts) 沿用讀取 Port 的 [ProjectListEntry](../application/project-list-my-projects.out-port.ts)，描述清單讀取投影，包含可見收錄、導覽及視圖摘要。領域詞彙 Project 表示具有穩定識別、所有者及生命週期的專案容器。Issue 標題出現在結果中，持久化收錄僅保存引用。[Firestore Adapter](../../../infrastructure/persistence/project/firestore/project-main.server.ts)依[來源契約](ports.md)執行條件讀寫。定義欄位與視圖時，各自維護設定版本；欄位刪除與值寫入競爭時，提交結果必須排除失效引用。

### GitHub 對照與產品差異

GitHub 的 ProjectV2、ProjectV2Item、DraftIssue 與各類 FieldValue 支持分開定位容器、收錄與內容。CLI 分別提供 item-add、item-delete、item-archive、field-create、link 與 close。公開 Roadmap 可由同一專案切換已儲存視圖。本產品沿用此所有權與操作語意。目前 [Project Item](../application/project-list-my-projects.out-port.ts) 支援 Issue 與草稿。Repository 已有 Pull Request，Project 尚未提供收錄 Pull Request 的契約。GitHub 的 Read、Write、Admin 與可見性是設計對照；現行組織成員讀取、有效 Owner 寫入的範圍較窄，必須等 IAM 有對應授權契約後才開放個別協作者。來源撤權後本產品省略受限 Issue，連計數及圖表也須遵守此資訊隔離決策。

[GitHub Projects](https://docs.github.com/en/issues/planning-and-tracking-with-projects/learning-about-projects/about-projects) · [GraphQL Projects](https://docs.github.com/en/graphql/reference/projects) · [GitHub CLI](https://cli.github.com/manual/gh_project) · [公開 Roadmap](https://github.com/orgs/github/projects/4247/views/1)

## 網頁入口與接線

Project 容器以 `/projects/$ownerId/$projectNumber` 定位，名稱可變更。Layout 使用 Session 身分及 Owner 範圍共用清單 Query Options。頁首只呈現清單授權後取得的名稱。所有項目以預設 Table 呈現，與已儲存 Table 共用表格實作；標題篩選與詳情面板分別用 URL 的 filter 與 item 保存。來源 Issue 連結使用授權查詢取得的來源 Owner、Repository 與庫內編號。

| 入口               | Project UI 與後續操作契約                                                                                                                                                                                                                                 |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 容器首頁與視圖頁籤 | 首頁以 Table 列出可見項目，包含空表格及底部草稿入口。以 View ID 建立頁籤並導向 views/$viewId；新增視圖位於共用頁籤列。解析範圍限定所屬 Project；缺少已授權定義時顯示找不到視圖。已儲存視圖可切換 Table、Board、Roadmap 與 Matrix，共用同一組已授權 Item。 |
| View Toolbar       | 首頁可篩選標題。已儲存視圖可設定版型、標題篩選與排序。Board 可依單選或 Iteration 欄位分組，Roadmap 可設定排程來源。Slice 待交付。                                                                                                                         |
| Item Detail        | 使用收錄 ID 開啟詳情，來源 Issue 可回原庫。收錄與解除沿用既有契約與入口。草稿建立後以 Item ID 開啟。轉正後同一 URL 可定位到來源 Issue。                                                                                                                   |
| Insights           | 固定頁面預留授權後的圖表與統計。                                                                                                                                                                                                                          |
| Settings           | 現階段限可管理的操作者。Field、Iteration、Workflow、成員與 Repository 連結將使用設定區的清單與操作表單，逐項接入正式契約。                                                                                                                                |

實作入口見 [Layout Route](../../../app/layouts/project/project-main.route.tsx) 與[清單實作](../application/project-list-my-projects.query.ts)。視圖版型及操作規則由[視圖規則](../../../app/features/project/views/README.md) 維護。

視圖表單共用操作契約的名稱、標題篩選與排序欄位規則，並在送出時回報欄位錯誤。更新與刪除以目前視圖版本提交。[表單](../../../app/features/project/views/project-view-form.view.tsx) · [操作契約](../contracts/project-view-manage-views.contract.ts) · [瀏覽器驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/browser/projects.spec.ts)

Settings 的改名與永久刪除表單共用既有管理用例與 HTTP 入口的輸入解析。Server Function 比對可信 Session 與表單所在身分，寫入時重驗 Owner 範圍。改名保留定位，刪除需明確確認，成功後返回原所有者的專案清單。

關閉與重開保存項目、編號和設定。側欄預設顯示開啟中的專案，有關閉紀錄時可切換清單。兩個操作均帶 expectedVersion，提交處比對生命週期版本與當下 Owner 版本。舊版本重送拒絕寫入，重新讀取後可確認狀態。

[設定摘要可見性](../application/project-set-visibility.command.ts)後，訪客可從容器網址或[公開查詢](../application/project-read-public-container.query.ts)讀取標題。頁面與 HTTP API 共用此查詢。查詢依來源可見性只回傳標題，未公開與查無資料共用同一結果。來源內容、收錄及成員資料維持原有授權。

### 專案項目、已儲存視圖與來源庫關聯

Repository 關聯須符合 Project Owner 且來源庫可寫。草稿名稱先去除空白再檢查長度。Project 清單型別組合可見項目與視圖摘要。[領域實作](../domain/project-planning-project-item.model.ts) · [相關構件](../domain/project-repository-link.model.ts) · [交易與驗收](ports.md)

Project Item 草稿建立、轉正、封存及 Project 可見性由已驗證的 POST RPC 接入。草稿建立成功回傳 itemId，轉正與封存沿用同一項目識別。 [Operation 入口與行為驗收](../../../../docs/development/operations.md#傳輸入口與意圖的雙向對照)

建立 Project 的 HTTP 與 RPC 共用[輸入輸出契約](../contracts/project-create-project.contract.ts)與[建立用例](../application/project-create-project.command.ts)。相同 Owner、操作者、requestId 與標題重送時共用同一份建立收據；更換標題產生衝突。RPC 另核對發出命令時的 Session 主體。[雙傳輸驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/operation-contracts.spec.ts)

## 專案與來源資源

Project 由 User 或 Organization 擁有，以 Owner 內獨立編號定位，清單與側欄顯示專案名稱。Project 擁有收錄、排序、規劃狀態、Field、View 與草稿；欄位值符合欄位型別，Iteration 僅能引用該欄位定義的期間。跨庫顯示來源庫與 Issue 編號。改來源欄位須經來源用例再授權。同 Owner 的庫頁導覽連結與跨 Owner 的 Issue 收錄獨立維護。關閉可重開，永久刪除保留被引用的來源資源。[收錄與狀態同步](domain/planning/project-item.md)

**模組決策。** 保留容器、Item、View 和導覽連結；以草稿轉正檢驗 Project 與 Repository 的分工。待逐專案角色核定後才擴充規劃寫權。

**能力與事實邊界。** 規劃者在 Project 中收錄、組織及呈現有權工作的來源。專案對 Item 身分、草稿、可見性及視圖負責；來源 Issue 的標題、關閉理由與讀權在查閱當下解析。 [領域模組](../../domain-map.md#domain-module-邊界審查) · [本域模型](model.md)

Project 提供群組設定所需的專案識別、Owner 與建立世代。 [群組綁定設計](../../../../docs/design/line/group/interaction.md)

## 擴展與生效條件

逐專案角色、個別 Project Grant、欄位及值的可寫範圍尚待核定。規劃操作在 Project 授權，來源 Issue 異動在 Repository 授權；跨域轉正保留兩端資格與原子提交。Todo 優先由來源 Issue 或既有 Project 規劃呈現，不為投影另造可變工作事實。

Board 與 Table 共用已授權 Item 及欄位值；Board 設定引用同一 Project 內有效的單選或 Iteration 欄位，未填值為獨立群組，群組移動使用既有欄位值命令。引用中的欄位不可退役，應先變更或刪除視圖。

來源 Date Field 的期限提醒透過 IAM 的 Account 個人訂閱。[期限查詢](../application/project-read-project-date-deadline.query.ts)在每次評估與披露時查核目前 Item、Field、來源 Issue 讀權及未結狀態。退休欄位、封存／刪除項目、關閉 Project 或 Issue 停止提醒。內建 status 欄位原始 done 選項視為完成，不推斷自訂標籤語意。

## 工項矩陣

- **MUST** Matrix 依當前可見、未封存且符合視圖篩選的收錄項目建構。以來源庫分區、批次標籤識別分列、模板位置分欄。標題只供顯示。
- **MUST** 每張已對齊 Issue 在所屬格計一次，只有 completed 計入完成數。其他結案原因仍在分母，空格沒有可見收錄，不推斷為未開始或不適用。
- **MUST** 將草稿及缺少有效座標的可見項目列為未對齊，排除在比例之外。無分母時不顯示百分比。
- **MUST NOT** 從規劃欄位推定來源工作已完成，或保存第二份來源工作狀態。

- **MUST** 依工項詢問未完成地點時，只列出該庫該欄至少一張可見且非 completed 的議題，逐筆連回收錄。空格、未對齊與不可見項目不提供推論依據。

## 專案關係探索

- **MUST** 只在具名專案詳細讀取明確請求時取得關係。探索以目前視圖可見且未封存的收錄為邊界，依 Issue ID 對齊，缺少任一端即捨棄該邊。
- **MUST** 上游與下游分別沿阻擋邊逆向與正向探索。每一段兩端都必須明確開啟。父子可導覽但不推導阻擋。
- **MUST** 問句有歧義時列出可選目標，搜尋受限時明示截斷。查詢失敗及權限撤回後不得沿用前一份答案。

- **MUST** 從證據反查議題時依來源庫與固定版次、文件提交位置或里程碑識別對齊，只列當前可見收錄，不以顯示文字推斷連結。

**Current · project** — Current writer and rejection authority remain here until the named cutover. [Target and transfer conditions](../../responsibility-transfer.md) · [L2 review](../AGENTS.md)
