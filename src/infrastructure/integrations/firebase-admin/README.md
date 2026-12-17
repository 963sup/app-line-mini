# Firebase Admin Integration

[現行架構 · 外部 SDK 套件](../../../../docs/development/architecture.md#外部-sdk-套件)

初始 → Active : SDK 進入 callback，建立新 Scope；Active → Active : 同一資料庫的巢狀合作沿用 Scope；Active → Expired : callback 返回或拋錯；Expired → Active : SDK 重試，另建 Scope；Expired → Rejected : 嘗試沿用失效 Scope；Expired → 終止 : SDK 結束交易；Rejected → 終止。

[Firebase](../firebase/README.md) 管理 Web SDK、Security Rules、索引與 Emulator 啟動。下列伺服器能力共用同一目標設定。

驗證專案、憑證與端點；固定 Admin App 的目標環境；Auth 與 Session；Firestore；Storage REST。

[App](app.server.ts) · [目標](environment.server.ts) · [聯合身分](workload-identity.server.ts) · [Auth](auth/identity.server.ts) · [Session](auth/session-http.server.ts) · [Firestore](firestore/firestore.server.ts) · [交易](firestore/unit-of-work.server.ts) · [Scope](firestore/transaction-scope.server.ts) · [Storage](storage/objects.server.ts)

[批次文件讀取與分頁](firestore/query-documents.server.ts) 保留原交易與欄位遮罩。固定清單按請求順序回傳快照，文件不存在時由呼叫端判定 exists。

只共用 Firebase 的純 [Emulator 位址契約](../firebase/emulators/address.ts)。Bootstrap 的 Firestore 具名入口仍為 [index.server.ts](../../index.server.ts)，來源 Context 繼續持有授權與資料所有權。

[共同專案接線及驗收](../firebase/README.md) · [Infrastructure](../../README.md)
