<a id="repository-持久化"></a>

# Repository persistence

[Source inventory](../../../contexts/collections.json)

| Trace target                                            | Source and implementation                                                                                                                                                                                                                                |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Group binding, verification, departure                  | [IAM Account binding](../../../contexts/communication/adapters/outbound/persistence/channel/firestore/channel-line-group-bindings.server.ts)                                                                                                             |
| Group interaction receipts                              | [Channel group interaction](../../../contexts/communication/adapters/outbound/persistence/channel/firestore/channel-group-interaction.server.ts)                                                                                                         |
| Conversation snapshots, source messages, and candidates | [Content module](../../../../docs/domain/repository.model.md#scope)'s [conversation records](../../../contexts/communication/adapters/outbound/persistence/channel/firestore/channel-conversation.server.ts)                                             |
| Confirmed dates and reminders                           | [Conversation calendar](../../../contexts/communication/adapters/outbound/persistence/channel/firestore/channel-calendar-entry.server.ts) preserves `scheduleCalendarEntries`, document keys, and ownership generation; does not write unconfirmed items |

See [group capability integration](../../../../docs/development/integrations/line/group.md) for configuration and Emulator test commands. When diagnosing redelivery, first check interaction records and LINE reply jobs, then verify whether source activity committed.
