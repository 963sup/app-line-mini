import type { IdentityDeletionDelivery } from '../ports/outbound/iam-delete-firebase-identity.out-port.ts'

export async function deliverIdentityDeletion(uid: string, delivery: IdentityDeletionDelivery) {
  const attempt = await delivery.claim(uid)
  if (attempt === undefined) return { status: 'idle' } as const
  try {
    await delivery.deleteIdentity(uid)
  } catch (error) {
    await delivery.retry(uid, attempt)
    return { status: 'retry', error } as const
  }
  await delivery.complete(uid, attempt)
  return { status: 'complete' } as const
}

/**
 * The staged Account removal is the business commit. Auth deletion is recoverable delivery,
 * never a reason to report that the already-committed Account removal was rolled back.
 */
async function processDeletion(
  uid: string,
  delivery: IdentityDeletionDelivery,
  report: (error: unknown) => void,
) {
  try {
    const result = await deliverIdentityDeletion(uid, delivery)
    if (result.status !== 'retry') return 0
    report(result.error)
  } catch (error) {
    report(error)
  }
  return 1
}

export async function removeProfileWithIdentity(
  uid: string,
  stageRemoval: (uid: string) => Promise<boolean>,
  delivery: IdentityDeletionDelivery,
  report: (error: unknown) => void,
) {
  if (!(await stageRemoval(uid))) return false
  await processDeletion(uid, delivery, report)
  return true
}

/** Retry the existing bounded due-job source; the adapter owns the lease. */
export async function retryIdentityDeletionJobs(
  due: () => Promise<Array<string>>,
  delivery: IdentityDeletionDelivery,
  report: (error: unknown) => void,
) {
  const results = await Promise.all(
    (await due()).map((uid) => processDeletion(uid, delivery, report)),
  )
  return results.reduce<number>((total, failures) => total + failures, 0)
}

/** Block deletion while any live membership or owned resource remains. Stage cleanup and delivery atomically. */
export async function stageProfileRemoval(ports: {
  profile: () => Promise<{ bindingId?: string } | undefined>
  hasMembership: () => Promise<boolean>
  hasOwnedProjects: () => Promise<boolean>
  hasOwnedRepositories: () => Promise<boolean>
  prepareRemoval: (bindingId?: string) => Promise<() => void>
  prepareRepositoryAccountRemoval: () => Promise<{ apply: () => void } | undefined>
  prepareThreadRemoval: () => Promise<() => void>
  enqueueDeletion: () => void
}) {
  const profile = await ports.profile()
  if (
    !profile ||
    (await ports.hasMembership()) ||
    (await ports.hasOwnedProjects()) ||
    (await ports.hasOwnedRepositories())
  )
    return false
  const [remove, references, threads] = await Promise.all([
    ports.prepareRemoval(profile.bindingId),
    ports.prepareRepositoryAccountRemoval(),
    ports.prepareThreadRemoval(),
  ])
  if (!references) return false
  remove()
  references.apply()
  threads()
  ports.enqueueDeletion()
  return true
}

/** Confirm the selected account again before staging any durable removal. */
export async function deleteOwnProfile(
  subject: string,
  command: { confirm: boolean; expectedSubject: string },
  remove: (uid: string) => Promise<boolean>,
) {
  if (command.confirm !== true || !subject || command.expectedSubject !== subject)
    return { status: 'forbidden' } as const
  return (await remove(subject)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}
