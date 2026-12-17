# Content 操作與 Port

獨立文字公告 （read）→ 具來源完整讀權者可讀已發布公告；獨立文字公告 （publish 或 withdraw）→ 來源庫個人本人或組織直接 Owner。

按範圍讀與寫公告的交易 Store。Bootstrap 注入 Repository 與 IAM 資格。

[HTTP](../../routes/api/content/announcements/route.ts) · [輸入輸出及 Operation ID](contracts/operations/announcement/announcement.contract.ts) · [Bootstrap](../../bootstrap/operations/content/announcement.server.ts) · [用例](application/commands/announcement/manage-announcement.ts) · [出站 Port](application/ports/out/announcement/announcement-store.ts) · [Firestore Adapter](../../infrastructure/persistence/content/firestore/announcement.server.ts) · [隔離交易驗證](../../../tests/integration/context-activation.test.ts)

直接 Tools 的清單與單筆讀取沿用公告的發布狀態，修訂經同一 Content 用例檢查管理資格、封存與當前版次。撤回後保留記錄，停止披露。

## 公告集合查詢

公告集合查詢 `feed` 接受至多 30 筆明確公告引用，在同一快照依來源完整讀權及歸屬世代讀取個人庫與組織庫。Content 保留首次引用順序並去重；撤回後停止披露。

## Files

[Resource.Information 檔案契約](../resource/ports.md#files)。

## 群聊與證據

| 能力與用例               | 操作者、資源、授權及狀態效果                                                                     | 模型／用例、入口或 Port                                                                                                                                    | Adapter／組裝與驗收                                                                                                                                  |
| ------------------------ | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| 收集、候選、把關及 Tools | 政策管理者按來源用途授權；編輯、確認與拒絕重驗候選版次及證據，舊世代停用與收回後的確認不得生效。 | [prepare-conversation-operation](application/commands/conversation/prepare-conversation-operation.ts) · [契約](contracts/operations/conversation.input.ts) | [接線](../../infrastructure/persistence/content/firestore/conversation.server.ts) · [驗收](../../../tests/integration/line-conversation.test.ts) |
| 摘要、附件解析與問答     | 政策允許才能讀取及解析證據。模型與 LINE I/O 在交易外，回答交付前查原文、引用及授權。             | [summarize-conversation](application/commands/conversation/summarize-conversation.ts) · [契約](application/ports/out/conversation/summary-provider.ts)     | [接線](../../bootstrap/operations/line-messaging/line-conversation.server.ts) · [驗收](../../../tests/e2e/line-group-notifications.spec.ts)          |
| 每日私訊與結案           | 政策主體為本人設定或取消；系統工作依訂閱世代、窗口與當前來源選取未結事項。重送辨識同次派送。     | [scheduled-digest](application/commands/conversation/scheduled-digest.ts) · [契約](application/ports/in/conversation/conversation-operation.ts)            | [接線](../../bootstrap/operations/line-messaging/conversation-digest.server.ts) · [驗收](../../../tests/integration/line-conversation.test.ts)       |

[審核與 Tools](application/queries/conversation/read-conversation-projections.ts) 消費 [ReadConversationRows](application/ports/out/conversation/read-conversation-rows.ts)。Bootstrap 在原有分頁與來源交易核對主體、政策、資源資格與綁定世代。設定、Webhook 和 Cron 沿用既有 URL，摘要派送前重新核對收件者及來源。[操作入口](../../routes/api/line/group-notifications/route.ts) · [交付](application/commands/conversation/deliver-conversation-response.ts)

[模型](model.md) · [操作清冊](../../../docs/development/operations.md)

[來源處理 Port](application/ports/out/conversation/source-processing.ts)分別提供有權快照、版次核對後的交易寫入、取檔、解析及受阻診斷。下載前、送往供應商前及寫回前都核對原來源。[來源處理用例](application/commands/conversation/process-conversation-sources.ts)

確認與目的域採納使用同一 Firestore 交易。Conversation 提供政策世代、來源種類、來源識別與版本，目的域各自驗證授權及適用規則。Tools 查詢和摘要重新核對來源資格與目的域狀態。Conversation 查詢負責合併目的域狀態及唯讀相容投影。目的端尚無正式資料時保留歷史確認，目的端拒絕或資源已失效時略過該筆。歷史資料在原有確認重送或結案時才採納。[目的域接線](../../bootstrap/operations/line-messaging/conversation-tools.server.ts)

每日摘要接線傳入同一提交交易重讀的事項，由摘要用例核對收件者與版本，再由 Content 依政策時區選取。[提交驗收](tests/application/conversation/scheduled-digest.test.ts)

## 群聊摘要

[分批入列](application/commands/conversation/enqueue-due-digests.ts)限制每次掃描量。[未結事項](domain/daily-digest/digest-items.ts)只依提交時已授權的項目、時段及政策時區篩選。Content 保管原文、訂閱及游標，Bootstrap 在同一交易建立派送工作並推進游標。[時區驗收](tests/domain/daily-digest/digest-items.test.ts)

## 知識條目

[Resource.Information 知識契約](../resource/ports.md#知識條目)。
