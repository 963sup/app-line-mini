# Project 領域模型

## 能力與一致性邊界

| 能力         | 模型依據              | 不變量與驗收條件                       |
| ------------ | --------------------- | -------------------------------------- |
| Project 規劃 | Owner、專案識別與版本 | 關閉容器不關閉工作                     |
| Item 收錄    | 項目識別與來源引用    | 解除收錄保留來源，跨專案的值獨立       |
| Draft 轉正   | 草稿內容與目的 Issue  | 同次建立並替換引用，保留欄位及封存狀態 |
| View 投影    | 讀者與當前來源資格    | 計數和內容採相同可見範圍               |

以下依[章程](CONTEXT.md)區分來源與衍生結果。驗證時固定身分及版本，分別比較成功、拒絕和重送後的狀態。

## 容器與工作身分

[版本與重送驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/project/tests/domain/project-field.test.ts)區分生命週期與公開設定。關閉與重開須符合當前版本。公開設定及草稿編輯接受上次相同命令的立即重送，初始零版沒有前版。[Item 編輯](../domain/project-planning-project-item.model.ts)要求欄位定義與所指 ID 一致，封存與欄位重送均重驗來源 Issue。清空欄位值保留版本，草稿刪除只保留墓碑，過期寫入均不得復活內容。

