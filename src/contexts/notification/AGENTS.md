# Notification

- **MUST** Verify details and counts for different recipients of the same source and after revocation when changing inbox behavior.
- **MUST** Verify old events, resubscription, departure and loss of eligibility before delivery when changing event consumption or group delivery.
- **MUST** Restore notification threads using inbox flag-transition rules; Repository Watch and source Issue events retain their respective contracts. [Model](model.md) · [Ports](ports.md)
- **MUST** Keep Watch and notification threads as personal state; source assignments and resource read eligibility follow [Resource Relationship](../domain-map.md#resource-relationship).
- **MUST NOT** Treat delivery records as read eligibility.

- **MUST** Let Notification own recipient relevance, subscription policy, reason and personal Thread state. Merge effects for the same recipient and source resource; track independent source streams without comparing their versions. Recheck current source eligibility before consumption and disclosure.
