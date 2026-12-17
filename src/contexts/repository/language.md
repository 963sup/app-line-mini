# Repository 通用語言

儲存庫識別 → Owner ID 表示當前歸屬；儲存庫識別 → Repository ID 跨更名與移轉維持穩定；Repository ID 跨更名與移轉維持穩定 → Issue number 僅在庫內 Issue 命名空間有效；issue.closed 代表來源工項已關閉 → 個人成就另有條件；issue.closed 代表來源工項已關閉 → 通知送達另有條件。

Discussion Reply 是同一 Discussion 內指向一則頂層留言的回覆。父留言 ID 與被採納答案 ID 各自表達不同關係。Comment Reaction 是同一留言、Actor 與固定反應類型的唯一關係，不是新留言或內容修訂。Comment Revision 是單筆留言目前本文的並行控制版次，不是 Issue 或 Discussion 的狀態版本；刪除標記保留識別、移除者與回覆關係，但不保留可讀本文或舊文。Comment History 為活躍留言最近 20 個已實際保存的被替換版本，不將缺失歷史當作已保存。

- Repository 是資源的來源容器及授權範圍。
- Issue 是 Repository 內可指派、可追蹤的工作。[結案原因](domain/issue/issue.ts)使用 `completed`（完成）、`not_planned`（不計畫處理）或 `duplicate`（重複）。三者都表示已關閉，只有完成符合首次完成成就。工作版本、內容版次及單筆留言版本各自檢查。
- Issue Template 是供個人保存的工序標題清單。使用者可在「模板」管理清單。 [模板入口](../../app/features/repository/issue-template/issue-templates.tsx)
- Project Item 以穩定 Issue ID 參照來源工作。

- Discussion 是以 Category 組織的討論。答案是討論內被採納的留言。
- Wiki 是庫內文件區，Wiki Page 是可編輯與定址的頁面。
- Issue 的檔案證據引用 [Content File Revision](../resource/domain/information/file/README.md) 的既有固定版次。
- Label 是庫內可多選的分類。Milestone 是庫內具期限或狀態的工作目標，每筆 Issue 同時至多指向一個 Milestone。
- Reference 以來源 Repository 與穩定資源 ID 定位；顯示編號仍須連同資源路徑命名空間使用。

- 容器公開摘要包含顯示標題。Owner 依版本變更可見性，私人是初始狀態。

- Actions 是 Repository 的自動化能力與頁籤。Workflow 定義一次可觸發的工作流程，Workflow Run 記錄一次觸發與採用的 Workflow 版本。IAM Action 表示待授權的操作。 [Actions 規則](domain/actions/README.md)

- Question 是可採納答案的 Discussion 分類格式。Answer 是該討論選定的留言引用；採納答案與關閉討論是獨立操作。

庫內工作與活動的實作語意及來源規則見[業務模組](domain/issue/mentions.ts)與[章程](CONTEXT.md)。

Repository Participants 是本平台的活動投影。Collaborator 取自目前有效授權，Outside Collaborator 另要求組織外身分與直接協作授權。撤權不刪除活動或 Issue 成果。

**CheckInSession（簽到簽退紀錄）**是某人已成立的簽到與可選的同世代簽退，未配對並非待履約義務；時間差不是工時。**ActiveCheckIn（當前簽到指標）**以全域 User 為唯一鍵，跨庫與 Owner 定位最多一筆有效場次，不是位置追蹤或歷史紀錄。有效配對資格的終止不證明物理離開，失效指標可依章程被替換，不補造簽退。Pulse 中的「活動」亦可指一次 Issue 關閉。

**Issue Relation Graph（Issue 關係圖）**管理 Issue 間的父子及阻擋關係。關係具有端點、種類及方向，來源庫定位與查權，圖版本序列化同種關係的競爭修改並保護全圖規則；Issue 版本保護指派、關閉及重開等單筆狀態。

**Workflow Run** 記錄庫內流程一次執行。**跨庫後續工作收據（Follow-up Run）**記錄已關閉來源 Issue 的具名意圖與成功建立的目的 Issue。**個人成就**是 Account 對當事人的授予事實。後續工作須明示發起，Issue 關閉本身不會建立目的 Issue。

RepositoryCreation 是成立容器與版本狀態的完整領域建立計畫；Repository Reference 只識別既有容器，不具建立語意。VersionState 是來源 Branch Directory、Commit History、Tag、Pull 及 Fork 的有界版本模型，不是 Port 或讀取投影。

