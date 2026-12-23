import { documentRecognition } from '../../../../infrastructure/integrations/openai/files/openai-documents.server.ts'
import { workItemRecognition } from '../../../../contexts/engagement/adapters/outbound/recognition/work-items/recognition-work-items.server.ts'
import { workItemExtraction } from '../../../../contexts/engagement/adapters/outbound/integrations/integrations-work-item-extraction.server.ts'
import type * as v from 'valibot'
import { matchesRequiredSubject } from '../../../../core/authorization/authorization-expected-subject.core.ts'
import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import {
  extractWorkItems,
  extractionWriter,
  maxFileBytes,
} from '../../../../contexts/operations/contracts/resource-application.api.ts'
import { workItems } from '../../../../contexts/operations/contracts/resource-file-extract-work-items.contract.ts'
import type { extractWorkItemsContract } from '../../../../contexts/operations/contracts/resource-file-extract-work-items.contract.ts'
import { firestoreRepositoryScope } from '../../repository/repository-access.server.ts'
import { readBoundedBody } from '../../../../infrastructure/http/request/http-bounded-body.server.ts'
import {
  readObject,
  storageStatus,
} from '../../../../infrastructure/integrations/firebase-admin/storage/firebase-admin-objects.server.ts'
import { resolveStoredFile } from './content-download-file.server.ts'

/** Authorize the active writer and resolve storage paths from the source, never from the client. */
export async function extractWorkItemsForActor(
  actor: Principal,
  input: v.InferOutput<typeof extractWorkItemsContract.input>,
) {
  const { subject, ownerId, repositoryId, sources } = input
  if (!matchesRequiredSubject(actor.subject, subject)) return { status: 'forbidden' } as const
  const adapter = workItemExtraction(sources, {
    localPdf: input.localPdf,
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
