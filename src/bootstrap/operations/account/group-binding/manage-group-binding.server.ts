import * as v from 'valibot'
import type { Principal } from '../../../../core/identity/principal.ts'
import { matchesExpectedSubject } from '../../../../core/authorization/expected-subject.ts'
import { operationOutputFor } from '../../../../core/operation/contract.ts'
import { manageGroupBindingContract } from '../../../../contexts/communication/channel/contracts/operations/ownership/manage-group-binding.contract.ts'
import { operateGroupSettings } from '../../line-messaging/line-group-notifications.server.ts'

export async function manageGroupBindingForActor(
  { subject }: Principal,
  input: v.InferOutput<typeof manageGroupBindingContract.input>,
) {
  // 身分比對只屬於入口，異動紀錄的操作者來自已驗證的 Session。
  const { expectedSubject, ...data } = input
  if (!matchesExpectedSubject(subject, expectedSubject)) return { status: 'forbidden' } as const
  return v.parse(
    operationOutputFor(manageGroupBindingContract, input),
    await operateGroupSettings(subject, { kind: 'scoped', data }),
  )
}
