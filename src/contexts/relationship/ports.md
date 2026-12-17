# Relationship · 公開契約

[contracts/index.ts](contracts/index.ts) 提供純關係型別及具名規則。登記的 Context 直接消費；既有 Account、IAM、Repository 對外契約維持相容入口，不複製實作。

不提供 I/O Port、Operation、持久化 Adapter 或通用 Graph 查詢。Account 授權快照以實際來源 ID 綁定目標，版本只在同一來源內比較；不可用呼叫參數補造來源身分。授權、資料披露、版本重驗、事件與提交由各來源用例完成。

[直接跨域登記](../context-mapping.json) · [模型與驗收](model.md)

來源用例取得當前事實後呼叫純契約，再依來源資格披露或提交；拒絕不產生成功異動。IAM 核銷與 Grant 必須共同提交。參見[唯一總覽圖與權限驗收](README.md#diagram-overview)。
