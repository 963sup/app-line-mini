# Schedule 統一語言

| 詞彙 | 語意 |
| --- | --- |
| 正式行程 Appointment | 有識別、版次與正式時段承諾的單次安排。 |
| 時段 Time range | 一對 UTC 起訖瞬間，起早於迄。 |
| 取消 Cancellation | 終止有效承諾。讀權存在時可查取消狀態。 |

[模型與狀態](model.md)

Calendar Entry 表示獨立曆日安排或日期型提醒；Project 的工作日期與 Repository 的 Milestone 不另建日曆副本。Calendar 是授權呈現入口；實際時段承諾仍由 Appointment 管理。
