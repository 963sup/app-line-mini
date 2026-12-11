# Content 領域模型

## announcement

Announcement 是公告聚合根。現有識別以 Owner、Repository 與 ID 定位。首次發布建立標題及純文字內文。已發布的直接公告可依當前版次修訂，同一公告保留原識別。新公告使用新識別。

發布、修訂及撤回須在未封存的來源提交。撤回須匹配版次並保留終態識別以防復活。每次讀取重查來源資格，撤回即停止披露。

庫內原檔及其固定版本由 Content 的 [file 模組](domain/file/README.md) 持有，透過來源 Repository 每次重查資格。Wiki、Discussion、Account Gist 與群聊公告由各來源持有。

[實作](domain/announcement/announcement.ts) · [集合清冊](firestore-collections.json) · [Port](ports.md)

公告固定於原 Repository 歸屬世代。同 Owner 重新取得資源時，上一世代的公告仍不可重開。

## 限制來源的公告

群聊公告保留原始查閱主體，查詢重驗群聊證據、政策、綁定、目前庫授權與歸屬世代。撤回保留原公告識別並停止披露，確認重送沿用原記錄。其識別空間與 Repository 公告公開端點隔離。[程式入口](application/commands/announcement/manage-restricted-announcement.ts)

直接操作使用既有公告與庫讀取權限。群聊採納公告維持原有讀者資格，且沿其來源入口撤回。

公告集合查詢 `feed` 接受至多 30 筆明確公告引用，在同一快照依來源完整讀權及歸屬世代讀取個人庫與組織庫。Content 保留首次引用順序並去重；撤回後停止披露。
