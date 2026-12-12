import { discardUpstreamBody, upstream } from '../../../../http/request/upstream.server.ts'
import { createHash, randomUUID } from 'node:crypto'
import { serverEnv } from '../../../../../environments/server.server.ts'
import { emulatorProject, isLoopbackEmulator } from '../../emulators/address.ts'
import { adminApp } from '../../admin/app.server.ts'

async function objectRequest(path: string, init: RequestInit, upload = false) {
  const app = adminApp()
  const local = app.options.projectId === emulatorProject
  const emulator = serverEnv('FIREBASE_STORAGE_EMULATOR_HOST')
  if (!local && emulator) throw new Error('Storage 與 Auth、Firestore 須使用相同環境')
  if (local && !isLoopbackEmulator(emulator)) throw new Error('Storage 模擬器未連線')
  const host = local ? 'http://' + emulator : 'https://storage.googleapis.com'
  const bucket = local
    ? emulatorProject + '.appspot.com'
    : serverEnv('FIREBASE_STORAGE_BUCKET') || app.options.projectId + '.firebasestorage.app'
  const base =
    host + (upload ? '/upload' : '') + '/storage/v1/b/' + encodeURIComponent(bucket) + '/o'
  const headers = new Headers(init.headers)
  const token = local ? 'owner' : (await app.options.credential!.getAccessToken()).access_token
  headers.set('Authorization', 'Bearer ' + token)
  return upstream(
    base + path,
    { ...init, headers },
    async (response) => new Error('Cloud Storage HTTP ' + response.status),
    60_000,
  )
}

export async function saveObject(path: string, file: File) {
  const response = await objectRequest(
    '?uploadType=media&ifGenerationMatch=0&name=' + encodeURIComponent(path),
    { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: file },
    true,
  )
  await discardUpstreamBody(response)
}
export function readObject(path: string, signal?: AbortSignal) {
  return objectRequest('/' + encodeURIComponent(path) + '?alt=media', { signal })
}
export async function discardObject(path: string) {
  await discardUpstreamBody(
    await objectRequest('/' + encodeURIComponent(path), { method: 'DELETE' }),
  )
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
