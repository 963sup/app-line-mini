<a id="repository-持久化"></a>

# Repository persistence

[Source inventory](../../../contexts/collaboration/repository/firestore-collections.json)

| Trace target                                            | Source and implementation                                                                                                                                                  |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Group binding, verification, departure                  | [IAM Account binding](../channel/firestore/channel-line-group-bindings.server.ts)                                                                                                      |
| Attendance receipts                                     | [Repository check-in](../workforce/firestore/workforce-group-check-in.server.ts)                                                                                                                  |
| Conversation snapshots, source messages, and candidates | [Content module](../../../contexts/collaboration/repository/CONTEXT.md)'s [conversation records](../channel/firestore/channel-conversation.server.ts)                                                       |
| Confirmed dates and reminders                           | [Conversation calendar](../channel/firestore/channel-calendar-entry.server.ts) preserves `scheduleCalendarEntries`, document keys, and ownership generation; does not write unconfirmed items |

See [group capability integration](../../../../docs/development/integrations/line/messaging-api/chat/group/README.md) for configuration and Emulator test commands. When diagnosing redelivery, first check interaction records and LINE reply jobs, then verify whether source activity committed.
