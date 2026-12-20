import { isAuthoritativeSnapshot } from './firebase-snapshot-authority.protocol.ts'
import { createCollection } from '@tanstack/react-db'
import { onSnapshot } from 'firebase/firestore'
import type { Query, QueryDocumentSnapshot } from 'firebase/firestore'

export function firestoreCollection<T extends { id: string }>(
  query: Query,
  decode: (document: QueryDocumentSnapshot) => T,
) {
  let failure: unknown
  const collection = createCollection<T, string>({
    getKey: (row) => row.id,
    // DB disables collection cleanup at zero; Query uses different GC semantics.
    gcTime: 1,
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
          const reset = commit()
          if (reset !== true) void reset.catch(fail)
          fail(error)
        }
        const apply = () => {
          const receipt = commit()
          if (receipt !== true)
            void receipt.catch((error) => {
              unsubscribe()
              reject(error)
            })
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
              apply()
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
              apply()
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
