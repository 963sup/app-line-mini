# 跨層驗收清單

本表保留尚需實機、產品或交易證據的問題。程式位置以[架構規則](ARCHITECTURE.md)及[領域索引](../docs/domain/README.md)為準。

## adapters

- [ ] 將消費端最小欄位映射與 Firestore 文件編解碼分開描述。前者留在出站轉接器，後者與原生交易留在 Infrastructure。

## app

- [ ] 在依賴說明中分開列出 Feature 與 Loader。保留兩個具名唯讀入口，避免把例外擴大到任意查詢或寫入。
- [ ] 在實機 LINE WebView 以正式授權網域確認定位提示、觸控拖曳及 Google 地圖圖磚。

## bootstrap

- [ ] 確認[來源用例](contexts/collaboration/application/repository-manual-workflow.command.ts) 負責識別語義。評估把雜湊實作交由技術模組提供，組裝層只負責注入。若保留現況，記錄這項例外。

## contexts

群組權責變更的驗收依據見 [REG-01](contexts/responsibility-transfer.md)、[集合對照](../docs/design/line/group-responsibilities-and-acceptance.md#root-collections-and-handover-conditions) 與[互動結果](../docs/design/line/group-binding-and-capabilities.md#interaction-outcomes)。

多地點及組織地圖的驗收證據見 [SITE-FENCE-01](../docs/oracles/workforce/geofence.md) 與 [ORG-MAP-01](../docs/oracles/repository/organization-map.md)。

### Open migration gates

- Reconcile the retained protocol aliases and incomplete Operation evidence before moving writers.
- Rehearse roster and grant changes under simultaneous revocation. Record receipt scope and rollback checkpoint.
- Check the seven persistence mismatches and archived contract history in [transfer proposals](contexts/responsibility-transfer.md).

### Platform acceptance

Extend the [session scenario](../tests/e2e/e2e-preference.spec.ts) with separate evidence for device fallback, account switching during an in-flight request and public profile redaction. Apply [candidate gates](../docs/architecture/adr/0007-platform.md) before opening another context.

## core

- [ ] 盤點呼叫端。若上限屬共同契約就明文記錄，若各來源需求不同則由來源指定，保留現有呼叫結果。

## environments

- [ ] 驗證共用常數不讀取環境，瀏覽器只能取得公開值，伺服器設定不會被打包到客戶端。

## infrastructure

- [ ] 核對持久化實作與集合歸屬。跨模組的共用 Firestore 機制不得持有業務事實。

## routes

- [ ] 在 api/ 下標明 handlers/ 的用途與掃描排除規則，並分開說明 HTTP 公開入口與內部 RPC。

## shadcn

- [ ] 在既有桌機與行動畫面檢查焦點可見性及窄螢幕溢位。
- [ ] 依[驗收案例](interfaces/shadcn/SPEC.md)記錄「按 Escape 關閉允許取消的對話框」的重現步驟、實際結果與證據位置。
- [ ] 分開標示安裝流程與靜態匯入。保留 [components.json](../components.json) 的別名說明，標清 UI 對 hooks 和 lib 的依賴。
