# Content 領域模型

## announcement

Announcement 是公告聚合根。現有識別以 Owner、Repository 與 ID 定位，標題及純文字內文在首次發布固定。新公告使用新識別。

發布須在未封存的來源提交，撤回須匹配版次並保留終態識別以防復活。每次讀取重查來源資格，撤回即停止披露。

Repository File、Wiki 與 Discussion、Account Gist、Conversation 群聊公告仍屬原來源。首批公告的發布範圍限於該 Repository，物件儲存、版本分支及 Notification 派送待另案。

[實作](domain/announcement/announcement.ts) · [集合清冊](firestore-collections.json) · [Port](ports.md)

公告固定於原 Repository 歸屬世代。同 Owner 重新取得資源時，上一世代的公告仍不可重開。

## 限制來源的公告

群聊公告保留原始查閱主體，查詢重驗群聊證據、政策、綁定、目前庫授權與歸屬世代。撤回保留原公告識別並停止披露，確認重送沿用原記錄。其識別空間與 Repository 公告公開端點隔離。[程式入口](application/commands/announcement/manage-restricted-announcement.ts)

直接操作使用既有公告與庫讀取權限。發布後可由具管理權者依版次修訂或撤回。群聊採納公告的限制來源維持原有讀者資格。
