import { isAuthoritativeSnapshot } from './snapshot-authority.ts'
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
        failure = undefined
        let stopped = false
        const reject = (error: unknown) => {
          if (stopped) return
          stopped = true
          failure = error
          begin()
          truncate({ markReady: false })
          commit()
          fail(error)
        }
        let initialized = false
        const unsubscribe = onSnapshot(
          query,
          { includeMetadataChanges: true },
          (snapshot) => {
            if (stopped) return
            if (!isAuthoritativeSnapshot(snapshot.metadata)) {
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
              const operations = changes.map(({ type, doc }) =>
                type === 'removed'
                  ? { type: 'delete' as const, key: doc.id }
                  : {
                      type: type === 'added' ? ('insert' as const) : ('update' as const),
                      value: decode(doc),
                    },
              )
              begin()
              for (const operation of operations) write(operation)
              commit()
              if (!initialized) markReady()
              initialized = true
            } catch (error) {
              unsubscribe()
              reject(error)
            }
          },
          reject,
        )
        return () => {
          stopped = true
          unsubscribe()
        }
      },
    },
  })
  return Object.assign(collection, { getFailure: () => failure })
}
