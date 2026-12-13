# Knowledge 領域模型

## knowledge-entry

Knowledge Entry 由 Owner、Repository 與 ID 定位。主張與同庫 File ID、固定 Revision ID 在草稿成立時固定。驗證及發布分別記錄決策者。

草稿 → 已驗證 → 已發布 → 已撤回，各狀態轉移使用當前版次。驗證紀錄表示具名 Owner 對固定引用做了判定。證據失效停止披露，仍可撤回。來源封存時禁止變更。

Wiki 修訂、File 版本、群聊摘要和 AI 建議保留原所有者。分類、版本修訂、更正、索引及發布通知待另案。

[實作](domain/knowledge-entry/knowledge-entry.ts) · [集合清冊](firestore-collections.json) · [Port](ports.md)

條目固定於原 Repository 歸屬世代。固定 File Revision 由 Content 維護，Repository 提供來源歸屬及當前讀權；Knowledge 只記錄屬於此主張的驗證與發布決定。
