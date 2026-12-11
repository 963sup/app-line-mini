# 0007 哪些來源事實可支撐每週關閉數？

[0022](../README.md#decision-0022) 已採納組織可見資源觀測。本案其餘範圍依下文持續裁決。

**現行做法**　Project 可查當前收錄；Repository 有當前 Issue 狀態及關閉事件。尚無具覆蓋保證的跨來源歷史查詢。

**待決事項**　先確認來源事實的覆蓋，取得證據後再裁決收錄時間、週界、重開計法、指標受眾與口徑負責人。

**定案依據**　請使用報表的管理者判讀一筆關閉後才被收錄的 Issue；若要採歷史歸屬，先確認來源能提供可靠的收錄時間。

## 裁決案例：用同一筆 Issue 比對兩種週報

Issue 週一關閉、週二才被專案收錄，週五產出週報。按查詢當下的收錄狀態會納入這筆，按關閉當下的歸屬則會排除。這筆資料可作為來源取證的反例；須先驗證能否查得關閉與收錄各自的時間。重開後再關閉另驗證狀態版本與第二筆關閉事件。

## 先核對來源事實與生命週期

| 所需事實 | 現行程式證據與缺口 |
| --- | --- |
| Issue 關閉、原因與發生時刻 | Repository 提交 `issue.closed`，含 Issue ID、版本、原因與 `occurredAt`。內部 Run 可保存觸發內容；目前沒有向 Analytics 提供完整關閉歷史與覆蓋範圍的公開契約。 |
| 重開與再次關閉 | Repository 更新 Issue 的 `closeReason` 與狀態版本。現有事件契約沒有重開事件。當前狀態無法重建各狀態區間。 |
| 收錄、封存、解除與草稿轉正 | Project 擁有 Item 及 Issue 配對；記錄現行收錄與封存，解除刪除配對。未發布帶開始與結束時間的歷史來源契約。 |
| 資料覆蓋與可見性 | 必須可核對分頁、窗口、水位及當前讀者資格。缺頁回覆不完整，完整且無觀測才可以回零。 |

以同筆 Issue 建立、收錄、關閉、重開、再關閉、封存、解除及重新收錄做取證基準。確認每步的擁有者、穩定 ID、版本、發生時間與資料涵蓋期間，再評估哪些產品口徑能如實回答。目前不選擇週界、歸屬時點或是按 Issue／事件計數。[Issue 轉移](../../../src/bootstrap/dependencies/repository/firestore/issue.server.ts) · [Project 收錄交易](../../../src/bootstrap/dependencies/project/firestore/project.server.ts)

[來源章程](../../../src/contexts/analytics/CONTEXT.md) · [操作與驗收](../../../src/contexts/analytics/ports.md) · [決策索引](../README.md)
