# Firebase

Firebase Auth UID 識別操作者，Firestore 保存業務事實，Cloud Storage 保存物件。

## 技能與工具觸發

查平台作法時選相符的官方技能或鎖定 SDK。遠端專案、Rules、索引與部署狀態，以獲授權的 Firebase MCP 或原生 CLI 查證，先核對目標與權限。隔離的本地行為以 Emulator 及受影響測試驗證。

## 本機與驗收

同一份資料透過不同 SDK 存取時，先找出實際做授權判斷的位置。

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Path{"從哪裡存取資料？"}
    Path -->|瀏覽器| Web["Web SDK"]
    Path -->|伺服器| Server["來源用例驗證操作者與資源"]
    Web --> Rules["Firestore 或 Storage Security Rules"]
    Server --> Admin["Admin SDK 與服務身分 IAM"]
    Rules --> Emulator["以 Emulator 驗證允許、拒絕與撤權"]
    Admin --> Local["以隔離測試核對用例與持久結果"]
    Admin --> Remote["另查目標環境的 IAM 綁定"]
```

- CLI、Web SDK 與 Admin SDK 分別從[鎖檔](../../../pnpm-lock.yaml)核對 `firebase-tools`、`firebase`、`firebase-admin`。以 `pnpm exec firebase --version` 比對安裝版，以 `java -version` 核對[整合指引](../../../src/infrastructure/integrations/firebase/README.md#firebase-cli-登入)的 Java 需求。Rules、索引及 Emulator 連線設定由 `firebase.json` 指定。
- 日常開發用 `pnpm dev:firebase`，配合 [LINE 本機開發](line/README.md#本機開發)設定 loopback 與植入測試資料。可持續使用開發資料的匯出流程見同節。
- 只需確認模擬服務可啟動時，使用 [pnpm 指南的獨立環境檢查](../workflow/pnpm.md#驗收入口)。
- 驗證資料或授權行為時，用 `pnpm firebase:exec "<command>"`。包裝腳本以 `demo-app-line-mini` 啟動 Auth、Firestore、Storage，隔離暫存並清除繼承的 Emulator 位址。用 `pnpm verify:firebase` 跑身分交換與 Firebase 瀏覽器專項，依改動範圍驗證拒絕、資料重讀、重送與並行。
- Emulator 驗收以本機的規則、資料及用例結果為證據。正式索引、App Check enforcement、服務帳戶權限與真機工作階段依實際部署環境驗收。從失敗發生的信任邊界追查，保留原始 SDK 診斷並記錄權限或前置服務的具體缺口。

## 遠端查證

Firebase MCP [按需啟用](../workflow/codex.md#mcp-按需啟用)，由已安裝的 CLI 啟動，`--tools` 使用專案允許的固定工具清單，涵蓋專案、應用、Rules、資料庫與索引。查詢前從 `.firebaserc` 與回傳的專案身分核對目標。

### Google Cloud MCP

三個服務在[專案設定](../../../.codex/config.toml)中預設停用。需要遠端查證時，以此次 Codex 執行環境支援的設定覆寫啟用個別服務，並從環境注入憑證。啟用後透過服務的 `tools/list` 確認實際可用的工具及欄位。

| MCP                          | 何時使用                                                                                                         | 環境變數與查詢範圍                                                                                                                  |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `google-developer-knowledge` | 查 Google 官方文件，例如 Cloud Storage 權限或 IAM 角色說明。用公開產品名、API 或權限名稱查詢。                   | `GOOGLE_DEVELOPER_KNOWLEDGE_API_KEY` 透過 `X-Goog-Api-Key` 傳送。                                                                   |
| `google-cloud-iam`           | 查角色定義，核對角色名稱與包含的權限。實際授權仍需查目標資源的 IAM 綁定。                                        | `GOOGLE_CLOUD_MCP_ACCESS_TOKEN` 提供 OAuth bearer token，`GOOGLE_CLOUD_QUOTA_PROJECT` 指定配額專案。允許 `get_role`、`list_roles`。 |
| `google-cloud-storage`       | 列出目標專案的 bucket，或查 bucket 和指定物件的中繼資料。Firebase Storage Rules 行為依本頁的 Emulator 流程驗證。 | 使用相同的 OAuth token 與配額專案環境變數。允許 `list_buckets`、`get_bucket_metadata`、`get_object_metadata`。                      |

IAM 和 Storage 查詢前先核對目標專案及資源，並以具備該項查詢權限的 Google 身分執行。配額專案由 `X-Goog-User-Project` 傳送，查詢目標依工具參數指定。以回傳的角色名稱、bucket 名稱或物件路徑核對查詢結果。

[Firebase 設定](../../../firebase.json) · [專案別名](../../../.firebaserc) · [驗收包裝腳本](../../../src/infrastructure/integrations/firebase/emulators/run.sh) · [Firebase Emulator CLI](https://firebase.google.com/docs/emulator-suite/install_and_configure) · [Firebase MCP](https://firebase.google.com/docs/ai-assistance/mcp-server)

Firestore 與 Storage 客戶端存取預設拒絕。開放路徑前用部署同一套 Rules 驗證合法、匿名、越權及撤權。Snapshot 或工作區即時路徑變更時，從工作區驗證跨分頁更新、拒絕／取消與帳戶隔離。正式 App Check 在實際網域驗證 reCAPTCHA Enterprise 權杖交換後，逐服務啟用並讀回 enforcement mode。
