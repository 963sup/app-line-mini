# Points 通用語言

| 名詞 | 定義 |
| --- | --- |
| Issuer | Enterprise，唯一新積分發行者 |
| Points Program | 每企業一個明示啟用的積分計畫 |
| Authorization | 企業對當前歸附世代的 Organization 授權發放，具版本及撤銷 |
| Source Organization | 一筆交易的發放來源；不擁有使用者餘額 |
| Points Account | 一個 Enterprise 與 User 的唯一餘額及帳本序號 |
| Points Transaction | 不可變異動、操作者、來源及交易後餘額 |
| Legacy | 原組織帳本，保持原識別、唯讀，不等同企業積分 |
| Request ID | 同一帳戶內異動意圖的重送識別；比對 Actor、來源與內容 |
| Version | 帳戶單調遞增序號；授權版本獨立 |

積分異動 （Grant）→ 正整數發放；積分異動 （Deduct）→ 企業 Owner 提交正整數扣除意圖，帳本負值；積分異動 （Reverse）→ 企業 Owner 以相反 Delta 完整補償，保留原交易。
