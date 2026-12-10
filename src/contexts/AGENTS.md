# contexts

- **Responsibility**　維護每項業務事實、用例及不變量的單一所有者。
- **Ownership**　Domain、Application、Port、公開契約、章程、詞彙與 Context 測試。
- **Boundary**　Domain 保持業務純度，Application 依 Domain、Port 與必要契約執行用例。禁止匯入 App、Routes、Bootstrap、Infrastructure 或 SDK。
- **Dependencies**　Core 與其他 Context 的 `contracts/index.ts`。同域公開面按下方構件規則使用。
- **Public API**　依[消費者矩陣](../../docs/development/architecture.md#靜態依賴)提供 contracts，按實際需求建立公開面。
- **Placement**　依事實所有者與不變量選 Context，再依業務模組放入 Domain、Application 或 contracts。
- **Naming**　遵循各 Context 的 `language.md` 與下方構件規則。
- **Runtime**　業務核心可共享，I/O 由 Bootstrap 注入 Port。瀏覽器只消費明確的安全契約。
- **Verification**　依根層選測。純規則用 `node --test <測試檔>`，Firestore 整合以 `pnpm firebase:exec 'node --test <測試檔>'` 執行。

- **MUST** 新增構件、公開面、跨域或一致性變更時查 [README](README.md) 相關章節；業務變更讀來源 AGENTS.md、CONTEXT.md、language.md 及適用模組規則。
- **MUST** 新增業務能力、決定或變更 Context 邊界、跨域協作前，先查 [Domain Map](domain-map.md)，確認子域、事實所有者、語意及關係；戰略邊界有變更時同步維護，不能以地圖取代具名契約、來源規則或匯入白名單。

## 跨域關係

- **MUST** 將直接使用另一個 Context 公開契約的來源模組登記在 [Context Mapping](context-mapping.json)。架構檢查依解析後的來源、目標及公開入口核對。

Repository 是業務資源關聯的預設邊界。

- **MUST** 新增或變更跨 Context 協作時，依上下文映射模式圖（見[架構圖面索引](../../docs/architecture/README.md)）確認雙方的業務語言、模型、公開契約及關係。
- **MUST** 用穩定 ID 解析實際歸屬，再按關係的範圍及授權條件檢查。預設同庫，跨庫操作依[具名跨域契約](README.md#具名跨域契約)及其引用的來源規則判定。
- **MUST NOT** 單憑共同 Owner、雙端讀取權或搜尋結果建立跨庫關係。

新增或搬移構件依[安置規範](../../docs/development/context-structure.md)。

修改 Context 內的 `tests/integration` 時，亦須遵守[整合測試規則](../../tests/integration/AGENTS.md)。

## Context 內的構件

- **MUST** Domain 維護聚合、值物件、政策及合法狀態轉移。Application 的 Command、Query、Event Handler 協調用例，Port 由需要能力的內部層定義。
- **MUST** `contracts/index.ts` 提供跨 Context 契約，`client.ts` 提供瀏覽器模型，`application.ts` 提供 Bootstrap 用例，`persistence.ts` 提供 Adapter 所需 Port、模型及不變量。`contracts/operations/` 維護傳輸 schema。其他具名契約依架構矩陣的消費面使用。
- **MUST** Command、Query、輸入解析及組裝使用具體業務動詞與資源詞根，避免 `execute`、`parse`、`perform` 等無法辨識意圖的公開值匯出。傳輸契約的既有 ID 與 wire format 按 Operation 指南維護。
- **MUST** 集合清冊以各 Context 的 `firestore-collections.json` 為依據。無持久集合或尚未實作的 Context 明確記錄此狀態。
- **MUST** 修改某一業務模組的用例、Port、Adapter、契約或 UI 時，另讀來源 `domain/<module>/AGENTS.md`（若存在）。該檔的業務規格經明確引用適用於消費者，其目錄指令不會自動載入兄弟目錄。

## 業務行為與演進

- **MUST** 依根層七項語意與[業務操作模型](README.md#七項業務操作語意)核對受影響用例：可信 Actor、實際 Resource 歸屬與 Action、IAM 授權及來源 Policy、State 與必要 Event。以來源章程維護規格；測試依實際風險區分未授權、已授權但違反業務規則、合法操作及適用重送／並行，確認拒絕不造成被拒絕的業務異動或成功事件。不為七項語意建立固定類別、欄位、流程或重複文件。

- **MUST** 以必須共同成立的不變量決定 Aggregate 及交易邊界，而非以畫面、資料表或 CRUD 形式決定。Command 的資格、前置狀態與拒絕結果由來源用例維護；需要防止競態的判斷須與寫入具相應一致性保證。
- **MUST** Query 不改變業務事實；明確定義可見範圍、排序及適用分頁。事件表達已發生的業務事實，消費者依自身政策及目前有效的來源事實判定後續效果，不把事件通知等同新的授權。
- **MUST** 跨域協作依不變量選擇同步查詢、原子交易或提交後的可靠事件；只有允許延後一致的效果才採非同步。公開契約變更核對實際消費者、已發布格式、ID 與業務語意，遵守根層開發期資料政策，不預建版本框架或雙軌機制。
- **SHOULD** 以具名函式及最小 Port 表達用例需要的能力，優先使用來源模型的既有規則；不為模式完整新增 Aggregate、Service、事件或通用 Handler。
