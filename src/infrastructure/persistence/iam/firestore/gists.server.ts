import { readSnapshots } from '../../../integrations/firebase-admin/firestore/query-documents.server.ts'
import { runFirestoreTransaction } from '../../../integrations/firebase-admin/firestore/native-transaction.server.ts'
import type { Firestore } from 'firebase-admin/firestore'
import type { Gist, GistLibrary } from '../../../../contexts/iam/contracts/persistence.ts'

/** 既有帳戶與 Gist 文件共用快照；交易重試時重新判定用例的決策。 */
export function firestoreGistLibrary(db: Firestore): GistLibrary {
  const users = db.collection('users')
  const libraries = db.collection('accountGistLibraries')
  return {
    async read(owner) {
      const [profile, library] = await readSnapshots(db, [users.doc(owner), libraries.doc(owner)], {
        fieldMask: ['displayName', 'gists'],
      })
      if (profile.exists)
        return {
          name: String(profile.get('displayName') ?? owner),
          gists: (library.get('gists') ?? []) as Array<Gist>,
        }
    },
    change(owner, decide) {
      const ref = libraries.doc(owner)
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
