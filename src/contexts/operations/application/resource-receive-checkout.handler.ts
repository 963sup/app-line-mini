import type { CheckInOutEvent } from '../contracts/workforce-public.api.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { checkoutEstimate, matchesBudget } from '../contracts/resource-public.api.ts'
import type {
  DisbursementDependencies,
  DisbursementStore,
} from '../ports/outbound/resource-disbursement-dependencies.out-port.ts'

/** Consume a committed checkout in the delivery transaction. Ineligible scopes have no financial effect. */
export async function receiveCheckout(
  scope: TransactionScope,
  event: CheckInOutEvent,
  deps: Pick<DisbursementDependencies, 'ownership' | 'isMember' | 'repository'> & {
    store: (scope: TransactionScope) => Pick<ReturnType<DisbursementDependencies['store']>, 'read'>
    disbursements: (scope: TransactionScope) => Pick<DisbursementStore, 'read' | 'create'>
  },
) {
  if (event.type !== 'activity.checked-out' || !event.checkout) return
  const { actorId, repositoryId, ownerId: organizationId, sessionId: id } = event
  const { enterpriseId, affiliationVersion, ownerGeneration, checkedInAt, checkedOutAt } =
    event.checkout
  if (
    !/^[a-f0-9]{64}$/.test(id) ||
    !Number.isSafeInteger(checkedInAt) ||
    checkedInAt < 0 ||
    !Number.isSafeInteger(checkedOutAt) ||
    checkedOutAt < checkedInAt
  )
    return
  const identity = {
    enterpriseId,
    organizationId,
    repositoryId,
    affiliationVersion,
    ownerGeneration,
  }
  const organization = await deps.ownership(scope, organizationId)
  if (
    organization?.enterpriseId !== enterpriseId ||
    (organization.enterpriseAffiliationVersion ?? 0) !== affiliationVersion ||
    !deps.isMember(actorId, organization)
  )
    return
  const repository = await deps.repository(scope, repositoryId, actorId)
  if (
    !repository ||
    repository.archived ||
    repository.ownerId !== organizationId ||
    repository.ownerGeneration !== ownerGeneration
  )
    return
  const budget = await deps.store(scope).read(identity)
  if (!matchesBudget(budget, identity)) return
  const store = deps.disbursements(scope)
  if (await store.read(enterpriseId, id)) return
  await store.create({
    ...identity,
    id,
    kind: 'checkout',
    beneficiaryId: actorId,
    submittedBy: actorId,
    amount: null,
    reason: 'Repository Check Out',
    interval: { checkedInAt, checkedOutAt },
    ...(budget.checkoutRate && {
      estimate: checkoutEstimate(budget.checkoutRate, checkedOutAt - checkedInAt),
    }),
    state: 'pending',
    version: 1,
    submittedAt: event.occurredAt,
  })
}
