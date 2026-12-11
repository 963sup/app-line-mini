export type IdentityDeletionDelivery = {
  claim(uid: string): Promise<number | undefined>
  complete(uid: string, attempt: number): Promise<void>
  retry(uid: string, attempt: number): Promise<void>
  deleteIdentity(uid: string): Promise<void>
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
