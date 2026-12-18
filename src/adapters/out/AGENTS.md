# Driven Adapters

- **MUST** Implement the minimum consumer Port. Map technical failures to contract outcomes and prove observable equivalence on success, rejection and replay.
- **MUST NOT** Invoke an Inbound Port, initiate business workflows or leak SDK types and native handles across the Port.
