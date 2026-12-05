import { identityApp } from '../admin/identity.server.ts'

async function objectRequest(path: string, init: RequestInit, upload = false) {
  const app = identityApp()
  const local = app.options.projectId === 'demo-line-mini-app'
  const emulator = process.env.FIREBASE_STORAGE_EMULATOR_HOST
  if (local && emulator !== '127.0.0.1:9199') throw new Error('Storage 模擬器未連線')
  const host = local ? 'http://' + emulator : 'https://storage.googleapis.com'
  const bucket = local
    ? 'demo-line-mini-app.appspot.com'
    : process.env.FIREBASE_STORAGE_BUCKET || 'app-line-mini.firebasestorage.app'
  const base =
    host + (upload ? '/upload' : '') + '/storage/v1/b/' + encodeURIComponent(bucket) + '/o'
  const headers = new Headers(init.headers)
  const token = local ? 'owner' : (await app.options.credential!.getAccessToken()).access_token
  headers.set('Authorization', 'Bearer ' + token)
  const response = await fetch(base + path, { ...init, headers })
  if (!response.ok)
    throw new Error('Cloud Storage HTTP ' + response.status + ': ' + (await response.text()))
  return response
}

export function saveObject(path: string, file: File) {
  return objectRequest(
    '?uploadType=media&ifGenerationMatch=0&name=' + encodeURIComponent(path),
    { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: file },
    true,
  )
}
export function readObject(path: string) {
  return objectRequest('/' + encodeURIComponent(path) + '?alt=media', {})
}
export function discardObject(path: string) {
  return objectRequest('/' + encodeURIComponent(path), { method: 'DELETE' })
}