Commit 是一次不可變的版本化內容 Snapshot；Parent Commit 是直接父提交，Root 沒有父提交，三方合併產生的提交有兩個父提交。Branch 是庫內命名的分支；新建庫已有預設 main，HEAD 為 null 的 Unborn Branch（未提交分支）不代表存在 Commit。Push 核對預期 HEAD；首次提交建立唯一 Root，後續為快轉候選。Fork 是獨立 Repository 的衍生譜系，不複製即時業務狀態。Pull Request 固定來源與目標 HEAD 並提出整合意圖；Merge 可快轉時沿用來源提交，分歧時依共同祖先與文件衝突判定能否三方合併。Data document 是獨立版本化文件，格式為純文字、JSON 物件、JSON 陣列或區塊文件，邏輯 ID 在同一譜系保持穩定，不是既有 File／Wiki 資源。Fast-forward 只接受目標 HEAD 的後代；跨庫接受時在目的庫保留合法複製的不可變歷史。詳見[最小模型與正式操作](model.md#資料版本控制最小-domain-module)。

Issue Content Revision 是標題／本文的來源版本；它不是指派、關閉或留言序列。IssueEdited 是實際內容變更成立的來源事實。

Workflow Trigger 是 Workflow 的啟動條件（手動、每日時間槽或具名來源結案事件），Workflow Run 是實際執行紀錄；不以 Project Iteration 代替觸發。Announcement Format 是 Discussion 的協作公告格式；Publication Version 與討論開關及留言版本分立，Withdrawal 終止來源披露。Content 的獨立公告不因此移交。

## 收件匣與訂閱

Thread 的 version 對應來源指派版本。subscribedSince 記錄恢復訂閱或由僅關注轉為個別訂閱的接收起點。Watch 的 since 則屬一對 User 與 Repository。Read、Saved 與 Done 可分別設定。

| 詞彙            | 在此上下文的意義                                                                                                                  |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Assignment      | Repository 記錄的指派變更，包含來源 Issue、版本與接收者。                                                                         |
| Notification    | 特定接收者因來源事件而取得的收件匣項目。來源通知在既有讀取契約以 `AssignmentNotice` 表示，接收者設定的狀態以 `NoticeState` 表示。 |
| Thread          | 同一收件者、儲存庫及具種類的來源資源通知歷程，以穩定 Thread ID 進行單筆與批次操作。                                               |
| Subject、Reason | 來源資源與接收原因：指派、提及、參與、資源訂閱、Watch、審查請求。                                                                 |
| Read（已讀）    | 接收者的閱讀標記，可手動設定，不授予來源讀權。                                                                                    |
| Saved（已儲存） | 在「已儲存」檢視保留通知串，與處理狀態獨立。                                                                                      |
| Done（已處理）  | 將通知串移出收件匣，保留閱讀、儲存與訂閱狀態，不改變來源工作事項。                                                                |
| Watch           | 使用者針對 Repository 的關注設定。                                                                                                |
| Subscription    | 使用者針對特定資源的訂閱關係。                                                                                                    |

資料歸屬、已接通的原因與驗收入口見 [Context](CONTEXT.md)。

**候選派送群組**是事件發生時符合條件、可排入工作的群組。**可派送**還要求工作執行時同一版綁定與有效來源；**平台接受**由實際傳輸結果決定。

**Thread 訂閱（Thread Subscription）**控制後續來源事件可否重新開啟該通知串，其恢復時點是接受新事件的起點。**Repository Watch** 是收件者對來源庫的另一個訂閱，鍵與生命週期各自獨立。

Mention 是來源內容新增的有效提及原因，收件匣獨立決定接收；同一 Issue Thread 的指派與內容提及序列不可互相比較。

## 操作意圖與活動事實

Action 是請求，Activity 是已接受並提交的事實。下表使用領域名稱，傳輸字串以 [契約](../resource/contracts/activity.ts) 為準。

| 意圖          | 成立事實        | 語意     | 狀態                                 |
| ------------- | --------------- | -------- | ------------------------------------ |
| `CheckIn`     | `CheckedIn`     | 簽到     | `check-in` → `activity.checked-in`   |
| `CheckOut`    | `CheckedOut`    | 簽退     | `check-out` → `activity.checked-out` |
| `StartTravel` | `TravelStarted` | 開始移動 | 候選                                 |
| `EndTravel`   | `TravelEnded`   | 結束移動 | 候選                                 |
| `StartBreak`  | `BreakStarted`  | 開始休息 | 候選                                 |
| `EndBreak`    | `BreakEnded`    | 結束休息 | 候選                                 |

上述移動與休息為舊提案的候選名稱。現行操作見 [Human](../resource/ports.md#人力操作)，不發出上述候選事件。拒絕不產生成功事實，命中既有收據不再發出事件。
