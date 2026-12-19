/*
# IAM invitation redemption and replay

## Purpose

At each changeAccessInvitation call, check the response and effects requested from the transaction.

```ts
changeAccessInvitation('bob', accept, replaced, now, ports) // → conflict for an old attempt
changeAccessInvitation('bob', redeem, archivedLink, now, ports) // → conflict and failed
changeAccessInvitation('bob', redeem, acceptedByBob, now, ports) // → ok without another grant
changeAccessInvitation('eve', redeem, acceptedByBob, now, ports) // → conflict
```

## Scope

Named repository and account invitations, single-use repository links and previews.
A receipt proves who redeemed a link. It cannot establish current access.

## Laws

### IAM-RED-01

Only the named recipient with the current attempt can accept a pending named invitation.

### IAM-RED-02

Every pending redemption rejects expiry, missing authority, archival or changed generation. An observed archive or generation mismatch on redemption permanently fails the invitation.

### IAM-RED-03

Every unexpired pending link survives temporary loss of authority and rechecks eligibility before any subsequent grant.

### IAM-RED-04

Every accepted invitation returns existing success only to the original redeemer with the same issuance. No replay restores access.

### IAM-RED-05

Every failed grant leaves acceptance and notifications unwritten.

### IAM-RED-06

Every link preview is read-only and reports the target and expiry only when eligible or the existing receipt to its redeemer.

### IAM-RED-07

Every valid redemption or preview returns without throwing for supported transaction responses.

## Authority

[Named redemption](../../../src/contexts/governance/iam/model.md#邀請與核銷) governs 01, 04, 05 and 07.
[Source eligibility](../../../src/contexts/governance/iam/CONTEXT.md) and the [link contract](../../../src/contexts/governance/iam/domain/invitation/decisions/README.md) govern 02–04 and 06.
Decision by 963sup (GitHub 963sup), 2026-12-18. Temporary loss permits retry on the same generation. Observed archival and changed generation are terminal on redemption.

## Invariants

No second grant even after access removal. A grant targets the intended recipient and current version.
Each transition records its time and a failed eligibility check records authority-or-target-changed.
A failed source check consumes a named invitation. Link previews never consume an invitation.

## State Transitions

The model keeps the issuance, recipient and persisted phase. Expiry is derived at each call.
An eligible pending redemption becomes accepted on grant success. Grant refusal permits retry.
An archived link fails even if the repository later reopens. A missing inviter permission alone leaves a link pending.

## Edge Cases

Enumerate the deadline and adjacent milliseconds, replaced attempts, missing accounts,
revocation, transfer, reopening, conflicting grants and retries by different callers.

## Counterexamples

Accepting after reopening, granting twice, publishing a rejected grant or writing during preview breaks the contract.

## Known Limitations

Synthetic ports expose requested writes, not database commits, contention or notification delivery.
The snapshots model one issuance at a time. Issuing and revoking are separate commands.
An archive never observed during redemption is outside the available snapshot.

## Unresolved Design Decisions

No additional rule for exceptional provider failures or for invalid external command payloads.
*/
import { permitsDirectRole } from '../../../src/contexts/collaboration/repository/domain/repository/grants.ts'
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { changeAccessInvitation } from '../../../src/contexts/governance/iam/application/commands/grant/access-invitation.ts'
import type { AccessInvitation } from '../../../src/contexts/governance/iam/domain/invitation/invitation.ts'
import type { InvitationCommand } from '../../../src/contexts/governance/iam/application/ports/in/grant/invitations.ts'

