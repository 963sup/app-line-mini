import { serverEnv } from '../../../../environments/server.server.ts'
import { requestOpenAI } from '../request.server.ts'

export async function recognizeDocument(
  image: File,
  options: { text: object; prompt: string; filename: string },
  failure?: (response: Response) => Promise<unknown>,
): Promise<unknown> {
  const encoded = Buffer.from(await image.arrayBuffer()).toString('base64')
  const data = 'data:' + image.type + ';base64,' + encoded
  const response = await requestOpenAI(
    'responses',
    {
      model: serverEnv('OPENAI_VISION_MODEL')?.trim() || 'gpt-4.1-mini',
      store: false,
      text: options.text,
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
  )
  const result = (await response.json()) as {
    output?: { content?: { type: string; text?: string }[] }[]
  }
  const text = result.output
    ?.flatMap((item) => item.content ?? [])
    .filter((item) => item.type === 'output_text')
    .map((item) => item.text)
    .join('\n')
    .trim()
  if (!text) throw new Error('沒有辨識結果')
  return JSON.parse(text)
}
