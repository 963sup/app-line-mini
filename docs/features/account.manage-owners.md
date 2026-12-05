# Feature Contract：建立帳戶與管理 Owner

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/account/application/commands/manage-owners.ts)
- 自動測試：[測試](../../src/contexts/account/tests/application/manage-owners.test.ts)
- LINE Console／真機：待驗或不適用

## 操作規則

- **MUST** 刪除工作區前處理名下專案、儲存庫和旗下組織。[資源生命週期](../architecture/resource-lifecycle.md)

工作區更名與刪除見[資源生命週期](../architecture/resource-lifecycle.md)。

## 操作決策

| 決策 | 操作定義 |
|---|---|
| 操作與所有者 | account.manage-owners 支援 create、inspect、grant、remove、transfer。 |
| 操作者與身分 | 同源 HTTP 請求以平台 Session 識別使用者。 |
| 資源與授權 | 以目標帳戶的有效成員與直接 Owner 指派共同判斷。 |
| 操作入口 | 私人 HTTP API。 |
| 能力與政策 | 沿用平台 Session 與 IAM 授權。 |
| 輸入與驗證 | action 選取 create、inspect、grant、remove、transfer。create 可帶 1 至 120 字元的 name；舊帳戶或未提供名稱時，清單以穩定 ID 顯示。accountId 使用帳戶種類與 UUID；異動既有資格需附 expectedVersion 與 userId。 |
| 狀態與完成條件 | 建立時原子寫入首位 Owner；異動須通過版本及剩餘 Owner 檢查。 |
| 結果與受眾 | 僅對操作者回應；查閱限有效 Owner。 |
| LINE 呈現 | 此操作使用私人 HTTP。 |
| 訊息與動作 | 以 Session Cookie 辨識；無外送。 |
| Webhook 接收 | 由同源 POST 觸發。 |
| 意圖與並行 | 建立以帳戶 ID 去重；異動採版本比對。 |
| 投遞重試 | 本地資料異動無外部投遞。 |
| 失敗處理 | 未登入 401、授權不足 403、無效輸入 400、版本衝突或最後 Owner 409。 |
| 路由與 Adapter | POST /api/account/manage-owners。 |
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
| 操作 | account.manage-owners · command |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · Enterprise 或 Organization 的 Owner 狀態 · 建立者初始化；後續由目標帳戶的有效 Owner 管理 |
| API 與頁面 | POST HTTP |
| HTTP 錯誤 | last-owner → 409 |
| 聊天入口 | 無 |
| Rich Menu | 無 |
| 受眾與降級 | actor · 取得最新版本後重新確認操作 |
| 冪等策略 | natural-key (accountId, expectedVersion) · 同一帳戶的預期版本最多成功變更一次 |

[機器契約](./account.manage-owners.json)
<!-- decision:end -->

左上選單提供「建立組織」。選取尚未歸屬企業的組織時，有效 Owner 可使用「建立企業」。

## 初始所有權規則

- **MUST** 組織建立後由登入者擔任第一位 Owner。從組織建立企業時驗證 `organizationId` 與有效 Owner，建立企業及連結首個組織在同一交易完成。
- **MAY** 由雙方 Owner 透過 [affiliate 操作](./account.manage-teams.md) 納入其他組織。
