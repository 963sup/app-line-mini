import type { DocumentSnapshot } from 'firebase-admin/firestore'
import { isOrganizationId } from '../../../../contexts/account/contracts/index.ts'
import type {
  SponsorAccount,
  SponsorCommand,
  SponsorProfile,
} from '../../../../contexts/account/contracts/operations/sponsors/sponsors.input.ts'
import type { Firestore } from 'firebase-admin/firestore'
import { mayManageOwners } from '../../../operations/iam/account-access.server.ts'
import { firestoreOwnership } from '../../../../infrastructure/persistence/account/firestore/ownership.server.ts'

function account(doc: DocumentSnapshot, kind: SponsorAccount['kind']): SponsorAccount {
  const profile = doc.get('sponsorProfile') as SponsorProfile | undefined
  return {
    id: doc.id,
    kind,
    name: String(doc.get(kind === 'User' ? 'displayName' : 'name') ?? doc.id),
    ...(profile && { profile }),
  }
}

export async function sponsorsForAccount(db: Firestore, subject: string, input: SponsorCommand) {
  const users = db.collection('users')
  const accounts = db.collection('accounts')
  const userRef = users.doc(subject)
  if (input.action === 'list') {
    const [user, memberships, publicUsers, publicOrganizations] = await Promise.all([
      userRef.get(),
      accounts
        .where('directOwners', 'array-contains', subject)
        .select('name', 'members', 'directOwners', 'sponsorProfile')
        .get(),
      users
        .where('sponsorPublished', '==', true)
        .select('displayName', 'sponsorProfile')
        .limit(100)
        .get(),
      accounts
        .where('sponsorPublished', '==', true)
        .select('name', 'sponsorProfile')
        .limit(100)
        .get(),
    ])
    if (!user.exists) return { status: 'not-found' } as const
    const owned = [
      account(user, 'User'),
      ...memberships.docs
        .filter(
          (doc) =>
            isOrganizationId(doc.id) &&
            mayManageOwners(subject, {
              members: doc.get('members'),
              directOwners: doc.get('directOwners'),
            }),
        )
        .map((doc) => account(doc, 'Organization')),
    ]
    const published = [
      ...publicUsers.docs.map((doc) => account(doc, 'User')),
      ...publicOrganizations.docs
        .filter((doc) => isOrganizationId(doc.id))
        .map((doc) => account(doc, 'Organization')),
    ].filter(({ profile }) => profile)
    const savedIds = (user.get('savedSponsors') ?? []) as string[]
    const savedDocs = savedIds.length
      ? await db.getAll(
          ...savedIds.map((id) => (isOrganizationId(id) ? accounts : users).doc(id)),
          { fieldMask: ['name', 'displayName', 'sponsorProfile', 'sponsorPublished'] },
        )
      : []
    const saved = savedDocs
      .filter((doc) => doc.get('sponsorPublished') === true)
      .map((doc) => account(doc, isOrganizationId(doc.id) ? 'Organization' : 'User'))
      .filter(({ profile }) => profile)
    return { status: 'ok', owned, published, saved } as const
  }

  return db.runTransaction(async (tx) => {
    const user = await tx.get(userRef)
    if (!user.exists) return { status: 'not-found' } as const
    if (input.action === 'save') {
      const ids = new Set<string>(user.get('savedSponsors') ?? [])
      if (input.saved) {
        const ref = (isOrganizationId(input.accountId) ? accounts : users).doc(input.accountId)
        if ((await tx.get(ref)).get('sponsorPublished') !== true)
          return { status: 'not-found' } as const
        ids.add(input.accountId)
      } else ids.delete(input.accountId)
      if (ids.size > 100)
        return { status: 'conflict', message: '最多可收藏 100 個贊助頁。' } as const
      tx.update(userRef, { savedSponsors: [...ids] })
      return { status: 'ok' } as const
    }
    if (input.organizationId) {
      const current = await firestoreOwnership(db).read(input.organizationId, tx)
      if (!current || !mayManageOwners(subject, current)) return { status: 'forbidden' } as const
    }
    const ref = input.organizationId ? accounts.doc(input.organizationId) : userRef
    const profile =
      input.action === 'publish' ? { url: input.url, description: input.description } : null
    tx.update(ref, { sponsorProfile: profile, sponsorPublished: Boolean(profile) })
    return { status: 'ok' } as const
  })
}