type Kind = 'named' | 'link' | 'account'
type Condition = 'ok' | 'lost' | 'archive' | 'transfer' | 'missing' | 'deny' | 'unnamed'
type Step = { condition: Condition; actor: string; now: number; preview: boolean; stale: boolean }
type History = {
  kind: Kind
  steps: Array<Step>
  start: 'pending' | 'revoked' | 'absent' | 'failed'
}
const end = 604800000
const token = 't'.repeat(40)
const ownerId = 'organization:org'
const target = { ownerId, repositoryId: 'repo' }
const step = (condition: Condition = 'ok', fields: Partial<Step> = {}): Step => ({
  condition,
  actor: 'bob',
  now: 1,
  preview: false,
  stale: false,
  ...fields,
})
const plan = (kind: Kind, ...steps: Array<Step>): History => ({ kind, steps, start: 'pending' })
const kinds: Array<Kind> = ['named', 'account', 'link']
const sources: Array<Condition> = ['ok', 'lost', 'archive', 'transfer', 'missing', 'deny']
const named: Array<History> = []
const eligibility: Array<History> = []
const replay: Array<History> = []
const denial: Array<History> = []
for (const kind of kinds) {
  for (const actor of ['bob', 'eve']) {
    for (const stale of kind === 'link' ? [false] : [false, true]) {
      if (kind !== 'link') named.push(plan(kind, step('ok', { actor, stale })))
      for (const condition of ['ok', 'lost'] as const)
        replay.push(
          plan(
            kind,
            step(),
            step(condition, { actor, stale, now: 2 }),
            step('lost', { actor, stale, now: end }),
            step('lost', { actor, stale, now: end + 1 }),
          ),
        )
    }
  }
  for (const condition of sources) {
    if (kind === 'account' && (condition === 'archive' || condition === 'transfer')) continue
    for (const now of [end, end - 1, end + 1])
      eligibility.push(plan(kind, step(condition, { now })))
  }
  for (const start of ['absent', 'failed', 'revoked'] as const)
    eligibility.push({ ...plan(kind, step()), start })
  denial.push(plan(kind, step('deny'), step('ok', { now: 2 })))
}
const recovery: Array<History> = []
const preview: Array<History> = []
for (const condition of sources) {
  recovery.push(plan('link', step('lost'), step(condition, { now: 2 })))
  preview.push(plan('link', step(condition, { preview: true }), step('ok', { now: 2 })))
}
for (const condition of ['archive', 'transfer', 'lost'] as const) {
  eligibility.push(
    plan('link', step(condition), step(condition === 'transfer' ? 'transfer' : 'ok', { now: 2 })),
  )
}
for (const actor of ['alice', ownerId, 'eve']) {
  recovery.push(plan('link', step('lost'), step('ok', { actor, now: 2 })))
  preview.push(plan('link', step(), step('ok', { actor, preview: true, now: 2 })))
}
recovery.push(plan('link', step('lost'), step('ok', { now: end })))
preview.push(
  plan('link', step('unnamed', { preview: true })),
  plan('link', step('ok', { preview: true, now: end })),
  plan('link', step(), step('ok', { preview: true, now: 2 })),
)
// A different holder may be first. The original recipient follows the receipt,
// even when the original inviter later loses authority.
replay.push(
  plan(
    'link',
    step('ok', { actor: 'eve' }),
    step('ok', { now: 2 }),
    step('lost', { actor: 'eve', now: 3 }),
  ),
)
for (const kind of kinds) {
  eligibility.push(plan(kind, step('lost'), step('ok', { now: 2 })))
  eligibility.push(plan(kind, step('missing'), step('ok', { now: 2 })))
}
const total = [...named, ...eligibility, ...recovery, ...replay, ...denial, ...preview]

function initial(h: History): AccessInvitation | undefined {
  if (h.start === 'absent') return
  return {
    ownerId,
    ...(h.kind === 'account' ? {} : { repositoryId: 'repo' }),
    ...(h.kind === 'link' ? { viaLink: true } : {}),
    uid: h.kind === 'link' ? '' : 'bob',
    inviter: 'alice',
    attempt: 'second',
    createdAt: 0,
    updatedAt: 0,
    expiresAt: end,
    ownerGeneration: h.kind === 'account' ? 0 : 7,
    state: h.start,
  }
}

