# repository

- **Responsibility**　儲存庫、Issue、Discussion、File、Wiki、活動、星標與來源事件。
- **Ownership**　來源資源、授權所需事實及其集合由 Repository 維護，Contract 履約與 Project 規劃分屬各 Context。
- **Boundary**　跨庫協作依具名契約，所有投影沿用來源授權，業務事件與投遞機制各有所有者。
- **Dependencies**　依[Context 共通依賴](../AGENTS.md)。
- **Public API**　來源資源、事件與 Event Bus Port 經 `contracts/index.ts`，其餘依消費者公開面。
- **Placement**　各資源的 Domain／Application 分業務模組，局部不變量依下方連結。
- **Naming**　依本目錄 [language.md](language.md) 與父層構件規則。
- **Runtime**　繼承 Context 的共享業務核心與 Port 注入約束。
- **Verification**　依 [CONTEXT.md](CONTEXT.md) 選正式入口與測試，命令依父層 Verification。

- **MUST** 修改 Issue 或 Discussion 狀態時，從各自的 Domain 判定合法轉移。Firestore Adapter 在同一交易中核對來源庫、關聯資源和版本，再保存變更及既有事件。

[章程](CONTEXT.md) · [通用語言](language.md) · [跨域規則](../AGENTS.md)

## 不變量

- **MUST** Issue 與 Discussion 的內部狀態命令引用各自 Domain 的型別。公開契約獨立維護跨域消費者使用的欄位與相容性，依架構驗證器約束其匯入方向。

- **MUST** `Repository` 必須由 `User` 或 `Organization` 擁有。
- **MUST** `Issue`、`Discussion`、`Wiki` 必須隸屬於 `Repository`。
- **MUST** 流水編號在 Repository 與資源路徑的命名空間內唯一，且已核發編號不得重用。
- **MUST** `Label`、`Milestone` 由 Repository 統一管理，但各資源依自身規則使用。
- **MUST** `Reference` 統一管理 Repository 內的資源引用與定位。
- **MUST** Repository 僅有一個 Owner。Contract、File 與 Issue 各自有唯一的來源 Repository。Contract 由 [Contract 上下文](../contract/AGENTS.md)維護約定與履約，Repository 提供其來源歸屬與存取決策所需的事實。

- **MUST** 預設以同庫約束證據引用及履約追溯，使用伺服器解析的實際 Repository 驗證。Project 收錄、跨庫 Sub-issue 與跨庫阻擋依[跨庫契約](../AGENTS.md#跨域關係)處理。
- **MUST** 更名或移轉 Repository 時保留容器及來源資源的穩定 ID。移轉時重新評估授權與同所有者的 Project 導覽連結。刪除或清理前須檢查仍受保留義務保護的證據及合約。
- **SHOULD** 以穩定識別組合成 Reference 值物件。
  領域細則見 [Issue](domain/issue/AGENTS.md)、[File](domain/file/AGENTS.md) 與 [Actions](domain/actions/AGENTS.md)。

## Repository Event Bus

- **MUST** 當 Repository 的狀態轉移需要觸發獨立業務反應時，先重用[公開事件契約](contracts/index.ts)。來源操作透過該契約的 Event Bus Port 將狀態、具穩定 ID 的事件及待投遞紀錄寫入同一交易，提交後才派送。
- **MUST** 在 [Composition Root](../../bootstrap/events/repository-event-bus.server.ts) 登記訂閱者。各 Context 自行判定業務結果，將持久化副作用與投遞確認原子提交。驗收須涵蓋單一訂閱者失敗後來源狀態仍成立、其他訂閱者可完成，以及並行重送不重複產生副作用。[故障恢復驗收](../../../tests/integration/issue-achievement.test.ts)
- **MUST** 訂閱者只在當次消費回呼使用交易範圍，由持久化 Adapter 確認投遞。訂閱簽章使用來源事件與範圍型別。
- **MUST** 依領域事件製作 Insights 等唯讀投影時，以來源庫目前的讀取權授權，依事件 ID 與發生時間統計。Actions Run 與投遞次數僅用於執行追蹤。

## 驗收

- **MUST** 驗收各資源命名空間並行建立後的定位唯一性與可重讀性，以及移轉後的穩定識別。
- **MUST** 封存保留授權讀取及歷史，於持久化邊界阻擋來源內容寫入。封存、解除封存及可獨立執行的治理操作依[生命週期契約](../../../tests/integration/resource-lifecycle.test.ts)。

## Activity

- **MUST** 組織 Repository 的活動只允許具有組織成員資格及該 Repository 讀權的操作者本人打卡。有效 Owner 可讀取組織在該庫的活動紀錄。Repository 公開摘要不公開活動資料。
- **MUST** 同一操作者在同一活動範圍最多一筆進行中紀錄。使用伺服器時間，將活動、重送憑據與 Repository Event Bus 事件同筆交易提交。移轉後的新 Owner 只讀取自己的活動範圍。
- **MUST** 每次簽到或簽退各嘗試取得一次定位，座標、精度與裝置定位時間保存在該次紀錄。未啟用地址物理圍籬時，未定位仍可打卡，保留未取得狀態。啟用時須確認定位精度範圍完整落在單一地址的圍籬內。經緯度僅供具活動讀權的本人及管理者備查。
- **MUST NOT** 將活動經緯度傳入 Event Bus 或外部通知。

星標相關實作遵守[星標契約](CONTEXT.md#星標契約)，活動摘要遵守 [Pulse 規則](domain/pulse/AGENTS.md)。

- **MUST** Repository 與 Issue 各自維護 Participants 查詢。先授權來源資源，再由可見活動或 Issue 作者、目前指派與留言作者推導名單。
- **MUST NOT** 持久化 Participant 名單、從 Participant 推論讀寫權，或讓活動定位進入公開活動摘要。

- **MUST** 對既有具名摘要讀者及舊分享連結維持摘要讀權。變更協作角色時比對授權版本，並在庫內寫入交易再次核查所需能力。
- **MUST NOT** 以 Participant、Contributor、Watcher、Star 或待接受邀請取得協作權限。
