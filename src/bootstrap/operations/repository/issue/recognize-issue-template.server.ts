import { previewIssueTemplate } from '../../../../contexts/repository/contracts/application.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { parseRecognizedTemplate } from '../../../../contexts/repository/contracts/operations/issue/issue-template.input.ts'
import { recognizeIssueTemplate } from '../../../../infrastructure/integrations/openai/recognition/issue-template-recognition.server.ts'

/** Bind an already bounded upload to the current session before invoking the provider once. */
export async function recognizeIssueTemplateForActor(
  actor: Principal,
  { file, expectedSubject }: { file: File; expectedSubject: string },
) {
  return previewIssueTemplate(
    actor.subject,
    expectedSubject,
    () => recognizeIssueTemplate(file),
    parseRecognizedTemplate,
  )
}
