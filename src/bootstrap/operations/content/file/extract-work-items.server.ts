import { createHash } from 'node:crypto'
import { extractionFailure, parseWorkItems } from './work-item-result.server.ts'
import { serverEnv } from '../../../../environments/server.server.ts'
import type * as v from 'valibot'
import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import {
  extractWorkItems,
  maxFileBytes,
} from '../../../../contexts/resource/contracts/application.ts'
import type { contract } from '../../../../contexts/resource/contracts/operations/file/extract-work-items.contract.ts'
import { recognizeWorkItems } from '../../../../infrastructure/integrations/openai/recognition/work-items.server.ts'
import { firestoreRepositoryScope } from '../../repository/access.server.ts'
import { readBoundedBody } from '../../../../infrastructure/http/request/bounded-body.server.ts'
import {
  StorageHttpError,
  readObject,
} from '../../../../infrastructure/integrations/firebase-admin/storage/objects.server.ts'
import { resolveStoredFile } from './download-file.server.ts'

/** Authorize the active writer and resolve storage paths from the source, never from the client. */
export async function extractWorkItemsForActor(
  actor: Principal,
  input: v.InferOutput<typeof contract.input>,
) {
  const { subject, ownerId, repositoryId, sources } = input
  if (!matchesRequiredSubject(actor.subject, subject)) return { status: 'forbidden' } as const
  const signal = AbortSignal.timeout(240_000)
  let stage: Parameters<typeof extractionFailure>[0] = 'access'
  let sourceIndex: number | undefined
  let generation: number | undefined
  try {
    return await extractWorkItems(sources, {
      canWrite: async () => {
        stage = 'access'
        sourceIndex = undefined
        signal.throwIfAborted()
        const access = await firestoreRepositoryScope(subject, repositoryId)
        if (!access?.canWrite || access.archived || access.ownerId !== ownerId) return false
        generation ??= access.ownerGeneration
        return generation === access.ownerGeneration
      },
      read: async (source) => {
        stage = 'metadata'
        sourceIndex = sources.indexOf(source)
        const file = await resolveStoredFile(subject, { repositoryId, ...source })
        if (!file) return
        stage = 'storage'
        const response = await readObject(file.path, signal)
        stage = 'stream'
        const bytes = await readBoundedBody(response, maxFileBytes)
        if (
          !bytes ||
          bytes.length !== file.size ||
          createHash('sha256').update(bytes).digest('hex') !== file.sha256
        )
          throw new Error('File integrity check failed')
        return bytes
      },
      recognize: async (bytes, source) => {
        stage = 'recognition'
        sourceIndex = sources.indexOf(source)
        if (!serverEnv('OPENAI_API_KEY')?.trim()) throw new Error('provider-auth')
        const raw = await recognizeWorkItems(
          new File([new Uint8Array(bytes)], 'source.pdf', { type: 'application/pdf' }),
          signal,
        )
        return parseWorkItems(raw)
      },
    })
  } catch (error) {
    const status = extractionFailure(stage, error)
    console.warn('content.file.extractWorkItems', {
      stage,
      status,
      sourceIndex,
      http:
        error instanceof StorageHttpError
          ? error.status
          : typeof error === 'number'
            ? error
            : undefined,
    })
    return { status, sourceIndex }
  }
}
