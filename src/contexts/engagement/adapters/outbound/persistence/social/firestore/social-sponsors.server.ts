import type { OwnershipFacts } from '../../../../../../governance/contracts/organization-public.api.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { runFirestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import type { DocumentSnapshot, Firestore } from 'firebase-admin/firestore'
import {
  isOrganizationId,
  mayManageOwners,
} from '../../../../../../governance/contracts/organization-public.api.ts'
import { changeSavedSponsors } from '../../../../../contracts/social-persistence.api.ts'
import type {
  SponsorAccount,
  SponsorPages,
  SponsorProfile,
} from '../../../../../contracts/social-persistence.api.ts'

function account(doc: DocumentSnapshot, kind: SponsorAccount['kind']): SponsorAccount {
  const profile = doc.get('sponsorProfile') as SponsorProfile | undefined
  return {
    id: doc.id,
    kind,
    name: String(doc.get(kind === 'User' ? 'displayName' : 'name') ?? doc.id),
    ...(profile && { profile }),
  }
}

export function firestoreSponsorPages(
  db: Firestore,
  readOrganization: (scope: TransactionScope, id: string) => Promise<OwnershipFacts | undefined>,
): SponsorPages {
  const users = db.collection('users')
  const accounts = db.collection('accounts')

  async function readBookmarks(user: DocumentSnapshot): Promise<Array<SponsorAccount>> {
    const savedIds = (user.get('savedSponsors') ?? []) as Array<string>
    if (!savedIds.length) return []
    const docs = await db.getAll(
      ...savedIds.map((id) => (isOrganizationId(id) ? accounts : users).doc(id)),
      { fieldMask: ['name', 'displayName', 'sponsorProfile', 'sponsorPublished'] },
    )
    return docs.map((doc) => {
      const kind = isOrganizationId(doc.id) ? 'Organization' : 'User'
      return doc.get('sponsorPublished') === true && doc.get('sponsorProfile')
        ? account(doc, kind)
        : { id: doc.id, name: doc.id, kind }
    })
  }

  return {
    async list(subject) {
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
      const saved = (await readBookmarks(user)).filter(({ profile }) => profile)
      return { status: 'ok', owned, published, saved } as const
    },
    async listBookmarks(subject) {
      const user = await users.doc(subject).get()
      if (!user.exists) return { status: 'not-found' }
      return { status: 'ok', bookmarks: await readBookmarks(user) }
    },
    save(subject, accountId, saved) {
      return runFirestoreTransaction(db, async (tx) => {
        const userRef = users.doc(subject)
        const user = await tx.get(userRef)
        if (!user.exists) return { status: 'not-found' }
        const target = (isOrganizationId(accountId) ? accounts : users).doc(accountId)
        const published = saved && (await tx.get(target)).get('sponsorPublished') === true
        const decision = changeSavedSponsors(
          user.get('savedSponsors') ?? [],
          accountId,
          saved,
          published,
        )
        if (decision.status !== 'ok') return decision
        tx.update(userRef, { savedSponsors: decision.ids })
        return { status: 'ok' }
      })
    },
    publish(subject, organizationId, profile) {
      return runFirestoreTransaction(db, async (tx, scope) => {
        const userRef = users.doc(subject)
        if (!(await tx.get(userRef)).exists) return { status: 'not-found' }
        if (organizationId) {
          const current = await readOrganization(scope, organizationId)
          if (!current || !mayManageOwners(subject, current)) return { status: 'forbidden' }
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
