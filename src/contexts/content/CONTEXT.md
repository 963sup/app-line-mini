# Content

現行子域「受治理的內容資產」，首批承擔獨立文字公告的發布與撤回。來源 Repository 的個人本人或組織直接 Owner 具有發布與撤回資格。具來源完整讀權的 Actor 可讀已發布公告。

個人收件匣集合帳戶目錄與直接授權的來源公告，逐來源重查完整讀權及歸屬世代。Notification 依 User、來源及當前版次保存已讀。個人核銷收據由 Content 固定版次，與 Finance 草稿參照在同一交易提交。

庫內原檔及其固定版本由 Content 的 [file 模組](domain/file/README.md) 持有，透過來源 Repository 每次重查資格。Wiki、Discussion、Account Gist 與群聊公告由各來源持有。

[0022](../../../docs/decisions/README.md#decision-0022) · [0005](../../../docs/decisions/README.md#decision-0005) · [模型](model.md) · [Port](ports.md) · [集合清冊](firestore-collections.json) · [職責移交](../responsibility-transfer.md)

公告集合查詢 `feed` 接受至多 30 筆明確公告引用，在同一快照依來源完整讀權及歸屬世代讀取個人庫與組織庫。Content 保留首次引用順序並去重；撤回後停止披露。

儲存庫 Owner 明示授權並告知後，有效群組政策中的新 LINE 附件可匯入庫內 File。原始下載與發布前重驗來源及綁定；已提交檔案依 Content 與儲存庫權限查閱。[啟用方式](../../../docs/development/line-conversation.md#群組文字與側欄工具)
