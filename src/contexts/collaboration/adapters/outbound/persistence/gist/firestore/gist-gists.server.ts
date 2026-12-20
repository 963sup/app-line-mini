import { readSnapshots } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-query-documents.server.ts'
import { runFirestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import type { Firestore } from 'firebase-admin/firestore'
import type { Gist, GistLibrary } from '../../../../../contracts/gist-persistence.api.ts'

/** 既有帳戶與 Gist 文件共用快照；交易重試時重新判定用例的決策。 */
export function firestoreGistLibrary(db: Firestore): GistLibrary {
  const users = db.collection('users')

  return {
    async read(owner) {
      const [profile, library] = await readSnapshots(
        db,
        [users.doc(owner), gistLibraryRef(db, owner)],
        {
          fieldMask: ['displayName', 'gists'],
        },
      )
      if (profile.exists)
        return {
          name: String(profile.get('displayName') ?? owner),
          gists: (library.get('gists') ?? []) as Array<Gist>,
        }
    },
    change(owner, decide) {
      const ref = gistLibraryRef(db, owner)
      return runFirestoreTransaction(db, async (tx) => {
        const [profile, library] = await readSnapshots(tx, [users.doc(owner), ref], {
          fieldMask: ['gists'],
        })
        if (!profile.exists) return { status: 'not-found' } as const
        const decision = decide((library.get('gists') ?? []) as Array<Gist>)
        if (decision.status !== 'ok') return decision
        tx.set(ref, { gists: decision.gists })
        return { status: 'ok', id: decision.id } as const
      })
    },
  }
}

/** Account deletion must stage this document in the original transaction. */
export function gistLibraryRef(db: Firestore, owner: string) {
  return db.collection('accountGistLibraries').doc(owner)
}
