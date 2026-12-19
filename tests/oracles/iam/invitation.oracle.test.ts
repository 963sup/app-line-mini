/*
# IAM 邀請的建立、期限與來源資格

## Purpose

保護邀請查詢與核銷共用的判定，避免過期邀請仍顯示為待處理，或舊世代的來源被誤認為有效。

## Scope

驗證具名邀請的建立、依時間讀取狀態與檢查來源資格。期限和來源資格各自判斷。

## Laws

### IAM-INV-01

對每一筆新邀請，從建立起七個完整日內為 pending，達截止毫秒即為 expired。accepted、revoked、failed、expired 均維持原狀。

### IAM-INV-02

對每一筆邀請，僅當來源存在、未封存，且目前世代與發出時一致，來源資格才成立。

### IAM-INV-03

每次建立具名邀請時，帳戶及選填的庫、收件人、發起者、attempt 與世代均須保留，createdAt 與 updatedAt 都等於建立時間。

## Authority

- IAM-INV-01 依據 [IAM 邀請契約](../../../src/contexts/governance/iam/CONTEXT.md) 與維護者核准的截止及終態語意。
- IAM-INV-02 依據 [IAM 交易與驗收](../../../src/contexts/governance/iam/ports.md) 與維護者核准的封存語意。
- IAM-INV-03 依據 [邀請用例](../../../src/contexts/governance/iam/application/commands/grant/access-invitation.ts) 與維護者核准的建立契約。

## Invariants

建立時保留邀請目標、身分與世代。封存或世代失配的來源無法通過資格檢查，即使仍在期限內。

## State Transitions

新邀請為 pending。到期時讀取結果轉為 expired，既有終態不再隨時間改變。

## Edge Cases

固定案例包含跨年、閏日、截止前後一毫秒、來源缺失與封存、較舊及較新世代、帳戶與單庫目標。

```text
newInvitation(..., createdAt = 100, ownerGeneration = 4) → pending, expiresAt = 604800100
invitationState(pending, 604800099) → pending
invitationState(pending, 604800100) → expired
invitationState(accepted, 604800101) → accepted
hasInvitationAuthority(invitation, { generation: 4, archived: false }) → true
hasInvitationAuthority(invitation, { generation: 3, archived: false }) → false
```

## Counterexamples

校準時刻意讓截止時仍回傳 pending、已封存來源通過，或新邀請遺失 attempt。每種錯誤都應被對應規則拒絕。這些是模擬錯誤。

## Known Limitations

時間以整數毫秒表示。來源資格通過不能單獨授權核銷。收件人、發起者、attempt、權限寫入、重送及交易原子性仍須由用例層驗證。

## Unresolved Design Decisions

這三條已核准的規則目前沒有待決條件。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import * as fc from 'fast-check'
import {
  hasInvitationAuthority,
  invitationState,
  newInvitation,
} from '../../../src/contexts/governance/iam/domain/invitation/invitation.ts'

// Exceptions are observable failures, including when a mutant reads a missing source.
function record(
  observe: (name: string, value: unknown) => void,
  name: string,
  read: () => unknown,
) {
  try {
    observe(name, read())
  } catch (error) {
    observe(name, { threw: error instanceof Error ? error.name : 'unknown' })
  }
}

const states = ['pending', 'accepted', 'revoked', 'failed', 'expired'] as const
const expiry = 'IAM-INV-01'
const authority = 'IAM-INV-02'

oracleProperty<number, unknown>({
  id: expiry,
  law: {
    statement: 'New invitations expire at seven days. Terminal states remain unchanged.',
    authority: 'src/contexts/governance/iam/CONTEXT.md and approved IAM-INV-01',
    limits: 'Integer millisecond timestamps, no transaction or persistence.',
  },
  owns: [
    'src/contexts/governance/iam/domain/invitation/invitation.ts#newInvitation',
    'src/contexts/governance/iam/domain/invitation/invitation.ts#invitationState',
  ],
  histories: {
    arbitrary: fc.integer({ min: 0, max: Date.UTC(2100, 0, 1) }),
    fixedSeeds: [731],
    runs: 100,
    fixed: [
      { name: 'year end', history: Date.UTC(2025, 11, 30) },
      { name: 'leap day', history: Date.UTC(2024, 1, 29) },
    ],
  },
  model(start) {
    const date = new Date(start)
    const deadline = date.setUTCDate(date.getUTCDate() + 7)
    return {
      initial: 'pending',
      deadline,
      results: [
        [...states],
        ['expired', 'accepted', 'revoked', 'failed', 'expired'],
        ['expired', 'accepted', 'revoked', 'failed', 'expired'],
      ],
    }
  },
  driver(start, observe) {
    record(observe, 'expiry', () => {
      const i = newInvitation({ ownerId: 'o' }, 'u', 's', 'a', start, 4)
      return {
        initial: i.state,
        deadline: i.expiresAt,
        results: [-1, 0, 1].map((offset) =>
          states.map((state) => invitationState({ ...i, state }, i.expiresAt + offset)),
        ),
      }
    })
  },
  check: (_, trace, expected) =>
    differs('expiry', expiry, trace, [{ checkpoint: 'expiry', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'late expiry',
      law: expiry,
      history: { fixed: 'year end' },
      corrupt(trace) {
        const value = structuredClone(trace[0].value) as { results: Array<Array<string>> }
        value.results[1][0] = 'pending'
        return [{ checkpoint: 'expiry', value }]
      },
    },
  ],
})

oracleProperty<number, Array<boolean>>({
  id: authority,
  law: {
    statement: 'Only an existing active source of the original generation qualifies.',
    authority: 'src/contexts/governance/iam/ports.md and approved IAM-INV-02',
    limits: 'Source qualification alone does not authorize redemption.',
  },
  owns: ['src/contexts/governance/iam/domain/invitation/invitation.ts#hasInvitationAuthority'],
  histories: {
    arbitrary: fc.integer({ min: 1, max: 2147483646 }),
    fixedSeeds: [732],
    runs: 100,
    fixed: [{ name: 'first generation', history: 1 }],
  },
  // Missing, active (older, equal, newer), archived (older, equal, newer).
  model: () => [false, false, true, false, false, false, false],
  driver(generation, observe) {
    const i = newInvitation({ ownerId: 'o' }, 'u', 's', 'a', 100, generation)
    record(observe, 'source', () => [
      hasInvitationAuthority(i, undefined),
      ...[false, true].flatMap((archived) =>
        [-1, 0, 1].map((delta) =>
          hasInvitationAuthority(i, { generation: generation + delta, archived }),
        ),
      ),
    ])
  },
  check: (_, trace, expected) =>
    differs('source', authority, trace, [{ checkpoint: 'source', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'archived source accepted',
      law: authority,
      history: { fixed: 'first generation' },
      corrupt: () => [
        { checkpoint: 'source', value: [false, false, true, false, false, true, false] },
      ],
    },
  ],
})

const creation = 'IAM-INV-03'
const account = {
  ownerId: 'account',
  repositoryId: undefined,
  uid: 'recipient',
  inviter: 'sender',
  attempt: 'second',
  ownerGeneration: 0,
  start: 100,
}
const inputs = fc.record({
  ownerId: fc.stringMatching(/^[a-z]{1,16}$/),
  repositoryId: fc.option(fc.stringMatching(/^[a-z]{1,16}$/), { nil: undefined }),
  uid: fc.stringMatching(/^[a-z]{1,16}$/),
  inviter: fc.stringMatching(/^[a-z]{1,16}$/),
  attempt: fc.stringMatching(/^[a-z]{1,16}$/),
  ownerGeneration: fc.nat(),
  start: fc.nat(),
})
type Creation = typeof inputs extends fc.Arbitrary<infer Input> ? Input : never

oracleProperty<Creation, unknown>({
  id: creation,
  law: {
    statement:
      'Each named invitation preserves its target, recipient, inviter, attempt and generation, with both initial timestamps equal to its creation time.',
    authority: 'Maintainer approval IAM-INV-03 and IAM access-invitation command',
    limits: 'Initial record only. No persistence, redelivery or eligibility claims.',
  },
  owns: ['src/contexts/governance/iam/domain/invitation/invitation.ts#newInvitation'],
  histories: {
    arbitrary: inputs,
    fixedSeeds: [733],
    runs: 100,
    fixed: [
      { name: 'account', history: account },
      { name: 'repository', history: { ...account, repositoryId: 'repo', ownerGeneration: 5 } },
    ],
  },
  model: ({ start, ...identity }) => ({ ...identity, createdAt: start, updatedAt: start }),
  driver(input, observe) {
    record(observe, 'created', () => {
      const target =
        input.repositoryId === undefined
          ? { ownerId: input.ownerId }
          : { ownerId: input.ownerId, repositoryId: input.repositoryId }
      const {
        ownerId,
        repositoryId,
        uid,
        inviter,
        attempt,
        ownerGeneration,
        createdAt,
        updatedAt,
      } = newInvitation(
        target,
        input.uid,
        input.inviter,
        input.attempt,
        input.start,
        input.ownerGeneration,
      )
      return { ownerId, repositoryId, uid, inviter, attempt, ownerGeneration, createdAt, updatedAt }
    })
  },
  check: (_, trace, expected) =>
    differs('created', creation, trace, [{ checkpoint: 'created', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'missing attempt',
      law: creation,
      history: { fixed: 'repository' },
      corrupt: (trace) => [
        { checkpoint: 'created', value: { ...(trace[0].value as object), attempt: undefined } },
      ],
    },
  ],
})
