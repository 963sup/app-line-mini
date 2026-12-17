# LINE ingress

- **MUST** Verify the raw Webhook signature before parsing. Preserve destination, event and group identity for replay. Translate Postbacks to named intents. Check MINI App token audience server-side.
- **MUST NOT** Treat Bot presence, group membership or a Rich Menu selection as resource authorization.
