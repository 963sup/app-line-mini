import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { recognizeIssueTemplate } from '../../../../infrastructure/integrations/openai/recognition/issue-template-recognition.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

const resultSchema = v.object({
  name: v.pipe(v.string(), v.trim(), v.maxLength(120)),
  titles: v.pipe(
    v.array(v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(512), v.regex(/^[^\r\n]+$/))),
    v.maxLength(50),
  ),
})

function parseRecognizeIssueTemplateInput(input: unknown) {
  if (!(input instanceof FormData)) throw new Error('請上傳工序文件')
  const file = input.get('document')
  const expectedSubject = input.get('expectedSubject')
  if (
    !(file instanceof File) ||
    !file.size ||
    file.size > 3 * 1024 * 1024 ||
    !['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type)
  ) {
    throw new Error('請上傳 3 MB 以下的 PDF、JPEG、PNG 或 WebP。')
  }
  if (typeof expectedSubject !== 'string' || !expectedSubject) throw new Error('缺少登入主體')
  return { file, expectedSubject }
}

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(parseRecognizeIssueTemplateInput)
  .handler(({ data }) =>
    withPrincipal(getRequest(), data, async (actor, { file, expectedSubject }) => {
      if (actor.subject !== expectedSubject) return { status: 'forbidden' as const }
      const result = v.safeParse(resultSchema, await recognizeIssueTemplate(file))
      if (!result.success) throw new Error('工序模板辨識結果超出欄位限制或格式不符')
      if (!result.output.titles.length) return { status: 'no-procedures' as const }
      return { status: 'ok' as const, template: result.output }
    }),
  )
