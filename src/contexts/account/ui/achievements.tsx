import { useMemo } from 'react'
import { useLiveQuery } from '@tanstack/react-db'
import { collection } from 'firebase/firestore'
import { firebaseFirestore } from '../../../integrations/firebase/client/firestore'
import { firestoreCollection } from '../../../integrations/firebase/client/firestore-collection'
import { failureText } from '../../../integrations/http/failure-text'

export function Achievements({ uid }: { uid: string }) {
  const badges = useMemo(
    () =>
      firestoreCollection(collection(firebaseFirestore(), 'users', uid, 'achievements'), (doc) => ({
        id: doc.id,
        earnedAt: Number(doc.get('earnedAt')),
      })),
    [uid],
  )
  const query = useLiveQuery(badges)
  return (
    <section>
      <h3>成就</h3>
      {query.status === 'error' ? (
        <p role="alert">{failureText(badges.getFailure())}</p>
      ) : query.status !== 'ready' ? (
        <p>載入中…</p>
      ) : query.data.length === 0 ? (
        <p>尚未取得成就</p>
      ) : (
        query.data.map((badge) => (
          <p key={badge.id}>
            {badge.id === 'first-completed-issue' ? '首次完成 Issue' : badge.id} ·{' '}
            {new Date(badge.earnedAt).toLocaleDateString()}
          </p>
        ))
      )}
    </section>
  )
}
