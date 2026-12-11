import { adminFirestore } from '../../../integrations/firebase/admin/firestore/firestore.server.ts'

export async function personalAccount(id: string) {
  if (!id || id.includes('/')) return null
  const profile = await adminFirestore().collection('users').doc(id).get()
  if (!profile.exists) return null
  const name = profile.get('displayName')
  if (typeof name !== 'string' || !profile.createTime) throw new Error('無效的 Firebase 個人帳戶')
  return { id, name, createdAt: profile.createTime.toDate().toISOString() }
}
