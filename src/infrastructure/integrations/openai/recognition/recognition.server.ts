import { serverEnv } from '../../../../environments/server.server.ts'
import { parseStructuredOutput, structuredText } from '../structured-output.server.ts'
import { requestOpenAI } from '../request.server.ts'

export async function recognizeDocument(
  image: File,
  options: {
    name: string
    schema: object
    prompt: string
    filename: string
    signal?: AbortSignal
    timeoutMs?: number
  },
  failure?: (response: Response) => Promise<unknown>,
): Promise<unknown> {
  const encoded = Buffer.from(await image.arrayBuffer()).toString('base64')
  options.signal?.throwIfAborted()
  const data = 'data:' + image.type + ';base64,' + encoded
  const response = await requestOpenAI(
    'responses',
    {
      model: serverEnv('OPENAI_VISION_MODEL')?.trim() || 'gpt-4.1-mini',
      store: false,
      text: structuredText(options.name, options.schema),
      input: [
        {
          role: 'user',
          content: [
            {
              type: 'input_text',
              text: options.prompt,
            },
            image.type === 'application/pdf'
              ? { type: 'input_file', filename: options.filename, file_data: data }
              : { type: 'input_image', image_url: data },
          ],
        },
      ],
    },
    failure,
    options.signal,
    options.timeoutMs,
  )
  return parseStructuredOutput(await response.json())
}
