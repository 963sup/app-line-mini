import type { DocumentSnapshot } from 'firebase-admin/firestore'
import { isOrganizationId } from '../../../../contexts/account/contracts/index.ts'
import type {
  SponsorPages,
  SponsorAccount,
  SponsorProfile,
} from '../../../../contexts/account/contracts/persistence.ts'
import type { Firestore } from 'firebase-admin/firestore'
import { firestoreOwnership } from './ownership.server.ts'

function account(doc: DocumentSnapshot, kind: SponsorAccount['kind']): SponsorAccount {
  const profile = doc.get('sponsorProfile') as SponsorProfile | undefined
  return {
    id: doc.id,
    kind,
    name: String(doc.get(kind === 'User' ? 'displayName' : 'name') ?? doc.id),
    ...(profile && { profile }),
  }
}

export function firestoreSponsorPages(db: Firestore): SponsorPages {
  const users = db.collection('users')
  const accounts = db.collection('accounts')
  return {
    async list(subject, canPublish) {
      const userRef = users.doc(subject)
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
              canPublish({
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
    },
    save(subject, accountId, requirePublished, decide) {
      return db.runTransaction(async (tx) => {
        const userRef = users.doc(subject)
        const user = await tx.get(userRef)
        if (!user.exists) return { status: 'not-found' }
        const target = (isOrganizationId(accountId) ? accounts : users).doc(accountId)
        const published =
          requirePublished && (await tx.get(target)).get('sponsorPublished') === true
        const decision = decide(user.get('savedSponsors') ?? [], published)
        if (decision.status !== 'ok') return decision
        tx.update(userRef, { savedSponsors: decision.ids })
        return { status: 'ok' }
      })
    },
    publish(subject, organizationId, profile, canPublish) {
      return db.runTransaction(async (tx) => {
        const userRef = users.doc(subject)
        if (!(await tx.get(userRef)).exists) return { status: 'not-found' }
        if (organizationId) {
          const current = await firestoreOwnership(db).read(organizationId, tx)
          if (!current || !canPublish(current)) return { status: 'forbidden' }
        }
        tx.update(organizationId ? accounts.doc(organizationId) : userRef, {
          sponsorProfile: profile,
          sponsorPublished: Boolean(profile),
        })
        return { status: 'ok' }
      })
    },
  }
}
