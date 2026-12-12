import { useObservedCollection } from '../../../../infrastructure/integrations/firebase/client/firestore/use-observed-collection.browser'
import { collection } from 'firebase/firestore'
import { firebaseFirestore } from '../../../../infrastructure/integrations/firebase/client/firestore/firestore.browser'
import { firestoreCollection } from '../../../../infrastructure/integrations/firebase/client/firestore/collection.browser'
import { failureText } from '@/app/feedback/failure-text'

export function Achievements({ uid, compact = false }: { uid: string; compact?: boolean }) {
  const query = useObservedCollection('account.achievements', uid, (subject) =>
    firestoreCollection(
      collection(firebaseFirestore(), 'users', subject, 'achievements'),
      (doc) => ({
        id: doc.id,
        earnedAt: Number(doc.get('earnedAt')),
      }),
    ),
  )
  return (
    <section>
      <h3>{compact ? '成就' : '已取得的成就'}</h3>
      {query.status === 'error' ? (
        <p role="alert">{failureText(query.error)}</p>
      ) : query.status !== 'ready' ? (
        <p>載入中…</p>
      ) : query.data.length === 0 ? (
        <p>尚未取得成就</p>
      ) : (
        <ul className="flex flex-wrap gap-3">
          {(compact ? query.data.slice(0, 3) : query.data).map((badge) => (
            <li key={badge.id} className="grid gap-1 ui-panel">
              <span aria-hidden="true">🏅</span>
              {badge.id === 'first-completed-issue' ? '首次完成 Issue' : badge.id}{' '}
              {compact ? null : new Date(badge.earnedAt).toLocaleDateString()}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
