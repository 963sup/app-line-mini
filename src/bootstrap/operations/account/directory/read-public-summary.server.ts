import {
  adminFirestore,
  firestoreTransaction,
  readFirestoreSnapshot,
} from '../../../../infrastructure/index.server.ts'
import { firestoreOwnership } from '../../../../infrastructure/persistence/account/firestore/ownership.server.ts'
import { firestoreSlugs } from '../../../../infrastructure/persistence/account/firestore/slug.server.ts'
import { firestoreUsernames } from '../../../../infrastructure/persistence/account/firestore/username.server.ts'
import {
  accessSlug,
  boundUsername,
  readPublicAccountSummary,
} from '../../../../contexts/account/contracts/application.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository.server.ts'
import { enterpriseNames } from '../slugs/slugs.server.ts'

export function publicAccountSummary(
  input: { accountId: string } | { enterprise: string } | { username: string; slug?: string },
  db = adminFirestore(),
) {
  return readFirestoreSnapshot(db, async (scope) => {
    const tx = firestoreTransaction(scope).transaction
    const missing = { status: 'not-found' } as const
    const summary = (id: string) =>
      readPublicAccountSummary(id, (key) => firestoreOwnership(db).read(key, tx))
    if ('accountId' in input) return summary(input.accountId)
    const store = firestoreSlugs(scope)
    if ('enterprise' in input) {
      const result = await accessSlug(
        { action: 'resolve', slug: input.enterprise },
        enterpriseNames,
        'enterprises',
        store,
        (id) => Promise.resolve('enterprise:' + id),
      )
      return result.status === 'ok' ? summary('enterprise:' + result.id) : missing
    }
    const address = await boundUsername(input.username, firestoreUsernames(scope))
    if (!address) return missing
    const { target: owner, username } = address
    if (input.slug === undefined) return owner.kind === 'Organization' ? summary(owner.id) : missing
    let title: string | undefined
    const result = await accessSlug(
      { action: 'resolve', slug: input.slug },
      { owner, collection: 'Repository' },
      username,
      store,
      async (id) => {
        const record = await firestoreRepositories(db).publicSummarySource(id, tx)
        if (!record?.publicSummary || record.ownerId !== owner.id) return
        title = record.name
        return String(record.ownerGeneration)
      },
    )
    return result.status === 'ok' && title ? { status: 'ok' as const, title } : missing
  })
}