Project 判定拒絕、重送或轉正，保留原 Item 的欄位值。Repository 在同一交易核對目的庫與來源 Issue。見[草稿轉正對照案例](domain/planning/project-item.md#spec-對照案例)與[共同交易](../../../../docs/development/architecture.md#共同交易)。

Project 根有穩定 ID 與 Owner 內編號；名稱、生命週期及摘要可見性由專案控制。建立收據將 Owner、操作者及請求和建立結果關聯；改名或重新開啟延續原識別。刪除保留編號治理。[專案規則](../domain/project-planning-project.model.ts) · [生命週期 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/project/tests/integration/project/project-lifecycle.test.ts)

Item 是專案內實體。草稿持有自己的文字。轉正須具目的庫 Issue 建立與 Project 管理資格，原 Item 改指新 Issue。列出 Item 時依當前來源權限解析標題、編號及狀態；取消收錄後重送舊轉換不能重建關係。封存旗標只影響專案中的 Item。Project–Repository 導覽 Link 限同 Owner，Item 收錄可跨 Owner，兩者有獨立生命週期。[Item 模型與驗收](domain/planning/project-item.md) · [導覽關係](../domain/project-repository-link.model.ts)

View 是以自身 ID 與版本維護的設定實體，Filter、Sort、Layout 為值。已儲存視圖以版本防止過期覆寫。Matrix 使用來源庫回傳的有效標籤和模板位置。欄名取目前排序中該欄第一張可見議題的標題，識別保持獨立。讀取視圖仍從有權項目構成。型別保留的版型值不代表已交付 UI。欄位、Iteration 與專案 Workflow 的目標由[交付表](CONTEXT.md#實作基準與目標模型)維護；來源 Issue 事件及建立結果歸 Repository。[View](../domain/project-tracking-project-view.model.ts)

[根集合登記](firestore-collections.json) · [操作與驗收](ports.md)

**邊界裁定。** `project-item` 維護草稿與收錄語意，「已解析項目」由查詢 Port 表達。寫入只認 Item 身分與來源定位，讀取按觀看者取得 Issue 欄位。`repository-link` 的同 Owner 規則僅適用導覽。`project-view` 的版本只保護設定；編輯 View 不需對每一筆 Issue 加鎖。四個現行模組均留在 Project。草稿轉正是具名跨域交易，未引入通用跨域事件。[轉正 Port](../application/project-convert-draft-issue.out-port.ts)

**Item 與讀取契約。** [草稿規則](../domain/project-planning-project-item.model.ts)保護來源 Item 寫入；[查詢 Port](../application/project-list-my-projects.out-port.ts)擁有 ProjectItem 投影，包含每次讀取依 Repository 資格解析的 Issue 欄位。轉正重送須指向由原草稿建立的 Issue，並重驗當前目的庫讀權。一般收錄保有自己的 Item 識別與操作入口。

## 工作清單

Project 獨立工作清單持有待辦和完成時間。來源 Repository 用來重驗目前管理權與歸屬世代，待辦保留未知日期和原始指派標籤。未結待辦可更新或清除到期日，寫入前比對目前日期。完成後拒絕再修改。[程式入口](../application/project-manage-project-task.command.ts)

群組設定以專案 ID 定位；顯示編號依 Owner 分區。 [群組綁定設計](../../../../docs/design/line/group/interaction.md)

直接建立時由使用者選定可管理的 Repository，仍可無 Project ID。未結待辦可更名及改期，寫入檢查先前讀到的名稱與日期，以防並行覆蓋。

- project.task.moveToProject → 來源未完成、未指派、非群組，名稱及日期吻合？；來源未完成、未指派、非群組，名稱及日期吻合？ （否）→ 拒絕；來源未完成、未指派、非群組，名稱及日期吻合？ （是）→ 同一個人 Owner 的開啟 Project 有 Status／Todo；有期限時已選有效 Date Field？。
- 同一個人 Owner 的開啟 Project 有 Status／Todo；有期限時已選有效 Date Field？ （否）→ 拒絕；同一個人 Owner 的開啟 Project 有 Status／Todo；有期限時已選有效 Date Field？ （是）→ 同一原生交易：來源 movedTo 收據＋目標草稿；同一原生交易：來源 movedTo 收據＋目標草稿 → 重送只回仍有權的同一 Item；刪除後不復活。

草稿採穩定 Item ID、既有預設值、Todo 覆蓋 Status 預設及明示日期值。來源移交後不列出、不可異動或復用原 ID。無新集合、可變事實雙寫或歷史掃描與修改。

## Project Field

Field 與 Field Value 由 Project 所有，各自保留版次。新增欄位使用同 Project 的穩定 ID，欄位名稱在 Project 內不重複。每個 Project 最多 50 個欄位，包含退役識別。每欄最多 50 個有效選項及 1,000 個退役 ID，單選選項 ID 在欄位內唯一。

**定義與取值**。欄位定義重送相同內容可沿用原版，實際編輯、退役或更新欄位值時須能安全產生下一版。舊定義無版本時以 0 作為初始版本，新增欄位從 1 起算。欄位名稱與選項依定義版本更新，可增加、更名、重排選項並保留既有 Option ID。

- 要移除什麼？ （選項或 Iteration 週期）→ 以定義版本及退役 ID 集合提交，舊 ID 不可復用；以定義版本及退役 ID 集合提交，舊 ID 不可復用 （既有 Item 引用失效）→ 授權投影顯示 null，保留原值版本，不回填；以定義版本及退役 ID 集合提交，舊 ID 不可復用 （移除預設選項）→ 清除預設。
- 要移除什麼？ （整個欄位）→ 仍有視圖引用？；仍有視圖引用？ （是）→ 拒絕退役；仍有視圖引用？ （否）→ 終止定義並保留識別，不改來源 Issue。
- 終止定義並保留識別，不改來源 Issue → 授權投影排除該欄位，拒絕後續值寫入。

退役欄位的值保留供後續保留與清除政策決策，識別計入上限以避免無限累積。Item 內版本化欄位值經交易驗證型別、欄位歸屬、來源讀權及目前版本。清除保留 null 與版本，草稿轉正保留值，解除收錄刪除 Item 自有值。摘要不讀欄位或值，來源 Issue 不受欄位異動影響。

**預設與週期**。單選預設值在新建草稿及收錄 Issue 的交易內固定，修改預設不變更既有項目。Iteration 可指定起始日和持續天數產生三個明確且連續的週期，仍可自訂起訖與間隔。週期由欄位定義持有，日期包含起訖日，不得重疊。Item 只保存週期 ID，日期修改不需改寫 Item。

**視圖**。Board 引用本 Project 有效單選或 Iteration 欄位，移動卡片修改相同的 Field Value。[Roadmap 現行畫面](../../../app/features/project/views/project-roadmap-view.view.tsx)依下圖決定排程。Milestone 期限由來源授權查詢投影，不複製到 Project 欄位。

- 已指定 Iteration 欄位？ （是）→ 取 Item 所選週期的起訖日；已指定 Iteration 欄位？ （否）→ 依日期欄位取開始日，是否指定結束欄位？；依日期欄位取開始日，是否指定結束欄位？ （是）→ 取該欄位值。
- 依日期欄位取開始日，是否指定結束欄位？ （否）→ Issue 取 Milestone 到期日，草稿無此來源；取 Item 所選週期的起訖日 → 可用日期；取該欄位值 → 可用日期。
- Issue 取 Milestone 到期日，草稿無此來源 → 可用日期；可用日期 （兩端都缺或起日晚於迄日）→ 未安排；可用日期 （只有一端）→ 以該日作為起訖日。
- 可用日期 （兩端有效且順序正確）→ 依起訖日排程。

關係探索是單一專案收錄及其可讀來源的暫時投影。來源端點以 Issue ID 串接，地點以庫內標籤識別，欄位以模板位置識別。位置、里程碑和固定證據只作佐證。答案保留經過的工作，無獨立生命週期。

**Current · project** — Keep entity identity, value equality and aggregate versions intact during path changes. [Target and transfer conditions](../../responsibility-transfer.md) · [L2 review](../AGENTS.md)
