# Feature Contract：變更 Owner 成員資格或撤銷直接指派

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/iam/application/commands/change-owner-eligibility.ts)
- 自動測試：[測試](../../src/contexts/iam/tests/application/change-owner-eligibility.test.ts)
- LINE Console／真機：待驗或不適用

| 決策 | 操作定義 |
|---|---|
| 操作與所有者 | iam.change-owner-eligibility 支援 add-member、remove-member、revoke-owner。 |
| 操作者與身分 | 同源 HTTP 請求以平台 Session 識別使用者。 |
| 資源與授權 | 以目標帳戶的有效成員與直接 Owner 指派共同判斷。 |
| 操作入口 | 私人 HTTP API。 |
| 能力與政策 | 沿用平台 Session 與 IAM 授權。 |
| 輸入與驗證 | action 選取 add-member、remove-member、revoke-owner。accountId 使用帳戶種類與 UUID；異動既有資格需附 expectedVersion 與 userId。 |
| 狀態與完成條件 | 建立時原子寫入首位 Owner；異動須通過版本及剩餘 Owner 檢查。 |
| 結果與受眾 | 僅對操作者回應；查閱限有效 Owner。 |
| LINE 呈現 | 此操作使用私人 HTTP。 |
| 訊息與動作 | 以 Session Cookie 辨識；無外送。 |
| Webhook 接收 | 由同源 POST 觸發。 |
| 意圖與並行 | 建立以帳戶 ID 去重；異動採版本比對。 |
| 投遞重試 | 本地資料異動無外部投遞。 |
| 失敗處理 | 未登入 401、授權不足 403、無效輸入 400、版本衝突或最後 Owner 409。 |
| 路由與 Adapter | POST /api/iam/change-owner-eligibility。 |
| LINE 入口 | 供登入後的網站或 MINI App 呼叫。 |
| 實作與測試 | 用例與自動測試見頁首。 |

## 可觀察的驗收條件

| 情境 | 動作 | 預期結果、可見受眾與副作用 | 測試或真機驗證位置 |
|---|---|---|---|
| 僅餘一位有效 Owner | 移除資格 | 拒絕且維持版本 | 帳戶並行測試 |
| 同時撤銷兩位 Owner | 兩個入口提交同一版本 | 恰有一次寫入成功 | 帳戶並行測試 |

[跨入口並行驗收](../../tests/integration/ownership.test.ts) · [Session HTTP 驗收](../../tests/browser/scaffold.spec.ts)

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | iam.change-owner-eligibility · command |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · Enterprise 或 Organization 的 Owner 狀態 · 建立者初始化；後續由目標帳戶的有效 Owner 管理 |
| API 與頁面 | POST HTTP |
| HTTP 錯誤 | last-owner → 409 |
| 聊天入口 | 無 |
| Rich Menu | 無 |
| 受眾與降級 | actor · 取得最新版本後重新確認操作 |
| 冪等策略 | natural-key (accountId, expectedVersion) · 同一帳戶的預期版本最多成功變更一次 |

[機器契約](./iam.change-owner-eligibility.json)
<!-- decision:end -->
