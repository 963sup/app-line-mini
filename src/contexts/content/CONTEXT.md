# Content

**設計候選 · 支援子域「受治理的內容保存」。** 讓人將經授權的素材保存為可獨立引用的版本，並知道誰可以重讀、何時可刪。目標所有權為新用途的內容資產、版次、保存約束及讀取政策。上傳者或保管人發起歸檔，來源權利人提供許可，讀者核對固定版本，引用方擁有引用的業務理由。

## 現行能力與證據

[Repository File](../repository/domain/file/README.md) 擁有庫內原檔、不可變版本及其定位，Firestore 保存定位，Cloud Storage for Firebase 保存原檔。合約引用的履約證據判定屬 Contract，來源檔仍屬 Repository。Interaction 只保存群聊附件標籤與有限解析結果；OpenAI 可解析圖片、PDF、語音，短 TXT 可解碼。群聊附件確認與檔案歸檔是兩個不同旅程。[檔案寫入測試](../repository/tests/integration/file/write-file.test.ts) · [現行媒體接線](../../infrastructure/integrations/openai/conversation-media.server.ts) · [跨媒體驗收](../../../tests/browser/line-group-notifications.spec.ts) · [Contract](../contract/CONTEXT.md)

## 邊界與交付

採用 Repository 的資源歸屬與 IAM 的存取判斷，引用方（Contract、Project、Finance、Knowledge）仍管理自己的引用及其目的。Conversation 供應附件的授權來源與識別。Content 提供可解析的版本引用、保存和讀取，Explore 只查授權摘要。[Context Map](../domain-map.md#候選協作)

**啟動條件。** 證實新業務有獨立於庫內 File 的保存和重用週期，並具體核定原媒體的取得權、引用與保存期限。若用例只是把有權保存的附件附進單一 Repository，優先評估直接使用現有 File 來源用例。第一個候選切片為由保管人明示保存一份可再次查閱的附件版本，供一個具名業務消費者引用。保留與刪除的權威皆須先定。

**獨立驗收。** 檔案上傳後成功提交才可讀；追加版次仍能讀到原引用；撤權後原檔及衍生文字都不可讀；有有效保存約束時拒絕硬刪，暫存孤兒可清理。暫緩批次回填、全格式解析、內容分發服務及普遍檔案搬遷。採用舊版 File 作為目的引用或建立新資產，依啟動時的實際保存責任決定。

**拆分決定。** 先保持 Repository File 的歸屬。只有一項新用途同時具備保管責任及獨立保存／刪除承諾時，才啟動 Content 的資產與版次模組。[0005](../../../docs/decisions/README.md#decision-0005)
