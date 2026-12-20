import { formatDate } from '@/interfaces/app/i18n/i18n-formatting.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useObservedCollection } from '../../../../../infrastructure/integrations/firebase/client/firestore/firebase-use-observed-collection.browser.ts'
import { firebaseFirestore } from '../../../../../infrastructure/integrations/firebase/client/firestore/firebase-firestore.browser.ts'
import { firestoreCollection } from '../../../../../infrastructure/integrations/firebase/client/firestore/firebase-collection.browser.ts'
import { collection } from 'firebase/firestore'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'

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
      <h3>{compact ? m.achievements() : m.earned_achievements()}</h3>
      {query.status === 'error' ? (
        <p role="alert">{failureText(query.error)}</p>
      ) : query.status !== 'ready' ? (
        <p>{m.loading()}</p>
      ) : query.data.length === 0 ? (
        <p>{m.no_achievements()}</p>
      ) : (
        <ul className="flex flex-wrap gap-3">
          {(compact ? query.data.slice(0, 3) : query.data).map((badge) => (
            <li key={badge.id} className="grid gap-1 ui-panel">
              <span aria-hidden="true">🏅</span>
              {badge.id === 'first-completed-issue' ? m.first_completed_issue() : badge.id}{' '}
              {compact ? null : formatDate(badge.earnedAt)}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
