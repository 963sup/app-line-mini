import { discardUpstreamBody, upstream } from '../../../http/request/http-upstream.server.ts'
import { createHash, randomUUID } from 'node:crypto'
import { firebaseServerEnvironment } from '../firebase-admin-environment.server.ts'
import { adminApp } from '../firebase-admin-app.server.ts'

class StorageHttpError extends Error {
  readonly status: number
  constructor(status: number) {
    super('Cloud Storage HTTP ' + status)
    this.status = status
  }
}

async function objectRequest(path: string, init: RequestInit, upload = false) {
  const configuration = firebaseServerEnvironment()
  const app = adminApp()
  const local = configuration.mode === 'emulator'
  const host = local ? 'http://' + configuration.storage : 'https://storage.googleapis.com'
  const bucket = configuration.bucket
  const base =
    host + (upload ? '/upload' : '') + '/storage/v1/b/' + encodeURIComponent(bucket) + '/o'
  const headers = new Headers(init.headers)
  const token = local ? 'owner' : (await app.options.credential!.getAccessToken()).access_token
  headers.set('Authorization', 'Bearer ' + token)
  return upstream(
    base + path,
    { ...init, headers },
    (response) => Promise.try(() => new StorageHttpError(response.status)),
    60_000,
  )
}

async function saveObject(path: string, file: File) {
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

/** Only a confirmed missing object is equivalent to absence. Preserve denial and unknown failures. */
export async function downloadStoredFile(path: string, signal?: AbortSignal) {
  try {
    const response = await readObject(path, signal)
    return { body: response.body }
  } catch (error) {
    if (error instanceof StorageHttpError && error.status === 404) return
    throw error
  }
}

export function storageStatus(error: unknown) {
  return error instanceof StorageHttpError ? error.status : undefined
}

export function stageRepositoryBytes(repositoryId: string, name: string, bytes: Uint8Array) {
  return stageRepositoryFile(repositoryId, new File([new Uint8Array(bytes)], name))
}