// Model the receipt independently of the caller's current access. Each retry starts
// without an external grant, including retries following an accepted receipt.
function model(h: History) {
  const link = h.kind === 'link'
  let phase: History['start'] | 'accepted' = h.start
  let recipient = link ? '' : 'bob'
  return h.steps.map(({ condition: c, actor, now, preview: read, stale }) => {
    const before = phase
    const grants: Array<unknown> = []
    let result: unknown = { status: 'conflict' }
    const success = link ? { status: 'ok', accepted: true, ...target } : { status: 'ok' }
    if (phase === 'absent' || (!link && actor !== recipient)) result = { status: 'forbidden' }
    else if (!stale) {
      if (phase === 'accepted' && recipient === actor) result = success
      if (phase === 'pending' && now < end) {
        const terminal = c === 'archive' || c === 'transfer'
        if (terminal || c === 'lost') {
          if (!read && (terminal || !link)) phase = 'failed'
        } else if (read)
          result = {
            status: 'ok',
            ...target,
            name: c === 'unnamed' ? 'repo' : 'Project',
            expiresAt: end,
          }
        else if (c === 'missing' || (link && (actor === 'alice' || actor === ownerId))) {
          if (link) result = { status: 'forbidden' }
          else phase = 'failed'
        } else {
          grants.push([ownerId, h.kind === 'account' ? null : 'repo', actor, 4])
          if (c !== 'deny') {
            phase = 'accepted'
            recipient = actor
            result = success
          }
        }
      }
    }
    const changed = before !== phase
    const events = changed ? [ownerId, ...(recipient ? [recipient] : [])].sort() : []
    return {
      checkpoint: 'command',
      value: {
        result,
        state: phase,
        recipient: phase === 'absent' ? null : recipient,
        writes: Number(changed),
        updatedAt: changed ? now : null,
        reason: changed && phase === 'failed' ? 'authority-or-target-changed' : null,
        events,
        grants,
      },
    }
  })
}

// Each provider reads the current step. Only record carries state across calls.
function run(returnOnly: boolean) {
  return async (h: History, observe: (name: string, value: unknown) => void) => {
    let row = initial(h)
    for (const { actor, condition: c, now, preview: read, stale } of h.steps) {
      const events: Array<string> = []
      const grants: Array<unknown> = []
      let writes = 0
      const command: InvitationCommand =
        h.kind === 'link'
          ? { action: read ? 'preview-link' : 'redeem-link', token }
          : { action: 'accept', id: 'a'.repeat(64), attempt: stale ? 'first' : 'second' }
      try {
        const result = await changeAccessInvitation(
          actor,
          command,
          () => Promise.resolve(row),
          now,
          {
            permitsDirectRole,
            inspect: (who, owner, repo) =>
              Promise.resolve(
                who !== 'alice' || owner !== ownerId || repo !== 'repo' || c === 'lost'
                  ? { status: 'forbidden' }
                  : {
                      status: 'ok',
                      version: 4,
                      ownerGeneration: c === 'transfer' ? 8 : 7,
                      archived: c === 'archive',
                      name: c === 'unnamed' ? undefined : 'Project',
                    },
              ),
            ownership: (id) =>
              Promise.resolve({
                id,
                version: 4,
                members: ['alice'],
                directOwners: c === 'lost' ? [] : ['alice'],
              }),
            userExists: (uid) => Promise.resolve(uid === actor && c !== 'missing'),
            usedAttempt: () => Promise.resolve(false),
            record(value) {
              row = value
              writes++
            },
            publishAccessChange(id) {
              events.push(id)
            },
            joinAccount(owner, uid, version) {
              grants.push([owner, null, uid, version])
              return Promise.resolve(c !== 'deny')
            },
            acceptRepository(invite, repo, version) {
              grants.push([invite.ownerId, repo, invite.uid, version])
              return Promise.resolve({ status: c === 'deny' ? 'conflict' : 'ok' })
            },
          },
        )
        observe(
          'command',
          returnOnly
            ? { returned: true }
            : {
                result,
                state: row?.state ?? 'absent',
                recipient: row?.uid ?? null,
                writes,
                updatedAt: writes ? row?.updatedAt : null,
                reason: writes ? (row?.reason ?? null) : null,
                events: events.sort(),
                grants,
              },
        )
      } catch (error) {
        observe('command', { returned: false, error: String(error) })
      }
    }
  }
}
// Count the input conditions independently of what the command returned.
function reached(h: History) {
  return [
    h.kind,
    h.start,
    ...h.steps.flatMap((s) => [
      s.condition,
      s.now === end ? 'deadline' : s.now > end ? 'expired' : 'live',
      s.preview ? 'preview' : 'redeem',
      s.stale ? 'old' : 'current',
      s.actor,
    ]),
  ]
}
type Expected = Array<{ checkpoint: string; value: unknown }>
// Compare every step, including successful replays with an empty effect list.
function compare(id: string) {
  return (
    _: History,
    trace: ReadonlyArray<{ checkpoint: string; value: unknown }>,
    expected: Expected,
  ) => differs('command', id, trace, expected) ?? pass
}
const authority = 'Decision by 963sup (GitHub 963sup), 2026-12-18. '
const limits =
  'Serial application calls with synthetic transaction providers. No Firestore commit or concurrency claim.'

