export type IdentityDeletionDelivery = {
  claim: (uid: string) => Promise<number | undefined>
  complete: (uid: string, attempt: number) => Promise<void>
  retry: (uid: string, attempt: number) => Promise<void>
  deleteIdentity: (uid: string) => Promise<void>
}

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
    if (result.status !== 'retry') return true
    report(result.error)
  } catch (error) {
    report(error)
  }
  return false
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
  return results.filter((succeeded) => !succeeded).length
}
