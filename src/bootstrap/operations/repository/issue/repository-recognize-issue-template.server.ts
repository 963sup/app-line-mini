import { documentRecognition } from '../../../../infrastructure/integrations/openai/files/openai-documents.server.ts'
import { recognizeIssueTemplate } from '../../../../contexts/engagement/adapters/outbound/recognition/issue-template-recognition/recognition-issue-template-recognition.server.ts'
import { previewIssueTemplate } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { parseRecognizedTemplate } from '../../../../contexts/collaboration/contracts/repository-issue-template-input.schema.ts'

/** Bind an already bounded upload to the current session before invoking the provider once. */
export async function recognizeIssueTemplateForActor(
  actor: Principal,
  { file, expectedSubject }: { file: File; expectedSubject: string },
) {
  return previewIssueTemplate(
    actor.subject,
    expectedSubject,
    () => recognizeIssueTemplate(documentRecognition.recognize, file),
    parseRecognizedTemplate,
  )
}
