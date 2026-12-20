import type { User } from '../../../../../contracts/organization-persistence.api.ts'
import { adminFirestore } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'

/** Read the User account, not the governance document of another account kind. */
export async function personalAccount(id: string): Promise<User | null> {
  if (!id || id.includes('/')) return null
  const profile = await adminFirestore().collection('users').doc(id).get()
  if (!profile.exists) return null
  const name = profile.get('displayName')
  if (typeof name !== 'string' || !profile.createTime) throw new Error('無效的 Firebase 個人帳戶')
  return {
    kind: 'User',
    id,
    displayName: name,
    createdAt: profile.createTime.toDate().toISOString(),
  }
}
