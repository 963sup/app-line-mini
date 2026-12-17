# Issue 領域契約

[現行架構 · 領域模組的開發基線](../../../../../docs/development/architecture.md#領域模組的開發基線)

- Issue 隸屬於唯一的來源 Repository，穩定 ID 用於跨資源關聯，顯示編號在 Repository 範圍內解讀。Issue 自己管理內容、指派、執行、驗證、關閉及重開。
- [Issue 關係圖](../../../iam/domain/relationship/issue-hierarchy.ts)管理端點間的邊。Sub-issue 以 Issue 到 Issue 的拆解關係表達，子項最多一個直接父項。拒絕自連與循環。重掛父項時，父項唯一和圖無環的檢查須與寫入處於同一一致性邊界，涵蓋並行提交。

- 工項關係 （跨庫拆解）→ 兩庫至少 Triage；兩庫至少 Triage （新建子項）→ 另需目的庫開立權；兩庫至少 Triage （附加既有子項）→ 跨庫全圖查核。
- 另需目的庫開立權 → 跨庫全圖查核；跨庫全圖查核 → 唯一直接父項、每父最多 100 個直接子項、最多 8 層；工項關係 （跨庫阻擋）→ 命令端 Triage、對端可讀。
- 命令端 Triage、對端可讀 → 同向配對唯一；唯一直接父項、每父最多 100 個直接子項、最多 8 層 → 拒絕自連及循環；同向配對唯一 → 拒絕自連及循環。
- 拒絕自連及循環 → 分別判定兩端可見性；唯一直接父項、每父最多 100 個直接子項、最多 8 層 → 並行重掛時，唯一父項與無環查核須和寫入共同成立。

[建立與留言收據](publication.ts)先核對原始意圖。工項修訂後重送建立請求，僅由同庫同工項的首版事件還原提及者。留言重送須符合原文收據且未刪除，不重算提及、不推進協作版次、不重發事件。

證據引用限定同庫。

- 支援獨立開立 Issue 或引用同庫檔案版本。文件區塊可透過 ResourceRef 引用 Issue，引用不變更工作狀態。
- [跨庫後續工作](../../model.md#跨庫後續工作)從已關閉的來源 Issue 明示建立同 Owner 另一庫的 Issue，保留原 Issue，且不建立父子或阻擋關係。以[成功收據](follow-up.ts)辨識重送。
- 解除拆解或依賴時保留兩端 Issue。關閉父項只變更父項。Issue 關閉須區分 Done、Not planned 與 Duplicate。Project 的欄位同步仍屬目標；同 Owner Project 日後若啟用 Issue 狀態同步且選項符合[專案項目契約](../../../project/domain/project-item/README.md)，經來源用例更新 Issue。上述操作都保留既有履約驗收。

### 移轉目標模型

- 獨立移轉命令 → 開啟中、同 Owner 且兩庫授權？；開啟中、同 Owner 且兩庫授權？ （否）→ 拒絕；開啟中、同 Owner 且兩庫授權？ （是）→ 私有來源移至公開庫？。
- 私有來源移至公開庫？ （是）→ 拒絕；私有來源移至公開庫？ （否）→ 提交前處理因移轉失效的庫內關係；提交前處理因移轉失效的庫內關係 → 保留穩定 ID，目的庫核發編號。
- 保留穩定 ID，目的庫核發編號 → 重新授權來源，歷史驗收維持原證據。

[Issue 讀取模型](read-model.ts)保留來源工作、留言及時間軸的獨立版次。[視圖](select-issue-view.ts)僅篩選已授權資料；[參與者](../../../iam/domain/relationship/collaboration.ts)彙整已知作者、現任受派人及留言作者，不提供讀取資格。

## 驗收

- 驗收涵蓋跨庫掛接、解除關係、循環及並行重掛。兩筆競爭寫入不得為同一子項建立兩個父項或形成循環。

[對應驗收](../../tests/application/issue/manage-issue.test.ts) · [對應驗收](../../tests/integration/issue/manage-issue-relations.test.ts)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[edit-issue.ts](../../application/commands/issue/edit-issue.ts)、[run-follow-up.ts](../../application/commands/issue/run-follow-up.ts)、[manage-issue.ts](../../application/ports/in/issue/manage-issue.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

驗收範圍為同號工項的來源隔離及合法狀態轉移。

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

R1 與 R2 各有第 7 號工項 （只關閉 R1 關閉，R2 不變 並按庫與編號重讀）→ R1 關閉，R2 不變；R1 與 R2 各有第 7 號工項 （沒有新狀態轉移）→ 不得追加第二筆關閉歷史；R1 與 R2 各有第 7 號工項 （只對 R1 關閉，R2 不變 的工項重開後再關閉）→ 新增關閉事件；R2 不變。

[交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [issue.ts](issue.ts) · [相關測試](../../../../../tests/integration/repository-lifecycle.test.ts)

<a id="spec-圖解"></a>

### 圖解

圖中名稱描述意圖與事實。

IssueDetail 的 CloseIssue 成功產生 IssueClosed；ReopenIssue 成功產生 IssueReopened。只處理同一工項，拒絕不產生成功事件。

## 施工順序

## 待核對

- [ ] 比對兩個庫內同號 Issue 的狀態，確認關閉操作只影響目標工項，附操作與測試路徑。
