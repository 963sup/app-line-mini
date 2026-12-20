import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { templateDocumentTypes } from '../../../../../contracts/repository-issue-template-input.schema.ts'
import { recognizeIssueTemplateForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

function parseRecognizeIssueTemplateInput(input: unknown) {
  if (!(input instanceof FormData)) throw new Error('請上傳工序文件')
  const file = input.get('document')
  const expectedSubject = input.get('expectedSubject')
  if (
    !(file instanceof File) ||
    !file.size ||
    file.size > 3 * 1024 * 1024 ||
    !templateDocumentTypes.includes(file.type)
  ) {
    throw new Error('請上傳 3 MB 以下的 PDF、JPEG、PNG 或 WebP。')
  }
  if (typeof expectedSubject !== 'string' || !expectedSubject) throw new Error('缺少登入主體')
  return { file, expectedSubject }
}

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(parseRecognizeIssueTemplateInput)
  .handler(({ data }) => withPrincipal(getRequest(), data, recognizeIssueTemplateForActor))
