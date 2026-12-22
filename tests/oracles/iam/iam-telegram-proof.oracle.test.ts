/*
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
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { receiveMiniAppIdentity } from '../../../src/contexts/governance/adapters/inbound/telegram/telegram-mini-app.server.ts'

const id = 'TELEGRAM-PROOF-01'
const proof = { botId: '123', userId: '456', authenticatedAt: 123456 }
const read = 'read:16384'
const verify = 'verify:raw'
const lookup = 'link:123:456'
const histories = [
  { name: 'unavailable', status: 503, calls: [] },
  { name: 'wrong method', status: 405, calls: [] },
  { name: 'no type', status: 415, calls: [] },
  { name: 'wrong type', status: 415, calls: [] },
  { name: 'missing', status: 413, calls: [read] },
  { name: 'oversized', status: 413, calls: [read] },
  { name: 'malformed', status: 400, calls: [read] },
  { name: 'at limit', status: 200, calls: [read, 'verify:16384'], body: proof },
  { name: 'invalid', status: 401, calls: [read, verify] },
  { name: 'proof', status: 200, calls: [read, verify], body: proof },
  { name: 'linked', status: 200, calls: [read, verify, lookup], body: { linked: true } },
  { name: 'unlinked', status: 200, calls: [read, verify, lookup], body: { linked: false } },
  { name: 'no lookup', status: 200, calls: [read, verify], body: proof },
  { name: 'not requested', status: 200, calls: [read, verify], body: proof },
]
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement:
      'A bounded Telegram proof request reveals only verified proof or an explicitly requested link status. Reject invalid inputs without link lookup or caching.',
    authority: 'Telegram Mini App proof response contract',
    limits: 'Verification and lookup ports are synthetic.',
  },
  owns: [
    'src/contexts/governance/adapters/inbound/telegram/telegram-mini-app.server.ts#receiveMiniAppIdentity',
  ],
  histories,
  label: (h) => h.name,
  model: (h) => [h.status, h.body ?? null, 'no-store', h.calls],
  async driver({ name }, observe) {
    try {
      const calls: Array<string> = []
      const headers = new Headers()
      if (name !== 'no type')
        headers.set(
          'content-type',
          name === 'wrong type' ? 'application/json' : 'Text/Plain ; charset=utf-8',
        )
      if (name !== 'proof' && name !== 'at limit')
        headers.set('X-Telegram-Link-Status', name === 'not requested' ? '0' : '1')
      const request = new Request('https://fixture.invalid', {
        method: name === 'wrong method' ? 'GET' : 'POST',
        headers,
      })
      const response = await receiveMiniAppIdentity(request, {
        read(_, limit) {
          calls.push('read:' + limit)
          if (name === 'missing') return Promise.resolve(null)
          if (name === 'malformed') return Promise.resolve(Uint8Array.of(255))
          const sizes: Record<string, number> = { oversized: 16385, 'at limit': 16384 }
          return Promise.resolve(
            new TextEncoder().encode(sizes[name] ? 'a'.repeat(sizes[name]) : 'raw'),
          )
        },
        verify:
          name === 'unavailable'
            ? undefined
            : (raw) => {
                calls.push('verify:' + (raw.length > 10 ? raw.length : raw))
                return name === 'invalid' ? undefined : { ...proof }
              },
        linked:
          name === 'no lookup'
            ? undefined
            : (bot, user) => {
                calls.push('link:' + bot + ':' + user)
                return Promise.resolve(name === 'linked')
              },
      })
      const body = await response.text()
      observe('response', [
        response.status,
        body ? JSON.parse(body) : null,
        response.headers.get('cache-control'),
        calls,
      ])
    } catch {
      observe('response', 'unexpected exception')
    }
  },
  check: (_, trace, expected) =>
    differs('response', id, trace, [{ checkpoint: 'response', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'lookup after rejection',
      law: id,
      history: { enumerated: 8 },
      corrupt(trace) {
        const copy = structuredClone(trace)
        ;(copy[0].value as Array<Array<unknown>>)[3].push(lookup)
        return copy
      },
    },
  ],
})
