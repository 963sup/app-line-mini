import { documentRecognition } from '../../../../infrastructure/integrations/openai/files/documents.server.ts'
import { recognizeIssueTemplate } from '../../../../adapters/out/recognition/issue-template-recognition/issue-template-recognition.server.ts'
import { previewIssueTemplate } from '../../../../contexts/collaboration/repository/contracts/application.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { parseRecognizedTemplate } from '../../../../contexts/collaboration/repository/contracts/operations/issue/issue-template.input.ts'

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
