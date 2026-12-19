import { documentRecognition } from '../../../../infrastructure/integrations/openai/files/documents.server.ts'
import { workItemRecognition } from '../../../../adapters/out/recognition/work-items/work-items.server.ts'
import { workItemExtraction } from '../../../../adapters/out/integrations/work-item-extraction.server.ts'
import type * as v from 'valibot'
import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import {
  extractWorkItems,
  extractionWriter,
  maxFileBytes,
} from '../../../../contexts/operations/resource/contracts/application.ts'
import { workItems } from '../../../../contexts/operations/resource/contracts/operations/file/extract-work-items.contract.ts'
import type { extractWorkItemsContract } from '../../../../contexts/operations/resource/contracts/operations/file/extract-work-items.contract.ts'
import { firestoreRepositoryScope } from '../../repository/access.server.ts'
import { readBoundedBody } from '../../../../infrastructure/http/request/bounded-body.server.ts'
import {
  readObject,
  storageStatus,
} from '../../../../infrastructure/integrations/firebase-admin/storage/objects.server.ts'
import { resolveStoredFile } from './download-file.server.ts'

/** Authorize the active writer and resolve storage paths from the source, never from the client. */
export async function extractWorkItemsForActor(
  actor: Principal,
  input: v.InferOutput<typeof extractWorkItemsContract.input>,
) {
  const { subject, ownerId, repositoryId, sources } = input
  if (!matchesRequiredSubject(actor.subject, subject)) return { status: 'forbidden' } as const
  const adapter = workItemExtraction(sources, {
    access: extractionWriter(ownerId, () => firestoreRepositoryScope(subject, repositoryId)),
    resolve: async (source) => resolveStoredFile(subject, { repositoryId, ...source }),
    load: readObject,
    bytes: (response) => readBoundedBody(response, maxFileBytes),
    ...workItemRecognition(documentRecognition),
    schema: workItems,
    storageStatus,
  })
  return extractWorkItems(sources, adapter)
}
