# Feature Contract：管理組織 Repository 基礎權限與團隊讀取授權

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/repository/application/commands/manage-access.ts)
- 自動測試：[測試](../../src/contexts/repository/tests/application/manage-access.test.ts)
- LINE Console／真機：待驗或不適用

## 操作規則

- **MUST** 以同源 Session POST `/api/repository/manage-access`。輸入 `organizationId` 與操作 `inspect`、`set-base`、`grant` 或 `revoke`。只有該組織的有效 Owner 可管理。組織側欄提供設定入口。
- **MUST** 組織基礎權限支援 `none` 或 `read`，既有資料預設沿用 Read。設定基礎權限以 `expectedVersion` 保護。
- **MUST** 授予與撤銷須附 `repositoryId`、`teamId` 及 `expectedVersion`。接受同組織的直接團隊 Read 授權。團隊必須仍有效，撤銷只移除此來源的權限。
- **MUST** Repository 與 Issue 清單及 Project 來源項目使用同一個有效讀取條件。授權不擴大 Repository 管理權。沿用現有規則，具 Repository 讀取權者可以開立 Issue。
- **MUST** 團隊重建使用新的授權身份，舊授權不復活。企業團隊與父團隊繼承另依各自契約處理。

## 操作決策

| 決策 | 操作定義 |
| --- | --- |
| 操作與所有者 | `repository.manage-access` · Repository · 管理同組織團隊給予的讀取權。用例見上方連結。 |
| 操作者與身分 | 使用者從介面操作或透過同源 HTTP 呼叫。平台 Session 驗證操作者。 |
| 資源與授權 | 有效組織 Owner 才能讀寫設定。授權不擴大 Repository 管理權。 |
| 操作入口 | 組織工作區側欄的 Repository 存取設定。 |
| 能力與政策 | 使用既有平台 Session 和來源授權。此操作無需 LINE 專用能力。 |
| 輸入與驗證 | 輸入 organizationId 與操作。寫入帶 expectedVersion，團隊操作另帶 repositoryId 與 teamId。 |
| 狀態與完成條件 | Inspect 只讀。設定基礎權限、授予與撤銷在持久層提交。 |
| 結果與受眾 | 設定結果只回傳給有權操作者。來源清單按當下權限重新讀取。 |
| LINE 呈現 | 使用網站或已登入的 MINI App。無 LINE 呈現模板。 |
| 訊息與動作 | 僅同源 HTTP 回應。無訊息投遞與 action token。 |
| Webhook 接收 | 無 Webhook 入口。跨入口重送由本操作的識別與版本規則處理。 |
| 意圖與並行 | 以 expectedVersion 保護組織狀態。同庫同團隊只有一筆直接授權。 |
| 投遞重試 | 無訊息外送。回應遺失時依本操作的重送或重讀規則確認。 |
| 失敗處理 | 版本不符時重新載入設定。不存在或不屬於組織的對象不得取得授權。 |
| 路由與 Adapter | [POST /api/repository/manage-access](../../src/routes/api/repository/manage-access.ts) 透過 HTTP adapter 驗證並分派。 |
| LINE 入口 | 登入後使用網站或 MINI App。無群組、Messaging API 或 Rich Menu 入口。 |
| 實作與測試 | [組裝與依賴](../../src/contexts/repository/composition/manage-access.server.ts)承接頁首用例。驗收見頁首測試。 |

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | repository.manage-access · command |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · 目標組織與所屬 Repository 的組織團隊 Read 授權 · 目標組織的有效 Owner |
| API 與頁面 | POST HTTP |
| 聊天入口 | 無 |
| 重用 adapter | src/contexts/repository/adapters/out/firestore-access.server.ts |
| Rich Menu | 無 |
| 受眾與降級 | actor · 取得目前授權設定與版本後重試 |
| 冪等策略 | natural-key (organizationId, expectedVersion) · 基礎政策版本競爭時拒絕；團隊授權同一配對至多一筆，重送撤權維持移除 |

[機器契約](./repository.manage-access.json)
<!-- decision:end -->
