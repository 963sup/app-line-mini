# Information · 資訊領域模型

資訊資源是作業可引用或產出的文件、資料與證據。Resource.Information 是資訊資源模型、規則及具名用例的唯一實作位置，並持有檔案、版次與知識條目的原集合；引用記錄作業與來源事實的關係，來源資格與交易重驗不變。

| 領域概念 | 業務事實                                                                                              |
| -------- | ----------------------------------------------------------------------------------------------------- |
| 來源內容 | Resource.Information 維護原檔及知識；Content 與 Repository 依各自契約維護群聊、公告、作業及協作證據。 |
| 固定版次 | 來源可識別的特定版本。作業若引用指定版次，來源後續更新不會改寫原引用。                                |
| 作業引用 | Repository 保存的來源識別及適用版次，例如維修工項引用一版手冊，或審核引用簽到紀錄。                   |

查閱須依目前來源資格判定。作業引用本身不授予讀權；撤權或撤回後，仍應依來源契約限制披露。讀取、附上引用與提交產出是不同的作業意圖。

## 固定引用判定

[pinReference](../../../domain/resource-information-reference.model.ts) 只擷取來源 Context、治理作用域、資產識別、版次、作業識別與用途。內容與權限留在來源。呼叫端另驗作業端資格，Repository 保存引用。

每次使用時，呼叫端向來源查詢指定版次及目前使用者的讀權，再以 canUseReference 比對。缺少版次、跨來源或作用域、資產不符及撤權均拒絕。來源發布新版後，舊引用仍指向原版。[領域測試 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/domain/reference.test.ts)驗證識別與讀權。[來源介面](../../ports.md#資訊來源)已接入庫內檔案與 Issue 證據，歸屬世代由交易中的 Repository 授權快照核對。版次識別採 revisionId，顯示版號 version 不作引用鍵。

## 資訊引用與產出

資訊通常可重複使用。每次引用仍需區分來源是否可信、版次是否適用、內容是否仍有效，以及使用者能否讀取。證據（Evidence）以來源識別、固定版次與作業產出的關聯追溯。

以下為候選流程，各來源自行決定驗證、發布、保存期限與撤回政策。

蒐集或匯入 → 分類、標籤與索引 → 驗證正確性與完整性；驗證正確性與完整性 → 發布並識別版次；發布並識別版次 → 搜尋與查詢 （來源授權讀取）→ 作業引用；作業引用 → 提交文件、報告或紀錄 → 驗證正確性與完整性；發布並識別版次 → 封存或撤回。

## 模型、用例與來源交易

| 語意                                   | 權威純模型                                         | 來源責任                                                               |
| -------------------------------------- | -------------------------------------------------- | ---------------------------------------------------------------------- |
| 檔案、固定版次、寫入正規化、重送及摘要 | [file.ts](../../../domain/resource-information-file.model.ts)                                 | Resource.Information 保存原檔與修訂、發布交易                          |
| 固定引用識別                           | [asset.ts](../../../domain/resource-information-asset.model.ts)、[reference.ts](../../../domain/resource-information-reference.model.ts) | Resource.Information 提供當前檔案來源事實，Repository 保留工作證據關聯 |
| 擷取來源選取及固定檔案／版次雙欄位去重 | [extraction-sources.ts](../../../domain/resource-information-extraction-sources.model.ts)     | Resource.Information 具名擷取用例核對來源資格                          |
| 知識草稿、驗證、發布、撤回             | [knowledge-entry.ts](../../../domain/resource-information-knowledge-entry.model.ts)           | Resource.Information 檢查當前治理資格、證據及歸屬世代，提交變更        |

沿用 [Information 檔案與知識契約](../../ports.md)；原檔、集合名稱、Operation ID、引用中的既有 Content 來源標記及授權語意維持相容；集合所有權已移交 Resource。驗證、發布和撤回是不同合法轉移；不能因為已有固定引用就授予讀權。

## 從檔案衍生工項

原 Content Operation 與 Repository 畫面依序提供 Files、Documents，庫首頁仍為 Documents。Files 保存上傳檔案與獨立版次。清單勾選最新版，歷史可選舊版。限當前分支與頁面，同庫 1–3 個 PDF 固定版次，不重複同檔同版，不改來源。換來源清除預覽。

具寫入資格者明確啟動。只取原文工項、單位與數量，缺值留空，不推測或合併同名項。

- 驗證全部來源 → 按勾選順序逐份送 OpenAI；按勾選順序逐份送 OpenAI （失敗）→ 不自動重試或提交；按勾選順序逐份送 OpenAI （成功）→ 可修改、刪減預覽。
- 可修改、刪減預覽 （確認）→ 所選分支已更新？；所選分支已更新？ （是）→ 拒絕覆蓋；所選分支已更新？ （否）→ 既有 Push 建立一份新區塊文件。

每組始於固定檔案 ResourceRef，每個工項一個文字區塊。重跑不改已寫入文件。無背景排程、Actions 或新增業務物件。

確認後可在 Documents 編輯工項，連結或解除同庫 Issue。工項只以區塊 ID 識別，不依名稱、數量、順序或價格。Repository 隨分支提交保存引用，見[工項與 Issue 追溯](../../../../collaboration/repository/model.md#工項與-issue-追溯)。辨識不建立 Issue 或代替確認。

## 知識條目

Resource.Information 的 [knowledge-entry](#knowledge-entry) 模組管理有固定證據的知識主張。來源 Repository 的個人本人或組織直接 Owner 可撰寫、明示驗證、發布及撤回。[揭露政策](../../../domain/resource-information-knowledge-entry.model.ts)限制草稿與已驗證但未發布的條目僅 Owner 可讀。[用例](../../../application/resource-manage-knowledge-entry.command.ts)在同一交易核對來源資格與歸屬世代，通過狀態判定後才讀固定證據。發布後仍須具備來源完整讀權，且同庫的固定檔案版次有效。撤回或證據失效後停止披露。

檔案、群聊摘要、Wiki 修訂和 AI 建議各自保留原有生命週期，均不能代替驗證決定。擴展主張類型、審閱職務、受眾、驗證效期、分類、更正、留存或發布通知，須先核定具名用例。[操作契約](../../ports.md#知識條目) · [候選設計](knowledge-entry-design.md)

## knowledge-entry

[KnowledgeEntry](../../../domain/resource-information-knowledge-entry.model.ts) 由 Owner、Repository 和條目 ID 定位，綁定來源歸屬世代。草稿固定主張、同庫 File ID 及 Revision ID。重送相同草稿取得原條目，不能以相同識別置換內容或證據。

草稿 → 已驗證 → 已發布 → 已撤回。每一步要求當前版次，驗證與發布分別記錄決策者。來源封存後禁止變更。即使固定證據失效，仍可撤回未封存來源的已發布條目。重新取得同一儲存庫不會恢復舊世代條目。

File 模組持有原檔和不可變版次。條目只持有引用與策展決定，引用不授予讀權。

## Applicable agent constraints

## Knowledge entries

- **MUST** Verify required revisions/sources at publication and read; withdrawal/invalidation stops disclosure. Apply [knowledge eligibility](model.md#知識條目) independently of file retention.
- **MUST NOT** Treat summaries, model confidence, Wiki edits or announcement confirmation as knowledge verification, or replace source permissions with global categories/indexes.
- **SHOULD** Verify fixed-evidence curation/publication within one scope first.
- **MAY** Provide minimal publication events with actual consumers and safe invalidation delivery.
