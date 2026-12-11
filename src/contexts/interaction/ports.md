# Interaction 操作、契約與驗收

| 能力與用例               | 操作者、資源、授權及狀態效果                                                                       | 模型／用例、入口或 Port                                                                                                                                    | Adapter／組裝與驗收                                                                                                                                              |
| ------------------------ | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 管理群組綁定             | 具來源管理權的操作者用已驗簽事件產生的查核憑據選定資源、群組及能力。能力起點與綁定版本限制舊事件。 | [manage-line-group](application/commands/binding/manage-line-group.ts) · [契約](contracts/operations/group-binding.input.ts)                               | [接線](../../infrastructure/persistence/interaction/firestore/line-group-bindings.server.ts) · [驗收](../../../tests/integration/line-group-interaction.test.ts) |
| 渠道交互與打卡           | Webhook 驗簽建立外部事實，唯一且有效的在席綁定才可送來源命令，Repository 在活動交易內作最終判定。  | [dispatch-line-group](application/commands/interaction/dispatch-line-group.ts) · [契約](../../routes/api/line/webhook/route.ts)                            | [接線](../../bootstrap/operations/line-messaging/line-group-interaction.server.ts) · [驗收](../../../tests/integration/activity.test.ts)                         |

有效綁定查核供 Conversation 取得當前群組及在席。Notification 需要綁定識別、能力時點及在席證據，Interaction 持有綁定設定及操作者。群組管理作用域查詢提供管理資格與資源世代。入口沿用群組設定與已驗簽 Webhook。[綁定查核](application/queries/binding/find-present-group-binding.ts) · [Conversation 輸入與輸出](../conversation/ports.md)

[模型](model.md) · [操作清冊](../../../docs/development/operations.md)

Project 查核需要同交易的來源身分與 IAM 管理判定；回傳最小所有權及世代資料。 [群組綁定設計](../../../docs/design/line-group-interaction.md)
