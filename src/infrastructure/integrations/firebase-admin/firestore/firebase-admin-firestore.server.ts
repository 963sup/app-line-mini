import { Firestore, getFirestore } from 'firebase-admin/firestore'
import { adminApp, federatedAuth } from '../firebase-admin-app.server.ts'

const federatedStores = new WeakMap<ReturnType<typeof adminApp>, Firestore>()

export function adminFirestore() {
  const app = adminApp()
  const auth = federatedAuth(app)
  if (!auth) return getFirestore(app)
  const existing = federatedStores.get(app)
  if (existing) return existing
  const store = new Firestore({ projectId: app.options.projectId, auth })
  federatedStores.set(app, store)
  return store
}

export type AdminFirestore = ReturnType<typeof adminFirestore>
