# Platform · L2

- **MUST** Apply the [shared rules](../AGENTS.md). Prove a durable platform fact, its subject, independent decision, lifecycle or invariant and verification owner. Consume public contracts, recheck current authority and source generation before effects.
- **MUST NOT** collect utilities, SDKs, configuration, jobs, events or orphaned decisions. No universal coordinator, IAM bypass, second owner, duplicated entitlements or mandatory platform dependency.
- **SHOULD** use the smallest existing contract. Reconsider ownership when removing the provider, UI or storage removes the entire purpose.

[ADR-0007](../../../docs/architecture/adr/0007-platform.md) records entry and exit conditions. Only [Preference](../../../docs/domain/preference.model.md#scope) currently qualifies.

## Maintenance HTTP ingress

- **MUST** Authenticate [cron](adapters/inbound/http/http-maintenance.server.ts) before provisioning resources. Return the existing no-store status and failure count.
- **MUST NOT** Assign job selection, retry policy or resource access to this protocol adapter. Bootstrap supplies the authenticated callback.
