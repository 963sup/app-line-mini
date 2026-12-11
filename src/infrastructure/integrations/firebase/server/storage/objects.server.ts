import { createHash, randomUUID } from 'node:crypto'
import { serverEnv } from '../../../../../environments/server.server.ts'
import { isLoopbackEmulator } from '../../emulators/address.ts'
import { adminApp } from '../../admin/app.server.ts'

async function objectRequest(path: string, init: RequestInit, upload = false) {
  const app = adminApp()
  const local = app.options.projectId === 'demo-app-line-mini'
  const emulator = serverEnv('FIREBASE_STORAGE_EMULATOR_HOST')
  if (!local && emulator) throw new Error('Storage 與 Auth、Firestore 須使用相同環境')
  if (local && !isLoopbackEmulator(emulator)) throw new Error('Storage 模擬器未連線')
  const host = local ? 'http://' + emulator : 'https://storage.googleapis.com'
  const bucket = local
    ? 'demo-app-line-mini.appspot.com'
    : serverEnv('FIREBASE_STORAGE_BUCKET') || app.options.projectId + '.firebasestorage.app'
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

/** Stage an immutable repository object at a fresh path; metadata becomes authoritative only on publication. */
export async function stageRepositoryFile(repositoryId: string, file: File) {
  const path = 'repositories/' + repositoryId + '/revisions/' + randomUUID()
  const metadata = {
    path,
    name: file.name,
    size: file.size,
    sha256: createHash('sha256')
      .update(Buffer.from(await file.arrayBuffer()))
      .digest('hex'),
  }
  await saveObject(path, file)
  return metadata
}
