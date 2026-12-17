# File 領域契約

[現行架構 · 領域模組的開發基線](../../../../../../docs/development/architecture.md#領域模組的開發基線)

- File 由 Resource.Information 持有，作用域為唯一的 Repository，負責原始內容、版本、來源與證據定位。更新內容時新增不可變的版本，保留舊版本的識別。

同一版本可由多份文件及多個 Issue 引用 → 固定 fileId 和 revisionId；固定 fileId 和 revisionId → 必要時記錄頁碼或段落；固定 fileId 和 revisionId → 新增版本保留原引用。

- 新增引用時驗證引用端和 File 位於同一 Repository，並檢查引用端寫入及證據版本讀取權。展示與投影須使用來源權限。保留歷史證據與授予存取各自處理。
- 對受保留義務保護、仍作為有效證據的版本拒絕硬刪。驗收涵蓋更新後舊引用仍可追溯，以及撤權後引用不再揭露原文。

## 寫入與查詢

- 檔案原始位元組存於 Cloud Storage for Firebase；Firestore 保存 Repository、File、Revision、檔名、大小與物件定位。原檔寫入成功後才能發布版本，下載須重新驗證來源庫讀取權。

同一快照核對完整庫讀權與資料 （可讀空庫）→ 空清單；同一快照核對完整庫讀權與資料 （撤權或查無庫）→ not-found。

- 來源有效 Owner 才可在使用中的 Repository 上傳檔案以建立檔案或追加不可變版本。追加攜帶預期版次，重送返回同一筆版本。輸入和邊界依[寫入契約](../../../application/commands/information/write-file.ts)與[查詢契約](../../../application/queries/information/read-files.ts)。

Issue 詳情的證據選取、固定版本及解除依[引用契約](../../../../repository/application/commands/issue/manage-issue-evidence.ts)。

[對應驗收](../../../tests/integration/information/write-file.test.ts) · [對應驗收](../../../../repository/tests/integration/issue/manage-issue-evidence.test.ts)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[commands/file/write-file.ts](../../../application/commands/information/write-file.ts)、[read-files.ts](../../../application/ports/out/information/read-files.ts)、[ports/out/file/write-file.ts](../../../application/ports/out/information/write-file.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../../../repository/ports.md) · [模型](../../../../repository/model.md) · [流程](../../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

一個 File 可有零到多個 Revision → 固定版次的邏輯鍵：fileId＋revisionId；固定版次的邏輯鍵：fileId＋revisionId （指定 v1，之後新增 v2）→ 只讀 v1，原引用不變；固定版次的邏輯鍵：fileId＋revisionId （重複選取同檔同版）→ 拒絕。

[章程：適用對象與交付階段](../../../../repository/CONTEXT.md) · [責任邊界](#architecture) · [extraction-sources.ts](../extraction-sources.ts) · [相關測試](../../../tests/integration/information/read-files.test.ts)

## 施工順序

## 待核對

- [ ] 更新檔案後確認固定引用仍指向原版，附操作與測試路徑。
