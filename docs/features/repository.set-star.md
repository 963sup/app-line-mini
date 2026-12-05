# Feature Contract：加星或取消 Repository 星標

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/repository/application/commands/set-star.ts)
- 自動測試：[測試](../../src/contexts/repository/tests/application/set-star.test.ts)
- LINE Console／真機：待驗或不適用

## 操作規則

- **MUST** 個人星標屬於使用者與來源庫的關係，依目前的來源讀權讀取或變更。[領域規則](../../src/contexts/repository/domain/star/AGENTS.md)

## 操作決策

| 決策 | 操作定義 |
|---|---|
| 操作與所有者 | Repository 持有 repository.set-star。 |
| 操作者與身分 | 已登入使用者，伺服器由 Session 識別。 |
| 資源與授權 | 星標由操作者維護。來源庫必須仍可讀。 |
| 操作入口 | Repository 頁首及個人 Profile 的 Stars 頁籤。 |
| 能力與政策 | 不需 LINE 平台專屬動作。 |
| 輸入與驗證 | subject 比對 Session。repositoryId 定位庫；設定時指定 starred 目標狀態。 |
| 狀態與完成條件 | 可見來源的狀態、星數與本人清單由正式資料庫讀取。 |
| 結果與受眾 | 可讀庫顯示總星數與本人的狀態，個人清單再查當下讀權。 |
| LINE 呈現 | 網站或 MINI App。 |
| 訊息與動作 | 無訊息派送。 |
| Webhook 接收 | 無 Webhook。 |
| 意圖與並行 | 同一操作者及儲存庫配對唯一。重複設定結果相同。 |
| 投遞重試 | 未知提交結果可重新讀取。 |
| 失敗處理 | 來源不可讀時不揭露存在；已撤權的庫從本人清單省略。 |
| 路由與 Adapter | [Server Function](../../src/contexts/repository/adapters/in/set-star.functions.ts) 共用平台 Session。 |
| LINE 入口 | 可從網站或 MINI App 管理自己的星標。 |
| 實作與測試 | [領域 UI](../../src/contexts/repository/ui/repository-stars.tsx) 使用上述入口。 |

## 可觀察的驗收條件

| 情境 | 動作 | 預期結果、可見受眾與副作用 | 測試或真機驗證位置 |
|---|---|---|---|
| 可讀的組織庫 | 加星，開啟個人 Stars，再取消 | 讀回同一來源庫且次數正確 | [瀏覽器](../../tests/browser/repositories.spec.ts) |
| 同一意圖並行及撤權 | 加星兩次，再撤去來源讀權 | 最多一筆；撤權後沒有該庫清單、星數或狀態 | [資料庫驗收](../../src/contexts/repository/tests/application/set-star.test.ts) |

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | repository.set-star · command |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · User 對 Repository 的星標 · 以當前 Session 查證 Repository 來源讀取權 |
| API 與頁面 | POST Server Function |
| 聊天入口 | 無 |
| 重用 adapter | src/contexts/repository/adapters/out/firestore-stars.server.ts |
| Rich Menu | 無 |
| 受眾與降級 | actor · 登入並重新確認來源權限及狀態 |
| 冪等策略 | natural-key (subject, repositoryId) · 以操作者與庫為唯一配對，重送同一目標狀態不增加星數。 |

[機器契約](./repository.set-star.json)
<!-- decision:end -->
