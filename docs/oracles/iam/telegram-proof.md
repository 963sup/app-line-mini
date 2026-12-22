# Telegram identity response

## Purpose

Keep the proof response read-only. Never resolve a link without verified Telegram evidence.

```ts
receiveMiniAppIdentity(nonPostRequest, ports) // → rejected without calling the verifier
```

## Scope

Inbound HTTP adapter with an injected proof verifier and link query.

## Laws

### TELEGRAM-PROOF-01

Only a bounded plain-text POST may reach the verifier. Only a verified request explicitly asking for link status may load and return that status. All responses forbid caching.

## Authority

[Telegram contract](../../../src/infrastructure/integrations/telegram/README.md).

## Invariants

Do not disclose both proof and link status. Rejection returns no identity.

## State Transitions

Read, decode, verify and optionally look up the current link. No session or write.

## Edge Cases

Missing verifier, absent media type, parameterized media type, malformed encoding, 16 KiB and one byte over, verifier denial, and missing link query.

## Counterexamples

Link lookup despite an unverified request.

## Known Limitations

No signature computation, live bot or external link storage in this adapter law.

## Unresolved Design Decisions

The proof never grants product access.
