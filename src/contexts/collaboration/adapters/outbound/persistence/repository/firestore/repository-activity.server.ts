import { readCompleteView } from '../../../../../../../infrastructure/persistence/firestore/firestore-read-complete-view.server.ts'
import type { AdditionalSite } from '../../../../../contracts/repository-persistence.api.ts'
import { distanceInKm, sitePoint } from '../../../../../contracts/repository-persistence.api.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import type { RepositoryProvider } from './repository-main.server.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
/** Bind permission and discovery reads to the same active attempt as participation. */
export function activityReader(scope: TransactionScope, repositories: RepositoryProvider) {
  const { db, transaction } = firestoreTransaction(scope)
  const store = repositories(db)
  return {
    permission: (repositoryId: string, subject: string) =>
      store.activityPermission(transaction, repositoryId, subject),
    visible: (ownerId: string, subject: string) =>
      store.listVisibleInTransaction(transaction, ownerId, subject),
  }
}

export async function siteFences(
  scope: TransactionScope,
  repositoryId: string,
  location: { latitude: number; longitude: number } | null | undefined,
) {
  const { db, transaction: tx } = firestoreTransaction(scope)
  const repository = db.collection('repositories').doc(repositoryId)
  const settings = await tx.get(repository)
  const additional: Array<AdditionalSite> = settings.get('additionalSites') ?? []
  const primary: { address?: string; addressCenter?: string; addressRadiusMeters?: number } = {
    address: settings.get('address'),
    addressCenter: settings.get('addressCenter'),
    addressRadiusMeters: settings.get('addressRadiusMeters'),
  }
  return [primary, ...additional].flatMap((site) => {
    const radius = site.addressRadiusMeters
    if (radius === undefined) return []
    const center = sitePoint(site)

    const distance =
      center && location
        ? distanceInKm(center, [location.latitude, location.longitude]) * 1000
        : undefined
    return [{ radius, distance }]
  })
}

/** Only current site identities. The caller must have verified organization membership. */
export async function organizationWorkplaces(attempt: TransactionScope, organizationId: string) {
  const { db, transaction } = firestoreTransaction(attempt)
  const roots = await readCompleteView(
    transaction,
    db
      .collection('repositories')
      .where('ownerId', '==', organizationId)
      .select('ownerId', 'ownerGeneration'),
  )
  return roots.docs.map((doc) => {
    const ownerId: string = doc.get('ownerId')
    const ownerGeneration: number = doc.get('ownerGeneration')
    if (ownerId !== organizationId || !Number.isSafeInteger(ownerGeneration) || ownerGeneration < 0)
      throw Error('Invalid attendance origin')
    return { ownerId, ownerGeneration, repositoryId: doc.id }
  })
}
