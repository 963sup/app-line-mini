# File 領域規則

- **Responsibility**　原始檔、不可變版本及證據定位。
- **Ownership**　File／Revision 模型與保留條件。
- **Boundary**　證據授權與版本保留獨立，物件存取透過來源 Port。
- **Dependencies**　繼承 Repository 與 Context 的 Domain 依賴限制。
- **Public API**　`file.ts` 模型與大小限制，跨層經 Repository contracts。
- **Placement**　純領域模型留在此模組，I/O 與交易執行由 Application Port 及 Adapter 承接。
- **Naming**　File、Revision、fileId、revisionId。
- **Runtime**　共享純業務程式。
- **Verification**　依 Context 父層命令執行 `src/contexts/repository/tests/integration/file/write-file.test.ts` 及 `src/contexts/repository/tests/integration/issue/manage-issue-evidence.test.ts`。

- **MUST** File 隸屬於唯一的 Repository，負責原始內容、版本、來源與證據定位。更新內容時新增不可變的版本，保留舊版本的識別。
- **MUST** 證據引用固定 fileId 和 revisionId，必要時記錄頁碼或段落。同一版本可以被多份合約與多個 Issue 引用。新版本不改寫既有引用。
- **MUST** 新增引用時驗證引用端和 File 位於同一 Repository，並檢查引用端寫入及證據版本讀取權。展示與投影須使用來源權限。保留歷史證據與授予存取各自處理。
- **MUST** 對受保留義務保護、仍作為有效證據的版本拒絕硬刪。驗收涵蓋更新後舊引用仍可追溯，以及撤權後引用不再揭露原文。

## 寫入與查詢

- **MUST** 檔案原始位元組存於 Cloud Storage for Firebase；Firestore 保存 Repository、File、Revision、檔名、大小與物件定位。原檔寫入成功後才能發布版本，下載須重新驗證來源庫讀取權。
- **MUST** 來源有效 Owner 才可在使用中的 Repository 上傳檔案以建立檔案或追加不可變版本。追加攜帶預期版次，重送返回同一筆版本。輸入和邊界依[寫入契約](../../application/commands/file/write-file.ts)與[查詢契約](../../application/queries/file/read-files.ts)。

Issue 詳情的證據選取、固定版本及解除依[引用契約](../../application/commands/issue/manage-issue-evidence.ts)。
