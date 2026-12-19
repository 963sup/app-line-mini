# Conversation Spec

<a id="操作契約"></a>

### Operation contracts

Reuse the authenticated `POST /api/line/group-notifications` endpoint with `resource`, `destination`, and `groupId`. Include `expectedSubject` when switching sessions.

- Use `conversation-tools` with `includeDigestGroups: true` to read your active policies. The reminders page loads settings for each group as needed.
- Use `conversation-digest-settings` to read `policyId`, the subscription `version`, and `nextAt`. Send `conversation-set-digest` with the ID, version, `recipient`, and `notice`. Set `recipient: null` to cancel. A stale version returns 409. Query again before deciding.
- Send `conversation-complete-item` with the `conversation-tools` result fields `origin`, `itemId`, `sourceVersion`, and `policyId`. Reject unconfirmed or invalid candidates and candidates from another resource.
