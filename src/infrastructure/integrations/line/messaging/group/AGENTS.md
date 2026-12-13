# LINE Group Adapter

- **MUST** Normalize platform group events, identities and responses per [group technology guide](README.md), preserving source Bot, group and event identities. Delegate business binding and channel eligibility to Interaction.
- **MUST NOT** Treat group membership or Bot presence as resource read/write authorization, or decide Conversation collection, Repository check-in/out or Notification delivery policies in platform Adapters.
- **MUST** Verify departure, replay, binding and actual resource permissions when changing group wiring per [LINE group verification](../../../../../../docs/development/line-group-integration.md).
