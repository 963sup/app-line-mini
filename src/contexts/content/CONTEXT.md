# Content

**設計候選 · 支援子域「受治理的內容資產」。** 為具有獨立保管與重用承諾的文字、結構化資料、媒體及檔案提供收錄、版控、揭露、引用、衍生及清除的共同語意。目標所有權為新用途的內容資產、版次、保存約束及讀取政策。上傳者或保管人發起歸檔，來源權利人提供許可，讀者核對固定版本，引用方擁有引用的業務理由。

## 現行能力與證據

[Repository File](../repository/domain/file/README.md) 擁有庫內原檔、不可變版本及其定位，Firestore 保存定位，Cloud Storage for Firebase 保存原檔。合約引用的履約證據判定屬 Contract，來源檔仍屬 Repository。Interaction 只保存群聊附件標籤與有限解析結果；OpenAI 可解析圖片、PDF、語音，短 TXT 可解碼。群聊附件確認與檔案歸檔是兩個不同旅程。[檔案寫入測試](../repository/tests/integration/file/write-file.test.ts) · [現行媒體接線](../../infrastructure/integrations/openai/conversation-media.server.ts) · [跨媒體驗收](../../../tests/browser/line-group-notifications.spec.ts) · [Contract](../contract/CONTEXT.md)

個人 Gist 由 Account 擁有，庫內 Wiki、Discussion、Issue 與 File 由 Repository 擁有。Project 持有草稿內容，Interaction 持有渠道來源和解析，Knowledge 可獨立治理已驗證的主張。這些能力各隨本身的來源生命週期。[0005](../../../docs/decisions/README.md#decision-0005)

## 邊界與交付

資產以明示的 Account 或已授權業務資源界定保管範圍，IAM 按資源和動作判定資格。引用方管理引用及其目的。現行 Interaction 提供渠道素材的來源，Conversation 若採納才提供其候選證據。Content 提供可解析的版本引用、保存和讀取，Explore 只查授權摘要。[Context Map](../domain-map.md#候選協作)

**啟動條件。** 第一個具名用例須確立內容的合法取得、獨立保管與重用責任、曝露範圍及清除條件。最小切片為保管人接收一份有權使用的內容版次，供具名消費者重讀。若來源自己的檔案或文章生命週期能滿足用途，直接使用既有來源。

**獨立驗收。** 內容成功提交才可讀；追加版次仍能讀到原引用；撤權後原版及其衍生物同步停止揭露；有有效保存約束時拒絕硬刪，暫存孤兒可清理。暫緩批次回填、全格式解析、內容分發服務及普遍檔案搬遷。採用舊版 File 作為目的引用或建立新資產，依啟動時的實際保存責任決定。

**拆分決定。** 各現有內容依其來源歸屬。只有一項新用途同時具備保管責任及獨立保存／刪除承諾時，才啟動 Content 的資產與版次模組。[0005](../../../docs/decisions/README.md#decision-0005)

**能力與事實邊界。** 候選內容資產以核准的獨立保存用途為界。現有 Repository File 等來源仍依原所有者的版次、揭露與保存規則。 [領域模組](../domain-map.md#domain-module-邊界審查) · [本域模型](model.md)
