import * as v from 'valibot'
import type { Principal } from '../../../../core/identity/principal.ts'
import { matchesExpectedSubject } from '../../../../core/authorization/expected-subject.ts'
import { operationOutputFor } from '../../../../core/operation/contract.ts'
import { contract } from '../../../../contexts/interaction/contracts/operations/group-binding/manage-group-binding.contract.ts'
import { operateGroupSettings } from '../../line-messaging/line-group-notifications.server.ts'

export async function manageGroupBindingForActor(
  { subject }: Principal,
  input: v.InferOutput<typeof contract.input>,
) {
  if (!matchesExpectedSubject(subject, input.expectedSubject))
    return { status: 'forbidden' } as const
  return v.parse(
    operationOutputFor(contract, input),
    await operateGroupSettings(subject, { kind: 'scoped', data: input }),
  )
}
