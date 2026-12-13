# Content


Tools 的協作公告直接使用 Repository Discussion 的公告分類及版本化操作；Content 的獨立發布公告仍保有個人收件匣、來源引用、版次與撤回契約。未核定歷史資料移交，不自動將既有 Content Announcement 轉為 Discussion。
現行子域「受治理的內容資產」，首批承擔獨立文字公告的發布與撤回。來源 Repository 的個人本人或組織直接 Owner 具有發布與撤回資格。具來源完整讀權的 Actor 可讀已發布公告。

個人收件匣集合帳戶目錄與直接授權的來源公告，逐來源重查完整讀權及歸屬世代。Notification 依 User、來源及當前版次保存已讀。個人核銷收據由 Content 固定版次，與 Finance 草稿參照在同一交易提交。

庫內原檔及其固定版本由 Content 的 [file 模組](domain/file/README.md) 持有，透過來源 Repository 每次重查資格。Wiki、Discussion、Account Gist 與群聊公告由各來源持有。

[模型](model.md) · [Port](ports.md) · [集合清冊](firestore-collections.json) · [職責移交](../responsibility-transfer.md)

公告集合查詢 `feed` 接受至多 30 筆明確公告引用，在同一快照依來源完整讀權及歸屬世代讀取個人庫與組織庫。Content 保留首次引用順序並去重；撤回後停止披露。

儲存庫 Owner 明示授權並告知後，有效群組政策中的新 LINE 附件可匯入庫內 File。原始下載與發布前重驗來源及綁定；已提交檔案依 Content 與儲存庫權限查閱。[啟用方式](../../../docs/development/line-conversation.md#群組文字與側欄工具)

## 擴展與生效條件

獨立跨用途保管須先確認用途、保管方、來源許可、版次引用、讀者、保存期限、保留承諾及清除權；衍生物回指來源與版次，撤權即停止揭露。新增保存承諾與開始清除須在同一資產邊界競爭。公告的擴展發布角色、審核、置頂及期限另依具名需求核定；不得從現有公告或附件解析權推導一般保管權。

庫內 File 移交後沿用 files、fileRevisions 集合、文件識別、物件路徑、資料形狀、固定引用與下載協定；維持單一寫入實作。跨域消費透過 Content 具名入口，在適用交易內查核固定版次與來源授權。
