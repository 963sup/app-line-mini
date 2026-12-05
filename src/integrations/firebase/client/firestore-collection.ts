import { createCollection } from '@tanstack/react-db'
import { onSnapshot, type Query, type QueryDocumentSnapshot } from 'firebase/firestore'

export function firestoreCollection<T extends { id: string }>(
  query: Query,
  decode: (document: QueryDocumentSnapshot) => T,
) {
  let failure: unknown
  const collection = createCollection<T, string>({
    getKey: (row) => row.id,
    gcTime: 0,
    sync: {
      sync: ({ begin, write, commit, truncate, markReady, fail }) => {
        const reject = (error: unknown) => {
          failure = error
          begin()
          truncate({ markReady: false })
          commit()
          fail(error)
        }
        let initialized = false
        return onSnapshot(
          query,
          { includeMetadataChanges: true },
          (snapshot) => {
            if (snapshot.metadata.fromCache) {
              initialized = false
              begin()
              truncate({ markReady: false })
              commit()
              return
            }
            try {
              const changes = initialized
                ? snapshot.docChanges()
                : snapshot.docs.map((doc) => ({ type: 'added' as const, doc }))
              const rows = changes.map(({ type, doc }) => ({ type, row: decode(doc) }))
              begin()
              for (const { type, row } of rows) {
                write({
                  type: type === 'added' ? 'insert' : type === 'modified' ? 'update' : 'delete',
                  value: row,
                })
              }
              commit()
              if (!initialized) markReady()
              initialized = true
            } catch (error) {
              reject(error)
            }
          },
          reject,
        )
      },
    },
  })
  return Object.assign(collection, { getFailure: () => failure })
}
