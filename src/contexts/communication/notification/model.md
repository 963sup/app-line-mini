# Notification · model

依來源識別、版本及當前資格決定可見性。不得因 Watch 取得讀取權。取消或失去資格即停止後續提醒。確認明細與摘要訂閱共用原會話版本。

驗證情境包括取消後重送、過期排程、版本衝突、撤權、遺失回執及重複標記。

### 個人期限提醒

來源期限訂閱由收件者與具名來源識別定位，固定來源歸屬世代／建立識別。Reminder delivery 是應用內收件的日期與已讀憑據，不是來源期限副本；重新安排日期即隱藏舊憑據。取消及來源失效使後續派送停止；重送不重設已讀。

[期限判定](../domain/notification-reminder-source-reminder.model.ts)以未結 Milestone 或活躍 Project Item 的 Date Field 為準。UTC 零時起到期，逾期仍符合，無效日期不觸發。有效訂閱下次檢查為嚴格晚於本次評估的下一個 UTC 零時。[跨日測試 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/domain/reminder/source-reminder.test.ts)

## 私訊目的地

[訂閱決策](../domain/notification-subscription-private-delivery.model.ts)依帳戶的觀測時間排序。較新的選擇取代舊值，同時刻只容許完全相同的重送。使用連結端點的選擇必須晚於該次連結，由 Channel 的有效連結供應世代。停用、失聯或換代後不可沿用。IAM 仍核對主綁定、替代入口及本人，並保管原有 lineIdentities 文件。共同交易只在接受新值時更新 privatePush。派送前還須由來源重驗內容資格。

[私訊同意 Oracle](../../../../docs/oracles/notification/private-delivery.md)
