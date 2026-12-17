import * as v from 'valibot'
import type { Principal } from '../../../../core/identity/principal.ts'
import { matchesExpectedSubject } from '../../../../core/authorization/expected-subject.ts'
import { operationOutputFor } from '../../../../core/operation/contract.ts'
import { contract } from '../../../../contexts/account/contracts/operations/group-binding/manage-group-binding.contract.ts'
import { operateGroupSettings } from '../../line-messaging/line-group-notifications.server.ts'

export async function manageGroupBindingForActor(
  { subject }: Principal,
  input: v.InferOutput<typeof contract.input>,
) {
  // 身分比對只屬於入口，異動紀錄的操作者來自已驗證的 Session。
  const { expectedSubject, ...data } = input
  if (!matchesExpectedSubject(subject, expectedSubject)) return { status: 'forbidden' } as const
  return v.parse(
    operationOutputFor(contract, input),
    await operateGroupSettings(subject, { kind: 'scoped', data }),
  )
}
