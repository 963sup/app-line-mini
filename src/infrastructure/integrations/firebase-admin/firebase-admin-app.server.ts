import { getApps, initializeApp } from 'firebase-admin/app'
import type { App } from 'firebase-admin/app'
import type { GoogleAuth } from 'google-auth-library'
import { workloadIdentity } from './firebase-admin-workload-identity.server.ts'
import { firebaseServerEnvironment } from './firebase-admin-environment.server.ts'

const federatedClients = new WeakMap<App, GoogleAuth>()
let active: { app: App; identity: string } | undefined
export function federatedAuth(app: App) {
  return federatedClients.get(app)
}

/** Reuse the native app only under the same validated provider configuration. */
export function adminApp() {
  const configuration = firebaseServerEnvironment()
  const { mode, projectId } = configuration
  const name = 'admin-' + projectId
  const identity = JSON.stringify(configuration)
  const apps = getApps()
  if (active && apps.includes(active.app) && active.identity !== identity)
    throw Error('Firebase 設定已變更，須重新啟動執行環境')
  const existing = apps.find((app) => app.name === name)
  if (existing) {
    // Never silently fall back to ambient credentials if the federation binding is absent.
    if (mode === 'federated' && !federatedAuth(existing)) throw Error('Firebase 聯合身分接線不存在')
    if (mode !== 'emulator' && existing.options.projectId !== projectId)
      throw Error('Firebase SDK 專案與設定不一致')
    if (mode === 'emulator' && !existing.options.projectId?.startsWith('demo-'))
      throw Error('Firebase Emulator 禁止非 demo 專案')
    active = { app: existing, identity }
    return existing
  }
  if (mode !== 'federated') {
    const app = initializeApp({ projectId }, name)
    active = { app, identity }
    return app
  }
  const { serviceAccountId, credential, auth } = workloadIdentity(configuration)
  const app = initializeApp({ projectId, serviceAccountId, credential }, name)
  federatedClients.set(app, auth)
  active = { app, identity }
  return app
}
