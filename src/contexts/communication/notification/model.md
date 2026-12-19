# Notification · model

依來源識別、版本及當前資格決定可見性。不得因 Watch 取得讀取權。取消或失去資格即停止後續提醒。確認明細與摘要訂閱共用原會話版本。

驗證情境包括取消後重送、過期排程、版本衝突、撤權、遺失回執及重複標記。

### 個人期限提醒

來源期限訂閱由收件者與具名來源識別定位，固定來源歸屬世代／建立識別。Reminder delivery 是應用內收件的日期與已讀憑據，不是來源期限副本；重新安排日期即隱藏舊憑據。取消及來源失效使後續派送停止；重送不重設已讀。

[期限判定](domain/reminder/source-reminder.ts)以未結 Milestone 或活躍 Project Item 的 Date Field 為準。UTC 零時起到期，逾期仍符合，無效日期不觸發。有效訂閱下次檢查為嚴格晚於本次評估的下一個 UTC 零時。[跨日測試 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/domain/reminder/source-reminder.test.ts)
