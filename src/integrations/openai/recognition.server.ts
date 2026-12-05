import { requiredProviderKey, upstream } from '../http/upstream.server.ts'

export async function recognize(image: File) {
  const encoded = Buffer.from(await image.arrayBuffer()).toString('base64')
  const response = await upstream('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: {
      authorization: 'Bearer ' + requiredProviderKey('OPENAI_API_KEY'),
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: process.env.OPENAI_VISION_MODEL?.trim() || 'gpt-4.1-mini',
      store: false,
      max_output_tokens: 500,
      input: [
        {
          role: 'user',
          content: [
            {
              type: 'input_text',
              text: '用繁體中文描述圖片中可以辨識的物件、場景與可讀文字。不確定的地方請明確說明。',
            },
            { type: 'input_image', image_url: 'data:' + image.type + ';base64,' + encoded },
          ],
        },
      ],
    }),
  })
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
  return text
}
