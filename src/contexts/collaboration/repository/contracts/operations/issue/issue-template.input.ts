import * as v from 'valibot'

/** Recognition drafts and saved personal templates share field limits.
 * An unnamed draft is editable. An empty result must leave the form untouched.
 */
export const issueTemplateLimits = {
  maxNameLength: 120,
  maxTitles: 50,
  maxTitleLength: 512,
} as const

export const templateDocumentTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']

const resultSchema = v.object({
  name: v.pipe(v.string(), v.trim(), v.maxLength(issueTemplateLimits.maxNameLength)),
  titles: v.pipe(
    v.array(
      v.pipe(
        v.string(),
        v.trim(),
        v.minLength(1),
        v.maxLength(issueTemplateLimits.maxTitleLength),
        v.regex(/^[^\r\n]+$/),
      ),
    ),
    v.maxLength(issueTemplateLimits.maxTitles),
  ),
})

/** Validate untrusted recognition output without granting permission to persist it. */
export function parseRecognizedTemplate(value: unknown) {
  const result = v.safeParse(resultSchema, value)
  if (!result.success) throw new Error('工序模板辨識結果超出欄位限制或格式不符')
  if (!result.output.titles.length) return { status: 'no-procedures' } as const
  return { status: 'ok', template: result.output } as const
}