function cases(enumerated: Array<History>, required: string) {
  const states = required.split(' ')
  const measured = [...new Set(enumerated.flatMap(reached))].filter((key) => !states.includes(key))
  return { enumerated, states, measured }
}

// Each calibration changes one observation on a known clean history.
function corruptAt(index: number, change: Record<string, unknown>) {
  return (trace: ReadonlyArray<{ checkpoint: string; value: unknown }>) =>
    trace.map((entry, i) =>
      i === index
        ? { checkpoint: 'command', value: { ...(entry.value as object), ...change } }
        : entry,
    )
}

oracleProperty<History, Expected>({
  id: 'IAM-RED-01',
  law: {
    statement:
      'Only the named recipient with the current attempt can accept a pending named invitation.',
    authority: authority + 'IAM model.md:27–30,197',
    limits,
  },
  owns: [
    'src/contexts/governance/iam/application/commands/grant/access-invitation.ts#changeAccessInvitation',
  ],
  histories: cases(named, 'named account bob eve old current'),
  reached,
  model,
  driver: run(false),
  check: compare('IAM-RED-01'),
  calibrations: [
    {
      name: 'wrong recipient admitted',
      law: 'IAM-RED-01',
      history: { enumerated: 2 },
      corrupt: corruptAt(0, { result: { status: 'ok' } }),
    },
  ],
})

oracleProperty<History, Expected>({
  id: 'IAM-RED-02',
  law: {
    statement:
      'Every pending redemption rejects expiry, missing authority, archival or changed generation. An observed archive or generation mismatch on redemption permanently fails the invitation.',
    authority: authority + 'IAM CONTEXT.md:25,77 and terminal decision',
    limits,
  },
  owns: [
    'src/contexts/governance/iam/application/commands/grant/access-invitation.ts#changeAccessInvitation',
  ],
  histories: cases(
    eligibility,
    'account named link absent failed revoked lost transfer archive missing deny deadline live expired',
  ),
  reached,
  model,
  driver: run(false),
  check: compare('IAM-RED-02'),
  calibrations: [
    {
      name: 'expired invitation granted',
      law: 'IAM-RED-02',
      history: { enumerated: 0 },
      corrupt: corruptAt(0, { grants: ['unexpected'] }),
    },
  ],
})

