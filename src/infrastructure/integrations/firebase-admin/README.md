# Firebase Admin Integration

[現行架構 · 外部 SDK 套件](../../../../docs/development/architecture.md#外部-sdk-套件)

Server-only 特權邊界：Admin App、Auth、Firestore、Storage REST 與 Google Workload Identity Federation 共用一份目標環境。Web SDK、Security Rules、索引與 Emulator 啟動保留於 [Firebase](../firebase/README.md)。

| 責任             | 具名實作                                                                                                                                                                               |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Admin App        | [app.server.ts](app.server.ts)                                                                                                                                                         |
| 目標環境與憑證   | [environment.server.ts](environment.server.ts)、[workload-identity.server.ts](workload-identity.server.ts)                                                                             |
| Auth 與 Session  | [identity.server.ts](auth/identity.server.ts)、[session-http.server.ts](auth/session-http.server.ts)                                                                                   |
| Firestore 與交易 | [firestore.server.ts](firestore/firestore.server.ts)、[unit-of-work.server.ts](firestore/unit-of-work.server.ts)、[transaction-scope.server.ts](firestore/transaction-scope.server.ts) |
| Storage REST     | [objects.server.ts](storage/objects.server.ts)                                                                                                                                         |

[批次文件讀取與分頁](firestore/query-documents.server.ts) 保留原交易與欄位遮罩。固定清單按請求順序回傳快照，文件不存在時由呼叫端判定 exists。

只共用 Firebase 的純 [Emulator 位址契約](../firebase/emulators/address.ts)。Bootstrap 的 Firestore 具名入口仍為 [index.server.ts](../../index.server.ts)，來源 Context 繼續持有授權與資料所有權。

[共同專案接線及驗收](../firebase/README.md) · [Infrastructure](../../README.md)
