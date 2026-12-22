import { collection } from 'firebase/firestore'
import { useObservedCollection } from '../../../../../../../infrastructure/integrations/firebase/client/firestore/firebase-use-observed-collection.browser.ts'
import { firebaseFirestore } from '../../../../../../../infrastructure/integrations/firebase/client/firestore/firebase-firestore.browser.ts'
import { firestoreCollection } from '../../../../../../../infrastructure/integrations/firebase/client/firestore/firebase-collection.browser.ts'

export function usePersonalAchievements(uid: string) {
  return useObservedCollection('account.achievements', uid, (subject) =>
    firestoreCollection(
      collection(firebaseFirestore(), 'users', subject, 'achievements'),
      (doc) => ({
        id: doc.id,
        earnedAt: Number(doc.get('earnedAt')),
      }),
    ),
  )
}