oracleProperty<History, Expected>({
  id: 'IAM-RED-03',
  law: {
    statement:
      'Every unexpired pending link survives temporary loss of authority and rechecks eligibility before any subsequent grant.',
    authority: authority + 'Recovery decision and IAM CONTEXT.md:25',
    limits,
  },
  owns: [
    'src/contexts/governance/iam/application/commands/grant/access-invitation.ts#changeAccessInvitation',
  ],
  histories: cases(recovery, 'lost ok transfer archive missing deny bob eve alice deadline'),
  reached,
  model,
  driver: run(false),
  check: compare('IAM-RED-03'),
  calibrations: [
    {
      name: 'temporary refusal consumes the link',
      law: 'IAM-RED-03',
      history: { enumerated: 0 },
      corrupt: corruptAt(0, { state: 'failed' }),
    },
  ],
})

oracleProperty<History, Expected>({
  id: 'IAM-RED-04',
  law: {
    statement:
      'Every accepted invitation returns existing success only to the original redeemer with the same issuance. No replay restores access.',
    authority: authority + 'IAM model.md:27–28 and invitation README.md:19,24',
    limits,
  },
  owns: [
    'src/contexts/governance/iam/application/commands/grant/access-invitation.ts#changeAccessInvitation',
  ],
  histories: cases(replay, 'named account link lost bob eve expired old deadline'),
  reached,
  model,
  driver: run(false),
  check: compare('IAM-RED-04'),
  calibrations: [
    {
      name: 'duplicate grant',
      law: 'IAM-RED-04',
      history: { enumerated: 0 },
      corrupt: corruptAt(1, { grants: ['duplicate'] }),
    },
  ],
})

oracleProperty<History, Expected>({
  id: 'IAM-RED-05',
  law: {
    statement: 'Every failed grant leaves acceptance and notifications unwritten.',
    authority: authority + 'IAM model.md:30,40',
    limits,
  },
  owns: [
    'src/contexts/governance/iam/application/commands/grant/access-invitation.ts#changeAccessInvitation',
  ],
  histories: cases(denial, 'named account link deny ok'),
  reached,
  model,
  driver: run(false),
  check: compare('IAM-RED-05'),
  calibrations: [
    {
      name: 'published failed grant',
      law: 'IAM-RED-05',
      history: { enumerated: 0 },
      corrupt: corruptAt(0, { events: ['owner'] }),
    },
  ],
})

oracleProperty<History, Expected>({
  id: 'IAM-RED-06',
  law: {
    statement:
      'Every link preview is read-only and reports the target and expiry only when eligible or the existing receipt to its redeemer.',
    authority: authority + 'IAM CONTEXT.md:25 and invitation README.md:19–20',
    limits,
  },
  owns: [
    'src/contexts/governance/iam/application/commands/grant/access-invitation.ts#changeAccessInvitation',
  ],
  histories: cases(preview, 'preview ok lost transfer archive unnamed deadline'),
  reached,
  model,
  driver: run(false),
  check: compare('IAM-RED-06'),
  calibrations: [
    {
      name: 'preview writes',
      law: 'IAM-RED-06',
      history: { enumerated: 0 },
      corrupt: corruptAt(0, { writes: 1 }),
    },
  ],
})

oracleProperty<History, Expected>({
  id: 'IAM-RED-07',
  law: {
    statement:
      'Every valid redemption or preview returns without throwing for supported transaction responses.',
    authority: authority + 'InvitationCommand and IAM model.md:27–32',
    limits,
  },
  owns: [
    'src/contexts/governance/iam/application/commands/grant/access-invitation.ts#changeAccessInvitation',
  ],
  histories: cases(total, 'named account link preview redeem expired old current'),
  reached,
  model: (h) => h.steps.map(() => ({ checkpoint: 'command', value: { returned: true } })),
  driver: run(true),
  check: compare('IAM-RED-07'),
  calibrations: [
    {
      name: 'unexpected exception',
      law: 'IAM-RED-07',
      history: { enumerated: 0 },
      corrupt: corruptAt(0, { returned: false }),
    },
  ],
})
