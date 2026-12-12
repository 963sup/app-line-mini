# Notification

- **MUST** Verify details and counts for different recipients of the same source and after revocation when changing inbox behavior.
- **MUST** Verify old events, resubscription, departure and loss of eligibility before delivery when changing event consumption or group delivery.
- **MUST** Restore notification threads using inbox flag-transition rules; Repository Watch and source Issue events retain their respective contracts. [Model](model.md) · [Ports](ports.md)
- **MUST** Keep Watch and notification threads as personal state; source assignments and resource read eligibility follow [Resource Relationship](../domain-map.md#resource-relationship).
- **MUST NOT** Treat delivery records as read eligibility.
