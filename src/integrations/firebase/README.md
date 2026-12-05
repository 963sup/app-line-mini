# Firebase 整合

| 能力 | 接線 |
| --- | --- |
| Authentication | LINE 身分從伺服器交換 Firebase Custom Token。Web SDK 登入後建立 Session Cookie，伺服器驗證 ID token 或 Cookie。 |
| Firestore | 各 Context 維護文件、查詢與交易。Rules 允許有效使用者讀取自己的 Repository，並按工作區身分開放權限異動通知。[Rules 與索引](firestore/) |
| Cloud Storage | Documents 原檔由來源庫授權後透過伺服器上下載，Firestore 保存版本中繼資料。正式服務帳戶需要目標 Bucket 的物件讀、寫及清理權限。[物件規則](storage/storage.rules) |
| App Check | Web 使用 reCAPTCHA Enterprise。正式權杖交換與各服務 enforcement 由發佈驗收確認。 |
| Emulator Suite | Auth、Firestore 與 Storage 使用本地設定，Firestore 與部署共用 Rules。[環境設定](firebase.local.json) |

SDK、授權與驗收規則見 [AGENTS.md](AGENTS.md)。[Firebase Auth](https://firebase.google.com/docs/auth) · [Firestore 查詢](https://firebase.google.com/docs/firestore/query-data/queries) · [交易](https://firebase.google.com/docs/firestore/manage-data/transactions) · [Security Rules](https://firebase.google.com/docs/firestore/security/get-started) · [Emulator Suite](https://firebase.google.com/docs/emulator-suite)

## 正式用例的資料路徑

以下業務資料存於 Firestore。表中「伺服器」指用例驗證 Firebase 身分與資源權限後存取資料。最後一欄連到測試案例；放行須有該版本的執行結果。

| 正式用例 | 授權位置 | 畫面如何取得更新 | 驗收案例或缺口 |
| --- | --- | --- | --- |
| LINE 註冊與登入 | 伺服器驗證 LINE 身分，Firebase Auth 核發登入憑證 | Web SDK 登入後建立 Session Cookie | [併發註冊與 Session](../../../tests/firebase/line-identity.spec.ts)；真機須另驗 |
| Account 目錄與 IAM 撤權 | 伺服器查成員資格；Rules 保護權限異動通知 | 通知觸發 Query 重查帳戶與團隊 | [撤權後清除畫面、拒絕舊操作](../../../tests/firebase/projects.spec.ts) |
| 個人 Repository 清單 | Rules 限本人讀取；寫入由伺服器授權 | Snapshot → TanStack DB → Live Query | [建立、改名、刪除與帳戶隔離](../../../tests/firebase/projects.spec.ts) |
| 組織 Repository 清單 | 伺服器查組織及資源權限 | Query 讀取組織清單 | [組織操作](../../../tests/browser/repositories.spec.ts) · [來源撤權](../../../tests/browser/repository-access.spec.ts) |
| Project 側欄與收錄 | 伺服器查 Project 權限；收錄另查來源 Issue | 側欄用 Query，寫入後重查 | [工作區重讀](../../../tests/firebase/projects.spec.ts) · [跨庫收錄](../../../tests/browser/repository-issues.spec.ts) |
| Contract 基準與證據 | 伺服器驗證 Repository 權限與版本 | Query，寫入後重查 | [基準與文件版本](../../../tests/browser/repositories.spec.ts) |
| Explore 搜尋 | 伺服器依可見範圍篩選 | 依搜尋詞與工作區執行 Query | [公開與撤回](../../../tests/browser/repositories.spec.ts) |
| Notification 收件匣 | 伺服器查收件人與來源權限 | Query，狀態更新後重查 | [已讀持久化與來源導覽](../../../tests/browser/workspace-navigation.spec.ts) |

### 放行規則

- **MUST** 新能力先確認用例與所有者。從正式入口記錄環境、版本、結果及缺口；生成入口另驗新增、重用與撤除。[切換驗收](../../../docs/architecture/firebase-migration.md)

### LINE 身分與首次註冊

#### 身分交換規則

- **MUST** `POST /api/firebase-token` 只接受同源請求的 LINE ID token。驗證 channel、issuer 與期限後，確認個人文件與有效 Firebase 帳戶後簽發 Custom Token。[交換入口](../../routes/api/firebase-token.ts)
- **MUST NOT** 以客戶端傳入的 UID 查找帳戶。

`pnpm test:firebase` 涵蓋註冊併發、重送、未註冊使用者、Custom Token 登入及 Session 驗證。正式 LINE 裝置與工作區仍需端到端驗收。

### Vercel Production 的服務帳戶

LINE 身分交換與 Session 在受信任的伺服器使用 Firebase Admin SDK。Production 透過 Vercel OIDC 與 Google Workload Identity Federation 取得短效憑證。伺服器讀取 `GCP_WORKLOAD_IDENTITY_PROVIDER`（完整 provider 資源名稱）與 `GCP_SERVICE_ACCOUNT_EMAIL`。Google provider 驗證團隊 issuer、audience、團隊 ID、專案 ID 及 Production subject。

- **MUST** 服務帳戶具備 Firebase Auth 與 Firestore 所需權限，並能以自身身分簽署 Custom Token。設定變更後，以新部署實測 LINE 登入及 Session 重讀。[Vercel 與 Google Cloud 身分聯合](https://vercel.com/docs/oidc/gcp)
