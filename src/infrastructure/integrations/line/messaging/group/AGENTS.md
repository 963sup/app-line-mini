# LINE Group Adapter

- **MUST** 依 [群組技術導覽](README.md) 正規化平台群組事件、識別與回應，保留 Bot、群組及事件的來源定位；業務綁定及渠道資格交由 Interaction。
- **MUST NOT** 將群組成員或 Bot 在席當作資源讀寫授權，或在平台 Adapter 裁定 Conversation 收集、Repository 出勤及 Notification 派送政策。
- **MUST** 變更群組接線時依 [LINE 群組驗收](../../../../../../docs/development/line-group-integration.md) 查核離群、重送、綁定與實際資源權限。
